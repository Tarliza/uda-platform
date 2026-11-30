-- Disposable test only — complete approved milestone and final handover.
-- Requires previous 35 SQL files; uses synthetic identities, no actual uploads.
do $off$
begin
 if exists(select 1 from public.works_completion_release_controls
  where operation='client_handover' and enabled)
 then raise exception 'Client handover release enabled by default'; end if;
 if has_table_privilege('authenticated',
 'public.works_milestone_client_signoffs','INSERT')
 or has_table_privilege('authenticated',
 'public.works_handover_client_acceptances','SELECT')
 or has_table_privilege('anon',
 'public.works_handover_independent_reviews','INSERT')
 then raise exception 'Private client signoff records exposed'; end if;
 raise notice 'PASS: client signoff/handover are DB-default-OFF and private';
end $off$;
begin;
alter table auth.users add column email text;
alter table auth.users add column email_confirmed_at timestamptz;
insert into auth.users(id,email,email_confirmed_at)
 values('00000000-0000-4000-8000-000000000005',
 'nobody@example.invalid',now());
update public.works_client_release_controls
 set enabled=true,approved_terms_version='draft-terms-v1',
 approved_terms_url='https://example.invalid/synthetic-terms'
 where operation='client_workflow';
update public.works_completion_release_controls
 set enabled=true where operation='client_handover';
update public.works_proposals set status='accepted',issued_at=now()
 where version=1;
update public.works_enquiries set stage='accepted'
 where id=(select enquiry_id from public.works_proposals where version=1);
insert into public.works_proposal_acceptance_evidence(
 proposal_id,scope_digest,client_evidence_ref,identity_verified_at,
 client_accepted_at,lead_approved_by,lead_approved_at,capacity_approved_at)
select id,scope_digest,'Synthetic client contract evidence',now(),now(),
 '00000000-0000-4000-8000-000000000004'::uuid,now(),now()
from public.works_proposals where version=1;
insert into public.works_client_identity_links(
 enquiry_id,client_id,intake_verified_by,lead_authorized_by,
 adult_eligibility_reference,active,authorized_at)
select enquiry_id,'00000000-0000-4000-8000-000000000005'::uuid,
 '00000000-0000-4000-8000-000000000001'::uuid,
 '00000000-0000-4000-8000-000000000004'::uuid,
 'Synthetic adult identity eligibility',true,now()
 from public.works_proposals where version=1;
update public.works_staff_grants set active=true
 where user_id='00000000-0000-4000-8000-000000000003' and role='reviewer';
update public.works_project_access set active=true
 where user_id='00000000-0000-4000-8000-000000000003'
  and project_id=(select id from public.works_projects where code='SYN-W4-ONE');
insert into public.works_project_access(project_id,user_id,project_role,active)
select id,'00000000-0000-4000-8000-000000000005'::uuid,'client',true
 from public.works_projects where code='SYN-W4-ONE';
update public.works_project_artifacts
 set scan_status='clean',rights_confirmed=true,client_share_approved=true
 where title='Unverified content rights';
insert into public.works_artifact_scan_evidence(artifact_id,scanner,scan_reference,verdict)
select id,'ClamAV','Synthetic clean QA evidence for disposable test only','clean'
from public.works_project_artifacts where title='Unverified content rights';
insert into public.works_project_artifacts(
 project_id,kind,title,media_type,bytes,scan_status,rights_confirmed,
 client_share_approved,created_by)
select id,'handover','Synthetic verified handover pack','application/pdf',1200,
 'clean',true,true,'00000000-0000-4000-8000-000000000004'::uuid
 from public.works_projects where code='SYN-W4-ONE';
insert into public.works_artifact_scan_evidence(artifact_id,scanner,scan_reference,verdict)
select id,'ClamAV','Synthetic clean handover evidence for disposable test','clean'
from public.works_project_artifacts where title='Synthetic verified handover pack';

select set_config('test.complete.project',
 (select id::text from public.works_projects where code='SYN-W4-ONE'),true);
select set_config('test.complete.milestone',
 (select m.id::text from public.works_project_milestones m
 join public.works_projects p on p.id=m.project_id
 where p.code='SYN-W4-ONE' limit 1),true);
select set_config('test.complete.qa',
 (select id::text from public.works_project_artifacts
 where title='Unverified content rights'),true);
select set_config('test.complete.handover',
 (select id::text from public.works_project_artifacts
 where title='Synthetic verified handover pack'),true);
select set_config('request.jwt.claims','{"aal":"aal2"}',true);

set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000004',true);
do $start$
declare r text;
begin
 select public.works_start_verified_delivery(
 current_setting('test.complete.project')::uuid,
 'Lead begins only independently verified accepted delivery') into r;
 if r<>'started' then raise exception 'Accepted delivery failed: %',r; end if;
 raise notice 'PASS: lead starts accepted project with currently verified client';
