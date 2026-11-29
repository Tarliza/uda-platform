# UDA Learn: protected adult project-submission pilot

**Status:** DRAFT IMPLEMENTATION. No hosted migration or release approval. Relates to draft PR #31 and launch issue #16.

## Current workflow

An existing **active adult** member can submit one first-attempt project per pathway (Web Development, Python Programming, Data Analysis) as 40–4000 characters of bounded plain text. The authenticated Next.js server action revalidates the user with Supabase Auth, checks the current member profile in the database and derives learner identity from the server session. Postgres RLS additionally checks that same account and fails closed for anonymous, pending, suspended and minor users.

A reviewer cannot assign themselves. A trusted staff/database process must first provision a submission-specific assignment; RLS limits a reviewer to assigned submissions and immediately removes their access when the assignment is revoked. Reviewer UI and server action allow **requesting revisions**, with constructive written feedback, but do not yet change the submission status, grant acceptance, award competency or enable verified certificates. The learner can read only their own feedback.

The pilot is **disabled by default**. To test it in a disposable environment only, set the server-only environment variable `UDA_PROJECT_SUBMISSIONS_PILOT=1` and configure the disposable Supabase Auth, profiles and all three reviewed SQL files. Do **not** enable this flag in production until the required policy, permissions, migrations and E2E acceptance are approved.

## Implemented components

- `src/app/member/project-evidence-form.tsx`, `submit-project-evidence.ts` — text evidence intake with server-side account checks.
- `src/app/member/own-project-submissions.tsx` — own first-attempt project metadata and feedback.
- `src/app/member/assigned-project-reviews.tsx`, `project-revision-form.tsx`, `request-project-revision.ts` — assigned-reviewer project text and revision guidance.
- `docs/sql/project_submissions_review_20261129.sql` — review-only RLS schema, NOT a hosted migration.
- `scripts/learning/project-submission-rls-verify.sql` — isolated SQL ownership/revocation tests.
- `tests/integration/project-submission.spec.mjs` — disposable Supabase Auth and Next.js 320px learner-to-mentor browser journey.
- `.github/workflows/project-review.yml` — PostgreSQL, TypeScript/build and isolated browser CI.

## Blocks before launch

1. Hosted identity and migration-history reconciliation; audited, CLI-generated migrations and rollback/recovery verification.
2. Trusted mentor vetting, role verification, assignment/revocation and immutable review audit.
3. File uploads: a private Supabase Storage bucket with explicit ownership and reviewer policies, safe file size/types, malware/abuse screening, confidential download rules and retention/deletion policy. **No file upload currently exists**. File paths supplied by a browser are not accepted as evidence.
4. Versioned project attempt/resubmission workflow, concurrency/idempotency checks, independent acceptance, evidence review and appeals; team/competency verification and certificates require independent review.
5. Minor/guardian safeguards, supervised communications and youth-safe access; current pilot refuses under-18 accounts.
6. Real mobile/offline accessibility review, abuse/rate-limit controls, hosted protected-preview acceptance with explicitly approved disposable test accounts and final owner launch decision.

**Privacy:** Do not submit real personal data, credentials or confidential client information during pilot tests. Real members and hosted Supabase are out of scope. No main merge, live activation or production deployment is authorized by this draft.
