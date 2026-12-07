# Hosted UDA Supabase schema deployment — 20 November 2026

**Supabase project:** `hgemgzzywqzbydqhpjct` (`uda-platform`), still protected and not publicly launched. **Existing account statuses and all member records were left untouched.**

## Recorded migrations

| Version | Name | Outcome |
| --- | --- | --- |
| `20261112132405` | `restrict_rls_auto_enable_execution` | Pre-existing permission repair, retained |
| `20261120105157` | `verify_preexisting_identity_baseline_20261120` | Succeeded; verifies pre-existing foundation without recreating it |
| `20261120105250` | `adult_learner_unit_progress_rls_20261120` | Succeeded; creates self-recorded course progress table, ownership RLS and revision trigger |

The original identity tables were created manually in the hosted SQL Editor. **The first new migration is only an identity verification checkpoint, not a reconstruction of that historical schema.** A fresh local database must be given an independently tested full identity schema baseline before applying subsequent migrations. Do not blindly replay `docs/sql/identity_foundation_review.sql` into the already-populated hosted project, or fabricate a full original-history entry. The Supabase CLI was not available here; versions above are genuine version identifiers returned by the connected Supabase migration ledger, not locally invented CLI migration filenames.

## Exact identity checkpoint SQL

Retrieved from `supabase_migrations.schema_migrations`. It was executed **before** the learning progress table existed and should never be replayed in its current form now that the progress table exists.

```sql
-- UDA verified pre-existing identity baseline (2026-11-20).
-- This DOES NOT recreate or claim to have created the legacy tables.
-- The legacy tables were created manually; the managed migration ledger
-- records only that their minimum safe structural baseline was checked.
-- Do not remove, activate, disclose or rewrite existing account records.
DO $verify$
BEGIN
 IF (SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
     WHERE (n.nspname,c.relname) IN
      (('public','member_profiles'),('private','member_identity'),('private','role_assignments'))
       AND c.relkind='r' AND c.relrowsecurity)=3 IS NOT TRUE THEN
   RAISE EXCEPTION 'UDA identity baseline RLS mismatch';
 END IF;
 IF (SELECT count(*) FROM pg_policies
     WHERE (schemaname,tablename) IN
     (('public','member_profiles'),('private','member_identity'),('private','role_assignments')))<>2 THEN
   RAISE EXCEPTION 'UDA identity baseline policy count mismatch';
 END IF;
 IF NOT has_table_privilege('authenticated','public.member_profiles','SELECT')
   OR NOT has_column_privilege('authenticated','public.member_profiles','username','UPDATE')
   OR has_column_privilege('authenticated','public.member_profiles','account_status','UPDATE')
   OR has_column_privilege('authenticated','public.member_profiles','is_minor','UPDATE')
   OR has_table_privilege('anon','public.member_profiles','SELECT')
   OR has_table_privilege('authenticated','private.member_identity','SELECT')
   OR has_table_privilege('authenticated','private.role_assignments','SELECT')
   OR has_schema_privilege('authenticated','private','USAGE')
   OR has_schema_privilege('anon','private','USAGE')
 THEN RAISE EXCEPTION 'UDA identity baseline ACL mismatch'; END IF;
 IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.member_profiles'::regclass
 AND conname='member_profiles_username_check')
 OR NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public'
 AND tablename='member_profiles' AND policyname='member_read_own_profile'
 AND cmd='SELECT' AND qual LIKE '%auth.uid()%')
 OR NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public'
 AND tablename='member_profiles' AND policyname='active_member_update_own_username'
 AND cmd='UPDATE' AND qual LIKE '%account_status%' AND with_check LIKE '%account_status%')
 THEN RAISE EXCEPTION 'UDA identity baseline constraint/policy mismatch'; END IF;
 IF to_regclass('public.learner_unit_progress') IS NOT NULL
 THEN RAISE EXCEPTION 'UDA learning progress already exists; baseline must precede it'; END IF;
END
$verify$;
```

## Learning progress migration and security verification

The second new migration executed `docs/sql/learner_unit_progress_review.sql` **unchanged** from PR #29 commit `1a3ecf62cced743dc498f30a5f49c8a1aff78d1f`. The file's original "review only" heading reflects its pre-deployment state; this document and the hosted migration ledger record the actual deployment. **Do not execute its CREATE statements again.**

Live post-migration metadata checks confirmed:
- `public.learner_unit_progress` exists with **0 rows** after deployment.
- RLS is enabled and **FORCED**, with **three policies** requiring current active, non-minor status and ownership.
- The `authenticated` role has SELECT/INSERT and UPDATE permission only for `status` and `revision`; not for owner or course-key fields.
- The `anon` and `service_role` roles have no SELECT on progress.
- The `enforce_uda_unit_progress_revision` trigger exists.
- GitHub run `44721139862` passed full application/browser and isolated PostgreSQL Auth/RLS unit tests, including denying progress after account suspension.
- Existing security advisor results remain: two intentional INFO RLS/no-policy notices on the sealed private identity/role tables, and the existing WARN that leaked-password protection is disabled.

## Remaining production-release checks

1. Test a truly authorized **active adult** account against hosted Supabase, without changing pending accounts merely to make a test pass.
2. Verify actual sign-in, save, cross-refresh persistence, stale/replayed writes, sign-out, suspended-user access denial, and isolation between separately authorized users with distinct JWTs.
3. Verify mobile keyboard access and screen readers on the protected preview; ensure the progress UI never awards or implies independent competency.
4. Build a clean-stack reproducible CLI migration history and reconcile the manually created identity foundation in a safe staging environment.
5. Keep PR #29 **draft and unmerged** until authenticated E2E acceptance succeeds. Continue Vercel Deployment Protection and closed public registration.

No minor accounts, mentor accounts, privileged roles, public community registration, Works intake, certificates, or paid infrastructure were enabled.
