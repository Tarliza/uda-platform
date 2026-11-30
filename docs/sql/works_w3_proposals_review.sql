-- REVIEW ONLY. W3 stacked on W2, never apply to hosted Supabase.
-- Run after W2 synthetic fixture + reviewed W2 SQL, in disposable PostgreSQL.
begin;
create table public.works_proposals (
  id uuid primary key default gen_random_uuid(),
  enquiry_id uuid not null references public.works_enquiries(id),
  version integer not null check(version between 1 and 100),
  status text not null default 'draft'
    check(status in ('draft','issued','accepted','declined','expired','superseded')),
  scope_digest text not null check(scope_digest ~ '^[a-f0-9]{64}$'),
  title text not null check(length(title) between 5 and 120),
  summary text not null check(length(summary) between 30 and 1200),
  scope_details jsonb not null check(
    jsonb_typeof(scope_details) = 'object'
    and scope_details ?& array['deliverables','exclusions','dependencies','milestones','revisionsIncluded','supportDays']
  ),
  currency text not null default 'ZAR' check(currency = 'ZAR'),
  price_cents bigint not null check(price_cents between 0 and 10000000000),
  third_party_cents bigint not null check(third_party_cents between 0 and 10000000000),
  terms_version text not null check(length(terms_version) between 3 and 64),
  privacy_version text not null check(length(privacy_version) between 3 and 64),
  valid_until date not null,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  issued_at timestamptz,
  unique(enquiry_id,version),
  unique(id,scope_digest),
  check(status='draft' or issued_at is not null)
);
-- Client acknowledgement is a separate immutable item bound to one exact
-- issued version/digest. Never accept client approval from a user-editable role.
create table public.works_proposal_acceptance_evidence (
  proposal_id uuid primary key references public.works_proposals(id),
  scope_digest text not null check(scope_digest ~ '^[a-f0-9]{64}$'),
  foreign key (proposal_id,scope_digest) references public.works_proposals(id,scope_digest),
  client_evidence_ref text not null check(length(client_evidence_ref) between 12 and 500),
  identity_verified_at timestamptz not null,
  client_accepted_at timestamptz not null,
  lead_approved_by uuid not null references auth.users(id),
  lead_approved_at timestamptz not null,
  capacity_approved_at timestamptz not null,
  created_at timestamptz not null default now()
);
create table public.works_proposal_events (
  id bigint generated always as identity primary key,
  proposal_id uuid not null references public.works_proposals(id),
  actor_id uuid references auth.users(id),
  action text not null check(action in
    ('draft_created','issued','acceptance_recorded','declined','expired','superseded')),
  reason text not null check(length(reason) between 12 and 500),
  event_at timestamptz not null default now()
);
alter table public.works_proposals enable row level security;
alter table public.works_proposal_acceptance_evidence enable row level security;
alter table public.works_proposal_events enable row level security;
revoke all on public.works_proposals from public,anon,authenticated;
revoke all on public.works_proposal_acceptance_evidence from public,anon,authenticated;
revoke all on public.works_proposal_events from public,anon,authenticated;
revoke all on sequence public.works_proposal_events_id_seq from public,anon,authenticated;

-- Only current active leads may read drafts, with narrowly selected columns.
grant select(id,enquiry_id,version,status,scope_digest,title,summary,
  scope_details,currency,price_cents,third_party_cents,terms_version,
  privacy_version,valid_until,created_by,created_at,issued_at)
  on public.works_proposals to authenticated;
create policy works_w3_active_lead_read on public.works_proposals
 for select to authenticated using (exists (
  select 1 from public.works_staff_grants g
   where g.user_id=(select auth.uid()) and g.active=true and g.role='lead'
 ));
-- No client, anonymous or normal authenticated INSERT/UPDATE/DELETE, and
-- no acceptance-evidence read grant. Approval must be bound to verified
-- client identity by a later independently reviewed transactional server flow.
commit;
