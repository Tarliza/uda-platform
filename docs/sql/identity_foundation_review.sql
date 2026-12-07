-- UDA IDENTITY FOUNDATION — REVIEW DRAFT, NOT A MIGRATION
-- Keep this as docs/sql/identity_foundation_review.sql until the
-- Supabase CLI can generate a proper migration filename.
-- DO NOT enable public registration or insert real learner/client data.
-- This database design intentionally withholds cross-member profiles and
-- privileged workflows until verified server authorization exists.

begin;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to service_role;

-- Safe account metadata. No legal names or birthdays stored here.
create table public.member_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique
    check (username ~ '^[a-z][a-z0-9_]{2,29}$'),
  -- Conservative default protects accounts until a trusted verification flow exists.
  is_minor boolean not null default true,
  account_status text not null default 'pending'
    check (account_status in ('pending','active','restricted','suspended')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- A JWT is current only while its GoTrue session still exists. Account
-- restrictions are checked here as well as by each protected data policy.
create function public.uda_session_is_current() returns boolean
language plpgsql stable security definer set search_path = ''
as $session$
declare
  auth_user_id uuid := auth.uid();
  claims jsonb;
  session_id uuid;
begin
  if auth_user_id is null then return false; end if;
  begin
    claims := nullif(current_setting('request.jwt.claims', true), '')::jsonb;
    session_id := nullif(claims ->> 'session_id', '')::uuid;
  exception when others then
    return false;
  end;
  if session_id is null then return false; end if;
  return exists (
    select 1 from auth.sessions s
    where s.id = session_id and s.user_id = auth_user_id
  ) and not exists (
    select 1 from public.member_profiles p
    where p.user_id = auth_user_id and p.account_status in ('restricted', 'suspended')
  );
end;
$session$;
revoke all on function public.uda_session_is_current() from public, anon, authenticated, service_role;
grant execute on function public.uda_session_is_current() to authenticated;

alter table public.member_profiles enable row level security;
revoke all on public.member_profiles from public, anon, authenticated;
grant select on public.member_profiles to authenticated;
grant update (username) on public.member_profiles to authenticated;

-- During the foundation stage, members can read ONLY their own profile.
-- Cross-member visibility must wait for validated age/activity checks and
-- safe member-directory projection.
create policy "member_read_own_profile"
on public.member_profiles for select to authenticated
using (
  user_id = (select auth.uid())
  and (select public.uda_session_is_current())
);

create policy "active_member_update_own_username"
on public.member_profiles for update to authenticated
using (
  user_id = (select auth.uid()) and account_status = 'active'
  and (select public.uda_session_is_current())
)
with check (
  user_id = (select auth.uid()) and account_status = 'active'
  and (select public.uda_session_is_current())
);

-- Sensitive personal information: never in a member-readable table.
create table private.member_identity (
  user_id uuid primary key references auth.users(id) on delete cascade,
  legal_name text,
  date_of_birth date,
  adult_verified_at timestamptz,
  identity_verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table private.member_identity enable row level security;
revoke all on private.member_identity from public, anon, authenticated;
grant select, insert, update, delete on private.member_identity to service_role;

-- A caller-scoped probe exposes no identity fields and cannot check another
-- account. Private learning routes and RLS use the same current-state rule.
create function public.uda_current_user_is_verified_adult() returns boolean
language sql stable security definer set search_path = ''
as $verified_adult$
  select auth.uid() is not null
    and public.uda_session_is_current()
    and exists (
      select 1
      from public.member_profiles p
      join private.member_identity i on i.user_id = p.user_id
      where p.user_id = auth.uid()
        and p.account_status = 'active'
        and p.is_minor = false
        and i.adult_verified_at is not null
    );
$verified_adult$;
revoke all on function public.uda_current_user_is_verified_adult()
  from public, anon, authenticated, service_role;
grant execute on function public.uda_current_user_is_verified_adult()
  to authenticated;

-- Scoped authorization grants; no unscoped user editing.
-- Role keys are proposed implementation identifiers, not founder assignments.
create table private.role_assignments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role_key text not null check (role_key in (
    'verified_mentor', 'community_primary_admin',
    'community_operational_rep', 'institution_admin',
    'cohort_facilitator', 'works_delivery_lead',
    'works_selection_reviewer', 'safeguarding_officer',
    'security_investigator', 'leadership_admin'
  )),
  scope_type text not null check (scope_type in (
    'global','community','institution','cohort','works_project'
  )),
  scope_id uuid,
  granted_by uuid references auth.users(id),
  granted_at timestamptz not null default now(),
  revoked_by uuid references auth.users(id),
  revoked_at timestamptz,
  constraint correct_scope check (
    (role_key in (
      'verified_mentor','safeguarding_officer',
      'security_investigator','leadership_admin'
    ) and scope_type = 'global' and scope_id is null)
    or
    (role_key in (
      'community_primary_admin','community_operational_rep'
    ) and scope_type = 'community' and scope_id is not null)
    or
    (role_key = 'institution_admin'
      and scope_type = 'institution' and scope_id is not null)
    or
    (role_key = 'cohort_facilitator'
      and scope_type = 'cohort' and scope_id is not null)
    or
    (role_key in ('works_delivery_lead','works_selection_reviewer')
      and scope_type = 'works_project' and scope_id is not null)
  ),
  constraint valid_revocation check (
    (revoked_at is null and revoked_by is null) or
    (revoked_at is not null and revoked_at >= granted_at)
  )
);
create unique index active_uda_role_assignment
on private.role_assignments (
  user_id, role_key, scope_type, scope_id
) nulls not distinct
where revoked_at is null;
create index uda_role_lookup
on private.role_assignments (user_id, role_key, scope_type, scope_id)
where revoked_at is null;
alter table private.role_assignments enable row level security;
revoke all on private.role_assignments from public, anon, authenticated;
grant select, insert, update, delete on private.role_assignments to service_role;

-- Sensitive privileged access logging has its own, later reviewed design.
-- No SECURITY DEFINER RPCs or automatic auth sign-up trigger are created.

-- Restrict automatic API grants for future objects made as postgres.
alter default privileges for role postgres in schema public
  revoke select, insert, update, delete on tables
  from anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  revoke execute on functions from public;
alter default privileges for role postgres in schema public
  revoke execute on functions from anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  revoke usage, select on sequences
  from anon, authenticated, service_role;

commit;
