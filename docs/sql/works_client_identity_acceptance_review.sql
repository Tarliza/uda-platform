-- W3 client verification, review-only SQL. DO NOT apply to hosted Supabase.
-- Depends on W2/W3 and integration quotation review. No signup, invitations,
-- email delivery, client project access, or automatic contract activation.
begin;

-- A database-side release switch protects against direct Data API/RPC calls
-- bypassing Next.js feature flags. Only privileged migrations may change it.
create table public.works_client_release_controls (
 operation text primary key check(operation='client_workflow'),
 enabled boolean not null default false,
 approved_terms_version text check(approved_terms_version is null or length(approved_terms_version) between 3 and 64),
 approved_terms_url text check(approved_terms_url is null or approved_terms_url like 'https://%'),
 check(not enabled or (approved_terms_version is not null and approved_terms_url is not null))
);
insert into public.works_client_release_controls(operation,enabled)
 values('client_workflow',false);
alter table public.works_client_release_controls enable row level security;
revoke all on public.works_client_release_controls from public,anon,authenticated;

create table public.works_client_identity_links (
 enquiry_id uuid primary key references public.works_enquiries(id),
 client_id uuid not null references auth.users(id),
 intake_verified_by uuid not null references auth.users(id),
 adult_eligibility_reference text not null check(length(adult_eligibility_reference) between 12 and 120),
 lead_authorized_by uuid references auth.users(id),
 active boolean not null default false,
 verified_at timestamptz not null default now(),
 authorized_at timestamptz,
 revoked_at timestamptz,
 check ((active = true and lead_authorized_by is not null and authorized_at is not null
              and revoked_at is null) or active = false)
);
create unique index works_client_identity_links_active_user_enquiry
 on public.works_client_identity_links(client_id,enquiry_id);

create table public.works_client_quote_acknowledgements (
 proposal_id uuid primary key,
 scope_digest text not null check(scope_digest ~ '^[a-f0-9]{64}$'),
 client_id uuid not null references auth.users(id),
 terms_version text not null check(length(terms_version) between 3 and 64),
 accepted_statement text not null check(length(accepted_statement) between 24 and 500),
 recorded_at timestamptz not null default now(),
 foreign key(proposal_id,scope_digest)
  references public.works_proposals(id,scope_digest)
);
create table public.works_client_capacity_reviews (
 proposal_id uuid primary key,
 scope_digest text not null,
 reviewer_id uuid not null references auth.users(id),
 reason text not null check(length(reason) between 12 and 500),
 reviewed_at timestamptz not null default now(),
 foreign key(proposal_id,scope_digest)
  references public.works_proposals(id,scope_digest)
);
alter table public.works_client_identity_links enable row level security;
alter table public.works_client_quote_acknowledgements enable row level security;
alter table public.works_client_capacity_reviews enable row level security;
revoke all on public.works_client_identity_links from public,anon,authenticated;
revoke all on public.works_client_quote_acknowledgements from public,anon,authenticated;
revoke all on public.works_client_capacity_reviews from public,anon,authenticated;

