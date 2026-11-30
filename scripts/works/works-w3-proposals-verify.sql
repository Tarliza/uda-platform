-- Disposable database only; depends on W2 fixture and W3 review SQL.
do $check$
declare
 n integer;
begin
 if not (select bool_and(relrowsecurity) from pg_class
  where oid in ('public.works_proposals'::regclass,
    'public.works_proposal_acceptance_evidence'::regclass,
    'public.works_proposal_events'::regclass))
 then raise exception 'W3 RLS missing'; end if;
 if has_table_privilege('anon','public.works_proposals','SELECT')
   or has_table_privilege('authenticated','public.works_proposals','INSERT')
   or has_table_privilege('authenticated','public.works_proposals','UPDATE')
   or has_table_privilege('authenticated','public.works_proposal_acceptance_evidence','SELECT')
   or has_table_privilege('authenticated','public.works_proposal_events','SELECT')
 then raise exception 'W3 privilege escalation'; end if;
 raise notice 'PASS: proposal/acceptance/audit RLS and no unapproved write or evidence grants';
end $check$;

insert into public.works_proposals(enquiry_id,version,status,scope_digest,title,summary,
 scope_details,price_cents,third_party_cents,terms_version,privacy_version,
 valid_until,created_by)
select id,1,'draft',repeat('a',64),'Fictional business site',
 'A synthetic proposed website for a fictional community services organisation.',
 '{"deliverables":["Mobile home and contact"],"exclusions":["No checkout"],"dependencies":["Approved copy"],"milestones":[{"sequence":1,"label":"Preview","acceptanceCriteria":"Review the site"}],"revisionsIncluded":2,"supportDays":14}'::jsonb,
 650000,0,'draft-terms-v1','draft-notice-v1','2027-01-31',
 '00000000-0000-4000-8000-000000000004'::uuid
from public.works_enquiries limit 1;

begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $deny$
declare n integer;
begin
 select count(*) into n from public.works_proposals;
 if n <> 0 then raise exception 'Intake user read private proposal'; end if;
 raise notice 'PASS: intake operator cannot view proposals';
end $deny$;
rollback;

begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
do $deny$
declare n integer;
begin
 select count(*) into n from public.works_proposals;
 if n <> 0 then raise exception 'Unrelated user read proposal'; end if;
 raise notice 'PASS: unrelated user cannot view proposals';
end $deny$;
rollback;

begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000004',true);
do $allow$
declare n integer;
begin
 select count(*) into n from public.works_proposals;
 if n <> 1 then raise exception 'Active lead could not read proposal'; end if;
 raise notice 'PASS: active lead can see scoped proposal';
end $allow$;
rollback;

begin;
set local role anon;
do $deny$
begin
 if has_table_privilege(current_user,'public.works_proposals','SELECT')
 then raise exception 'Anonymous user can view proposal'; end if;
 raise notice 'PASS: anonymous user cannot read proposals';
end $deny$;
rollback;

do $check$
declare failed boolean := false;
begin
 begin
  insert into public.works_proposals(enquiry_id,version,status,scope_digest,title,summary,
   scope_details,price_cents,third_party_cents,terms_version,privacy_version,
   valid_until,created_by)
   select enquiry_id,version,'draft',scope_digest,title,summary,scope_details,
   price_cents,third_party_cents,terms_version,privacy_version,valid_until,created_by
    from public.works_proposals limit 1;
 exception when unique_violation then failed:=true; end;
 if not failed then raise exception 'Duplicate proposal version accepted'; end if;
 raise notice 'PASS: version uniqueness denies duplicate proposal revisions';
end $check$;

do $digest$
declare mismatch_denied boolean:=false;
begin
 begin
  insert into public.works_proposal_acceptance_evidence(
    proposal_id,scope_digest,client_evidence_ref,identity_verified_at,client_accepted_at,
    lead_approved_by,lead_approved_at,capacity_approved_at
  )
  select id,repeat('b',64),'Synthetic identity attestation',
   now(),now(),'00000000-0000-4000-8000-000000000004',now(),now()
  from public.works_proposals limit 1;
 exception when foreign_key_violation then mismatch_denied:=true; end;
 if not mismatch_denied then raise exception 'Mismatched proposal digest accepted'; end if;
 raise notice 'PASS: acceptance evidence cannot reference a mismatched proposal digest';
end $digest$;
