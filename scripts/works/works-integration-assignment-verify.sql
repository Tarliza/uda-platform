-- W4 independent contributor assignment tests, disposable and synthetic only.
do $grants$
begin
 if has_table_privilege('authenticated','public.works_candidate_clearances','INSERT')
 or has_table_privilege('authenticated','public.works_assignment_reviews','SELECT')
 or has_table_privilege('anon','public.works_assignment_reviews','INSERT')
 then raise exception 'Candidate clearance/approval exposed'; end if;
 if not (select bool_and(relrowsecurity) from pg_class where oid in (
 'public.works_candidate_clearances'::regclass,
 'public.works_assignment_reviews'::regclass))
 then raise exception 'W4 contributor reviews missing RLS'; end if;
 raise notice 'PASS: candidate clearances and assignment approvals are private and immutable to browser roles';
end $grants$;
begin;
update public.works_projects set stage='delivery' where code='SYN-W4-ONE';
update public.works_staff_grants set active=true
 where user_id='00000000-0000-4000-8000-000000000003' and role='reviewer';
update public.works_project_access set active=true
 where user_id='00000000-0000-4000-8000-000000000003'
 and project_id=(select id from public.works_projects where code='SYN-W4-ONE');
insert into public.works_candidate_clearances
 (project_id,candidate_id,verified_skills,verified_by,
  conflict_cleared,adult_or_supervised,eligible)
select id,'00000000-0000-4000-8000-000000000002'::uuid,
 array['web','accessibility'],
 '00000000-0000-4000-8000-000000000004'::uuid,true,true,true
from public.works_projects where code='SYN-W4-ONE';
select set_config('test.works.assign_project',
 (select id::text from public.works_projects where code='SYN-W4-ONE'),true);
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000004',true);
do $early$
declare result text;
begin
 select public.works_assign_supervised_contributor(
 current_setting('test.works.assign_project')::uuid,
 '00000000-0000-4000-8000-000000000002'::uuid,
 '00000000-0000-4000-8000-000000000004'::uuid,
 array['web'],'Lead must not assign an unreviewed contributor') into result;
 if result<>'independent_clearance_missing' then
 raise exception 'Lead assigned without reviewer: %',result; end if;
 raise notice 'PASS: lead cannot assign contributor without independent project review';
end $early$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
do $reviewer$
declare result text;
begin
 select public.works_review_assignment(
 current_setting('test.works.assign_project')::uuid,
 '00000000-0000-4000-8000-000000000002'::uuid,
 '00000000-0000-4000-8000-000000000004'::uuid,
 'Independent skills and conflict evaluation for supervised contributor') into result;
 if result<>'reviewed' then raise exception 'Reviewer failed: %',result; end if;
 raise notice 'PASS: active independent reviewer approves candidate for named project and supervisor';
end $reviewer$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000004',true);
do $lead$
declare result text;
begin
 select public.works_assign_supervised_contributor(
 current_setting('test.works.assign_project')::uuid,
 '00000000-0000-4000-8000-000000000002'::uuid,
 '00000000-0000-4000-8000-000000000004'::uuid,
 array['database-admin'],
 'Missing required qualification must prevent assignment') into result;
 if result<>'independent_clearance_missing' then
 raise exception 'Unverified skill was accepted: %',result; end if;
 select public.works_assign_supervised_contributor(
 current_setting('test.works.assign_project')::uuid,
 '00000000-0000-4000-8000-000000000002'::uuid,
 '00000000-0000-4000-8000-000000000004'::uuid,
 array['web','accessibility'],
 'Lead assigns separately verified contributor with qualified oversight') into result;
 if result<>'assigned' then raise exception 'Qualified contributor could not join: %',result; end if;
 select public.works_assign_supervised_contributor(
 current_setting('test.works.assign_project')::uuid,
 '00000000-0000-4000-8000-000000000002'::uuid,
 '00000000-0000-4000-8000-000000000004'::uuid,
 array['web'],'Duplicate assignment must not create another event') into result;
 if result<>'already_assigned' then raise exception 'Duplicate assignment accepted: %',result; end if;
 raise notice 'PASS: verified qualified contributor is assigned once, unverified skill and replay denied';
end $lead$;
reset role;
do $audit$
declare n integer;
begin
 select count(*) into n from public.works_project_events
 where project_id=current_setting('test.works.assign_project')::uuid
 and event_type in ('assignment_reviewed','contributor_assigned');
 if n<>2 then raise exception 'Expected two independent assignment events, got %',n; end if;
 raise notice 'PASS: independent assignment review and contributor activation create separate audit events';
end $audit$;
rollback;

-- An inactive reviewer cannot self-approve.
begin;
select set_config('test.works.assign_project',
 (select id::text from public.works_projects where code='SYN-W4-ONE'),true);
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
do $revoked$
declare result text;
begin
 select public.works_review_assignment(
 current_setting('test.works.assign_project')::uuid,
 '00000000-0000-4000-8000-000000000002'::uuid,
 '00000000-0000-4000-8000-000000000004'::uuid,
 'Revoked reviewer must not authorize a new member') into result;
 if result<>'unauthorized' then raise exception 'Revoked reviewer authorized: %',result; end if;
 raise notice 'PASS: inactive reviewer cannot approve assignments';
end $revoked$;
rollback;
