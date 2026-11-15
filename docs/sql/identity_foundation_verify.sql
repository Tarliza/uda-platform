-- Safe read-only verification after applying the reviewed SQL.
-- Run in Supabase SQL Editor on the explicitly selected UDA project.
select
  has_table_privilege('anon','public.member_profiles','SELECT') as guest_can_read,
  has_table_privilege('authenticated','public.member_profiles','SELECT') as member_can_read_own_subject_to_rls,
  has_column_privilege('authenticated','public.member_profiles','username','UPDATE') as username_update_allowed_subject_to_rls,
  has_column_privilege('authenticated','public.member_profiles','is_minor','UPDATE') as minor_flag_update_allowed,
  has_table_privilege('authenticated','private.member_identity','SELECT') as member_can_read_identity,
  has_table_privilege('authenticated','private.role_assignments','INSERT') as member_can_grant_role;
-- Expected: false, true, true, false, false, false.

select n.nspname as schema_name, c.relname as table_name,
       c.relrowsecurity as rowsecurity, c.relforcerowsecurity as force_rowsecurity
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where (n.nspname = 'public' and c.relname = 'member_profiles')
   or (n.nspname = 'private' and c.relname in ('member_identity','role_assignments'))
order by schema_name, table_name;
-- Expected: all three tables show rowsecurity=true.

select schemaname, tablename, policyname, roles, cmd, qual, with_check
from pg_policies
where (schemaname='public' and tablename='member_profiles')
   or (schemaname='private' and tablename in ('member_identity','role_assignments'))
order by schemaname, tablename, policyname;
-- Expected: two self-only policies on member_profiles; none on private tables.
