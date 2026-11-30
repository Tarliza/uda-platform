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
-- Only actively authorized intake operators may access client contact details.
-- Other staff roles receive no contact rows, even when they can see queue summaries.
grant select (enquiry_id,contact_name,contact_email)
  on public.works_enquiry_contacts to authenticated;
create policy works_contacts_intake_read on public.works_enquiry_contacts
  for select to authenticated
  using (exists (
    select 1 from public.works_staff_grants g
    where g.user_id = (select auth.uid()) and g.active is true
      and g.role = 'intake'
  ));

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

-- W2 transactional intake. Only callable by server-side service_role.
-- This review SQL must pass disposable isolation tests before promotion to a migration.
create table public.works_intake_limits (
  fingerprint text primary key check (fingerprint ~ '^[0-9a-f]{64}$'),
  window_started_at timestamptz not null,
  attempts integer not null check (attempts >= 0)
);
create table public.works_enquiry_idempotency (
  request_id uuid primary key,
  fingerprint text not null check (fingerprint ~ '^[0-9a-f]{64}$'),
  payload_digest text not null check (payload_digest ~ '^[0-9a-f]{64}$'),
  enquiry_id uuid not null references public.works_enquiries(id) on delete cascade
);
create table public.works_notification_outbox (
  id bigint generated always as identity primary key,
  enquiry_id uuid not null references public.works_enquiries(id) on delete cascade,
  event text not null check (event = 'enquiry_received'),
  delivered_at timestamptz,
  attempts integer not null default 0 check (attempts >= 0),
  locked_until timestamptz,
  claim_token uuid,
  created_at timestamptz not null default now(),
  unique (enquiry_id, event)
);
alter table public.works_intake_limits enable row level security;
alter table public.works_enquiry_idempotency enable row level security;
alter table public.works_notification_outbox enable row level security;
revoke all on public.works_intake_limits from public, anon, authenticated;
revoke all on public.works_enquiry_idempotency from public, anon, authenticated;
revoke all on public.works_notification_outbox from public, anon, authenticated;
revoke all on sequence public.works_notification_outbox_id_seq from public, anon, authenticated;

create function public.works_accept_enquiry(
  p_idempotency_key uuid, p_fingerprint text, p_digest text,
  p_service text, p_goal text, p_pages text,
  p_timeframe text, p_budget text,
  p_contact_name text, p_contact_email text, p_notice text
) returns table(enquiry_id uuid, outcome text)
language plpgsql security definer set search_path = ''
as $function$
declare
  previous_id uuid;
  previous_digest text;
  previous_fingerprint text;
  attempts_now integer;
  inserted_id uuid;
begin
  if p_idempotency_key is null or p_fingerprint !~ '^[0-9a-f]{64}$'
     or p_digest !~ '^[0-9a-f]{64}$'
     or p_service not in ('business_site','portfolio','website_improvement','other')
     or char_length(p_goal) not between 20 and 1200
     or char_length(p_pages) not between 3 and 700
     or char_length(p_contact_name) not between 2 and 100
     or char_length(p_contact_email) not between 6 and 254
     or p_contact_email !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
     or char_length(p_notice) not between 3 and 64
     or (p_timeframe is not null and char_length(p_timeframe) not between 1 and 120)
     or (p_budget is not null and p_budget not in ('undecided','under_5000','5000_15000','above_15000'))
  then
    return query select null::uuid, 'invalid'::text;
    return;
  end if;

  -- Lock by fingerprint so concurrent requests for one email cannot race
  -- rate limits or idempotency checks. Collisions merely serialize requests.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_fingerprint, 0));

  select k.enquiry_id, k.payload_digest, k.fingerprint
    into previous_id, previous_digest, previous_fingerprint
    from public.works_enquiry_idempotency k where k.request_id = p_idempotency_key;
  if found then
    if previous_digest = p_digest and previous_fingerprint = p_fingerprint then
      return query select previous_id, 'accepted'::text;
    else
      return query select null::uuid, 'conflict'::text;
    end if;
    return;
  end if;

  insert into public.works_intake_limits(fingerprint, window_started_at, attempts)
    values (p_fingerprint, pg_catalog.now(), 1)
  on conflict (fingerprint) do update
    set attempts = case when public.works_intake_limits.window_started_at < pg_catalog.now() - interval '1 hour'
                         then 1 else public.works_intake_limits.attempts + 1 end,
        window_started_at = case when public.works_intake_limits.window_started_at < pg_catalog.now() - interval '1 hour'
                                  then pg_catalog.now() else public.works_intake_limits.window_started_at end
  returning attempts into attempts_now;
  if attempts_now > 3 then
    return query select null::uuid, 'rate_limited'::text;
    return;
  end if;

  insert into public.works_enquiries(service,goal,desired_pages,preferred_timeframe,budget_band,consent_version)
    values(p_service,p_goal,p_pages,p_timeframe,p_budget,p_notice)
    returning id into inserted_id;
  insert into public.works_enquiry_contacts(enquiry_id,contact_name,contact_email)
    values(inserted_id,p_contact_name,p_contact_email);
  insert into public.works_enquiry_events(enquiry_id,actor_id,action,reason)
    values(inserted_id,null,'received','Verified anti-abuse challenge and consent version captured');
  insert into public.works_enquiry_idempotency(request_id,fingerprint,payload_digest,enquiry_id)
    values(p_idempotency_key,p_fingerprint,p_digest,inserted_id);
  insert into public.works_notification_outbox(enquiry_id,event)
    values(inserted_id,'enquiry_received');
  return query select inserted_id, 'accepted'::text;
