-- Disposable-only synthetic client identity and quote acceptance.
-- Run after all 27 existing SQL fixtures and works_client_identity_acceptance_review.sql.
-- Test-only Supabase JWT helper; never install on hosted Auth.
create or replace function auth.jwt() returns jsonb language sql stable as $jwt_fixture$
 select coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb,'{}'::jsonb)
$jwt_fixture$;
grant execute on function auth.jwt() to authenticated;
begin;
alter table auth.users add column email text;
alter table auth.users add column email_confirmed_at timestamptz;
insert into auth.users(id,email,email_confirmed_at) values
 ('00000000-0000-4000-8000-000000000005','nobody@example.invalid',null),
 ('00000000-0000-4000-8000-000000000006','stranger@example.invalid',now());
update public.works_staff_grants set active=true
 where user_id='00000000-0000-4000-8000-000000000003' and role='reviewer';
update public.works_enquiries set stage='feasibility'
 where id=(select enquiry_id from public.works_proposals where version=1 limit 1);
-- Database release remains explicitly OFF even if the browser sends an API call.
do $off$
declare release_enabled boolean;
begin
 select controls.enabled into release_enabled
 from public.works_client_release_controls as controls
 where controls.operation='client_workflow';
 if release_enabled is distinct from false then raise exception 'Release control unexpectedly enabled'; end if;
 if has_table_privilege('authenticated','public.works_client_release_controls','UPDATE')
 then raise exception 'Client users can toggle database release controls'; end if;
 raise notice 'PASS: DB-side client release control defaults OFF and denies browser changes';
end $off$;
update public.works_client_release_controls set enabled=true,
 approved_terms_version='draft-terms-v1',
 approved_terms_url='https://example.invalid/synthetic-terms'
 where operation='client_workflow';
select set_config('request.jwt.claims','{"aal":"aal2"}',true);
select set_config('test.client.proposal_id',(
 select id::text from public.works_proposals where version=1 limit 1),true);
select set_config('test.client.enquiry_id',(
 select enquiry_id::text from public.works_proposals where version=1 limit 1),true);
select set_config('test.client.digest',(
 select scope_digest from public.works_proposals where version=1 limit 1),true);

set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $mfa$
declare result text;
begin
 perform set_config('request.jwt.claims','{"aal":"aal1"}',true);
 select public.works_verify_client_identity(
 current_setting('test.client.enquiry_id')::uuid,
 '00000000-0000-4000-8000-000000000005'::uuid,
 'Synthetic reviewed adult status',
 'Single factor staff session must be rejected') into result;
 if result<>'mfa_required' then
  raise exception 'AAL1 staff session bypassed MFA: %',result; end if;
 perform set_config('request.jwt.claims','{"aal":"aal2"}',true);
 raise notice 'PASS: non-MFA staff session cannot verify client identity';
end $mfa$;
do $intake$
declare response text;
begin
 select public.works_verify_client_identity(
 current_setting('test.client.enquiry_id')::uuid,
 '00000000-0000-4000-8000-000000000006'::uuid,
 'Synthetic reviewed adult status',
 'Unrelated client must be denied') into response;
 if response<>'unverified_contact' then raise exception 'Wrong contact passed: %',response; end if;
 select public.works_verify_client_identity(
 current_setting('test.client.enquiry_id')::uuid,
 '00000000-0000-4000-8000-000000000005'::uuid,
 'Synthetic reviewed adult status',
 'Unconfirmed email must not become verified client') into response;
 if response<>'unverified_contact' then raise exception 'Unconfirmed client passed: %',response; end if;
 raise notice 'PASS: unrelated and unconfirmed email accounts cannot be linked';