end $start$;
reset role;
update public.works_project_milestones set status='client_review'
 where id=current_setting('test.complete.milestone')::uuid;

set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000004',true);
do $unapproved$
declare r text;
begin
 select public.works_finalize_signed_milestone(
 current_setting('test.complete.milestone')::uuid,
 'Lead cannot bypass verified client approval') into r;
 if r<>'client_signoff_missing' then raise exception 'Unsigned milestone approved: %',r; end if;
 raise notice 'PASS: lead cannot finalize unacknowledged milestone';
end $unapproved$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000005',true);
do $client$
declare r text;
begin
 select public.works_client_signoff_milestone(
 current_setting('test.complete.milestone')::uuid,
 current_setting('test.complete.qa')::uuid,
 'I reviewed and accept this exact deliverable and its verified QA evidence') into r;
 if r<>'signed_pending_lead' then raise exception 'Client milestone signoff failed: %',r; end if;
 raise notice 'PASS: verified client signs exact clean QA milestone, without auto-approval';
end $client$;
reset role;
update public.works_client_identity_links set active=false
 where client_id='00000000-0000-4000-8000-000000000005';
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000004',true);
do $revoked$
declare r text;
begin
 select public.works_finalize_signed_milestone(
 current_setting('test.complete.milestone')::uuid,
 'Revoked client signoff must not remain active') into r;
 if r<>'client_signoff_missing' then
 raise exception 'Lead approved revoked client signoff: %',r; end if;
 raise notice 'PASS: revoked client identity invalidates pending milestone signoff';
end $revoked$;
reset role;
update public.works_client_identity_links set active=true
 where client_id='00000000-0000-4000-8000-000000000005';
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000004',true);
do $milestone$
declare r text;
begin
 select public.works_finalize_signed_milestone(
 current_setting('test.complete.milestone')::uuid,
 'Lead approved verified client signed milestone following QA review') into r;
 if r<>'approved' then raise exception 'Milestone finalization failed: %',r; end if;
 select public.works_finalize_signed_milestone(
 current_setting('test.complete.milestone')::uuid,
 'Repeated approval must not be accepted') into r;
 if r<>'not_in_client_review' then raise exception 'Milestone duplicate approved: %',r; end if;
 raise notice 'PASS: lead approves signed milestone exactly once with audit';
end $milestone$;
do $handover_prepare$
declare r text;
begin
 select public.works_prepare_verified_handover(
 current_setting('test.complete.project')::uuid,
 current_setting('test.complete.handover')::uuid,
 'Synthetic QA and backup restoration verification reference',
 'Lead submitted reviewed ownership, access, backup and support pack') into r;
 if r<>'qa_ready' then raise exception 'Handover preparation failed: %',r; end if;
 raise notice 'PASS: approved milestones allow controlled lead handover preparation';
end $handover_prepare$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
do $handover_review$
declare r text;
begin
 select public.works_review_verified_handover(
 current_setting('test.complete.project')::uuid,
 'Independent reviewer verified synthetic complete handover package') into r;
 if r<>'client_review' then raise exception 'Independent handover QA failed: %',r; end if;
 raise notice 'PASS: independent project reviewer prepares handover for client';
end $handover_review$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000005',true);
do $handover_client$
declare r text;
begin
 select public.works_client_accept_handover(
 current_setting('test.complete.project')::uuid,
 'I acknowledge receiving and accepting this project handover and support plan') into r;
 if r<>'accepted_pending_lead' then raise exception 'Client handover failed: %',r; end if;
 raise notice 'PASS: verified client independently accepts handover';
end $handover_client$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000004',true);
do $handover_close$
declare r text;
begin
 select public.works_complete_verified_handover(
 current_setting('test.complete.project')::uuid,
 'Lead completed only independently reviewed and client accepted handover') into r;
 if r<>'completed' then raise exception 'Handover closure failed: %',r; end if;
 select public.works_complete_verified_handover(
 current_setting('test.complete.project')::uuid,
 'Repeated project close must be rejected') into r;
 if r<>'not_ready' then raise exception 'Repeated project closed: %',r; end if;
 raise notice 'PASS: accepted handover closes project once; duplicate denied';
end $handover_close$;
reset role;
do $final$
declare stage text;status text;
begin
 select p.stage,h.status into stage,status from public.works_projects p
 join public.works_handover_records h on h.project_id=p.id
 where p.id=current_setting('test.complete.project')::uuid;
 if stage<>'closed' or status<>'completed' then
  raise exception 'Completion state diverged: % / %',stage,status; end if;
 raise notice 'PASS: final handover and project closure committed atomically';
end $final$;
rollback;
