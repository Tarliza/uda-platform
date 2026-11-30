-- W5 default-off support intake must be independently authorized in database.
-- Run after works-w5-isolation-verify.sql; all writes roll back.
begin;
select set_config('test.w5.project_a',(
 select id::text from public.works_projects where code='SYN-W4-ONE'),true);
select set_config('test.w5.project_b',(
 select id::text from public.works_projects where code='SYN-W4-TWO'),true);
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $support$
declare created record; repeated record; conflicted record; wrong_project record;
begin
 select * into created from public.works_create_support_ticket(
  current_setting('test.w5.project_a')::uuid,
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid,
  'bug','normal','Synthetic UI support request',
  'A fictional mobile navigation issue during supervised testing.');
 if created.outcome<>'created' or created.ticket_id is null then
  raise exception 'Authorized support record was not created: %',created.outcome; end if;
 select * into repeated from public.works_create_support_ticket(
  current_setting('test.w5.project_a')::uuid,
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid,
  'bug','normal','Synthetic UI support request',
  'A fictional mobile navigation issue during supervised testing.');
 if repeated.outcome<>'existing' or repeated.ticket_id<>created.ticket_id then
  raise exception 'Support idempotency retry produced another ticket'; end if;
 select * into conflicted from public.works_create_support_ticket(
  current_setting('test.w5.project_a')::uuid,
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid,
  'bug','urgent','Modified synthetic request',
  'An edited fictional bug cannot reuse the same request identifier.');
 if conflicted.outcome<>'idempotency_conflict' then
  raise exception 'Edited support replay accepted: %',conflicted.outcome; end if;
 select * into wrong_project from public.works_create_support_ticket(
  current_setting('test.w5.project_b')::uuid,
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'::uuid,
  'bug','normal','Cross-project forbidden request',
  'A project A contributor must not submit tickets for project B.');
 if wrong_project.outcome<>'unauthorized' then
  raise exception 'Cross-project support creation was allowed: %',wrong_project.outcome; end if;
 raise notice 'PASS: authorized support create, idempotent retry, changed-payload rejection and project isolation';
end $support$;
reset role;
do $audit$
declare n integer;
begin
 select count(*) into n from public.works_w5_events
  where event_type='support_opened' and
  actor_id='00000000-0000-4000-8000-000000000001';
 if n<>1 then raise exception 'Support audit should contain exactly one event, got %',n; end if;
 raise notice 'PASS: exactly one attributed event for a new support request';
end $audit$;
rollback;

begin;
select set_config('test.w5.revoked_project',(
 select id::text from public.works_projects where code='SYN-W4-ONE'),true);
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
do $revoked$
declare result record;
begin
 select * into result from public.works_create_support_ticket(
  current_setting('test.w5.revoked_project')::uuid,
  'cccccccc-cccc-4ccc-8ccc-cccccccccccc'::uuid,
  'question','normal','Synthetic revoked support request',
  'Revoked or inactive project membership cannot create tickets.');
 if result.outcome is distinct from 'unauthorized' then
  raise exception 'Revoked member created a support ticket: %',result.outcome; end if;
 raise notice 'PASS: revoked member cannot create a support ticket';
end $revoked$;
rollback;
