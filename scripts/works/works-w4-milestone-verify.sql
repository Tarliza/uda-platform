-- Synthetic milestone progression on a disposable database. All writes roll back.
begin;
update public.works_projects set stage='delivery' where code='SYN-W4-ONE';
insert into public.works_project_access(project_id,user_id,project_role,active)
 select id,'00000000-0000-4000-8000-000000000004'::uuid,'lead',true
 from public.works_projects where code='SYN-W4-ONE';
update public.works_project_access set active=true
 where user_id='00000000-0000-4000-8000-000000000003'
   and project_id=(select id from public.works_projects where code='SYN-W4-ONE');
select set_config('test.w4.milestone_id',(
 select m.id::text from public.works_project_milestones m
 join public.works_projects p on p.id=m.project_id
 where p.code='SYN-W4-ONE' limit 1
),true);
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
do $wrong$
declare verdict text;
begin
 select public.works_advance_milestone(
  current_setting('test.w4.milestone_id')::uuid,'planned','in_progress',
  'Unrelated user must not change milestones',null) into verdict;
 if verdict is distinct from 'unauthorized' then
  raise exception 'Unrelated contributor changed milestone: %',verdict; end if;
 raise notice 'PASS: unrelated contributor cannot update another project milestone';
end $wrong$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000004',true);
do $lead$
declare verdict text;
begin
 select public.works_advance_milestone(
  current_setting('test.w4.milestone_id')::uuid,'planned','in_progress',
  'Qualified lead authorized delivery to begin',null) into verdict;
 if verdict is distinct from 'transition_recorded' then raise exception 'Lead failed: %',verdict; end if;
 raise notice 'PASS: active lead begins planned milestone';
end $lead$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $contributor$
declare verdict text;
begin
 select public.works_advance_milestone(
  current_setting('test.w4.milestone_id')::uuid,'in_progress','internal_review',
  'Contributor submitted completed milestone for independent review',null) into verdict;
 if verdict is distinct from 'transition_recorded' then
  raise exception 'Contributor failed: %',verdict; end if;
 raise notice 'PASS: contributor requests independent internal review';
end $contributor$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
do $reviewer$
declare verdict text;
begin
 select public.works_advance_milestone(
  current_setting('test.w4.milestone_id')::uuid,'internal_review','client_review',
  'Reviewer checked milestone against acceptance criteria',
  'Synthetic audit evidence: mobile and keyboard checks verified') into verdict;
 if verdict is distinct from 'transition_recorded' then
  raise exception 'Independent reviewer failed: %',verdict; end if;
 select public.works_advance_milestone(
  current_setting('test.w4.milestone_id')::uuid,'internal_review','client_review',
  'Duplicate transition should not be allowed',
  'Synthetic audit evidence: mobile and keyboard checks verified') into verdict;
 if verdict is distinct from 'stale_status' then
  raise exception 'Duplicate reviewer action did not fail stale: %',verdict; end if;
 raise notice 'PASS: reviewer advances to client review only with evidence; replay is denied';
end $reviewer$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000004',true);
do $block$
declare verdict text;
begin
 select public.works_advance_milestone(
  current_setting('test.w4.milestone_id')::uuid,'client_review','approved',
  'Client signoff remains unavailable',null) into verdict;
 if verdict is distinct from 'client_signoff_not_implemented' then
  raise exception 'Client signoff was bypassed: %',verdict; end if;
 raise notice 'PASS: milestone approval cannot bypass missing verified client signoff';
end $block$;
reset role;
do $audit$
declare n integer;
begin
 select count(*) into n from public.works_project_events
 where event_type like 'milestone_%';
 if n<>3 then raise exception 'Expected 3 successful audited milestones, got %',n; end if;
 raise notice 'PASS: each successful milestone transition emitted an attributed audit event';
end $audit$;
rollback;
