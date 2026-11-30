-- Private W4 project artifact metadata: no real object access, uploads or signed URLs.
-- Review-only. Run in disposable PostgreSQL after W2–W5 schemas.
begin;
create table public.works_project_artifacts (
 id uuid primary key default gen_random_uuid(),
 project_id uuid not null references public.works_projects(id) on delete cascade,
 kind text not null check(kind in ('preview','qa','handover','source')),
 title text not null check(length(title) between 5 and 160),
 media_type text not null check(length(media_type) between 3 and 120),
 bytes bigint not null check(bytes between 1 and 104857600),
 scan_status text not null default 'pending' check(scan_status in ('pending','clean','blocked')),
 rights_confirmed boolean not null default false,
 client_share_approved boolean not null default false,
 created_by uuid not null references auth.users(id),
 created_at timestamptz not null default now()
);
-- Actual bucket/object keys must never be sent to the web client.
create table public.works_project_artifact_storage (
 artifact_id uuid primary key references public.works_project_artifacts(id) on delete cascade,
 private_bucket text not null,
 object_key text not null,
 stored_at timestamptz not null default now(),
 unique(private_bucket,object_key)
);
alter table public.works_project_artifacts enable row level security;
alter table public.works_project_artifact_storage enable row level security;
revoke all on public.works_project_artifacts from public,anon,authenticated;
revoke all on public.works_project_artifact_storage from public,anon,authenticated;
-- Only metadata is visible to current assigned non-client project participants,
-- and only after verified scanning and asset rights checks.
grant select (id,project_id,kind,title,media_type,bytes,created_at)
 on public.works_project_artifacts to authenticated;
create policy works_artifact_clean_assigned_staff_read
 on public.works_project_artifacts for select to authenticated
 using (
  scan_status='clean' and rights_confirmed=true
  and exists (
   select 1 from public.works_project_access a
   where a.project_id=works_project_artifacts.project_id
     and a.user_id=(select auth.uid())
     and a.active=true and a.project_role in ('lead','reviewer','contributor')
  )
 );
-- No INSERT/UPDATE/DELETE from browser roles, no client policy, no storage key reads.
commit;
