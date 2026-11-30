-- Isolated end-to-end RLS tests, synthetic identities only.
-- Run AFTER scripts/learning/db-test-fixture.sql, db-auth-test-fixture.sql
-- and docs/sql/works_w2_private_intake_review.sql.
do $audit$
begin
 if not (select bool_and(c.relrowsecurity) from pg_class c
   join pg_namespace n on n.oid=c.relnamespace
   where n.nspname='public' and c.relname in
    ('works_enquiries','works_staff_grants','works_enquiry_contacts','works_enquiry_events'))
 then raise exception 'W2 RLS missing'; end if;
 if has_table_privilege('anon','public.works_enquiries','SELECT')
    or has_table_privilege('anon','public.works_enquiries','INSERT')
    or has_table_privilege('authenticated','public.works_enquiries','INSERT')
    or has_table_privilege('authenticated','public.works_enquiries','UPDATE')
    or has_table_privilege('anon','public.works_enquiry_contacts','SELECT')
    or has_table_privilege('authenticated','public.works_staff_grants','UPDATE')
 then raise exception 'W2 dangerous API grant'; end if;
 raise notice 'PASS: RLS on four tables and no anonymous/write/contact grants';
end $audit$;

insert into public.works_staff_grants(user_id,role,active)
  values ('00000000-0000-4000-8000-000000000001','intake',true),
         ('00000000-0000-4000-8000-000000000003','reviewer',false),
         ('00000000-0000-4000-8000-000000000004','lead',true);
with added as (
  insert into public.works_enquiries(service,goal,desired_pages,consent_version)
    values ('business_site','A fictional client requires a brochure website for training.',
            'Home, About, Services','test-only') returning id
)
insert into public.works_enquiry_contacts(enquiry_id,contact_name,contact_email)
 select id,'Synthetic Client','nobody@example.invalid' from added;

begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
do $deny$
declare n int;
begin
 select count(*) into n from public.works_enquiries;
 if n <> 0 then raise exception 'Unrelated authenticated user read client requests'; end if;
 select count(*) into n from public.works_staff_grants;
 if n <> 0 then raise exception 'Unrelated user read staff grants'; end if;
 select count(*) into n from public.works_enquiry_contacts;
 if n <> 0 then raise exception 'Unrelated user read contact records'; end if;
 raise notice 'PASS: unrelated authenticated user sees no enquiries or grants';
end $deny$;
rollback;

begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
do $deny$
declare n int;
begin
 select count(*) into n from public.works_enquiries;
 if n <> 0 then raise exception 'Revoked staff read enquiries'; end if;
 select count(*) into n from public.works_enquiry_contacts;
 if n <> 0 then raise exception 'Revoked staff read contact records'; end if;
 raise notice 'PASS: inactive staff grant has no queue access';
end $deny$;
rollback;

begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $allow$
declare n int;
begin
 select count(*) into n from public.works_enquiries;
 if n <> 1 then raise exception 'Active staff could not read queue'; end if;
 select count(*) into n from public.works_staff_grants;
 if n <> 1 then raise exception 'Active staff sees other grants or none'; end if;
 select count(*) into n from public.works_enquiry_contacts;
 if n <> 1 then raise exception 'Active intake staff cannot read contact records'; end if;
 raise notice 'PASS: current staff identity may read scoped queue, contacts and own grant';
end $allow$;
rollback;

begin;
set local role anon;
do $deny$
begin
 if has_table_privilege(current_user,'public.works_enquiries','SELECT')
 then raise exception 'Anonymous can read enquiries'; end if;
 raise notice 'PASS: anonymous role has no enquiry access';
end $deny$;
rollback;

begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000004',true);
do $restricted$
declare n integer;
begin
 select count(*) into n from public.works_enquiries;
 if n <> 1 then raise exception 'Active lead could not read general queue'; end if;
 select count(*) into n from public.works_enquiry_contacts;
 if n <> 0 then raise exception 'Active lead improperly accessed intake-only contact PII'; end if;
 raise notice 'PASS: active non-intake staff may see summary, not contact PII';
end $restricted$;
rollback;
