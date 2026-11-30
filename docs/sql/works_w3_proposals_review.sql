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

-- Draft creation is not issuance. Real identity and active lead grant are
-- checked again in the database. Stale expected versions must fail closed.
create function public.works_create_proposal_draft(
  p_enquiry uuid, p_expected_version integer, p_title text, p_summary text,
  p_scope jsonb, p_price_cents bigint, p_third_party_cents bigint,
  p_terms text, p_privacy text, p_valid_until date
) returns table(proposal_id uuid, proposal_version integer, outcome text)
language plpgsql security definer set search_path = ''
as $draft$
declare
  caller uuid;
  latest integer;
  created_id uuid;
  digest text;
begin
  caller := auth.uid();
  if caller is null or not exists (
    select 1 from public.works_staff_grants g
    where g.user_id=caller and g.active is true and g.role='lead'
  ) then
    return query select null::uuid,null::integer,'unauthorized'::text;
    return;
  end if;
  if p_enquiry is null or p_expected_version is null or p_expected_version < 0
     or p_expected_version > 99
     or p_title is null or length(pg_catalog.btrim(p_title)) not between 5 and 120
     or p_summary is null or length(pg_catalog.btrim(p_summary)) not between 30 and 1200
     or p_scope is null or pg_catalog.jsonb_typeof(p_scope) <> 'object'
     or length(p_scope::text) > 12000
     or not (p_scope ?& array['deliverables','exclusions','dependencies','milestones','revisionsIncluded','supportDays'])
     or pg_catalog.jsonb_typeof(p_scope->'deliverables') <> 'array'
     or pg_catalog.jsonb_array_length(p_scope->'deliverables') not between 1 and 15
     or pg_catalog.jsonb_typeof(p_scope->'exclusions') <> 'array'
     or pg_catalog.jsonb_array_length(p_scope->'exclusions') not between 1 and 15
     or pg_catalog.jsonb_typeof(p_scope->'dependencies') <> 'array'
     or pg_catalog.jsonb_array_length(p_scope->'dependencies') not between 1 and 15
     or pg_catalog.jsonb_typeof(p_scope->'milestones') <> 'array'
     or pg_catalog.jsonb_array_length(p_scope->'milestones') not between 1 and 10
     or pg_catalog.jsonb_typeof(p_scope->'revisionsIncluded') <> 'number'
     or pg_catalog.jsonb_typeof(p_scope->'supportDays') <> 'number'
     or p_price_cents is null or p_price_cents not between 0 and 10000000000
     or p_third_party_cents is null or p_third_party_cents not between 0 and 10000000000
     or p_terms is null or length(p_terms) not between 3 and 64
     or p_privacy is null or length(p_privacy) not between 3 and 64
     or p_valid_until is null or p_valid_until < current_date
     or p_valid_until > current_date + 180
  then
    return query select null::uuid,null::integer,'invalid'::text;
    return;
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_enquiry::text, 17));
  if not exists (
    select 1 from public.works_enquiries e
    where e.id=p_enquiry and e.stage in ('feasibility','proposal')
  ) then
    return query select null::uuid,null::integer,'invalid_stage'::text;
    return;
  end if;
  select coalesce(max(p.version),0) into latest
    from public.works_proposals p where p.enquiry_id=p_enquiry;
  if latest <> p_expected_version then
    return query select null::uuid,null::integer,'stale_version'::text;
    return;
  end if;
  digest:=pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(
    pg_catalog.jsonb_build_object(
      'title',pg_catalog.btrim(p_title),'summary',pg_catalog.btrim(p_summary),
      'scope',p_scope,'priceCents',p_price_cents,'thirdPartyCents',p_third_party_cents,
      'terms',p_terms,'privacy',p_privacy,'validUntil',p_valid_until
    )::text,'UTF8')),'hex');
  insert into public.works_proposals(
    enquiry_id,version,status,scope_digest,title,summary,scope_details,
    currency,price_cents,third_party_cents,terms_version,privacy_version,valid_until,created_by
  ) values(
    p_enquiry,latest+1,'draft',digest,pg_catalog.btrim(p_title),pg_catalog.btrim(p_summary),
    p_scope,'ZAR',p_price_cents,p_third_party_cents,p_terms,p_privacy,p_valid_until,caller
  ) returning id into created_id;
  insert into public.works_proposal_events(proposal_id,actor_id,action,reason)
    values(created_id,caller,'draft_created','New version created by authorized lead for review');
  return query select created_id,latest+1,'draft_created'::text;
end
$draft$;
revoke all on function public.works_create_proposal_draft(
 uuid,integer,text,text,jsonb,bigint,bigint,text,text,date)
 from public,anon,authenticated;
grant execute on function public.works_create_proposal_draft(
 uuid,integer,text,text,jsonb,bigint,bigint,text,text,date) to authenticated;

commit;
