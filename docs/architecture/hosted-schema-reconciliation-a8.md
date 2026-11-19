# UDA A8 — hosted schema baseline and safe deployment reconciliation

**Status: read-only discovery and disposable PostgreSQL test harness added on 18 November 2026; hosted reconciliation proposal NOT APPROVED OR EXECUTED.** Do not modify hosted SQL history, user records, account statuses, permissions, production deployment settings or billing under this document.

## Read-only observations verified against current hosted UDA Supabase project

Project ID: `hgemgzzywqzbydqhpjct` (do not include keys in documentation). SQL inspection was **SELECT only** against metadata, with no user data returned.

- `supabase_migrations.schema_migrations` API listing reported **only** `20261112132405_restrict_rls_auto_enable_execution`.
- `public.member_profiles` exists, with `user_id`, `username`, `is_minor`, `account_status`, `created_at`, `updated_at`. This one table uses authenticated `member_read_own_profile` (SELECT) and `active_member_update_own_username` (UPDATE) policies, as expected from the foundation review.
- `private.member_identity` exists, including protected `legal_name`, `date_of_birth`, `adult_verified_at`, `identity_verified_at` and timestamps. The existence of a private DOB column **does not authorize collecting or storing DOB** under unapproved A2-E0.
- `private.role_assignments` exists, including `user_id`, role key/scope, `granted_by`, grant timestamp and revocation fields. **Existence of this table does not imply anyone has appointment/activation authority.**
- No `pg_policies` rows were reported for the two inspected private tables. Additional **read-only** `pg_class`/ACL checks confirmed RLS enabled on all three foundation tables. The roles `anon` and `authenticated` have no SELECT on either private table; `authenticated` has SELECT but no INSERT/DELETE on `public.member_profiles`, and `anon` has no SELECT there. This does not prove every row/column-level boundary, as those still require runtime JWT/RLS tests.
- **Important grant finding:** `has_table_privilege('service_role','public.member_profiles','SELECT')` returned **false** while it returned **true** for both private foundation tables. This matches the repository review draft, which does not grant service_role access to `member_profiles`. A future trusted activation backend must choose and implement a properly reviewed DB access boundary, rather than assume service-role reads/writes work or broadly grant privileged access now. No changes made.

## Disposable CI test harness — verified on PR #5

