-- W4 verified client project access, REVIEW-ONLY after W2-W5 + client identity.
-- Never apply to hosted Supabase without separate real-Auth/RLS acceptance.
begin;

-- Earlier W4 design intentionally blocks all active clients. Replace only
-- that specific safeguard when controlled, independently gated activation exists.
do $constraint$
declare target_constraint text;
begin
 select c.conname into target_constraint from pg_catalog.pg_constraint c
 where c.conrelid='public.works_project_access'::regclass
   and c.contype='c'
   and pg_catalog.pg_get_constraintdef(c.oid) ilike '%project_role%'
   and pg_catalog.pg_get_constraintdef(c.oid) ilike '%client%'
   and pg_catalog.pg_get_constraintdef(c.oid) ilike '%active%'
 limit 1;
 if target_constraint is null then
   raise exception 'Expected W4 active-client denial constraint not found';
 end if;
 execute pg_catalog.format(
 'alter table public.works_project_access drop constraint %I',
 target_constraint);
end $constraint$;

-- A client sees a project only while the original verified and independently
-- authorized client link is CURRENTLY active; Auth email has not changed;
-- the W3 quote is genuinely accepted, and client workflow DB switch is enabled.
-- This helper is callable only for the current authenticated user's own identity,
-- not for arbitrary supplied users or team-membership probing.
create function public.works_verified_client_project_visible(p_project uuid)
returns boolean language plpgsql stable security definer set search_path=''
as $visible$
declare caller uuid;
begin
 caller:=auth.uid();
 if caller is null or p_project is null then return false; end if;
 if not exists(select 1 from public.works_client_release_controls
    where operation='client_workflow' and enabled=true)
 then return false; end if;
 return exists(
  select 1 from public.works_projects project
   join public.works_proposals proposal on proposal.id=project.proposal_id
   join public.works_proposal_acceptance_evidence accepted
    on accepted.proposal_id=proposal.id and accepted.scope_digest=proposal.scope_digest
   join public.works_client_identity_links link on link.enquiry_id=proposal.enquiry_id
   join public.works_enquiry_contacts contact on contact.enquiry_id=link.enquiry_id
   join auth.users u on u.id=link.client_id
   join public.works_staff_grants intake on intake.user_id=link.intake_verified_by
   join public.works_staff_grants lead on lead.user_id=link.lead_authorized_by
  where project.id=p_project and proposal.status='accepted'
    and link.client_id=caller and link.active and link.revoked_at is null
    and intake.active and intake.role='intake'
    and lead.active and lead.role='lead'
    and u.email_confirmed_at is not null
    and pg_catalog.lower(pg_catalog.btrim(u.email))=
        pg_catalog.lower(pg_catalog.btrim(contact.contact_email))
    and exists(
      select 1 from public.works_project_access membership
      where membership.project_id=project.id
       and membership.user_id=caller and membership.active
       and membership.project_role='client'
    )
 );
end $visible$;

-- Add current verified-link check to every W4 client read surface.
drop policy w4_own_active_membership on public.works_project_access;
create policy w4_own_active_membership on public.works_project_access
 for select to authenticated using (
  user_id=(select auth.uid()) and active
  and (project_role<>'client'
      or public.works_verified_client_project_visible(project_id))
 );
drop policy w4_project_participant_read on public.works_projects;
create policy w4_project_participant_read on public.works_projects
 for select to authenticated using(exists(
  select 1 from public.works_project_access access
  where access.project_id=id and access.user_id=(select auth.uid())
    and access.active and (access.project_role<>'client'
      or public.works_verified_client_project_visible(id))
 ));
drop policy w4_milestone_participant_read on public.works_project_milestones;
create policy w4_milestone_participant_read on public.works_project_milestones
 for select to authenticated using(exists(
  select 1 from public.works_project_access access
  where access.project_id=public.works_project_milestones.project_id
   and access.user_id=(select auth.uid()) and access.active
   and (access.project_role<>'client'
     or public.works_verified_client_project_visible(
       public.works_project_milestones.project_id))
 ));

-- Only an active MFA-confirmed project lead may authorize one client, derived
-- from the already authorized enquiry link; never take a client ID from POST.
create function public.works_grant_verified_client_project(
 p_project uuid,p_reason text
) returns text language plpgsql security definer set search_path=''
as $grant$
declare caller uuid; owner_client uuid; existing_role text; existing_active boolean;
begin
 caller:=auth.uid();
 if caller is null or p_project is null or p_reason is null
    or length(pg_catalog.btrim(p_reason)) not between 12 and 500
 then return 'invalid'; end if;
 if not exists(select 1 from public.works_client_release_controls
    where operation='client_workflow' and enabled=true)
 then return 'disabled'; end if;
 if coalesce(auth.jwt()->>'aal','')<>'aal2'
 then return 'mfa_required'; end if;
 if not exists(select 1 from public.works_staff_grants g
   join public.works_project_access access on access.user_id=g.user_id
   where g.user_id=caller and g.active=true and g.role='lead'
     and access.project_id=p_project and access.project_role='lead' and access.active)
 then return 'unauthorized'; end if;
 perform pg_catalog.pg_advisory_xact_lock(
   pg_catalog.hashtextextended(p_project::text,93));
 select link.client_id into owner_client
 from public.works_projects project
  join public.works_proposals proposal on proposal.id=project.proposal_id
  join public.works_proposal_acceptance_evidence acceptance
    on acceptance.proposal_id=proposal.id and acceptance.scope_digest=proposal.scope_digest
  join public.works_client_identity_links link on link.enquiry_id=proposal.enquiry_id
  join public.works_enquiry_contacts contact on contact.enquiry_id=link.enquiry_id
  join auth.users u on u.id=link.client_id
  join public.works_staff_grants intake on intake.user_id=link.intake_verified_by
  join public.works_staff_grants approval_lead on approval_lead.user_id=link.lead_authorized_by
 where project.id=p_project and project.stage in ('planning','delivery','client_review')
  and proposal.status='accepted'
  and link.active and link.revoked_at is null
  and intake.active and intake.role='intake'
  and approval_lead.active and approval_lead.role='lead'
  and u.email_confirmed_at is not null
  and pg_catalog.lower(pg_catalog.btrim(u.email))=
    pg_catalog.lower(pg_catalog.btrim(contact.contact_email));
 if owner_client is null then return 'verified_client_missing'; end if;
 if owner_client=caller then return 'independence_required'; end if;
 select project_role,active into existing_role,existing_active
  from public.works_project_access where project_id=p_project
   and user_id=owner_client for update;
 if found and existing_role<>'client' then return 'role_conflict'; end if;
 if found and existing_active then return 'already_granted'; end if;
 insert into public.works_project_access(project_id,user_id,project_role,active)
 values(p_project,owner_client,'client',true)
 on conflict (project_id,user_id) do update
 set active=true,project_role='client',granted_at=pg_catalog.now();
 insert into public.works_project_events(project_id,actor_id,event_type,reason)
 values(p_project,caller,'verified_client_access_granted',pg_catalog.btrim(p_reason));
 return 'granted';
end $grant$;

revoke all on function public.works_verified_client_project_visible(uuid)
 from public,anon,authenticated;
revoke all on function public.works_grant_verified_client_project(uuid,text)
 from public,anon,authenticated;
grant execute on function public.works_verified_client_project_visible(uuid)
 to authenticated;
grant execute on function public.works_grant_verified_client_project(uuid,text)
 to authenticated;
commit;
