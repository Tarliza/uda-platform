-- REVIEW-ONLY UDA Works W2 SQL design. NOT a migration and NOT applied.
-- Must be executed first in a disposable PostgreSQL/Supabase environment.
-- Authoritative user IDs originate from auth.users and auth.uid(), not user_metadata.
begin;

create table if not exists public.works_staff_grants (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('intake','lead','reviewer')),
  active boolean not null default false,
  granted_at timestamptz not null default now()
);
create table if not exists public.works_enquiries (
  id uuid primary key default gen_random_uuid(),
  service text not null check (service in ('business_site','portfolio','website_improvement','other')),
  goal text not null check (char_length(goal) between 20 and 1200),
  desired_pages text not null check (char_length(desired_pages) between 3 and 700),
  preferred_timeframe text check (preferred_timeframe is null or char_length(preferred_timeframe) between 1 and 120),
  budget_band text check (budget_band is null or budget_band in ('undecided','under_5000','5000_15000','above_15000')),
  stage text not null default 'enquiry' check(stage in ('enquiry','discovery','feasibility','proposal','accepted','delivery','client_review','handover','closed')),
  consent_version text not null,
  created_at timestamptz not null default now()
);
-- Separate contact records from work descriptions. Never return from a general queue.
create table if not exists public.works_enquiry_contacts (
  enquiry_id uuid primary key references public.works_enquiries(id) on delete cascade,
  contact_name text not null check (char_length(contact_name) between 2 and 100),
  contact_email text not null check (char_length(contact_email) between 6 and 254)
);
create table if not exists public.works_enquiry_events (
  id bigint generated always as identity primary key,
  enquiry_id uuid not null references public.works_enquiries(id),
  actor_id uuid references auth.users(id),
  action text not null,
  event_at timestamptz not null default now(),
  reason text not null
);

alter table public.works_staff_grants enable row level security;
alter table public.works_enquiries enable row level security;
alter table public.works_enquiry_contacts enable row level security;
alter table public.works_enquiry_events enable row level security;

revoke all on public.works_staff_grants from public, anon, authenticated;
revoke all on public.works_enquiries from public, anon, authenticated;
revoke all on public.works_enquiry_contacts from public, anon, authenticated;
revoke all on public.works_enquiry_events from public, anon, authenticated;
revoke all on sequence public.works_enquiry_events_id_seq from public, anon, authenticated;
-- Explicit, minimal grants only for two read-only W2 surfaces.
grant select (user_id,role,active) on public.works_staff_grants to authenticated;
grant select (id,service,goal,desired_pages,stage,created_at) on public.works_enquiries to authenticated;

create policy works_grants_self_read on public.works_staff_grants
  for select to authenticated
  using ((select auth.uid()) = user_id);
create policy works_enquiries_staff_read on public.works_enquiries
  for select to authenticated
  using (exists (
    select 1 from public.works_staff_grants g
    where g.user_id = (select auth.uid()) and g.active = true
      and g.role in ('intake','lead','reviewer')
  ));

-- No INSERT/UPDATE/DELETE policies: anonymous and normal authenticated sessions
-- cannot create or change enquiries, contacts, roles or immutable audit events.
-- No client contact SELECT grant or SELECT policy at this stage.
-- Privileged service-side writes need *additional* reviewed, atomic authorization,
-- spam protection, and audit logging before production activation.
commit;
