# UDA Learn — server-side progress command contract (design/test)

This feature is **not live**. It adds a tested command boundary for a future authenticated, database-backed progress service without enabling registration, using hosted Supabase, or opening the private learning tables.

## Why
Optional browser-only checkpoints are not verified, portable learner progress. We need a controlled backend command that cannot be tricked into updating another learner's records or granting competence.

## Supported future operation
- A verified authenticated learner saves the known course unit's status as `in_progress` or `completed`.
- The trusted server determines the learner identity from the validated session, checks the *current* account status, enrollment, safeguarding, revocation, and scoped entitlement.
- It then commits in one database transaction with the current revision, an idempotency key and an audit record, or fails closed. The user cannot submit an identity, role, safeguarding flag or competency award in the command body.
- All **12** unit keys across the 3 initial pathways are allowlisted, including each pathway's introductory lesson.

## What this PR does
- Pure, injected repository command in `scripts/learning/progress-command.mjs`, **not imported by the live Next.js server or browser**.
- Test-only fake repository verifies once-only writing, cross-identity body denial, current-authority gates, replay/stale revision denial and adapter failure.
- Existing GitHub app CI runs `node --test scripts/learning/*.test.mjs`, including these cases.

## What is still required before the live feature
1. Approved safeguarding for adults and minors, secure registration, active session validation and scoped course enrollment.
2. CLI-generated and reviewed migration for the private learning tables, tested in isolated Supabase Auth/PostgREST, plus approved hosted rollout; current `docs/sql/learning_foundation_review.sql` remains **unapplied**.
3. An independently reviewed server-only database adapter with atomic compare-and-swap/idempotency/audit, checked ownership and age policy. Never trust client-supplied session fields, flags or IDs, nor `user_metadata`.
4. Real read-your-own progress endpoint and learner dashboard, verified JWT/RLS isolation, test of concurrent saves and session revocation.
5. Unambiguous distinction between lesson completion and **independently verified competency**. Marking a unit completed never creates a skill badge or certificate.

**Do not** set a production flag, deploy hosted migrations, call a Supabase service key, or claim real progress persistence on the strength of this test contract.
