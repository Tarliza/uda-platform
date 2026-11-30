-- W5 controlled invoice draft/issue lifecycle — REVIEW ONLY and OFF by default.
-- Depends on W2–W5 schemas and W3 accepted quote. No charges/refunds here.
begin;
create table public.works_finance_release_controls (
 operation text primary key check(operation='invoice_issuance'),
 enabled boolean not null default false,
 legal_issuer text check(legal_issuer is null or length(legal_issuer) between 5 and 160),
 approved_tax_policy text check(approved_tax_policy is null or length(approved_tax_policy) between 5 and 120),
 approved_terms_version text check(approved_terms_version is null or length(approved_terms_version) between 3 and 64),
 check(not enabled or (legal_issuer is not null and approved_tax_policy is not null
  and approved_terms_version is not null))
);
insert into public.works_finance_release_controls(operation,enabled)
values('invoice_issuance',false);
alter table public.works_finance_release_controls enable row level security;
revoke all on public.works_finance_release_controls from public,anon,authenticated;

-- A controlled draft freezes the approved legal issuer and tax policy
-- version. Existing W5 test-only drafts remain unapproved/null.
alter table public.works_invoice_drafts
 add column legal_issuer text,
 add column tax_policy_version text;

create table public.works_invoice_independent_reviews (
 invoice_id uuid primary key references public.works_invoice_drafts(id),
 reviewer_id uuid not null references auth.users(id),
 reason text not null check(length(reason) between 12 and 500),
 review_digest text not null check(review_digest ~ '^[a-f0-9]{64}$'),
 reviewed_at timestamptz not null default now()
);
alter table public.works_invoice_independent_reviews enable row level security;
revoke all on public.works_invoice_independent_reviews from public,anon,authenticated;

-- Financial reviewer may inspect only the invoices belonging to projects where
-- they have a CURRENT independent reviewer membership and live staff grant.
create policy works_invoice_active_project_reviewer_read
 on public.works_invoice_drafts for select to authenticated
 using(exists(
  select 1 from public.works_project_access a
  join public.works_staff_grants g on g.user_id=a.user_id
  where a.project_id=works_invoice_drafts.project_id
   and a.user_id=(select auth.uid()) and a.active and a.project_role='reviewer'
   and g.active and g.role='reviewer'
 ));

create function public.works_invoice_amount_digest(
 p_subtotal bigint,p_tax bigint,p_third_party bigint,
 p_terms text,p_due date
) returns text language sql immutable set search_path=''
as $hash$
 select pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(
  p_subtotal::text||':'||p_tax::text||':'||p_third_party::text||':'||
  p_terms||':'||p_due::text,'UTF8')),'hex')
$hash$;
revoke all on function public.works_invoice_amount_digest(bigint,bigint,bigint,text,date)
 from public,anon,authenticated;
grant execute on function public.works_invoice_amount_digest(bigint,bigint,bigint,text,date)
 to authenticated;

