# UDA A8 — hosted schema baseline and safe deployment reconciliation

**Status: read-only discovery completed on 18 November 2026; reconciliation proposal NOT APPROVED OR EXECUTED.** Do not modify hosted SQL history, user records, account statuses, permissions, production deployment settings or billing under this document.

## Read-only observations verified against current hosted UDA Supabase project

Project ID: `hgemgzzywqzbydqhpjct` (do not include keys in documentation). SQL inspection was **SELECT only** against metadata, with no user data returned.

- `supabase_migrations.schema_migrations` API listing reported **only** `20261112132405_restrict_rls_auto_enable_execution`.
- `public.member_profiles` exists, with `user_id`, `username`, `is_minor`, `account_status`, `created_at`, `updated_at`. This one table uses authenticated `member_read_own_profile` (SELECT) and `active_member_update_own_username` (UPDATE) policies, as expected from the foundation review.
- `private.member_identity` exists, including protected `legal_name`, `date_of_birth`, `adult_verified_at`, `identity_verified_at` and timestamps. The existence of a private DOB column **does not authorize collecting or storing DOB** under unapproved A2-E0.
- `private.role_assignments` exists, including `user_id`, role key/scope, `granted_by`, grant timestamp and revocation fields. **Existence of this table does not imply anyone has appointment/activation authority.**
- No `pg_policies` rows were reported for the two inspected private tables. This is **not** a complete assessment of grants, RLS status or exposed APIs; future review must inspect ACLs, table RLS flags, functions, triggers and runtime JWT negative cases.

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

**Current action:** documentation and synthetic/offline tests only. No SQL migrations, table changes, new users, activation or Vercel setting changes.
