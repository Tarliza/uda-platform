-- UDA Works W5. REVIEW-ONLY / DISPOSABLE POSTGRESQL.
-- Run after W2, W3 and W4 review schemas; do not apply to hosted Supabase.
-- No live payment processor, card storage, client issuance or invoice authorization.
begin;
create table public.works_invoice_drafts (
 id uuid primary key default gen_random_uuid(),
 project_id uuid not null references public.works_projects(id),
 proposal_id uuid not null references public.works_proposals(id),
 invoice_ref text not null unique check(length(invoice_ref) between 5 and 60),
 description text not null check(length(description) between 20 and 1000),
 currency text not null default 'ZAR' check(currency='ZAR'),
 subtotal_cents bigint not null check(subtotal_cents between 0 and 10000000000),
 tax_cents bigint not null check(tax_cents between 0 and 10000000000),
 third_party_cents bigint not null check(third_party_cents between 0 and 10000000000),
 total_cents bigint generated always as
  (subtotal_cents + tax_cents + third_party_cents) stored,
 status text not null default 'draft' check(status in
  ('draft','approved_for_issue','issued','partially_paid','paid','refunded','void','disputed')),
 terms_version text not null check(length(terms_version) between 3 and 64),
 due_on date not null,
 created_by uuid not null references auth.users(id),
 created_at timestamptz not null default now(),
 check(subtotal_cents + tax_cents + third_party_cents <= 10000000000),
 unique(id,project_id)
);
-- A record of externally verified events, NOT a charge request.
-- Never store card number, CVV, credentials or raw unverified webhook payloads.
create table public.works_payment_events (
 id bigint generated always as identity primary key,
 invoice_id uuid not null references public.works_invoice_drafts(id),
 provider text not null check(length(provider) between 3 and 50),
 provider_event_id text not null check(length(provider_event_id) between 8 and 160),
 kind text not null check(kind in
  ('payment_succeeded','payment_failed','payment_refunded','chargeback')),
 amount_cents bigint not null check(amount_cents between 0 and 10000000000),
 currency text not null check(currency='ZAR'),
 verified_at timestamptz not null,
 recorded_at timestamptz not null default now(),
 unique(provider,provider_event_id)
);
-- Handover remains an UNAPPROVED record until independently verified
-- client signoff, asset ownership and backup/aftercare arrangements exist.
create table public.works_handover_records (
 id uuid primary key default gen_random_uuid(),
 project_id uuid not null unique references public.works_projects(id),
 status text not null default 'draft' check(status in
  ('draft','qa_ready','client_review','accepted','completed')),
 qa_reference text check(qa_reference is null or length(qa_reference) between 12 and 500),
 client_acceptance_reference text check(client_acceptance_reference is null or length(client_acceptance_reference) between 12 and 500),
 ownership_documented boolean not null default false,
 access_transferred boolean not null default false,
 backup_verified boolean not null default false,
 support_acknowledged boolean not null default false,
 created_at timestamptz not null default now(),
 check(status='draft' or qa_reference is not null),
 check(status not in ('accepted','completed') or
  (client_acceptance_reference is not null and ownership_documented
   and access_transferred and backup_verified and support_acknowledged))
);
create table public.works_support_tickets (
 id uuid primary key default gen_random_uuid(),
 request_key uuid not null unique default gen_random_uuid(),
 project_id uuid not null references public.works_projects(id),
 category text not null check(category in ('bug','maintenance','incident','question')),
 priority text not null check(priority in ('normal','urgent')),
 summary text not null check(length(summary) between 8 and 160),
 description text not null check(length(description) between 20 and 2000),
 status text not null default 'new' check(status in
  ('new','triaged','in_progress','waiting_for_client','resolved','closed')),
 created_by uuid not null references auth.users(id),
 created_at timestamptz not null default now()
);
create table public.works_w5_events (
 id bigint generated always as identity primary key,
 project_id uuid not null references public.works_projects(id),
 actor_id uuid references auth.users(id),
 event_type text not null check(length(event_type) between 5 and 80),
 reason text not null check(length(reason) between 12 and 500),
 created_at timestamptz not null default now()
);
alter table public.works_invoice_drafts enable row level security;
alter table public.works_payment_events enable row level security;
alter table public.works_handover_records enable row level security;
alter table public.works_support_tickets enable row level security;
alter table public.works_w5_events enable row level security;
revoke all on public.works_invoice_drafts from public,anon,authenticated;
revoke all on public.works_payment_events from public,anon,authenticated;
revoke all on public.works_handover_records from public,anon,authenticated;
revoke all on public.works_support_tickets from public,anon,authenticated;
revoke all on public.works_w5_events from public,anon,authenticated;
revoke all on sequence public.works_payment_events_id_seq from public,anon,authenticated;
revoke all on sequence public.works_w5_events_id_seq from public,anon,authenticated;
-- A lead may read only invoice drafts and handover summaries for projects
-- in which they have an active, lead-level membership. No client payment details.
grant select(id,project_id,proposal_id,invoice_ref,description,currency,
 subtotal_cents,tax_cents,third_party_cents,total_cents,status,terms_version,
 due_on,created_at) on public.works_invoice_drafts to authenticated;
