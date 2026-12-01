-- Disposable service-role-only atomic intake verification. No real clients.
begin;
set local role service_role;
do $verify$
declare
  r record;
  initial_id uuid;
  fp text := repeat('a',64);
  digest text := repeat('b',64);
  key1 uuid := '11111111-1111-4111-8111-111111111111';
  key2 uuid := '22222222-2222-4222-8222-222222222222';
  key3 uuid := '33333333-3333-4333-8333-333333333333';
  key4 uuid := '44444444-4444-4444-8444-444444444444';
begin
  select * into r from public.works_accept_enquiry(key1,fp,digest,
    'business_site','A fictional website for local public classes and helpful resources.',
    'Home, Classes, Contact',null,'undecided','Fictional Client','nobody@example.invalid','synthetic-v1');
  if r.outcome <> 'accepted' or r.enquiry_id is null then
    raise exception 'First request was rejected'; end if;
  initial_id := r.enquiry_id;
  select * into r from public.works_accept_enquiry(key1,fp,digest,
    'business_site','A fictional website for local public classes and helpful resources.',
    'Home, Classes, Contact',null,'undecided','Fictional Client','nobody@example.invalid','synthetic-v1');
  if r.outcome <> 'accepted' or r.enquiry_id <> initial_id then
    raise exception 'Idempotent retry created another enquiry'; end if;
  select * into r from public.works_accept_enquiry(key1,fp,repeat('c',64),
    'business_site','A fictional website for local public classes and helpful resources.',
    'Home, Classes, Contact',null,'undecided','Fictional Client','nobody@example.invalid','synthetic-v1');
  if r.outcome <> 'conflict' then raise exception 'Conflicting retry accepted'; end if;
  select * into r from public.works_accept_enquiry(key2,fp,digest,
    'business_site','A fictional website for local public classes and helpful resources.',
    'Home, Classes, Contact',null,null,'Fictional Client','nobody@example.invalid','synthetic-v1');
  if r.outcome <> 'accepted' then raise exception 'Second request rejected'; end if;
  select * into r from public.works_accept_enquiry(key3,fp,digest,
    'business_site','A fictional website for local public classes and helpful resources.',
    'Home, Classes, Contact',null,null,'Fictional Client','nobody@example.invalid','synthetic-v1');
  if r.outcome <> 'accepted' then raise exception 'Third request rejected'; end if;
  select * into r from public.works_accept_enquiry(key4,fp,digest,
    'business_site','A fictional website for local public classes and helpful resources.',
    'Home, Classes, Contact',null,null,'Fictional Client','nobody@example.invalid','synthetic-v1');
  if r.outcome <> 'rate_limited' then raise exception 'Fourth request bypassed limiter'; end if;
  raise notice 'PASS: service-role atomic intake, replay, conflict and rate limit';
end $verify$;
rollback;

do $check$
declare n int;
begin
  select count(*) into n from public.works_enquiries;
  if n <> 1 then raise exception 'Rollback did not preserve existing synthetic fixtures'; end if;
  select count(*) into n from public.works_intake_limits;
  if n <> 0 then raise exception 'Test write was not rolled back'; end if;
  raise notice 'PASS: test transaction left no intake state behind';
end $check$;
