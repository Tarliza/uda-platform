-- Disposable test for quarantine, current project roles and scanner/rights approval.
-- Depends on the existing 31-fixture sequence; no Storage network access.
do $off$
begin
 if exists(select 1 from public.works_artifact_release_controls
    where operation='private_upload' and enabled) then
   raise exception 'Private file feature unexpectedly enabled'; end if;
 if has_table_privilege('authenticated','public.works_artifact_release_controls','UPDATE')
 or has_table_privilege('authenticated','public.works_artifact_scan_evidence','INSERT')
 or has_function_privilege('authenticated',
   'public.works_record_scanner_verdict(uuid,text,text,text)','EXECUTE')
 then raise exception 'Untrusted role can bypass private upload controls'; end if;
 raise notice 'PASS: file upload and scanner verdicts are database-disabled by default';
end $off$;
begin;
select set_config('test.file.project_a',(
 select id::text from public.works_projects where code='SYN-W4-ONE'),true);
select set_config('test.file.project_b',(
 select id::text from public.works_projects where code='SYN-W4-TWO'),true);
select set_config('request.jwt.claims','{"aal":"aal2"}',true);
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000004',true);
do $locked$
declare r record;
begin
 select * into r from public.works_reserve_private_artifact(
 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid,
 current_setting('test.file.project_a')::uuid,
 'preview','Synthetic file preview','application/pdf',512);
 if r.outcome<>'disabled' then raise exception 'Uploader bypassed disabled feature: %',r.outcome; end if;
 raise notice 'PASS: authenticated project lead cannot upload while DB release switch is OFF';
end $locked$;
reset role;
update public.works_artifact_release_controls set enabled=true
 where operation='private_upload';
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
do $wrong$
declare r record;
begin
 select * into r from public.works_reserve_private_artifact(
 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'::uuid,
 current_setting('test.file.project_a')::uuid,
 'source','Cross project forbidden upload','application/pdf',512);
 if r.outcome<>'unauthorized' then
  raise exception 'Cross-project member uploaded file: %',r.outcome; end if;
 raise notice 'PASS: unrelated project member cannot upload another client file';
end $wrong$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000004',true);
do $reserve$
declare r record;
begin
 select * into r from public.works_reserve_private_artifact(
 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid,
 current_setting('test.file.project_a')::uuid,
 'preview','Synthetic file preview','application/pdf',512);
 if r.outcome<>'reserved' or r.storage_path<>
 current_setting('test.file.project_a')||'/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/file'
 then raise exception 'Upload reservation failed: %',r.outcome; end if;
 select * into r from public.works_reserve_private_artifact(
 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid,
 current_setting('test.file.project_a')::uuid,
 'preview','Synthetic file preview','application/pdf',512);
 if r.outcome<>'already_exists' then raise exception 'Duplicate artifact ID accepted'; end if;
 raise notice 'PASS: project lead can reserve unique quarantine path with replay denial';
end $reserve$;
do $awaiting$
declare result text; n integer;
begin
 select public.works_approve_artifact_rights(
 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid,
 'File cannot be approved without independent malware scan',false) into result;
 if result<>'not_scanned_clean' then
  raise exception 'Unscanned artifact was approved: %',result; end if;
 select count(*) into n from public.works_project_artifacts
 where id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid;
 if n<>0 then raise exception 'Pending file metadata was readable'; end if;
 raise notice 'PASS: reserved pending upload remains invisible and cannot be approved';
end $awaiting$;
reset role;
set local role service_role;
do $scanner$
declare result text;
begin
 select public.works_record_scanner_verdict(
 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid,
 'ClamAV','Synthetic internal scan reference from isolated fixture','clean')
 into result;
 if result<>'recorded' then raise exception 'Scanner verdict failed: %',result; end if;
 select public.works_record_scanner_verdict(
 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid,
 'ClamAV','Synthetic duplicate scan must not pass','clean')
 into result;
 if result<>'not_pending' then raise exception 'Second scan verdict accepted: %',result; end if;
 raise notice 'PASS: trusted scanner records one clean verdict, replay denied';
end $scanner$;
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000004',true);
do $rights$
declare result text; n integer;
begin
 perform set_config('request.jwt.claims','{"aal":"aal1"}',true);
 select public.works_approve_artifact_rights(
 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid,
 'Single-factor lead may not approve rights',false) into result;
 if result<>'mfa_required' then raise exception 'AAL1 rights approved: %',result; end if;
 perform set_config('request.jwt.claims','{"aal":"aal2"}',true);
 select public.works_approve_artifact_rights(
 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid,
 'Lead verified synthetic content rights and approved staff download',false)
 into result;
 if result<>'approved' then raise exception 'Rights approval failed: %',result; end if;
 select count(*) into n from public.works_project_artifacts
 where id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid;
 if n<>1 then raise exception 'Approved clean file not visible to lead'; end if;
 raise notice 'PASS: MFA-verified lead approves rights only after independent clean scan';
end $rights$;
reset role;
do $audit$
declare n integer;
begin
 select count(*) into n from public.works_project_events
 where event_type in ('artifact_reserved','artifact_scanned','artifact_rights_approved');
 if n<>3 then raise exception 'Expected three atomic upload/scan/rights audit events, got %',n; end if;
 raise notice 'PASS: reservation, independent scan and rights approval produce three audit events';
end $audit$;
rollback;