end
$function$;
-- In Supabase, functions default EXECUTE to PUBLIC. Revoke explicitly.
revoke all on function public.works_accept_enquiry(uuid,text,text,text,text,text,text,text,text,text,text)
  from public, anon, authenticated;
grant execute on function public.works_accept_enquiry(uuid,text,text,text,text,text,text,text,text,text,text)
  to service_role;


-- W2 staff triage: only the intake role can advance an unreviewed enquiry.
-- Changes and audit event are in one transaction, and no direct UPDATE grant
-- is issued to authenticated users.
create function public.works_review_enquiry(p_id uuid, p_reason text)
returns boolean language plpgsql security definer set search_path = ''
as $function$
declare
  caller uuid;
  changed uuid;
begin
  caller := auth.uid();
  if caller is null or p_id is null or p_reason is null
     or char_length(pg_catalog.btrim(p_reason)) not between 12 and 500
  then return false; end if;

  if not exists (
    select 1 from public.works_staff_grants
    where user_id = caller and active is true and role = 'intake'
  ) then return false; end if;

  update public.works_enquiries set stage = 'discovery'
    where id = p_id and stage = 'enquiry'
    returning id into changed;
  if changed is null then return false; end if;

  insert into public.works_enquiry_events(enquiry_id,actor_id,action,reason)
    values(changed,caller,'enquiry_triaged',pg_catalog.btrim(p_reason));
  return true;
end
$function$;
revoke all on function public.works_review_enquiry(uuid,text) from public,anon,authenticated;
grant execute on function public.works_review_enquiry(uuid,text) to authenticated;


-- Internal, service-role-only worker functions. A two-minute lease prevents
-- simultaneous send attempts. Retry at most three times and no later than
-- 24 hours from creation; expired/failed messages need human reconciliation.
create function public.works_claim_notification()
returns table(outbox_id bigint, enquiry_id uuid, claim_token uuid)
language plpgsql security definer set search_path = ''
as $worker$
begin
  return query
    with selected as (
      select n.id from public.works_notification_outbox n
       where n.delivered_at is null
         and n.attempts < 3
         and n.created_at > pg_catalog.now() - interval '24 hours'
         and (n.locked_until is null or n.locked_until < pg_catalog.now())
       order by n.created_at, n.id
       for update skip locked
       limit 1
    )
    update public.works_notification_outbox n
       set attempts = n.attempts + 1,
           locked_until = pg_catalog.now() + interval '2 minutes',
           claim_token = pg_catalog.gen_random_uuid()
      from selected
     where n.id = selected.id
    returning n.id, n.enquiry_id, n.claim_token;
end
$worker$;
create function public.works_finish_notification(
  p_id bigint, p_token uuid, p_delivered boolean
) returns boolean
language plpgsql security definer set search_path = ''
as $worker$
declare updated_id bigint;
begin
  if p_id is null or p_token is null or p_delivered is null then return false; end if;
  update public.works_notification_outbox n
     set delivered_at = case when p_delivered then pg_catalog.now() else null end,
         locked_until = null,
         claim_token = null
   where n.id = p_id
     and n.claim_token = p_token
     and n.delivered_at is null
   returning n.id into updated_id;
  return updated_id is not null;
end
$worker$;
revoke all on function public.works_claim_notification() from public,anon,authenticated;
revoke all on function public.works_finish_notification(bigint,uuid,boolean)
 from public,anon,authenticated;
grant execute on function public.works_claim_notification() to service_role;
grant execute on function public.works_finish_notification(bigint,uuid,boolean) to service_role;

commit;
