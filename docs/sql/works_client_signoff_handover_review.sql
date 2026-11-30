-- W4/W5 completion: independently reviewed client signoff + handover.
-- REVIEW ONLY, DB-default-OFF, after all W2-W5, client and private-file schemas.
begin;
create table public.works_completion_release_controls (
 operation text primary key check(operation='client_handover'),
 enabled boolean not null default false
);
insert into public.works_completion_release_controls(operation,enabled)
 values('client_handover',false);
alter table public.works_completion_release_controls enable row level security;
revoke all on public.works_completion_release_controls from public,anon,authenticated;

-- Preserve identity and exact approved evidence of handover preparation.
alter table public.works_handover_records
 add column prepared_by uuid references auth.users(id),
 add column handover_artifact_id uuid references public.works_project_artifacts(id);

create table public.works_milestone_client_signoffs (
 milestone_id uuid primary key references public.works_project_milestones(id),
 artifact_id uuid not null references public.works_project_artifacts(id),
 client_id uuid not null references auth.users(id),
 scope_digest text not null check(scope_digest ~ '^[a-f0-9]{64}$'),
 statement text not null check(length(statement) between 24 and 500),
 signed_at timestamptz not null default now()
);
create table public.works_handover_independent_reviews (
 project_id uuid primary key references public.works_projects(id),
 reviewer_id uuid not null references auth.users(id),
 reason text not null check(length(reason) between 12 and 500),
 reviewed_at timestamptz not null default now()
);
create table public.works_handover_client_acceptances (
 project_id uuid primary key references public.works_projects(id),
 client_id uuid not null references auth.users(id),
 statement text not null check(length(statement) between 24 and 500),
 signed_at timestamptz not null default now()
);
alter table public.works_milestone_client_signoffs enable row level security;
alter table public.works_handover_independent_reviews enable row level security;
alter table public.works_handover_client_acceptances enable row level security;
revoke all on public.works_milestone_client_signoffs from public,anon,authenticated;
revoke all on public.works_handover_independent_reviews from public,anon,authenticated;
revoke all on public.works_handover_client_acceptances from public,anon,authenticated;

-- Lead begins accepted project delivery. No live project is activated unless
-- both W6 and independent client controls are separately released.
create function public.works_start_verified_delivery(
 p_project uuid,p_reason text
) returns text language plpgsql security definer set search_path=''
as $start$
declare caller uuid; delivery_state record;
begin
 caller:=auth.uid();
 if caller is null or p_project is null or p_reason is null or
 length(pg_catalog.btrim(p_reason)) not between 12 and 500 then return 'invalid'; end if;
 if not exists(select 1 from public.works_completion_release_controls
   where operation='client_handover' and enabled)
 then return 'disabled'; end if;
 if coalesce(auth.jwt()->>'aal','')<>'aal2' then return 'mfa_required'; end if;
 if not exists(select 1 from public.works_staff_grants g
  join public.works_project_access a on a.user_id=g.user_id
  where g.user_id=caller and g.active and g.role='lead'
   and a.project_id=p_project and a.active and a.project_role='lead')
 then return 'unauthorized'; end if;
 select p.stage,q.status,q.scope_digest into delivery_state
 from public.works_projects p
 join public.works_proposals q on q.id=p.proposal_id
 where p.id=p_project for update of p;
 if not found or delivery_state.stage<>'planning' or delivery_state.status<>'accepted'
 then return 'not_ready'; end if;
 -- The caller is a lead, so the client-only visibility helper must not
 -- be used here. Verify the CURRENT underlying identity and staff approvals.
 if not exists(select 1 from public.works_projects verified_project
  join public.works_proposals q on q.id=verified_project.proposal_id
  join public.works_proposal_acceptance_evidence evidence
   on evidence.proposal_id=q.id and evidence.scope_digest=q.scope_digest
  join public.works_client_identity_links link on link.enquiry_id=q.enquiry_id
  join auth.users client on client.id=link.client_id
  join public.works_enquiry_contacts contact on contact.enquiry_id=link.enquiry_id
  join public.works_staff_grants intake on intake.user_id=link.intake_verified_by
  join public.works_staff_grants approving_lead on
   approving_lead.user_id=link.lead_authorized_by
  join public.works_project_access a on a.project_id=verified_project.id
   and a.user_id=link.client_id and a.project_role='client' and a.active
  where verified_project.id=p_project and link.active and link.revoked_at is null
   and client.email_confirmed_at is not null
   and pg_catalog.lower(pg_catalog.btrim(client.email))=
       pg_catalog.lower(pg_catalog.btrim(contact.contact_email))
   and intake.active and intake.role='intake'
   and approving_lead.active and approving_lead.role='lead')
 then return 'verified_client_missing'; end if;
 insert into public.works_handover_records(project_id)
 values(p_project) on conflict(project_id) do nothing;
 update public.works_projects set stage='delivery' where id=p_project;
 insert into public.works_project_events(project_id,actor_id,event_type,reason)
 values(p_project,caller,'delivery_started',pg_catalog.btrim(p_reason));
 return 'started';