end $intake$;
reset role;
update auth.users set email_confirmed_at=now()
 where id='00000000-0000-4000-8000-000000000005';
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $verify$
declare response text;
begin
 select public.works_verify_client_identity(
 current_setting('test.client.enquiry_id')::uuid,
 '00000000-0000-4000-8000-000000000005'::uuid,
 'Synthetic reviewed adult status',
 'Intake operator confirmed contact email against Auth record') into response;
 if response<>'verified_pending_lead' then raise exception 'Verified link failed: %',response; end if;
 raise notice 'PASS: active intake operator may verify matching confirmed Auth identity only';
end $verify$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000005',true);
do $pending$
declare n integer;
begin
 select count(*) into n from public.works_read_client_quote(
 current_setting('test.client.proposal_id')::uuid);
 if n<>0 then raise exception 'Pending client accessed quote'; end if;
 raise notice 'PASS: pending client authorization cannot access quotation';
end $pending$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000004',true);
do $authorize$
declare response text;
begin
 select public.works_authorize_client_link(
 current_setting('test.client.enquiry_id')::uuid,
 '00000000-0000-4000-8000-000000000005'::uuid,
 'Independent lead approved a verified synthetic customer') into response;
 if response<>'authorized' then raise exception 'Lead authorization failed: %',response; end if;
 raise notice 'PASS: distinct lead authorizes verified client after intake review';
end $authorize$;

-- Independently review and issue the specific draft before client visibility.
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
do $review_quote$
declare response text;
begin
 select public.works_review_proposal_for_issue(
 current_setting('test.client.proposal_id')::uuid,current_setting('test.client.digest'),
 'Independent reviewer inspected synthetic proposal for controlled issue') into response;
 if response<>'reviewed' then raise exception 'Quote issue review failed: %',response; end if;
end $review_quote$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000004',true);
do $issue$
declare response text;
begin
 select public.works_issue_reviewed_proposal(
 current_setting('test.client.proposal_id')::uuid,current_setting('test.client.digest'),
 'Authorized lead issued the exact reviewer-approved synthetic quote') into response;
 if response<>'issued' then raise exception 'Issue failed: %',response; end if;
end $issue$;
savepoint verify_revocation_during_issuance;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $revoke_issued$
declare response text;
begin
 select public.works_revoke_client_link(
  current_setting('test.client.enquiry_id')::uuid,
  'Synthetic revocation must disable access to an issued quotation') into response;
 if response<>'revoked' then raise exception 'Issued quote access revoke failed: %',response; end if;
end $revoke_issued$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000005',true);
do $revoked_issued$
declare n integer;
begin
 select count(*) into n from public.works_read_client_quote(
  current_setting('test.client.proposal_id')::uuid);
 if n<>0 then raise exception 'Revoked client retained issued quote visibility'; end if;
 raise notice 'PASS: revocation immediately hides an otherwise issued quotation';
end $revoked_issued$;
rollback to savepoint verify_revocation_during_issuance;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000006',true);
do $wrong_client$
declare n integer;
begin
 select count(*) into n from public.works_read_client_quote(
 current_setting('test.client.proposal_id')::uuid);
 if n<>0 then raise exception 'Unrelated user read issued quote'; end if;
 raise notice 'PASS: issued quote is invisible to unrelated authenticated user';
end $wrong_client$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000005',true);
do $client$
declare n integer; response text;
begin
 select count(*) into n from public.works_read_client_quote(
 current_setting('test.client.proposal_id')::uuid);
 if n<>1 then raise exception 'Verified client cannot read exact issued quote'; end if;
 select public.works_acknowledge_client_quote(
 current_setting('test.client.proposal_id')::uuid,
 repeat('b',64),'draft-terms-v1',
 'I agree to the clearly displayed scope, price, and contract terms') into response;
 if response<>'quote_not_authorized' then
   raise exception 'Modified digest was acknowledged: %',response; end if;
 select public.works_acknowledge_client_quote(
 current_setting('test.client.proposal_id')::uuid,
 current_setting('test.client.digest'),'draft-terms-v1',
 'I agree to the displayed quotation scope, cost and terms version') into response;
 if response<>'acknowledged_pending_approval' then
   raise exception 'Verified client acknowledgment failed: %',response; end if;
 if exists(select 1 from public.works_proposals
    where id=current_setting('test.client.proposal_id')::uuid and status='accepted')
 then raise exception 'Client acknowledgment alone accepted binding proposal'; end if;
 raise notice 'PASS: only verified client reads quote and acknowledges exact digest; no automatic acceptance';
