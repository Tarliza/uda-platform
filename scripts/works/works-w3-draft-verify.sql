-- Disposable-only, synthetic W3 quote draft creation and stale revision checks.
begin;
update public.works_enquiries set stage='feasibility';
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000004',true);
do $draft$
declare
  target_id uuid;
  item record;
  duplicate record;
  scope jsonb := '{"deliverables":["Accessible home and contact"],"exclusions":["No payments"],"dependencies":["Approved text"],"milestones":[{"sequence":1,"label":"Draft review","acceptanceCriteria":"Review pages and accessibility"}],"revisionsIncluded":2,"supportDays":14}'::jsonb;
begin
  select id into target_id from public.works_enquiries limit 1;
  select * into item from public.works_create_proposal_draft(
    target_id,1,'Synthetic community website',
    'A fictional responsive business website with approved content and a contact section.',
    scope,650000,0,'terms-draft-2','privacy-draft-2',current_date+30
  );
  if item.outcome <> 'draft_created' or item.proposal_version <> 2
     or item.proposal_id is null then
    raise exception 'Lead draft creation failed: %',item.outcome; end if;
  select * into duplicate from public.works_create_proposal_draft(
    target_id,1,'Synthetic community website',
    'A fictional responsive business website with approved content and a contact section.',
    scope,650000,0,'terms-draft-2','privacy-draft-2',current_date+30
  );
  if duplicate.outcome <> 'stale_version' then
    raise exception 'Stale version was accepted'; end if;
  raise notice 'PASS: active lead may create exact next draft and stale versions are denied';
end $draft$;
reset role;
do $audit$
declare n integer;
begin
 select count(*) into n from public.works_proposal_events
  where action='draft_created'
  and actor_id='00000000-0000-4000-8000-000000000004';
 if n<>1 then raise exception 'Missing or duplicated proposal creation audit'; end if;
 raise notice 'PASS: draft creation appends one attributed audit event';
end $audit$;
rollback;

begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $deny$
declare
  item record;
  target_id uuid:='00000000-0000-4000-8000-000000000001';
begin
 select * into item from public.works_create_proposal_draft(
    target_id,0,'Unauthorized web quote',
    'This synthetic client request must not be drafted by intake staff without lead rights.',
    '{"deliverables":["Home page"],"exclusions":["No store"],"dependencies":["Content"],"milestones":[{"sequence":1,"label":"Review","acceptanceCriteria":"Accessible page"}],"revisionsIncluded":1,"supportDays":7}'::jsonb,
    10000,0,'terms-v1','privacy-v1',current_date+30
 );
 if item.outcome <> 'unauthorized' then
   raise exception 'Non-lead was able to draft: %', item.outcome; end if;
 raise notice 'PASS: intake staff cannot create draft proposals';
end $deny$;
rollback;
