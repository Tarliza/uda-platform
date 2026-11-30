-- Synthetic, disposable W3 quotation review/issuance integration test.
-- Requires the W2-W5 SQL fixtures; all changes roll back.
do $grants$
begin
 if not (select relrowsecurity from pg_class
   where oid='public.works_proposal_issue_reviews'::regclass)
 then raise exception 'W3 issue review RLS missing'; end if;
 if has_table_privilege('authenticated','public.works_proposal_issue_reviews','SELECT')
 or has_table_privilege('authenticated','public.works_proposal_issue_reviews','INSERT')
 or has_table_privilege('anon','public.works_proposal_issue_reviews','SELECT')
 then raise exception 'W3 issue evidence exposed to browser'; end if;
 raise notice 'PASS: independent proposal issue reviews are RLS-private';
end $grants$;
begin;
update public.works_staff_grants set active=true
 where user_id='00000000-0000-4000-8000-000000000003' and role='reviewer';
update public.works_enquiries set stage='feasibility'
 where id=(select enquiry_id from public.works_proposals where version=1 limit 1);
select set_config('test.works.proposal_id',
 (select id::text from public.works_proposals where version=1 limit 1),true);
select set_config('test.works.digest',
 (select scope_digest from public.works_proposals where version=1 limit 1),true);
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000004',true);
do $lead$
declare outcome text;
begin
 select public.works_issue_reviewed_proposal(
 current_setting('test.works.proposal_id')::uuid,
 current_setting('test.works.digest'),
 'Quotation requires independent verification before issuing') into outcome;
 if outcome<>'independent_review_missing' then
  raise exception 'Lead issued unreviewed quote: %',outcome; end if;
 raise notice 'PASS: lead cannot issue quote without separate active reviewer';
end $lead$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
do $reviewer$
declare outcome text;
begin
 select public.works_review_proposal_for_issue(
 current_setting('test.works.proposal_id')::uuid,
 repeat('b',64),'Tampered version digest must be rejected') into outcome;
 if outcome<>'stale_or_ineligible' then
  raise exception 'Reviewer accepted altered quote: %',outcome; end if;
 select public.works_review_proposal_for_issue(
 current_setting('test.works.proposal_id')::uuid,
 current_setting('test.works.digest'),
 'Independent reviewer validated fictional quote version and scope') into outcome;
 if outcome<>'reviewed' then raise exception 'Reviewer blocked: %',outcome; end if;
 select public.works_review_proposal_for_issue(
 current_setting('test.works.proposal_id')::uuid,
 current_setting('test.works.digest'),
 'Duplicate review must not create duplicate evidence') into outcome;
 if outcome<>'already_reviewed' then raise exception 'Review duplicated: %',outcome; end if;
 raise notice 'PASS: independent reviewer verifies exact digest once';
end $reviewer$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000004',true);
do $issue$
declare outcome text;
begin
 select public.works_issue_reviewed_proposal(
 current_setting('test.works.proposal_id')::uuid,
 current_setting('test.works.digest'),
 'Lead approved reviewed scope for synthetic quote issuance') into outcome;
 if outcome<>'issued' then raise exception 'Reviewed quote issue failed: %',outcome; end if;
 select public.works_issue_reviewed_proposal(
 current_setting('test.works.proposal_id')::uuid,
 current_setting('test.works.digest'),
 'Second issuance should be rejected as stale') into outcome;
 if outcome<>'stale_or_ineligible' then raise exception 'Duplicate issue accepted: %',outcome; end if;
 raise notice 'PASS: lead issues only independently reviewed exact quote once';
end $issue$;
reset role;
do $audit$
declare n integer;
begin
 select count(*) into n from public.works_proposal_events
 where proposal_id=current_setting('test.works.proposal_id')::uuid
 and action in ('issue_reviewed','issued');
 if n<>2 then raise exception 'Expected 2 attributed review/issuance audit records, got %',n; end if;
 raise notice 'PASS: distinct reviewer and issuer both create audited events';
end $audit$;
rollback;