create function public.works_create_controlled_invoice(
 p_project uuid,p_reference text,p_description text,p_tax bigint,
 p_due date,p_reason text
) returns table(invoice_id uuid,outcome text)
language plpgsql security definer set search_path=''
as $draft$
declare caller uuid; project record; issuer record; inserted_id uuid;
begin
 caller:=auth.uid();
 if caller is null or p_project is null or p_reference is null or
 length(pg_catalog.btrim(p_reference)) not between 5 and 60
 or p_reference !~ '^[A-Z0-9-]+$'
 or p_description is null or length(pg_catalog.btrim(p_description)) not between 20 and 1000
 or p_tax is null or p_tax<0 or p_tax>10000000000
 or p_due is null or p_due<current_date or p_due>current_date+interval '1 year'
 or p_reason is null or length(pg_catalog.btrim(p_reason)) not between 12 and 500
 then return query select null::uuid,'invalid'::text; return; end if;
 if not exists(select 1 from public.works_finance_release_controls
    where operation='invoice_issuance' and enabled=true)
 then return query select null::uuid,'disabled'::text; return; end if;
 if coalesce(auth.jwt()->>'aal','')<>'aal2'
 then return query select null::uuid,'mfa_required'::text; return; end if;
 if not exists(select 1 from public.works_staff_grants g
  join public.works_project_access a on a.user_id=g.user_id
  where g.user_id=caller and g.active and g.role='lead'
   and a.project_id=p_project and a.active and a.project_role='lead')
 then return query select null::uuid,'unauthorized'::text; return; end if;
 select p.id,p.proposal_id,p.stage,q.status,q.price_cents,q.third_party_cents,
  q.terms_version,q.currency,q.enquiry_id into project
 from public.works_projects p
 join public.works_proposals q on q.id=p.proposal_id
 where p.id=p_project and q.status='accepted' for update of p;
 if not found then return query select null::uuid,'project_not_accepted'::text; return; end if;
 if project.stage not in ('planning','delivery','client_review','handover')
 then return query select null::uuid,'invalid_stage'::text; return; end if;
 select c.* into issuer from public.works_finance_release_controls c
 where c.operation='invoice_issuance' and c.enabled=true;
 if project.currency<>'ZAR' or issuer.approved_terms_version<>project.terms_version
 then return query select null::uuid,'terms_or_currency_mismatch'::text; return; end if;
 if project.price_cents + project.third_party_cents + p_tax>10000000000
 then return query select null::uuid,'over_limit'::text; return; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_reference,49));
 if exists(select 1 from public.works_invoice_drafts where invoice_ref=p_reference)
 then return query select null::uuid,'reference_conflict'::text; return; end if;
 insert into public.works_invoice_drafts(
  project_id,proposal_id,invoice_ref,description,currency,
  subtotal_cents,tax_cents,third_party_cents,terms_version,due_on,created_by,
  legal_issuer,tax_policy_version)
 values(p_project,project.proposal_id,p_reference,pg_catalog.btrim(p_description),
  'ZAR',project.price_cents,p_tax,project.third_party_cents,
  project.terms_version,p_due,caller,issuer.legal_issuer,issuer.approved_tax_policy)
 returning id into inserted_id;
 insert into public.works_w5_events(project_id,actor_id,event_type,reason)
 values(p_project,caller,'invoice_drafted',pg_catalog.btrim(p_reason));
 return query select inserted_id,'drafted'::text;
end $draft$;

-- Independent reviewer may approve a specific immutable invoice amount digest.
create function public.works_review_controlled_invoice(
 p_invoice uuid,p_reason text
) returns text language plpgsql security definer set search_path=''
as $review$
declare caller uuid; invoice record; digest text;
begin
 caller:=auth.uid();
 if caller is null or p_invoice is null or p_reason is null or
 length(pg_catalog.btrim(p_reason)) not between 12 and 500
 then return 'invalid'; end if;
 if not exists(select 1 from public.works_finance_release_controls
    where operation='invoice_issuance' and enabled)
 then return 'disabled'; end if;
 if coalesce(auth.jwt()->>'aal','')<>'aal2' then return 'mfa_required'; end if;
 select * into invoice from public.works_invoice_drafts where id=p_invoice for update;
 if not found or invoice.status<>'draft' then return 'not_draft'; end if;
 if caller=invoice.created_by then return 'self_review_denied'; end if;
 if not exists(select 1 from public.works_finance_release_controls
   where operation='invoice_issuance' and enabled
    and legal_issuer=invoice.legal_issuer
    and approved_tax_policy=invoice.tax_policy_version
    and approved_terms_version=invoice.terms_version)
 then return 'policy_changed'; end if;
 if not exists(select 1 from public.works_staff_grants g
  join public.works_project_access a on a.user_id=g.user_id
  where g.user_id=caller and g.active and g.role='reviewer'
   and a.project_id=invoice.project_id and a.active and a.project_role='reviewer')
 then return 'unauthorized'; end if;
 digest:=public.works_invoice_amount_digest(invoice.subtotal_cents,
  invoice.tax_cents,invoice.third_party_cents,invoice.terms_version,invoice.due_on);
 insert into public.works_invoice_independent_reviews(
  invoice_id,reviewer_id,reason,review_digest)
 values(invoice.id,caller,pg_catalog.btrim(p_reason),digest)
 on conflict(invoice_id) do nothing;
 if not found then return 'already_reviewed'; end if;
 update public.works_invoice_drafts set status='approved_for_issue'
  where id=invoice.id;
 insert into public.works_w5_events(project_id,actor_id,event_type,reason)
 values(invoice.project_id,caller,'invoice_reviewed',pg_catalog.btrim(p_reason));
 return 'reviewed';