end $client$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000004',true);
do $unapproved$
declare response text;
begin
 select public.works_finalize_client_quote(
 current_setting('test.client.proposal_id')::uuid,current_setting('test.client.digest'),
 'Lead must not bypass independent capacity review') into response;
 if response<>'independent_capacity_missing' then
    raise exception 'Capacity gate bypassed: %',response; end if;
 raise notice 'PASS: lead cannot finalize without independent capacity approval';
end $unapproved$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
do $capacity$
declare response text;
begin
 select public.works_review_client_capacity(
 current_setting('test.client.proposal_id')::uuid,current_setting('test.client.digest'),
 'Independent reviewer confirmed fictional delivery capacity') into response;
 if response<>'reviewed' then raise exception 'Capacity failed: %',response; end if;
end $capacity$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000004',true);
do $accept$
declare response text;
begin
 select public.works_finalize_client_quote(
 current_setting('test.client.proposal_id')::uuid,current_setting('test.client.digest'),
 'Lead separately approved acknowledged quote after capacity review') into response;
 if response<>'accepted' then raise exception 'Final acceptance failed: %',response; end if;
 select public.works_finalize_client_quote(
 current_setting('test.client.proposal_id')::uuid,current_setting('test.client.digest'),
 'Duplicate finalization must fail closed') into response;
 if response<>'stale_or_ineligible' then raise exception 'Duplicate acceptance passed: %',response; end if;
 raise notice 'PASS: final acceptance requires client acknowledgment, capacity reviewer and lead; replay denied';
end $accept$;
reset role;
do $proof$
declare proposal_status text; enquiry_stage text; n integer;
begin
 select status into proposal_status from public.works_proposals
  where id=current_setting('test.client.proposal_id')::uuid;
 select stage into enquiry_stage from public.works_enquiries
  where id=current_setting('test.client.enquiry_id')::uuid;
 select count(*) into n from public.works_proposal_acceptance_evidence
  where proposal_id=current_setting('test.client.proposal_id')::uuid;
 if proposal_status<>'accepted' or enquiry_stage<>'accepted' or n<>1
 then raise exception 'Non-atomic acceptance state: % / % / %',proposal_status,enquiry_stage,n; end if;
 raise notice 'PASS: accepted proposal, accepted enquiry and acceptance evidence are atomic';
end $proof$;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $revoke$
declare response text;
begin
 select public.works_revoke_client_link(
 current_setting('test.client.enquiry_id')::uuid,
 'Intake officer revoked synthetic quote access after finalization') into response;
 if response<>'revoked' then raise exception 'Revoke failed: %',response; end if;
end $revoke$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000005',true);
do $post_revocation$
declare n integer;
begin
 select count(*) into n from public.works_read_client_quote(
 current_setting('test.client.proposal_id')::uuid);
 if n<>0 then raise exception 'Revoked client retained quotation visibility'; end if;
 raise notice 'PASS: revoked client immediately loses gated quotation visibility';
end $post_revocation$;
rollback;

-- No client ever receives raw acceptance/identity table direct reads.
do $private$
begin
 if has_table_privilege('authenticated','public.works_client_identity_links','SELECT')
 or has_table_privilege('authenticated','public.works_client_quote_acknowledgements','INSERT')
 or has_table_privilege('anon','public.works_client_capacity_reviews','SELECT')
 then raise exception 'Client evidence was publicly exposed'; end if;
 raise notice 'PASS: authenticated and anonymous roles cannot bypass private client evidence tables';
end $private$;