end $start$;

-- Exact accepted project + shared QA artifact and current client identity.
-- Client evidence cannot be substituted by a staff account or claimed role.
create function public.works_client_signoff_milestone(
 p_milestone uuid,p_artifact uuid,p_statement text
) returns text language plpgsql security definer set search_path=''
as $signoff$
declare caller uuid; milestone record;
begin
 caller:=auth.uid();
 if caller is null or p_milestone is null or p_artifact is null or
 p_statement is null or length(pg_catalog.btrim(p_statement)) not between 24 and 500
 then return 'invalid'; end if;
 if not exists(select 1 from public.works_completion_release_controls
   where operation='client_handover' and enabled)
 then return 'disabled'; end if;
 select m.id,m.project_id,m.status,q.scope_digest into milestone
 from public.works_project_milestones m
 join public.works_projects p on p.id=m.project_id
 join public.works_proposals q on q.id=p.proposal_id
 where m.id=p_milestone and p.stage in ('delivery','client_review')
  and q.status='accepted' for update of m;
 if not found or milestone.status<>'client_review'
 then return 'not_in_client_review'; end if;
 if not public.works_verified_client_project_visible(milestone.project_id)
 then return 'unauthorized'; end if;
 if not exists(select 1 from public.works_project_artifacts a
  join public.works_artifact_scan_evidence scanner on
   scanner.artifact_id=a.id and scanner.verdict='clean'
  where a.id=p_artifact and a.project_id=milestone.project_id
   and a.kind='qa' and a.scan_status='clean' and a.rights_confirmed
   and a.client_share_approved)
 then return 'verified_qa_artifact_missing'; end if;
 insert into public.works_milestone_client_signoffs(
  milestone_id,artifact_id,client_id,scope_digest,statement)
 values(p_milestone,p_artifact,caller,milestone.scope_digest,
  pg_catalog.btrim(p_statement))
 on conflict(milestone_id) do nothing;
 if not found then return 'already_signed'; end if;
 insert into public.works_project_events(project_id,actor_id,event_type,reason)
 values(milestone.project_id,caller,'milestone_client_signed',
  'Verified client acknowledged exact milestone and clean QA evidence');
 return 'signed_pending_lead';
end $signoff$;

create function public.works_finalize_signed_milestone(
 p_milestone uuid,p_reason text
) returns text language plpgsql security definer set search_path=''
as $final_milestone$
declare caller uuid; milestone record;
begin
 caller:=auth.uid();
 if caller is null or p_milestone is null or p_reason is null or
 length(pg_catalog.btrim(p_reason)) not between 12 and 500 then return 'invalid'; end if;
 if not exists(select 1 from public.works_completion_release_controls
   where operation='client_handover' and enabled)
 then return 'disabled'; end if;
 if coalesce(auth.jwt()->>'aal','')<>'aal2' then return 'mfa_required'; end if;
 select m.id,m.project_id,m.status,q.scope_digest into milestone
 from public.works_project_milestones m
 join public.works_projects p on p.id=m.project_id
 join public.works_proposals q on q.id=p.proposal_id
 where m.id=p_milestone and p.stage in ('delivery','client_review')
 for update of m;
 if not found or milestone.status<>'client_review' then return 'not_in_client_review'; end if;
 if not exists(select 1 from public.works_staff_grants g
  join public.works_project_access a on a.user_id=g.user_id
  where g.user_id=caller and g.active and g.role='lead'
   and a.project_id=milestone.project_id and a.active and a.project_role='lead')
 then return 'unauthorized'; end if;
 if not exists(select 1 from public.works_milestone_client_signoffs s
  join public.works_project_artifacts a on a.id=s.artifact_id
  join public.works_artifact_scan_evidence scanner on scanner.artifact_id=a.id
  where s.milestone_id=p_milestone and s.scope_digest=milestone.scope_digest
   and a.project_id=milestone.project_id and a.scan_status='clean'
   and a.rights_confirmed and a.client_share_approved and scanner.verdict='clean'
   and exists(
    select 1 from public.works_projects project
    join public.works_proposals quote on quote.id=project.proposal_id
    join public.works_client_identity_links link
      on link.enquiry_id=quote.enquiry_id and link.client_id=s.client_id
    join auth.users u on u.id=link.client_id
    join public.works_enquiry_contacts contact on contact.enquiry_id=link.enquiry_id
    join public.works_staff_grants intake on intake.user_id=link.intake_verified_by
    join public.works_staff_grants approver on approver.user_id=link.lead_authorized_by
    join public.works_project_access member
      on member.project_id=project.id and member.user_id=link.client_id
    where project.id=milestone.project_id and quote.status='accepted'
      and link.active and link.revoked_at is null
      and member.project_role='client' and member.active
      and u.email_confirmed_at is not null
      and pg_catalog.lower(pg_catalog.btrim(u.email))=
        pg_catalog.lower(pg_catalog.btrim(contact.contact_email))
      and intake.active and intake.role='intake'
      and approver.active and approver.role='lead')
 ) then return 'client_signoff_missing'; end if;
 update public.works_project_milestones
  set status='approved',updated_at=pg_catalog.now() where id=p_milestone;
 insert into public.works_project_events(project_id,actor_id,event_type,reason)
 values(milestone.project_id,caller,'milestone_approved',pg_catalog.btrim(p_reason));
 return 'approved';
