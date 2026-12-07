# UDA Learn — authenticated progress integration acceptance evidence

**Date:** 20 November 2026 (UTC)  
**PR:** #29 — `feat/learn-authenticated-progress-20261120`  
**Exact tested head:** `6948da8c9266e3d1c21dab9cfd32c1dd0d176b61`  
**GitHub Actions run:** https://github.com/Tarliza/uda-platform/actions/runs/44725502275  
**Result:** Five jobs passed. This is **isolated system integration acceptance, not hosted production acceptance**.

## Verified working behavior

1. The application typechecks, lints, builds, and passes mobile/browser/public course regressions.
2. Disposable PostgreSQL executes the same reviewed SQL used for the already-deployed `public.learner_unit_progress` table. Active adult ownership, pending/minor/anonymous exclusion, revision checks and immediate status revocation pass.
3. Disposable PostgreSQL exposed via pinned PostgREST `v12.2.12` verifies signed JWT calls over HTTP: own insert/read/update succeed; querying or updating another learner's records is ineffective; unauthorized inserts are denied; stale revision updates return no rows; invalid units and revision jumps are rejected; a suspended account's existing signed token cannot read or modify progress.
4. A **real disposable Supabase CLI/Auth stack** (Supabase CLI `2.39.2`, pinned in the CI definition) issues actual access/refresh tokens. The test confirms Auth identity, self-scoped Data API writes and reads, isolation from another account, pending and minor restrictions, optimistic revision increments, persistence across refreshed sessions, immediate suspension effect and rejection of a signed-out refresh token.
5. Neither test uses hosted credentials, actual members, a client-provided authorization flag, new external subscriptions or production key material. JWT secrets for the disposable PostgREST test are ephemeral.
6. The live hosted Supabase progress schema was previously deployed as migration `20261120105250_adult_learner_unit_progress_rls_20261120` and independently verified. See `docs/development/hosted-supabase-progress-migrations-20261120.md`. This test run **does not** mean real hosted application traffic was exercised.

## What is NOT verified, or available to public users

- The actual protected Vercel preview UI with an expressly approved active adult test account performing save → reload → second login, including browser session cookies, server actions, and refresh/logout.
- Production database read/write behavior with distinct real Supabase-issued hosted JWTs. All hosted profiles remain pending and do not have active-member feature authorization.
- Full original identity baseline reconstitution on an empty production-like database. The hosted verification checkpoint does not reconstruct the manually created legacy tables.
- Real account activation, adult identity verification, minor/guardian consent, review role delegation, MFA, mentor feedback, submissions, Connect membership, Works intake or certifications.

## Release gate

**PR #29 must remain draft and unmerged** until a properly authorized hosted active adult acceptance test is conducted and the protected preview workflow passes. Synthetic adult status changes inside isolated test databases are test fixtures, not approval to activate hosted UDA accounts.

Continue development of other securely separated features without declaring full UDA launch ready. Re-evaluate the change against any concurrent updates to PR #5 identity/safeguarding policy and account provisioning before release.
