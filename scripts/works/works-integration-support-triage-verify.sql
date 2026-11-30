-- Disposable authenticated W5 support lifecycle verification.
begin;
select set_config('test.works.support_ticket',
 (select id::text from public.works_support_tickets
  where summary='Synthetic mobile menu issue' limit 1),true);
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $wrong$
declare v text;
begin
 select public.works_transition_support_ticket(
 current_setting('test.works.support_ticket')::uuid,'new','triaged',
 'Contributor cannot triage support tickets',null) into v;
 if v<>'unauthorized' then raise exception 'Contributor triaged ticket: %',v; end if;
 raise notice 'PASS: contributor cannot triage a support ticket';
end $wrong$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000004',true);
do $lead$
declare v text;
begin
 select public.works_transition_support_ticket(
 current_setting('test.works.support_ticket')::uuid,'new','triaged',
 'Authorized lead reviewed fictional incident',null) into v;
 if v<>'updated' then raise exception 'Lead triage failed: %',v; end if;
 select public.works_transition_support_ticket(
 current_setting('test.works.support_ticket')::uuid,'new','triaged',
 'Repeated ticket transition must be stale',null) into v;
 if v<>'stale_status' then raise exception 'Replay accepted: %',v; end if;
 select public.works_transition_support_ticket(
 current_setting('test.works.support_ticket')::uuid,'triaged','resolved',
 'Skip to resolution must be rejected','Synthetic evidence of repair') into v;
 if v<>'invalid_transition' then raise exception 'Invalid transition allowed: %',v; end if;
 select public.works_transition_support_ticket(
 current_setting('test.works.support_ticket')::uuid,'triaged','in_progress',
 'Lead began synthetic support investigation',null) into v;
 if v<>'updated' then raise exception 'Progress change failed: %',v; end if;
 select public.works_transition_support_ticket(
 current_setting('test.works.support_ticket')::uuid,'in_progress','resolved',
 'Closure requires actual evidence',null) into v;
 if v<>'resolution_evidence_required' then raise exception 'Missing evidence allowed: %',v; end if;
 select public.works_transition_support_ticket(
 current_setting('test.works.support_ticket')::uuid,'in_progress','resolved',
 'Reviewer verified fictional issue addressed',
 'Reproduced and verified fictional mobile-menu correction') into v;
 if v<>'updated' then raise exception 'Evidence-backed resolution failed: %',v; end if;
 raise notice 'PASS: lead triage, valid progress, evidence-backed resolution and replay denial';
end $lead$;
reset role;
do $audit$
declare n integer;
begin
 select count(*) into n from public.works_w5_events
  where actor_id='00000000-0000-4000-8000-000000000004'
    and event_type in ('support_triaged','support_in_progress','support_resolved');
 if n<>3 then raise exception 'Expected three support events, got %',n; end if;
 raise notice 'PASS: each authorized support transition appends one audit event';
end $audit$;
rollback;