-- Verify identity only for an already-provisioned Auth user whose
-- confirmed Auth email equals the enquiry contact address. Intake operator
-- does not get authority to activate this link or accept a quote.
create function public.works_verify_client_identity(
 p_enquiry uuid,p_client uuid,p_adult_eligibility_ref text,p_reason text
) returns text language plpgsql security definer set search_path=''
as $verify$
declare caller uuid; email_ok boolean;
begin
 caller:=auth.uid();
 if caller is null or p_enquiry is null or p_client is null or
   p_adult_eligibility_ref is null or
   length(pg_catalog.btrim(p_adult_eligibility_ref)) not between 12 and 120 or
   p_reason is null or length(pg_catalog.btrim(p_reason)) not between 12 and 500
 then return 'invalid'; end if;
 if not exists(select 1 from public.works_client_release_controls
    where operation='client_workflow' and enabled=true)
 then return 'disabled'; end if;
 if coalesce(auth.jwt()->>'aal','')<>'aal2' then return 'mfa_required'; end if;
 if not exists(select 1 from public.works_staff_grants
   where user_id=caller and active=true and role='intake')
 then return 'unauthorized'; end if;
 if caller=p_client then return 'independence_required'; end if;
 select exists (
  select 1 from auth.users u
  join public.works_enquiry_contacts c on
    pg_catalog.lower(pg_catalog.btrim(c.contact_email)) =
    pg_catalog.lower(pg_catalog.btrim(u.email))
  where u.id=p_client and c.enquiry_id=p_enquiry and u.email_confirmed_at is not null
 ) into email_ok;
 if not email_ok then return 'unverified_contact'; end if;
 if exists(select 1 from public.works_client_identity_links
   where enquiry_id=p_enquiry) then return 'already_linked'; end if;
 insert into public.works_client_identity_links(
  enquiry_id,client_id,intake_verified_by,adult_eligibility_reference
 ) values(p_enquiry,p_client,caller,pg_catalog.btrim(p_adult_eligibility_ref));
 insert into public.works_enquiry_events(enquiry_id,actor_id,action,reason)
 values(p_enquiry,caller,'client_identity_verified',pg_catalog.btrim(p_reason));
 return 'verified_pending_lead';
end $verify$;

-- A DIFFERENT active lead authorizes access. A lead cannot self-verify
-- the client, and a deactivated intake verifier invalidates access.
create function public.works_authorize_client_link(
 p_enquiry uuid,p_client uuid,p_reason text
) returns text language plpgsql security definer set search_path=''
as $authorize$
declare caller uuid; link record;
begin
 caller:=auth.uid();
 if caller is null or p_enquiry is null or p_client is null or
    p_reason is null or length(pg_catalog.btrim(p_reason)) not between 12 and 500
 then return 'invalid'; end if;
 if not exists(select 1 from public.works_client_release_controls
    where operation='client_workflow' and enabled=true)
 then return 'disabled'; end if;
 if coalesce(auth.jwt()->>'aal','')<>'aal2' then return 'mfa_required'; end if;
 if not exists(select 1 from public.works_staff_grants
    where user_id=caller and active=true and role='lead')
 then return 'unauthorized'; end if;
 select l.* into link from public.works_client_identity_links l
  where l.enquiry_id=p_enquiry for update;
 if not found or link.client_id<>p_client or link.revoked_at is not null
 then return 'identity_link_missing'; end if;
 if link.intake_verified_by=caller or caller=p_client then return 'independence_required'; end if;
 if not exists(select 1 from public.works_staff_grants g
    where g.user_id=link.intake_verified_by and g.active=true and g.role='intake')
 then return 'intake_verifier_inactive'; end if;
 if not exists(
  select 1 from auth.users u
  join public.works_enquiry_contacts c on
   pg_catalog.lower(pg_catalog.btrim(c.contact_email)) =
   pg_catalog.lower(pg_catalog.btrim(u.email))
  where u.id=p_client and c.enquiry_id=p_enquiry and u.email_confirmed_at is not null)
 then return 'email_no_longer_verified'; end if;
 if link.active then return 'already_authorized'; end if;
 update public.works_client_identity_links set active=true,
  lead_authorized_by=caller,authorized_at=pg_catalog.now()
 where enquiry_id=p_enquiry;
 insert into public.works_enquiry_events(enquiry_id,actor_id,action,reason)
 values(p_enquiry,caller,'client_link_authorized',pg_catalog.btrim(p_reason));
 return 'authorized';
end $authorize$;

