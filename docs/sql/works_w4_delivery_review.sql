-- REVIEW ONLY — W4, disposable PostgreSQL after W2 and W3 review schemas.
-- NEVER run against hosted Supabase without an approved migration and real Auth tests.
begin;
create table public.works_projects (
 id uuid primary key default gen_random_uuid(),
 proposal_id uuid not null unique references public.works_proposals(id),
 code text not null unique check(length(code) between 5 and 40),
 title text not null check(length(title) between 5 and 160),
 stage text not null default 'planning' check(stage in
   ('planning','delivery','client_review','handover','closed','cancelled')),
 created_at timestamptz not null default now()
);
create table public.works_project_access (
 project_id uuid not null references public.works_projects(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 project_role text not null check(project_role in ('lead','contributor','reviewer','client')),
 active boolean not null default false,
 granted_at timestamptz not null default now(),
 primary key(project_id,user_id),
 check (project_role <> 'client' or active = false)
);
-- Clients must be activated through a separately reviewed grant procedure;
-- this schema refuses direct active client insert, even by privileged callers.
create table public.works_project_milestones (
 id uuid primary key default gen_random_uuid(),
 project_id uuid not null references public.works_projects(id) on delete cascade,
 ordinal integer not null check(ordinal between 1 and 100),
 title text not null check(length(title) between 5 and 160),
 acceptance_criteria text not null check(length(acceptance_criteria) between 12 and 1000),
 status text not null default 'planned' check(status in
  ('planned','in_progress','internal_review','client_review','approved','blocked')),
 due_on date,
 updated_at timestamptz not null default now(),
 unique(project_id,ordinal)
);
create table public.works_project_events (
 id bigint generated always as identity primary key,
 project_id uuid not null references public.works_projects(id),
 actor_id uuid references auth.users(id),
 event_type text not null,
 reason text not null check(length(reason) between 12 and 500),
 event_at timestamptz not null default now()
);
alter table public.works_projects enable row level security;
alter table public.works_project_access enable row level security;
alter table public.works_project_milestones enable row level security;
alter table public.works_project_events enable row level security;
revoke all on public.works_projects from public,anon,authenticated;
revoke all on public.works_project_access from public,anon,authenticated;
revoke all on public.works_project_milestones from public,anon,authenticated;
revoke all on public.works_project_events from public,anon,authenticated;
revoke all on sequence public.works_project_events_id_seq from public,anon,authenticated;
-- Narrow read surfaces. Browser sessions have no write permissions.
grant select(project_id,user_id,project_role,active) on public.works_project_access to authenticated;
grant select(id,proposal_id,code,title,stage,created_at) on public.works_projects to authenticated;
grant select(id,project_id,ordinal,title,acceptance_criteria,status,due_on,updated_at)
 on public.works_project_milestones to authenticated;
create policy w4_own_active_membership on public.works_project_access
 for select to authenticated
 using(user_id=(select auth.uid()) and active is true);
create policy w4_project_participant_read on public.works_projects
 for select to authenticated using(exists (
  select 1 from public.works_project_access a where a.project_id=id
    and a.user_id=(select auth.uid()) and a.active is true
 ));
create policy w4_milestone_participant_read on public.works_project_milestones
 for select to authenticated using(exists (
  select 1 from public.works_project_access a where a.project_id=public.works_project_milestones.project_id
    and a.user_id=(select auth.uid()) and a.active is true
 ));
-- NO grants to audit events, no direct inserts/updates/deletes,
-- no customer onboarding and no private file storage.

-- Delivery cannot be opened by an arbitrary browser insert. Active leads
-- must present an accepted W3 proposal with matching verified acceptance
-- evidence, and the W2 enquiry must already be in accepted state.
create function public.works_open_delivery_project(
 p_proposal uuid, p_code text, p_reason text
) returns table(project_id uuid, outcome text)
language plpgsql security definer set search_path = ''
as $open$
declare
 caller uuid;
 created_id uuid;
begin
 caller := auth.uid();
 if caller is null or p_proposal is null or p_code is null or
    p_code !~ '^[A-Z0-9-]{5,40}$' or p_reason is null or
    length(pg_catalog.btrim(p_reason)) not between 12 and 500 then
   return query select null::uuid,'invalid'::text;
   return;
 end if;
 if not exists (
  select 1 from public.works_staff_grants g
  where g.user_id=caller and g.active is true and g.role='lead'
 ) then
   return query select null::uuid,'unauthorized'::text;
   return;
 end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_proposal::text,21));
 if not exists (
  select 1 from public.works_proposals p
   join public.works_enquiries e on e.id=p.enquiry_id
   join public.works_proposal_acceptance_evidence evidence
     on evidence.proposal_id=p.id and evidence.scope_digest=p.scope_digest
  where p.id=p_proposal and p.status='accepted'
    and p.issued_at is not null and e.stage='accepted'
 ) then
   return query select null::uuid,'acceptance_missing'::text;
   return;
 end if;
 if exists(select 1 from public.works_projects where proposal_id=p_proposal) then
   return query select null::uuid,'already_open'::text;
   return;
 end if;
 insert into public.works_projects(proposal_id,code,title)
 select p.id,p_code,p.title from public.works_proposals p
 where p.id=p_proposal returning id into created_id;
 insert into public.works_project_access(project_id,user_id,project_role,active)
 values(created_id,caller,'lead',true);
 insert into public.works_project_events(project_id,actor_id,event_type,reason)
 values(created_id,caller,'delivery_opened',pg_catalog.btrim(p_reason));
 return query select created_id,'opened'::text;
