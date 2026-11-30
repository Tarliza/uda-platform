-- W4 supervised contribution: independent pre-reviewed, age-safe assignment.
-- REVIEW-ONLY. Disposable PostgreSQL after W2-W5 + W3 integration review.
begin;
create table public.works_candidate_clearances (
 project_id uuid not null references public.works_projects(id),
 candidate_id uuid not null references auth.users(id),
 verified_skills text[] not null,
 verified_by uuid not null references auth.users(id),
 conflict_cleared boolean not null default false,
 adult_or_supervised boolean not null default false,
 eligible boolean not null default false,
 reviewed_at timestamptz not null default now(),
 primary key(project_id,candidate_id),
 check (cardinality(verified_skills) between 1 and 20)
);
-- A grant requires a DIFFERENT reviewer from the lead assigning the work.
-- Written approval bound to candidate, project and named supervisor.
create table public.works_assignment_reviews (
 project_id uuid not null references public.works_projects(id),
 candidate_id uuid not null references auth.users(id),
 supervisor_id uuid not null references auth.users(id),
 reviewer_id uuid not null references auth.users(id),
 reason text not null check(length(reason) between 12 and 500),
 reviewed_at timestamptz not null default now(),
 primary key(project_id,candidate_id),
 foreign key(project_id,candidate_id)
  references public.works_candidate_clearances(project_id,candidate_id),
 check(candidate_id<>supervisor_id and reviewer_id<>supervisor_id and reviewer_id<>candidate_id)
);
alter table public.works_candidate_clearances enable row level security;
alter table public.works_assignment_reviews enable row level security;
revoke all on public.works_candidate_clearances from public,anon,authenticated;
revoke all on public.works_assignment_reviews from public,anon,authenticated;
-- Clearances are entered ONLY by a separately authorized trusted test/admin
-- provisioning operation; no user or browser can grant own skills or age status.

create function public.works_review_assignment(
 p_project uuid,p_candidate uuid,p_supervisor uuid,p_reason text
) returns text language plpgsql security definer set search_path=''
as $review$
declare caller uuid;
begin
 caller:=auth.uid();
 if caller is null or p_project is null or p_candidate is null or
 p_supervisor is null or p_reason is null or
 length(pg_catalog.btrim(p_reason)) not between 12 and 500
 then return 'invalid'; end if;
 if caller=p_candidate or caller=p_supervisor or p_candidate=p_supervisor
 then return 'independence_required'; end if;
 if not exists(select 1 from public.works_staff_grants g
  join public.works_project_access a on a.user_id=g.user_id
  where g.user_id=caller and g.active=true and g.role='reviewer'
   and a.project_id=p_project and a.active=true and a.project_role='reviewer')
 then return 'unauthorized'; end if;
 if not exists(select 1 from public.works_project_access a
  where a.project_id=p_project and a.user_id=p_supervisor and
   a.active=true and a.project_role='lead')
 then return 'supervisor_missing'; end if;
 if not exists(select 1 from public.works_candidate_clearances c
  where c.project_id=p_project and c.candidate_id=p_candidate
   and c.conflict_cleared=true and c.adult_or_supervised=true
   and c.eligible=true and c.verified_by<>p_candidate)
 then return 'clearance_missing'; end if;
 insert into public.works_assignment_reviews
 (project_id,candidate_id,supervisor_id,reviewer_id,reason)
 values(p_project,p_candidate,p_supervisor,caller,pg_catalog.btrim(p_reason))
 on conflict(project_id,candidate_id) do nothing;
 if not found then return 'already_reviewed'; end if;
 insert into public.works_project_events(project_id,actor_id,event_type,reason)
 values(p_project,caller,'assignment_reviewed',pg_catalog.btrim(p_reason));
 return 'reviewed';
end $review$;

create function public.works_assign_supervised_contributor(
 p_project uuid,p_candidate uuid,p_supervisor uuid,p_required_skills text[],p_reason text
) returns text language plpgsql security definer set search_path=''
as $assign$
declare caller uuid;
begin
 caller:=auth.uid();
 if caller is null or p_project is null or p_candidate is null or
  p_supervisor is null or p_required_skills is null or
  cardinality(p_required_skills) not between 1 and 15 or
  p_reason is null or length(pg_catalog.btrim(p_reason)) not between 12 and 500
 then return 'invalid'; end if;
 if caller<>p_supervisor or caller=p_candidate then return 'unauthorized'; end if;
 perform pg_catalog.pg_advisory_xact_lock(
  pg_catalog.hashtextextended(p_project::text||p_candidate::text,61));
 if not exists(select 1 from public.works_staff_grants g
  join public.works_project_access a on a.user_id=g.user_id
  join public.works_projects p on p.id=a.project_id
  where g.user_id=caller and g.active=true and g.role='lead' and
    a.project_id=p_project and a.active=true and a.project_role='lead' and
    p.stage='delivery')
 then return 'lead_or_stage_missing'; end if;
 if not exists(select 1 from public.works_assignment_reviews r
  join public.works_staff_grants g on g.user_id=r.reviewer_id
  join public.works_project_access ra on
   ra.user_id=r.reviewer_id and ra.project_id=r.project_id
  join public.works_candidate_clearances c on
   c.project_id=r.project_id and c.candidate_id=r.candidate_id
  where r.project_id=p_project and r.candidate_id=p_candidate
    and r.supervisor_id=caller and r.reviewer_id<>caller
    and g.active=true and g.role='reviewer'
    and ra.active=true and ra.project_role='reviewer'
    and c.conflict_cleared and c.eligible and c.adult_or_supervised
    and p_required_skills <@ c.verified_skills)
 then return 'independent_clearance_missing'; end if;
 if exists(select 1 from public.works_project_access a
  where a.project_id=p_project and a.user_id=p_candidate and a.active)
 then return 'already_assigned'; end if;
 insert into public.works_project_access(project_id,user_id,project_role,active)
 values(p_project,p_candidate,'contributor',true)
 on conflict(project_id,user_id) do update
  set project_role='contributor',active=true,granted_at=pg_catalog.now();
 insert into public.works_project_events(project_id,actor_id,event_type,reason)
 values(p_project,caller,'contributor_assigned',pg_catalog.btrim(p_reason));
 return 'assigned';
end $assign$;

revoke all on function public.works_review_assignment(uuid,uuid,uuid,text)
 from public,anon,authenticated;
revoke all on function public.works_assign_supervised_contributor(uuid,uuid,uuid,text[],text)
 from public,anon,authenticated;
grant execute on function public.works_review_assignment(uuid,uuid,uuid,text)
 to authenticated;
grant execute on function public.works_assign_supervised_contributor(uuid,uuid,uuid,text[],text)
 to authenticated;
commit;