create function public.works_revoke_client_link(
 p_enquiry uuid,p_reason text
) returns text language plpgsql security definer set search_path=''
as $revoke$
declare caller uuid; changed uuid;
begin
 caller:=auth.uid();
 if caller is null or p_enquiry is null or p_reason is null or
   length(pg_catalog.btrim(p_reason)) not between 12 and 500
 then return 'invalid'; end if;
 if coalesce(auth.jwt()->>'aal','')<>'aal2' then return 'mfa_required'; end if;
 if not exists(select 1 from public.works_staff_grants g
   where g.user_id=caller and g.active=true and g.role in ('intake','lead'))
 then return 'unauthorized'; end if;
 update public.works_client_identity_links
 set active=false,revoked_at=pg_catalog.now()
 where enquiry_id=p_enquiry and active=true returning enquiry_id into changed;
 if changed is null then return 'not_active'; end if;
 insert into public.works_enquiry_events(enquiry_id,actor_id,action,reason)
 values(p_enquiry,caller,'client_link_revoked',pg_catalog.btrim(p_reason));
 return 'revoked';
end $revoke$;

-- Returns a sanitized version of exactly one currently issued quote.
-- Never exposes staff IDs, the private contact table, or other proposals.
create function public.works_read_client_quote(p_proposal uuid)
returns table(
 proposal_id uuid,proposal_version integer,title text,summary text,
 scope_details jsonb,scope_digest text,currency text,price_cents bigint,
 third_party_cents bigint,terms_version text,valid_until date
)
language plpgsql security definer set search_path=''
as $read$
declare caller uuid;
begin
 caller:=auth.uid();
 if caller is null or p_proposal is null then return; end if;
 if not exists(select 1 from public.works_client_release_controls
    where operation='client_workflow' and enabled=true)
 then return; end if;
 return query
 select p.id,p.version,p.title,p.summary,p.scope_details,p.scope_digest,
  p.currency,p.price_cents,p.third_party_cents,p.terms_version,p.valid_until
 from public.works_proposals p
 join public.works_client_identity_links l on l.enquiry_id=p.enquiry_id
 join auth.users u on u.id=caller and u.id=l.client_id
 join public.works_enquiry_contacts c on c.enquiry_id=l.enquiry_id
 join public.works_staff_grants intake on intake.user_id=l.intake_verified_by
 join public.works_staff_grants lead on lead.user_id=l.lead_authorized_by
 where p.id=p_proposal and p.status='issued' and p.issued_at is not null
  and p.valid_until>=current_date and l.active and l.revoked_at is null
  and u.email_confirmed_at is not null
  and pg_catalog.lower(pg_catalog.btrim(u.email)) =
      pg_catalog.lower(pg_catalog.btrim(c.contact_email))
  and intake.active and intake.role='intake'
  and lead.active and lead.role='lead';
end $read$;

-- Explicit signed-in user acknowledgment is only evidence of user action;
-- it does NOT itself change a quote to accepted or authorize delivery.
create function public.works_acknowledge_client_quote(
 p_proposal uuid,p_digest text,p_terms text,p_statement text
) returns text language plpgsql security definer set search_path=''
as $ack$
declare caller uuid; match_count integer;
begin
 caller:=auth.uid();
 if caller is null or p_proposal is null or p_digest is null or
   p_terms is null or p_statement is null or
   length(pg_catalog.btrim(p_statement)) not between 24 and 500
 then return 'invalid'; end if;
 if not exists(select 1 from public.works_client_release_controls
    where operation='client_workflow' and enabled=true)
 then return 'disabled'; end if;
 if not exists (
  select 1 from public.works_client_release_controls c
  where c.operation='client_workflow' and c.enabled
    and c.approved_terms_version=p_terms
    and c.approved_terms_url like 'https://%'
 ) then return 'unapproved_terms'; end if;
 select count(*) into match_count from public.works_read_client_quote(p_proposal) q
 where q.scope_digest=p_digest and q.terms_version=p_terms;
 if match_count<>1 then return 'quote_not_authorized'; end if;
 if exists(select 1 from public.works_client_quote_acknowledgements
    where proposal_id=p_proposal) then return 'already_acknowledged'; end if;
 insert into public.works_client_quote_acknowledgements(
 proposal_id,scope_digest,client_id,terms_version,accepted_statement
 ) values(p_proposal,p_digest,caller,p_terms,pg_catalog.btrim(p_statement));
 insert into public.works_proposal_events(proposal_id,actor_id,action,reason)
 values(p_proposal,caller,'client_acknowledged',
 'Confirmed client Auth identity acknowledged exact issued proposal and terms');
 return 'acknowledged_pending_approval';
