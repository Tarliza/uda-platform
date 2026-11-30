-- W5 independently reviewed invoices: synthetic disposable test only.
-- No payment provider or commercial issuer activated.
do $off$
begin
 if exists(select 1 from public.works_finance_release_controls
  where operation='invoice_issuance' and enabled)
 then raise exception 'Invoice issuance is enabled by default'; end if;
 if has_table_privilege('authenticated','public.works_finance_release_controls','UPDATE')
 or has_table_privilege('authenticated','public.works_invoice_independent_reviews','INSERT')
 then raise exception 'Browser can approve finance controls'; end if;
 raise notice 'PASS: finance release switch defaults OFF; independent reviews are private';
end $off$;

begin;
update public.works_proposals set status='accepted',issued_at=now()
 where version=1;
update public.works_enquiries set stage='accepted'
 where id=(select enquiry_id from public.works_proposals where version=1);
update public.works_staff_grants set active=true
 where user_id='00000000-0000-4000-8000-000000000003' and role='reviewer';
update public.works_project_access set active=true
 where project_id=(select id from public.works_projects where code='SYN-W4-ONE')
 and user_id='00000000-0000-4000-8000-000000000003';
select set_config('test.finance.project',
 (select id::text from public.works_projects where code='SYN-W4-ONE'),true);
select set_config('request.jwt.claims','{"aal":"aal2"}',true);
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000004',true);
do $off$
declare result record;
begin
 select * into result from public.works_create_controlled_invoice(
 current_setting('test.finance.project')::uuid,'SYN-W5-ISSUE-1',
 'Synthetic invoice scope for controlled service quotation',
 0,'2027-01-15','Invoice must stay disabled until legal issuer approved');
 if result.outcome<>'disabled' then raise exception 'Invoice bypassed default OFF: %',result.outcome; end if;
 raise notice 'PASS: lead cannot create invoice before independent finance activation';
end $off$;
reset role;
update public.works_finance_release_controls set
 enabled=true,legal_issuer='Fictional UDA test seller',
 approved_tax_policy='synthetic tax review policy v1',
 approved_terms_version='draft-terms-v1'
where operation='invoice_issuance';
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
do $wrong$
declare result record;
begin
 select * into result from public.works_create_controlled_invoice(
 current_setting('test.finance.project')::uuid,'SYN-W5-WRONG-ROLE',
 'Unauthorized test client may not issue an invoice',
 0,'2027-01-15','Wrong project member must not create billing records');
 if result.outcome<>'unauthorized' then raise exception 'Wrong member billed client: %',result.outcome; end if;
 raise notice 'PASS: unrelated member cannot create invoice';
end $wrong$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000004',true);
do $draft$
declare result record;
begin
 select * into result from public.works_create_controlled_invoice(
 current_setting('test.finance.project')::uuid,'SYN-W5-ISSUE-1',
 'Synthetic invoice scope for accepted quotation',
 0,'2027-01-15','Project lead drafted invoice after accepted exact quotation');
 if result.outcome<>'drafted' or result.invoice_id is null
 then raise exception 'Invoice draft failed: %',result.outcome; end if;
 perform set_config('test.finance.invoice',result.invoice_id::text,true);
 select * into result from public.works_create_controlled_invoice(
 current_setting('test.finance.project')::uuid,'SYN-W5-ISSUE-1',
 'Second synthetic request must not create duplicate invoice',
 0,'2027-01-15','Duplicate invoice reference must not be accepted');
 if result.outcome<>'reference_conflict' then raise exception 'Duplicate invoice created: %',result.outcome; end if;
 raise notice 'PASS: authorized lead creates exact accepted-quote invoice once';
end $draft$;
do $self$
declare result text;
begin
 select public.works_review_controlled_invoice(
 current_setting('test.finance.invoice')::uuid,
 'Invoice creator must not be their own independent reviewer') into result;
 if result<>'self_review_denied' then raise exception 'Self review was allowed: %',result; end if;
 select public.works_issue_controlled_invoice(
 current_setting('test.finance.invoice')::uuid,
 'Unreviewed invoice cannot be issued') into result;
 if result<>'not_approved' then raise exception 'Unreviewed invoice issued: %',result; end if;
 raise notice 'PASS: author cannot self-review or issue unapproved invoice';
end $self$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
do $reviewer$
declare result text;
begin
 select public.works_review_controlled_invoice(
 current_setting('test.finance.invoice')::uuid,
 'Independent reviewer confirmed synthetic amount and issuer approval') into result;
 if result<>'reviewed' then raise exception 'Invoice review failed: %',result; end if;
 raise notice 'PASS: independent project reviewer validates frozen invoice amount digest';
end $reviewer$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000004',true);
do $issue$
declare result text;
begin
 select public.works_issue_controlled_invoice(
 current_setting('test.finance.invoice')::uuid,
 'Lead authorized test invoice issuance after separate review') into result;
 if result<>'issued' then raise exception 'Issue failed: %',result; end if;
 select public.works_issue_controlled_invoice(
 current_setting('test.finance.invoice')::uuid,
 'Repeated issuance cannot issue twice') into result;
 if result<>'not_approved' then raise exception 'Repeated issue accepted: %',result; end if;
 raise notice 'PASS: reviewed invoice issued once, replay denied';
end $issue$;
reset role;
do $audit$
declare n integer; total bigint; state text;
begin
 select count(*) into n from public.works_w5_events
 where event_type in ('invoice_drafted','invoice_reviewed','invoice_issued');
 if n<>3 then raise exception 'Expected three finance audit records, got %',n; end if;
 select total_cents,status into total,state from public.works_invoice_drafts
 where id=current_setting('test.finance.invoice')::uuid;
 if total<>650000 or state<>'issued' then
 raise exception 'Invoice amounts/status diverged: % / %',total,state; end if;
 raise notice 'PASS: issued invoice has exact integer-cent total, with 3 audit events';
end $audit$;
rollback;
