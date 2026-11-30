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
commit;