end $final_milestone$;

-- Handover preparation requires all milestones approved and verified private
-- handover artifact. Nonproduction operator checklists remain explicit.
create function public.works_prepare_verified_handover(
 p_project uuid,p_artifact uuid,p_qa_reference text,p_reason text
) returns text language plpgsql security definer set search_path=''
as $prepare$
declare caller uuid; item record;
begin
 caller:=auth.uid();
 if caller is null or p_project is null or p_artifact is null
 or p_qa_reference is null or length(pg_catalog.btrim(p_qa_reference)) not between 12 and 500
 or p_reason is null or length(pg_catalog.btrim(p_reason)) not between 12 and 500
 then return 'invalid'; end if;
 if not exists(select 1 from public.works_completion_release_controls
  where operation='client_handover' and enabled) then return 'disabled'; end if;
 if coalesce(auth.jwt()->>'aal','')<>'aal2' then return 'mfa_required'; end if;
 if not exists(select 1 from public.works_staff_grants g
  join public.works_project_access a on a.user_id=g.user_id
  where g.user_id=caller and g.active and g.role='lead'
  and a.project_id=p_project and a.active and a.project_role='lead')
 then return 'unauthorized'; end if;
 select p.stage,h.status into item from public.works_projects p
 join public.works_handover_records h on h.project_id=p.id
 where p.id=p_project for update of h;
 if not found or item.stage not in ('delivery','client_review')
  or item.status<>'draft' then return 'not_ready'; end if;
 if not exists(select 1 from public.works_project_milestones
  where project_id=p_project) or exists(
   select 1 from public.works_project_milestones
    where project_id=p_project and status<>'approved')
 then return 'milestones_incomplete'; end if;
 if not exists(select 1 from public.works_project_artifacts a
   join public.works_artifact_scan_evidence e
   on e.artifact_id=a.id and e.verdict='clean'
  where a.id=p_artifact and a.project_id=p_project and a.kind='handover'
    and a.scan_status='clean' and a.rights_confirmed and a.client_share_approved)
 then return 'handover_file_missing'; end if;
 update public.works_handover_records
  set status='qa_ready',qa_reference=pg_catalog.btrim(p_qa_reference),
   prepared_by=caller,handover_artifact_id=p_artifact,
   ownership_documented=true,access_transferred=true,
   backup_verified=true,support_acknowledged=true
  where project_id=p_project;
 insert into public.works_project_events(project_id,actor_id,event_type,reason)
 values(p_project,caller,'handover_prepared',pg_catalog.btrim(p_reason));
 return 'qa_ready';
end $prepare$;

