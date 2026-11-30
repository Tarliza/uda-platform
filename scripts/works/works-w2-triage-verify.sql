-- Transactional triage acceptance in disposable PostgreSQL only.
-- Uses the synthetic user created by scripts/learning/db-test-fixture.sql.
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $review$
declare
  target_id uuid;
  changed boolean;
begin
  select id into target_id from public.works_enquiries
    where stage = 'enquiry' limit 1;
  if target_id is null then raise exception 'Synthetic queue missing'; end if;
  select public.works_review_enquiry(target_id,'Reviewed initial request for discovery')
    into changed;
  if changed is distinct from true then
    raise exception 'Authorized intake member could not triage'; end if;
  select public.works_review_enquiry(target_id,'Another identical triage attempt')
    into changed;
  if changed is distinct from false then
    raise exception 'Duplicate triage unexpectedly succeeded'; end if;
  raise notice 'PASS: authorized intake triage changed state once';
end $review$;
set local role postgres;
do $events$
declare
  count_stage integer;
  count_events integer;
begin
  select count(*) into count_stage from public.works_enquiries where stage = 'discovery';
  select count(*) into count_events from public.works_enquiry_events
    where action = 'enquiry_triaged'
      and actor_id = '00000000-0000-4000-8000-000000000001';
  if count_stage <> 1 or count_events <> 1 then
    raise exception 'Stage and audit event did not change atomically'; end if;
  raise notice 'PASS: one durable event attributed to the active operator';
end $events$;
rollback;

begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
do $reject$
declare changed boolean;
begin
  select public.works_review_enquiry('00000000-0000-4000-8000-000000000001',
    'Unauthorized user should be blocked') into changed;
  if changed is distinct from false then raise exception 'Unrelated user triaged'; end if;
  raise notice 'PASS: unrelated user cannot triage';
end $reject$;
rollback;

begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
do $reject$
declare changed boolean;
begin
  select public.works_review_enquiry('00000000-0000-4000-8000-000000000001',
    'Inactive reviewer should be blocked') into changed;
  if changed is distinct from false then raise exception 'Inactive reviewer triaged'; end if;
  raise notice 'PASS: inactive reviewer cannot triage';
end $reject$;
rollback;
