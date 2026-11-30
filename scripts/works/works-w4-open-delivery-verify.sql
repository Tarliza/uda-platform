-- W4 trusted delivery opening; synthetic acceptance evidence only, rollback.
begin;
update public.works_enquiries set stage='accepted';
with source as (
 select enquiry_id,scope_details from public.works_proposals
 order by version limit 1
)
insert into public.works_proposals(
 enquiry_id,version,status,scope_digest,title,summary,scope_details,
 currency,price_cents,third_party_cents,terms_version,privacy_version,
 valid_until,created_by,issued_at
)
select enquiry_id,3,'accepted',repeat('c',64),'Synthetic accepted website',
 'Fictional approved web project with fully synthetic evidence and no real clients.',
 scope_details,'ZAR',10000,0,'terms-synthetic','privacy-synthetic',
 '2027-01-31','00000000-0000-4000-8000-000000000004',now() from source;
insert into public.works_proposal_acceptance_evidence(
 proposal_id,scope_digest,client_evidence_ref,identity_verified_at,
 client_accepted_at,lead_approved_by,lead_approved_at,capacity_approved_at
)
select id,scope_digest,'Synthetic signed evidence for disposable CI only',
 now(),now(),'00000000-0000-4000-8000-000000000004',now(),now()
from public.works_proposals where version=3;

select set_config('test.w4.proposal_id',
  (select id::text from public.works_proposals where version=3),true);
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $deny$
declare r record;
begin
 select * into r from public.works_open_delivery_project(
  current_setting('test.w4.proposal_id')::uuid,
  'SYN-W4-OPEN','Unauthorized participant must not open delivery');
 if r.outcome is distinct from 'unauthorized' then
   raise exception 'W4 contributor opened delivery: %',r.outcome;
 end if;
 raise notice 'PASS: contributor cannot open W4 delivery project';
end $deny$;

select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000004',true);
do $allow$
declare r record; second_attempt record; opened_id uuid;
begin
 select * into r from public.works_open_delivery_project(
  (select id from public.works_proposals where version=3),
  'SYN-W4-OPEN','Reviewed authorized synthetic signed acceptance');
 if r.outcome is distinct from 'opened' or r.project_id is null then
   raise exception 'W4 qualified lead could not open delivery: %',r.outcome;
 end if;
 opened_id:=r.project_id;
 select * into second_attempt from public.works_open_delivery_project(
  (select id from public.works_proposals where version=3),
  'SYN-W4-OPEN','Second attempt should not create duplicate project');
 if second_attempt.outcome is distinct from 'already_open' then
   raise exception 'W4 duplicate project created'; end if;
 if not exists (
  select 1 from public.works_project_access where project_id=opened_id and
    user_id='00000000-0000-4000-8000-000000000004'
    and project_role='lead' and active
 ) then raise exception 'W4 lead membership missing'; end if;
 raise notice 'PASS: W4 accepted proposal opens one lead-owned project without replay';
end $allow$;
reset role;
do $audit$
declare n integer;
begin
 select count(*) into n from public.works_project_events
 where event_type='delivery_opened' and
 actor_id='00000000-0000-4000-8000-000000000004';
 if n<>1 then raise exception 'W4 project open audit count was %',n; end if;
 raise notice 'PASS: W4 delivery open appends one attributed audit event';
end $audit$;
rollback;

begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000004',true);
do $reject$
declare r record;
begin
 select * into r from public.works_open_delivery_project(
  (select id from public.works_proposals where version=1),
  'SYN-W4-DENY','Draft proposal cannot authorize delivery');
 if r.outcome is distinct from 'acceptance_missing' then
   raise exception 'Unaccepted W3 proposal opened W4 delivery: %',r.outcome;
 end if;
 raise notice 'PASS: draft/unaccepted W3 proposal cannot open delivery';
end $reject$;
rollback;