end $ack$;

create function public.works_review_client_capacity(
 p_proposal uuid,p_digest text,p_reason text
) returns text language plpgsql security definer set search_path=''
as $capacity$
declare caller uuid; issue_lead uuid;
begin
 caller:=auth.uid();
 if caller is null or p_proposal is null or p_digest is null or p_reason is null
 or length(pg_catalog.btrim(p_reason)) not between 12 and 500 then return 'invalid'; end if;
 if not exists(select 1 from public.works_client_release_controls
    where operation='client_workflow' and enabled=true)
 then return 'disabled'; end if;
 if coalesce(auth.jwt()->>'aal','')<>'aal2' then return 'mfa_required'; end if;
 if not exists(select 1 from public.works_staff_grants
    where user_id=caller and active=true and role='reviewer')
 then return 'unauthorized'; end if;
 if exists(select 1 from public.works_client_quote_acknowledgements a
 where a.proposal_id=p_proposal and a.client_id=caller)
 then return 'independence_required'; end if;
 if not exists(select 1 from public.works_proposals p
 join public.works_client_quote_acknowledgements a on
    a.proposal_id=p.id and a.scope_digest=p.scope_digest
 where p.id=p_proposal and p.status='issued' and
   p.valid_until>=current_date and p.scope_digest=p_digest)
 then return 'client_acknowledgement_missing'; end if;
 insert into public.works_client_capacity_reviews(
 proposal_id,scope_digest,reviewer_id,reason)
 values(p_proposal,p_digest,caller,pg_catalog.btrim(p_reason))
 on conflict (proposal_id) do nothing;
 if not found then return 'already_reviewed'; end if;
 insert into public.works_proposal_events(proposal_id,actor_id,action,reason)
 values(p_proposal,caller,'capacity_reviewed',pg_catalog.btrim(p_reason));
 return 'reviewed';
end $capacity$;