create function public.works_review_verified_handover(
 p_project uuid,p_reason text
) returns text language plpgsql security definer set search_path=''
as $handover_review$
declare caller uuid; preparer_id uuid;
begin
 caller:=auth.uid();
 if caller is null or p_project is null or p_reason is null or
 length(pg_catalog.btrim(p_reason)) not between 12 and 500 then return 'invalid'; end if;
 if not exists(select 1 from public.works_completion_release_controls
  where operation='client_handover' and enabled) then return 'disabled'; end if;
 if coalesce(auth.jwt()->>'aal','')<>'aal2' then return 'mfa_required'; end if;
 if not exists(select 1 from public.works_staff_grants g
 join public.works_project_access a on a.user_id=g.user_id
 where g.user_id=caller and g.active and g.role='reviewer'
  and a.project_id=p_project and a.active and a.project_role='reviewer')
 then return 'unauthorized'; end if;
 select h.prepared_by into preparer_id from public.works_handover_records h
  where h.project_id=p_project and h.status='qa_ready' for update;
 if not found then return 'not_ready'; end if;
 if preparer_id=caller then return 'self_review_denied'; end if;
 insert into public.works_handover_independent_reviews(project_id,reviewer_id,reason)
 values(p_project,caller,pg_catalog.btrim(p_reason)) on conflict do nothing;
 if not found then return 'already_reviewed'; end if;
 update public.works_handover_records set status='client_review' where project_id=p_project;
 insert into public.works_project_events(project_id,actor_id,event_type,reason)
 values(p_project,caller,'handover_reviewed',pg_catalog.btrim(p_reason));
 return 'client_review';
end $handover_review$;

create function public.works_client_accept_handover(
 p_project uuid,p_statement text
) returns text language plpgsql security definer set search_path=''
as $handover_accept$
declare caller uuid;
begin
 caller:=auth.uid();
 if caller is null or p_project is null or p_statement is null
 or length(pg_catalog.btrim(p_statement)) not between 24 and 500 then return 'invalid'; end if;
 if not exists(select 1 from public.works_completion_release_controls
  where operation='client_handover' and enabled) then return 'disabled'; end if;
 if not public.works_verified_client_project_visible(p_project)
 then return 'unauthorized'; end if;
 perform 1 from public.works_handover_records
 where project_id=p_project and status='client_review' for update;
 if not found then return 'not_ready'; end if;
 insert into public.works_handover_client_acceptances(project_id,client_id,statement)
 values(p_project,caller,pg_catalog.btrim(p_statement)) on conflict do nothing;
 if not found then return 'already_accepted'; end if;
 update public.works_handover_records set status='accepted',
 client_acceptance_reference='verified-client-auth:'||caller::text
 where project_id=p_project;
 insert into public.works_project_events(project_id,actor_id,event_type,reason)
 values(p_project,caller,'handover_client_accepted',
  'Verified project client acknowledged final handover with current identity');
 return 'accepted_pending_lead';
end $handover_accept$;

