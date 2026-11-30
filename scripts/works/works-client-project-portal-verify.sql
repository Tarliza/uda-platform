-- Disposable PostgreSQL only — verified W4 client portal assignment and revocation.
-- Run after works_client_identity_acceptance_review.sql and its verification.
begin;
alter table auth.users add column email text;
alter table auth.users add column email_confirmed_at timestamptz;
insert into auth.users(id,email,email_confirmed_at) values
 ('00000000-0000-4000-8000-000000000005','nobody@example.invalid',now()),
 ('00000000-0000-4000-8000-000000000006','stranger@example.invalid',now());
update public.works_client_release_controls set enabled=true,
 approved_terms_version='draft-terms-v1',
 approved_terms_url='https://example.invalid/synthetic-terms'
 where operation='client_workflow';
update public.works_proposals set status='accepted',issued_at=now()
 where version=1;
update public.works_enquiries set stage='accepted'
 where id=(select enquiry_id from public.works_proposals where version=1 limit 1);
insert into public.works_proposal_acceptance_evidence(
 proposal_id,scope_digest,client_evidence_ref,identity_verified_at,
 client_accepted_at,lead_approved_by,lead_approved_at,capacity_approved_at)
select id,scope_digest,'Synthetic acceptance in disposable database only',
 now(),now(),'00000000-0000-4000-8000-000000000004',now(),now()
from public.works_proposals where version=1;
select set_config('test.client.project_id',(
 select id::text from public.works_projects where code='SYN-W4-ONE'),true);
select set_config('test.client.enquiry_id',(
 select enquiry_id::text from public.works_proposals where version=1),true);
select set_config('request.jwt.claims','{"aal":"aal2"}',true);

do $privileges$
begin
 if has_table_privilege('authenticated','public.works_project_access','INSERT')
 or has_table_privilege('authenticated','public.works_project_access','UPDATE')
 or has_table_privilege('anon','public.works_project_access','SELECT')
 then raise exception 'Browser can grant or change project access'; end if;
 raise notice 'PASS: project access membership remains unwritable from browser';
end $privileges$;

set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000004',true);
do $mfa$
declare result text;
begin
 perform set_config('request.jwt.claims','{"aal":"aal1"}',true);
 select public.works_grant_verified_client_project(
 current_setting('test.client.project_id')::uuid,
 'A single-factor lead must never activate a client project') into result;
 if result<>'mfa_required' then raise exception 'AAL1 client project grant succeeded: %',result; end if;
 perform set_config('request.jwt.claims','{"aal":"aal2"}',true);
 raise notice 'PASS: lead cannot activate client project without MFA AAL2';
end $mfa$;
do $early$
declare result text;
begin
 select public.works_grant_verified_client_project(
 current_setting('test.client.project_id')::uuid,
 'Lead cannot activate an unverified client') into result;
 if result<>'verified_client_missing' then
  raise exception 'Unverified client granted project access: %',result; end if;
 raise notice 'PASS: project lead cannot grant unverified client access';
end $early$;

select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $verify$
declare response text;
begin
 select public.works_verify_client_identity(
  current_setting('test.client.enquiry_id')::uuid,
  '00000000-0000-4000-8000-000000000005'::uuid,
  'Synthetic adult eligibility verified',
  'Intake verified a fictional adult customer with confirmed email') into response;
 if response<>'verified_pending_lead' then
  raise exception 'Intake verification failed: %',response; end if;
end $verify$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000004',true);
do $activate$
declare response text;
begin
 select public.works_authorize_client_link(
  current_setting('test.client.enquiry_id')::uuid,
  '00000000-0000-4000-8000-000000000005'::uuid,
  'Lead independently approved fictional contact access') into response;
 if response<>'authorized' then raise exception 'Lead link approval failed: %',response; end if;
 select public.works_grant_verified_client_project(
 current_setting('test.client.project_id')::uuid,
 'Lead activated strictly scoped verified client project visibility') into response;
 if response<>'granted' then raise exception 'Client project grant failed: %',response; end if;
 select public.works_grant_verified_client_project(
 current_setting('test.client.project_id')::uuid,
 'Replaying verified client project grant must not create event') into response;
 if response<>'already_granted' then raise exception 'Duplicate client project grant: %',response; end if;
 raise notice 'PASS: verified client granted exactly one lead-approved project membership';
end $activate$;

select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000005',true);
do $client$
declare project_count integer; milestone_count integer; grants integer;
begin
 select count(*) into project_count from public.works_projects;
 select count(*) into milestone_count from public.works_project_milestones;
 select count(*) into grants from public.works_project_access;
 if project_count<>1 or milestone_count<>1 or grants<>1 then
  raise exception 'Client project isolation failed projects %, milestones %, own grants %',
    project_count,milestone_count,grants; end if;
 if exists(select 1 from public.works_projects where code='SYN-W4-TWO') then
  raise exception 'Client can read unrelated project'; end if;
 if exists(select 1 from public.works_invoice_drafts) then
  raise exception 'Client can read private finance data'; end if;
 if exists(select 1 from public.works_support_tickets) then
  raise exception 'Client can read non-client support records'; end if;
 raise notice 'PASS: verified client sees only own accepted project and milestone, no staff finance or support';
end $client$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000006',true);
do $other$
declare n integer;
begin
 select count(*) into n from public.works_projects;
 if n<>0 then raise exception 'Unrelated confirmed user saw private project'; end if;
 raise notice 'PASS: unrelated confirmed user sees no client project';
end $other$;

select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $revoke$
declare response text;
begin
 select public.works_revoke_client_link(
 current_setting('test.client.enquiry_id')::uuid,
 'Synthetic revocation must deny already active client project access') into response;
 if response<>'revoked' then raise exception 'Revocation failed: %',response; end if;
end $revoke$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000005',true);
do $revoked$
declare project_count integer; milestone_count integer; grant_count integer;
begin
 select count(*) into project_count from public.works_projects;
 select count(*) into milestone_count from public.works_project_milestones;
 select count(*) into grant_count from public.works_project_access;
 if project_count<>0 or milestone_count<>0 or grant_count<>0 then
  raise exception 'Revocation leak: projects %, milestones %, grants %',
   project_count,milestone_count,grant_count; end if;
 raise notice 'PASS: revocation hides existing client membership, project and milestones immediately';
end $revoked$;
rollback;