- `scripts/db/ci-bootstrap.sql` creates a **fictional** minimal `auth.users` table, `auth.uid()` and test-only `anon`, `authenticated`, `service_role` roles on a temporary PostgreSQL 16 service container, **named `uda_ci_only`**. Both SQL scripts refuse to run if `current_database()` is not `uda_ci_only`; the workflow explicitly configures that disposable database name.
- The `.github/workflows/validate-foundation-db.yml` workflow applies the **existing, unchanged** `docs/sql/identity_foundation_review.sql` draft *only to that disposable CI database*. This review draft is **not a migration and must never be replayed on hosted UDA**.
- `scripts/db/foundation-rls.test.sql` exercises pending-user username update denial, cross-member read/update denial, active-user own-username update, protected private-table access denial, forbidden update to `account_status`, unauthenticated read denial, table RLS enabled state, and table/column privilege boundaries.
- Tests use static fictional UUIDs and `SET ROLE` with a simulated `request.jwt.claim.sub`; they are PostgreSQL policy checks **not a substitute for full Supabase Auth JWT/API integration tests**.
- The GitHub job is scoped to PR changes in the SQL draft, test scripts or workflow (plus manual dispatch), uses no UDA credentials, service tokens or hosted DB connection, and does not add a vendor subscription. GitHub Actions usage is subject to the existing plan limits.
- Two accidental malformed PostgreSQL dollar-quoting delimiters in the initial DB guards were corrected on the draft branch. A new `scripts/db/ci-fixtures.test.mjs` static safety suite, called by `validate.yml`, now checks the guard syntax, ordering, disposable DB target, and expected negative test coverage before runtime SQL tests are attempted.
- **Verification update (19 November 2026):** [Disposable database CI run 44426399360](https://github.com/Tarliza/uda-platform/actions/runs/44426399360) and [application CI run 44426399588](https://github.com/Tarliza/uda-platform/actions/runs/44426399588) completed successfully for commit `324d6cc`. The disposable database workflow includes isolated PostgreSQL role/RLS checks, PostgREST API checks and local Supabase Auth session lifecycle tests. These do not validate hosted deployment parity.

**Caution:** A database-name guard is only an accidental-use defense, not a guarantee against deliberate misconfiguration. Test scripts must still only be invoked by trusted workflows on isolated containers; never reuse project production credentials.

## Read-only security advisory findings (18 November 2026)

- Supabase Security Advisor reported `rls_enabled_no_policy` (INFO) for `private.member_identity` and `private.role_assignments`. These are deliberately closed private tables with RLS on and **no member policies**; do not fix by granting broad `authenticated` or `anon` access. Review role grants and future least-privilege trusted backend design. [Advisor explanation](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy).
- Supabase Security Advisor reported `auth_leaked_password_protection` (WARN): leaked-password protection disabled. Review whether enabling this feature is available on the existing free plan, its effect on current auth, and user-facing password policy before modifying settings. [Password protection guide](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection).
- Vercel project metadata reports the latest deployment is READY but **Vercel Authentication protection applies to all deployments**. `live:false` means this must not be described as a public launch. No deployment/protection settings were changed.
- **Updated 19 November:** Both GitHub CI workflows passed at commit `324d6cc` (see verification links above). Historical CI status here does not assert the success of future draft commits.

## Safe remediation sequence — future review, not migration script

1. **Freeze hosted writes during reconciliation.** Keep current protected deployment, public signup disabled and existing synthetic profiles pending. No manual backfill or role grants.
2. **Inventory** each hosted foundation table, constraints, indexes, grants, RLS enablement/force settings, policies, functions/triggers and schema exposure using read-only metadata queries. Avoid SELECT of identity values unless separately required and authorized.
3. Compare the hosted state to the repo's foundation SQL and previously reviewed PR #2/#3/#4 history. Identify manually applied SQL not present in migration ledger. Record precise discrepancies.
4. Generate a **review-only baseline migration** that reconstructs foundation state for a fresh empty nonproduction database. Prove it works on a disposable/test database and that applying it against existing populated hosted state would **not** be appropriate.
5. Decide a controlled migration-history reconciliation method only after independent review; do not insert fictitious entries or run a blind migration against a live host. If ledger repair is ever required, establish exact checksums and documented sign-off.
6. Add new adult trust levels, private approvals/audit and minor consent only through separately reviewed migrations with tested SQL/RLS/ACL boundaries and an explicit, protected deployment plan.
7. Run real user-scoped synthetic JWT negative cases: pending denial, private identity inaccessible, no self-activation, no cross-child or cross-cohort reads, revoked role denial, and audit failures block actions.
8. Obtain explicit approval before changing a hosted project, public authentication flow, production environment variables, Vercel protection, Supabase integration flags, paid services or actual user statuses.

## Risk note

The current hosted `member_profiles` status model is `pending|active|restricted|suspended`. The newly approved three-level **adult trust design** is **not** a current schema feature. Do not interpret `is_minor=true` as a verified age or `active` as mentor, guardian, reviewer or Works authority. Future baseline member access should be separated from verified capability-specific and privileged scoped grants after approvals.

## A8 questions for UDA owner (later, not blocking safe offline development)

- Can UDA use an additional **free, protected** nonproduction environment within current plan limits, or should isolated local/CI-only schema tests be used until costs are manageable?
- Who approves baseline reconciliation, schema migration and release to the hosted project? No person is silently appointed.
- What rollback and backup strategy is feasible without paid upgrades, with verified recovery?
- At what point can protected deployment previews be made available to invited reviewers, without enabling real registration or exposing sensitive data?

**Current action:** documentation, read-only hosted metadata checks and disposable-CI test harness only. No hosted SQL migrations, table changes, new users, activation or Vercel setting changes.

## 19 November 2026 — hosted grant parity spot-check (read-only)

A second, **metadata-only** SQL inspection confirmed RLS enabled on all three foundation tables. The \`member_profiles\` policies remain own-row SELECT and active-own-row username UPDATE. No private-table member policies were present. Direct \`has_table_privilege\` and \`has_column_privilege\` checks reported:

| Operation | \`anon\` | \`authenticated\` | \`service_role\` |
| --- | --- | --- | --- |
| Select \`public.member_profiles\` | No | Yes (own-row RLS still applies) | **No** |
| Insert \`public.member_profiles\` | Not assessed | No | **No** |
| Update \`public.member_profiles.username\` | Not assessed | Yes (only within approved RLS policy) | Not assessed |
| Update \`public.member_profiles.account_status\` | Not assessed | No | Not assessed |
| Select \`private.member_identity\` | Not assessed | No | Yes |
| Select \`private.role_assignments\` | Not assessed | No | Yes |

These are PostgreSQL privilege results, not proof that a future trusted activation service is correctly authorized. In particular, \`service_role\` has neither SELECT nor INSERT on the public profile table, so future provisioning/activation flows **must not assume an administrative Supabase client can read or create profiles**. The current lack of grants is deliberately left unchanged; propose a minimal reviewed access path after the owner approves authority and hosted migration reconciliation. No SQL schema, permissions, auth settings, user records or migration ledger entries were changed during this inspection.
