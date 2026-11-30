-- Disposable PostgreSQL only: service-role worker leases and completion.
begin;
insert into public.works_notification_outbox(enquiry_id,event)
  select id,'enquiry_received' from public.works_enquiries
  order by created_at limit 1;
set local role service_role;
do $outbox$
declare
  claimed record;
  again record;
  result boolean;
begin
  select * into claimed from public.works_claim_notification();
  if claimed.outbox_id is null or claimed.claim_token is null then
    raise exception 'Worker could not claim pending notification'; end if;
  select * into again from public.works_claim_notification();
  if found then raise exception 'Leased notification was claimed twice'; end if;
  select public.works_finish_notification(
    claimed.outbox_id,'99999999-9999-4999-8999-999999999999',true
  ) into result;
  if result is distinct from false then raise exception 'Wrong claim token completed message'; end if;
  select public.works_finish_notification(claimed.outbox_id,claimed.claim_token,true) into result;
  if result is distinct from true then raise exception 'Correct worker token failed'; end if;
  select * into again from public.works_claim_notification();
  if found then raise exception 'Delivered notification was reclaimed'; end if;
  raise notice 'PASS: exclusive claim, token match and delivery completion';
end $outbox$;
rollback;