-- Final approval is a separate active lead operation and must not be
-- triggered by client acknowledgement alone. All effects are atomic.
create function public.works_finalize_client_quote(
 p_proposal uuid,p_digest text,p_reason text
) returns text language plpgsql security definer set search_path=''
as $final$
declare caller uuid; p record; evidence record; link record; reviewer uuid;
begin
 caller:=auth.uid();
 if caller is null or p_proposal is null or p_digest is null or p_reason is null
 or length(pg_catalog.btrim(p_reason)) not between 12 and 500 then return 'invalid'; end if;
 if not exists(select 1 from public.works_client_release_controls
    where operation='client_workflow' and enabled=true)
 then return 'disabled'; end if;
 if coalesce(auth.jwt()->>'aal','')<>'aal2' then return 'mfa_required'; end if;
 if not exists(select 1 from public.works_staff_grants
   where user_id=caller and active=true and role='lead') then return 'unauthorized'; end if;
 select * into p from public.works_proposals
 where id=p_proposal for update;
 if not found or p.status<>'issued' or p.scope_digest<>p_digest or
    p.valid_until<current_date then return 'stale_or_ineligible'; end if;
 select * into link from public.works_client_identity_links
  where enquiry_id=p.enquiry_id and active=true and revoked_at is null;
 if not found or caller=link.client_id then return 'client_link_inactive'; end if;
 if not exists(select 1 from public.works_staff_grants
    where user_id=link.intake_verified_by and active=true and role='intake')
    or not exists(select 1 from public.works_staff_grants
    where user_id=link.lead_authorized_by and active=true and role='lead')
 then return 'client_link_inactive'; end if;
 if not exists(select 1 from auth.users u
  join public.works_enquiry_contacts c on
   c.enquiry_id=p.enquiry_id
  where u.id=link.client_id and u.email_confirmed_at is not null
   and pg_catalog.lower(pg_catalog.btrim(u.email)) =
       pg_catalog.lower(pg_catalog.btrim(c.contact_email)))
 then return 'client_identity_changed'; end if;
 select a.* into evidence from public.works_client_quote_acknowledgements a
 where a.proposal_id=p.id and a.scope_digest=p.scope_digest
   and a.client_id=link.client_id and a.terms_version=p.terms_version;
 if not found then return 'client_acknowledgement_missing'; end if;
 select r.reviewer_id into reviewer from public.works_client_capacity_reviews r
 join public.works_staff_grants g on g.user_id=r.reviewer_id
 where r.proposal_id=p.id and r.scope_digest=p.scope_digest
 and g.active=true and g.role='reviewer' and r.reviewer_id<>caller
 and r.reviewer_id<>link.client_id;
 if not found then return 'independent_capacity_missing'; end if;
 if not exists (
  select 1 from public.works_client_release_controls c
  where c.operation='client_workflow' and c.enabled
    and c.approved_terms_version=p.terms_version
    and c.approved_terms_url like 'https://%'
 ) then return 'unapproved_terms'; end if;
 if not exists(select 1 from public.works_enquiries
   where id=p.enquiry_id and stage in ('feasibility','proposal'))
 then return 'invalid_enquiry_stage'; end if;
 insert into public.works_proposal_acceptance_evidence(
 proposal_id,scope_digest,client_evidence_ref,identity_verified_at,
 client_accepted_at,lead_approved_by,lead_approved_at,capacity_approved_at)
 values(p.id,p.scope_digest,'auth-client:'||link.client_id::text,link.verified_at,
 evidence.recorded_at,caller,pg_catalog.now(),
 (select reviewed_at from public.works_client_capacity_reviews
   where proposal_id=p.id));
 update public.works_proposals set status='accepted' where id=p.id;
 update public.works_enquiries set stage='accepted' where id=p.enquiry_id;
 insert into public.works_proposal_events(proposal_id,actor_id,action,reason)
 values(p.id,caller,'acceptance_recorded',pg_catalog.btrim(p_reason));
 return 'accepted';
end $final$;

-- Extend existing constrained event vocabulary in the disposable schema.
alter table public.works_proposal_events
 drop constraint works_proposal_events_action_check;
alter table public.works_proposal_events
 add constraint works_proposal_events_action_check
 check(action in('draft_created','issue_reviewed','issued','client_acknowledged',
  'capacity_reviewed','acceptance_recorded','declined','expired','superseded'));

-- No PUBLIC, anon, direct table writes, or service_role privilege grant.
revoke all on function public.works_verify_client_identity(uuid,uuid,text,text)
 from public,anon,authenticated;
revoke all on function public.works_authorize_client_link(uuid,uuid,text)
 from public,anon,authenticated;
revoke all on function public.works_revoke_client_link(uuid,text)
 from public,anon,authenticated;
revoke all on function public.works_read_client_quote(uuid)
 from public,anon,authenticated;
revoke all on function public.works_acknowledge_client_quote(uuid,text,text,text)
 from public,anon,authenticated;
revoke all on function public.works_review_client_capacity(uuid,text,text)
 from public,anon,authenticated;
revoke all on function public.works_finalize_client_quote(uuid,text,text)
 from public,anon,authenticated;
grant execute on function public.works_verify_client_identity(uuid,uuid,text,text)
 to authenticated;
grant execute on function public.works_authorize_client_link(uuid,uuid,text)
 to authenticated;
grant execute on function public.works_revoke_client_link(uuid,text)
 to authenticated;
grant execute on function public.works_read_client_quote(uuid)
 to authenticated;
grant execute on function public.works_acknowledge_client_quote(uuid,text,text,text)
 to authenticated;
grant execute on function public.works_review_client_capacity(uuid,text,text)
 to authenticated;
grant execute on function public.works_finalize_client_quote(uuid,text,text)
 to authenticated;
commit;