grant select(id,project_id,status,qa_reference,ownership_documented,
 access_transferred,backup_verified,support_acknowledged,created_at)
 on public.works_handover_records to authenticated;
grant select(id,project_id,category,priority,summary,description,status,
 created_at) on public.works_support_tickets to authenticated;
create policy w5_invoice_active_project_lead_read
 on public.works_invoice_drafts for select to authenticated
 using(exists(
  select 1 from public.works_project_access a
   where a.project_id=works_invoice_drafts.project_id and
    a.user_id=(select auth.uid()) and a.active=true and a.project_role='lead'
 ));
create policy w5_handover_active_project_lead_read
 on public.works_handover_records for select to authenticated
 using(exists(
  select 1 from public.works_project_access a
   where a.project_id=works_handover_records.project_id and
    a.user_id=(select auth.uid()) and a.active=true and a.project_role='lead'
 ));
create policy w5_support_active_participant_read
 on public.works_support_tickets for select to authenticated
 using(exists(
  select 1 from public.works_project_access a
   where a.project_id=works_support_tickets.project_id and
    a.user_id=(select auth.uid()) and a.active=true and
    a.project_role in ('lead','contributor','reviewer')
 ));
-- No direct SELECT on provider event ledger or audit; no INSERT/UPDATE/DELETE.
-- A verified server-to-provider integration and fiscal/legal approval are
-- separate future gates. These tables are NOT an operational billing system.

-- Authenticated project participant may create an aftercare draft issue ONLY
-- through a trusted, independently gated server endpoint. A role/membership
-- check, per-member cap, idempotency and audit append occur in one transaction.
create function public.works_create_support_ticket(
 p_project uuid,p_request_key uuid,p_category text,p_priority text,
 p_summary text,p_description text
) returns table(ticket_id uuid,outcome text)
language plpgsql security definer set search_path=''
as $support$
declare
 caller uuid;
 existing_id uuid;
 existing_owner uuid;
 created_id uuid;
 daily_count integer;
begin
 caller:=auth.uid();
 if caller is null or p_project is null or p_request_key is null then
  return query select null::uuid,'invalid'::text; return;
 end if;
 if not exists(
  select 1 from public.works_project_access a
  where a.project_id=p_project and a.user_id=caller and a.active is true
   and a.project_role in ('lead','contributor','reviewer')
 ) then
  return query select null::uuid,'unauthorized'::text; return;
 end if;
 if p_category is null or p_category not in ('bug','maintenance','incident','question')
 or p_priority is null or p_priority not in ('normal','urgent')
 or p_summary is null or length(pg_catalog.btrim(p_summary)) not between 8 and 160
 or p_description is null or length(pg_catalog.btrim(p_description)) not between 20 and 2000
 then
  return query select null::uuid,'invalid'::text; return;
 end if;
 perform pg_catalog.pg_advisory_xact_lock(
   pg_catalog.hashtextextended(p_project::text||caller::text,53));
 select t.id,t.created_by into existing_id,existing_owner
  from public.works_support_tickets t where t.request_key=p_request_key;
 if found then
  if existing_owner=caller and exists(
   select 1 from public.works_support_tickets t
   where t.id=existing_id and t.project_id=p_project
    and t.category=p_category and t.priority=p_priority
    and t.summary=pg_catalog.btrim(p_summary)
    and t.description=pg_catalog.btrim(p_description))
  then return query select existing_id,'existing'::text;
  else return query select null::uuid,'idempotency_conflict'::text; end if;
  return;
 end if;
 select count(*) into daily_count from public.works_support_tickets t
  where t.project_id=p_project and t.created_by=caller
   and t.created_at>=pg_catalog.now()-interval '1 day';
 if daily_count>=10 then
  return query select null::uuid,'daily_limit'::text; return;
 end if;
 insert into public.works_support_tickets(
  request_key,project_id,category,priority,summary,description,created_by)
 values(p_request_key,p_project,p_category,p_priority,
  pg_catalog.btrim(p_summary),pg_catalog.btrim(p_description),caller)
 returning id into created_id;
 insert into public.works_w5_events(project_id,actor_id,event_type,reason)
 values(p_project,caller,'support_opened',
 'Authorized project participant created a restricted aftercare request');
 return query select created_id,'created'::text;
end
$support$;
revoke all on function public.works_create_support_ticket(
 uuid,uuid,text,text,text,text) from public,anon,authenticated;
grant execute on function public.works_create_support_ticket(
 uuid,uuid,text,text,text,text) to authenticated;

commit;
