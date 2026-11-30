-- Synthetic W4 isolation; no hosted data or credentials.
do $security$
begin
 if not (select bool_and(c.relrowsecurity) from pg_class c
    where c.oid in (
      'public.works_projects'::regclass,'public.works_project_access'::regclass,
      'public.works_project_milestones'::regclass,'public.works_project_events'::regclass
    )) then raise exception 'W4 tables missing RLS'; end if;
 if has_table_privilege('anon','public.works_projects','SELECT') or
    has_table_privilege('authenticated','public.works_project_access','INSERT') or
    has_table_privilege('authenticated','public.works_project_access','UPDATE') or
    has_table_privilege('authenticated','public.works_project_milestones','UPDATE') or
    has_table_privilege('authenticated','public.works_project_events','SELECT')
 then raise exception 'W4 privilege grant too broad'; end if;
 raise notice 'PASS: W4 four-table RLS, anonymous denial and no browser writes/audit reads';
end $security$;

-- Fixture: two projects under two proposal versions, two separate memberships.
with base as (
 select p.id as proposal_id,p.enquiry_id from public.works_proposals p order by p.version limit 1
), next_proposal as (
 insert into public.works_proposals(
  enquiry_id,version,scope_digest,title,summary,scope_details,currency,
  price_cents,third_party_cents,terms_version,privacy_version,valid_until,created_by
 )
 select b.enquiry_id,2,repeat('b',64),'Second fictional website',
  'Synthetic separate project to test strict cross-project isolation.',
  '{"deliverables":["Responsive page"],"exclusions":["No payments"],"dependencies":["Copy provided"],"milestones":[{"sequence":1,"label":"Preview","acceptanceCriteria":"Review accessible preview"}],"revisionsIncluded":1,"supportDays":5}'::jsonb,
  'ZAR',10000,0,'test-terms','test-privacy','2027-01-31',
  '00000000-0000-4000-8000-000000000004'::uuid from base b returning id
)
insert into public.works_projects(proposal_id,code,title)
select proposal_id,'SYN-W4-ONE','Synthetic client delivery alpha' from base
union all
select id,'SYN-W4-TWO','Synthetic client delivery beta' from next_proposal;
insert into public.works_project_access(project_id,user_id,project_role,active)
select id,'00000000-0000-4000-8000-000000000001'::uuid,'contributor',true
 from public.works_projects where code='SYN-W4-ONE'
union all select id,'00000000-0000-4000-8000-000000000002'::uuid,'contributor',true
 from public.works_projects where code='SYN-W4-TWO'
union all select id,'00000000-0000-4000-8000-000000000003'::uuid,'reviewer',false
 from public.works_projects where code='SYN-W4-ONE';
insert into public.works_project_milestones(project_id,ordinal,title,acceptance_criteria)
select id,1,'Synthetic accessibility milestone','Keyboard and mobile checks are completed'
 from public.works_projects;

begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $isolation$
declare n integer; m integer; a integer;
begin
 select count(*) into n from public.works_projects;
 select count(*) into m from public.works_project_milestones;
 select count(*) into a from public.works_project_access;
 if n<>1 or m<>1 or a<>1 then
   raise exception 'User one cross-project leak: projects %, milestones %, grants %',n,m,a;
 end if;
 raise notice 'PASS: contributor A sees exactly own project, milestone and own grant';
end $isolation$;
rollback;

begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
do $isolation$
declare n integer; m integer;
begin
 select count(*) into n from public.works_projects;
 select count(*) into m from public.works_project_milestones;
 if n<>1 or m<>1 then
   raise exception 'User two project leakage: projects %, milestones %',n,m;
 end if;
 raise notice 'PASS: contributor B sees only unrelated project B and its milestone';
end $isolation$;
rollback;

begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
do $revoked$
declare n integer;
begin
 select count(*) into n from public.works_projects;
 if n<>0 then raise exception 'Revoked participant can read a project'; end if;
 select count(*) into n from public.works_project_milestones;
 if n<>0 then raise exception 'Revoked participant can read milestone'; end if;
 raise notice 'PASS: inactive/revoked participant cannot read project or milestone';
end $revoked$;
rollback;

begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000004',true);
do $unassigned$
declare n integer;
begin
 select count(*) into n from public.works_projects;
 if n<>0 then raise exception 'Unassigned staff read delivery project'; end if;
 raise notice 'PASS: staff role alone never grants project membership';
end $unassigned$;
rollback;

begin;
set local role anon;
do $anonymous$
begin
 if has_table_privilege(current_user,'public.works_project_milestones','SELECT')
 then raise exception 'Anonymous can access milestones'; end if;
 raise notice 'PASS: anonymous is denied all project milestone reads';
end $anonymous$;
rollback;

do $client$
declare prohibited boolean:=false;
begin
 begin
   insert into public.works_project_access(project_id,user_id,project_role,active)
   select id,'00000000-0000-4000-8000-000000000004','client',true
   from public.works_projects where code='SYN-W4-TWO';
 exception when check_violation then prohibited:=true; end;
 if not prohibited then raise exception 'Client portal self-activation was allowed'; end if;
 raise notice 'PASS: active client grants cannot be created before verified invitation workflow';
end $client$;