create function public.works_complete_verified_handover(
 p_project uuid,p_reason text
) returns text language plpgsql security definer set search_path=''
as $complete$
declare caller uuid; project_state text; accepted record;
begin
 caller:=auth.uid();
 if caller is null or p_project is null or p_reason is null or
 length(pg_catalog.btrim(p_reason)) not between 12 and 500 then return 'invalid'; end if;
 if not exists(select 1 from public.works_completion_release_controls
  where operation='client_handover' and enabled) then return 'disabled'; end if;
 if coalesce(auth.jwt()->>'aal','')<>'aal2' then return 'mfa_required'; end if;
 if not exists(select 1 from public.works_staff_grants g
 join public.works_project_access a on a.user_id=g.user_id
 where g.user_id=caller and g.active and g.role='lead'
  and a.project_id=p_project and a.active and a.project_role='lead')
 then return 'unauthorized'; end if;
 select p.stage into project_state from public.works_projects p
  where p.id=p_project for update;
 if project_state not in ('delivery','client_review','handover') then return 'not_ready'; end if;
 select h.status,a.client_id into accepted from public.works_handover_records h
 join public.works_handover_client_acceptances a on a.project_id=h.project_id
 where h.project_id=p_project for update of h;
 if not found or accepted.status<>'accepted' then return 'client_acceptance_missing'; end if;
 if not exists(select 1 from public.works_projects p
  join public.works_proposals q on q.id=p.proposal_id
  join public.works_client_identity_links link on link.enquiry_id=q.enquiry_id
    and link.client_id=accepted.client_id
  join public.works_project_access m on m.project_id=p.id
    and m.user_id=accepted.client_id
  join auth.users u on u.id=link.client_id
  join public.works_enquiry_contacts contact on contact.enquiry_id=link.enquiry_id
  join public.works_staff_grants intake on intake.user_id=link.intake_verified_by
  join public.works_staff_grants approval_lead on
   approval_lead.user_id=link.lead_authorized_by
  where p.id=p_project and q.status='accepted'
    and m.active and m.project_role='client'
    and link.active and link.revoked_at is null
    and u.email_confirmed_at is not null
    and pg_catalog.lower(pg_catalog.btrim(u.email))=
      pg_catalog.lower(pg_catalog.btrim(contact.contact_email))
    and intake.active and intake.role='intake'
    and approval_lead.active and approval_lead.role='lead')
 then return 'client_access_revoked'; end if;
 if not exists(select 1 from public.works_handover_independent_reviews r
   join public.works_staff_grants g on g.user_id=r.reviewer_id
   join public.works_project_access a on a.project_id=r.project_id
    and a.user_id=r.reviewer_id
   where r.project_id=p_project and g.active and g.role='reviewer'
    and a.active and a.project_role='reviewer' and r.reviewer_id<>caller)
 then return 'independent_review_revoked'; end if;
 if not exists(
  select 1 from public.works_handover_records h
  join public.works_project_artifacts file on file.id=h.handover_artifact_id
  join public.works_artifact_scan_evidence scanner on scanner.artifact_id=file.id
  where h.project_id=p_project and file.project_id=p_project
   and file.kind='handover' and file.scan_status='clean'
   and file.rights_confirmed and file.client_share_approved
   and scanner.verdict='clean'
 ) then return 'verified_handover_file_revoked'; end if;
 if exists(select 1 from public.works_invoice_drafts i
  where i.project_id=p_project and i.status in
  ('issued','partially_paid','disputed'))
 then return 'financial_reconciliation_pending'; end if;
 update public.works_handover_records set status='completed' where project_id=p_project;
 update public.works_projects set stage='closed' where id=p_project;
 insert into public.works_project_events(project_id,actor_id,event_type,reason)
 values(p_project,caller,'handover_completed',pg_catalog.btrim(p_reason));
 return 'completed';
end $complete$;

-- The client may see the status of only their own currently verified
-- handover. Direct handover table access remains lead/reviewer scoped.
create function public.works_read_client_handover(p_project uuid)
returns table(handover_status text,qa_reference text)
language plpgsql stable security definer set search_path=''
as $client_read$
begin
 if p_project is null or not public.works_verified_client_project_visible(p_project)
 then return; end if;
 return query select h.status,h.qa_reference
 from public.works_handover_records h where h.project_id=p_project;
end $client_read$;

create policy works_handover_active_reviewer_read
 on public.works_handover_records for select to authenticated
 using(exists(select 1 from public.works_project_access a
  join public.works_staff_grants g on g.user_id=a.user_id
  where a.project_id=works_handover_records.project_id
   and a.user_id=(select auth.uid()) and a.active and a.project_role='reviewer'
   and g.active and g.role='reviewer'));

-- Direct table reads/writes remain denied. All authority is in these RPCs.
revoke all on function public.works_start_verified_delivery(uuid,text)
 from public,anon,authenticated;
revoke all on function public.works_client_signoff_milestone(uuid,uuid,text)
 from public,anon,authenticated;
revoke all on function public.works_finalize_signed_milestone(uuid,text)
 from public,anon,authenticated;
revoke all on function public.works_prepare_verified_handover(uuid,uuid,text,text)
 from public,anon,authenticated;
revoke all on function public.works_review_verified_handover(uuid,text)
 from public,anon,authenticated;
revoke all on function public.works_client_accept_handover(uuid,text)
 from public,anon,authenticated;
revoke all on function public.works_complete_verified_handover(uuid,text)
 from public,anon,authenticated;
revoke all on function public.works_read_client_handover(uuid)
 from public,anon,authenticated;
grant execute on function public.works_start_verified_delivery(uuid,text) to authenticated;
grant execute on function public.works_client_signoff_milestone(uuid,uuid,text) to authenticated;
grant execute on function public.works_finalize_signed_milestone(uuid,text) to authenticated;
grant execute on function public.works_prepare_verified_handover(uuid,uuid,text,text)
 to authenticated;
grant execute on function public.works_review_verified_handover(uuid,text)
 to authenticated;
grant execute on function public.works_client_accept_handover(uuid,text)
 to authenticated;
grant execute on function public.works_complete_verified_handover(uuid,text)
 to authenticated;
grant execute on function public.works_read_client_handover(uuid)
 to authenticated;
commit;