end $review$;

-- Issuance is only an auditable state change; this function never sends,
-- collects or refunds money, creates provider payment links or contacts users.
create function public.works_issue_controlled_invoice(
 p_invoice uuid,p_reason text
) returns text language plpgsql security definer set search_path=''
as $issue$
declare caller uuid; invoice record; reviewer uuid; issuer record; digest text;
begin
 caller:=auth.uid();
 if caller is null or p_invoice is null or p_reason is null or
  length(pg_catalog.btrim(p_reason)) not between 12 and 500
 then return 'invalid'; end if;
 if coalesce(auth.jwt()->>'aal','')<>'aal2' then return 'mfa_required'; end if;
 select * into issuer from public.works_finance_release_controls
 where operation='invoice_issuance' and enabled=true;
 if not found then return 'disabled'; end if;
 select * into invoice from public.works_invoice_drafts where id=p_invoice for update;
 if not found or invoice.status<>'approved_for_issue' then return 'not_approved'; end if;
 if invoice.terms_version<>issuer.approved_terms_version
  or invoice.legal_issuer<>issuer.legal_issuer
  or invoice.tax_policy_version<>issuer.approved_tax_policy
 then return 'terms_changed'; end if;
 if not exists(select 1 from public.works_proposals q
 where q.id=invoice.proposal_id and q.status='accepted'
 and q.price_cents=invoice.subtotal_cents
 and q.third_party_cents=invoice.third_party_cents
 and q.terms_version=invoice.terms_version)
 then return 'accepted_quote_changed'; end if;
 if not exists(select 1 from public.works_staff_grants g
  join public.works_project_access a on a.user_id=g.user_id
  where g.user_id=caller and g.active and g.role='lead'
   and a.project_id=invoice.project_id and a.active and a.project_role='lead')
 then return 'unauthorized'; end if;
 digest:=public.works_invoice_amount_digest(invoice.subtotal_cents,
  invoice.tax_cents,invoice.third_party_cents,invoice.terms_version,invoice.due_on);
 select r.reviewer_id into reviewer from public.works_invoice_independent_reviews r
 join public.works_staff_grants g on g.user_id=r.reviewer_id
 join public.works_project_access a on a.user_id=r.reviewer_id
 where r.invoice_id=invoice.id and r.review_digest=digest
  and r.reviewer_id<>caller and g.active and g.role='reviewer'
  and a.project_id=invoice.project_id and a.active and a.project_role='reviewer';
 if reviewer is null then return 'independent_review_missing'; end if;
 update public.works_invoice_drafts set status='issued' where id=invoice.id;
 insert into public.works_w5_events(project_id,actor_id,event_type,reason)
 values(invoice.project_id,caller,'invoice_issued',pg_catalog.btrim(p_reason));
 return 'issued';
end $issue$;

revoke all on function public.works_create_controlled_invoice(uuid,text,text,bigint,date,text)
 from public,anon,authenticated;
revoke all on function public.works_review_controlled_invoice(uuid,text)
 from public,anon,authenticated;
revoke all on function public.works_issue_controlled_invoice(uuid,text)
 from public,anon,authenticated;
grant execute on function public.works_create_controlled_invoice(uuid,text,text,bigint,date,text)
 to authenticated;
grant execute on function public.works_review_controlled_invoice(uuid,text)
 to authenticated;
grant execute on function public.works_issue_controlled_invoice(uuid,text)
 to authenticated;
commit;
