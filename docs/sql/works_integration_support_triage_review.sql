-- W5 audited aftercare transitions, review-only in disposable PostgreSQL.
begin;
alter table public.works_support_tickets
 add column resolved_at timestamptz,
 add column resolution_note text
  check(resolution_note is null or length(resolution_note) between 12 and 500);
create function public.works_transition_support_ticket(
 p_ticket uuid,p_expected_status text,p_next_status text,
 p_reason text,p_resolution text default null
) returns text language plpgsql security definer set search_path=''
as $triage$
declare
 caller uuid;
 t record;
begin
 caller:=auth.uid();
 if caller is null or p_ticket is null or p_expected_status is null or p_next_status is null
   or p_reason is null or length(pg_catalog.btrim(p_reason)) not between 12 and 400
 then return 'invalid'; end if;
 select id,project_id,status into t
  from public.works_support_tickets where id=p_ticket for update;
 if not found then return 'not_found'; end if;
 if not exists (
  select 1 from public.works_project_access a
  join public.works_staff_grants g on g.user_id=a.user_id
  where a.project_id=t.project_id and a.user_id=caller and a.active=true
    and a.project_role='lead' and g.active=true and g.role='lead'
 ) then return 'unauthorized'; end if;
 if t.status<>p_expected_status then return 'stale_status'; end if;
 if not (
  (t.status='new' and p_next_status='triaged') or
  (t.status='triaged' and p_next_status='in_progress') or
  (t.status='in_progress' and p_next_status in ('waiting_for_client','resolved')) or
  (t.status='waiting_for_client' and p_next_status='in_progress') or
  (t.status='resolved' and p_next_status in ('closed','in_progress'))
 ) then return 'invalid_transition'; end if;
 if p_next_status='resolved' and
   (p_resolution is null or length(pg_catalog.btrim(p_resolution)) not between 12 and 500)
 then return 'resolution_evidence_required'; end if;
 update public.works_support_tickets set status=p_next_status,
  resolution_note=case when p_next_status='resolved' then pg_catalog.btrim(p_resolution)
   when p_next_status='in_progress' then null else resolution_note end,
  resolved_at=case when p_next_status='resolved' then pg_catalog.now()
   when p_next_status='in_progress' then null else resolved_at end
  where id=p_ticket;
 insert into public.works_w5_events(project_id,actor_id,event_type,reason)
 values(t.project_id,caller,'support_'||p_next_status,
   'Ticket '||p_ticket::text||': '||pg_catalog.btrim(p_reason));
 return 'updated';
end $triage$;
revoke all on function public.works_transition_support_ticket(uuid,text,text,text,text)
 from public,anon,authenticated;
grant execute on function public.works_transition_support_ticket(uuid,text,text,text,text)
 to authenticated;
commit;