end
$open$;
revoke all on function public.works_open_delivery_project(uuid,text,text)
 from public,anon,authenticated;
grant execute on function public.works_open_delivery_project(uuid,text,text)
 to authenticated;


-- W4 controlled milestone progression: verified current project membership,
-- optimistic status matching and atomic event. No client sign-off, milestone
-- approval, payments, uploads or public messaging are authorized here.
create function public.works_advance_milestone(
 p_id uuid,p_expected_status text,p_next_status text,
 p_reason text,p_review_evidence text default null
) returns text
language plpgsql security definer set search_path = ''
as $advance$
declare
 caller uuid;
 current_status text;
 owning_project uuid;
 member_role text;
 updated_id uuid;
begin
 caller:=auth.uid();
 if caller is null or p_id is null or p_expected_status is null or
   p_next_status is null or p_reason is null or
   length(pg_catalog.btrim(p_reason)) not between 12 and 500
 then return 'invalid'; end if;
 select m.status,m.project_id into current_status,owning_project
  from public.works_project_milestones m
  join public.works_projects p on p.id=m.project_id
  where m.id=p_id and p.stage='delivery'
  for update of m;
 if not found then return 'not_in_delivery'; end if;
 select a.project_role into member_role
  from public.works_project_access a
  where a.project_id=owning_project and a.user_id=caller and a.active is true;
 if member_role is null or member_role='client' then return 'unauthorized'; end if;
 if current_status<>p_expected_status then return 'stale_status'; end if;
 if p_next_status='approved' then return 'client_signoff_not_implemented'; end if;
 if not (
  (current_status='planned' and p_next_status='in_progress' and member_role='lead') or
  (current_status='in_progress' and p_next_status='internal_review' and member_role='contributor') or
  (current_status='internal_review' and p_next_status='in_progress' and member_role='lead') or
  (current_status='internal_review' and p_next_status='client_review' and member_role='reviewer' and
   p_review_evidence is not null and length(pg_catalog.btrim(p_review_evidence)) between 12 and 500) or
  (current_status='client_review' and p_next_status='in_progress' and member_role='lead') or
  (current_status in ('planned','in_progress','internal_review','client_review') and
   p_next_status='blocked' and member_role in ('lead','contributor','reviewer')) or
  (current_status='blocked' and p_next_status='in_progress' and member_role='lead')
 ) then return 'transition_denied'; end if;
 update public.works_project_milestones
  set status=p_next_status,updated_at=pg_catalog.now()
  where id=p_id and status=current_status returning id into updated_id;
 if updated_id is null then return 'stale_status'; end if;
 insert into public.works_project_events(project_id,actor_id,event_type,reason)
 values(owning_project,caller,'milestone_'||p_next_status,
  'Milestone '||p_id::text||': '||pg_catalog.btrim(p_reason));
 return 'transition_recorded';
end
$advance$;
revoke all on function public.works_advance_milestone(uuid,text,text,text,text)
 from public,anon,authenticated;
grant execute on function public.works_advance_milestone(uuid,text,text,text,text)
 to authenticated;

commit;
