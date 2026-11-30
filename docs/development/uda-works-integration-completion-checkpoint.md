# UDA Works — integrated completion checkpoint (30 November 2026)

**Status: DEVELOPMENT INTEGRATION / NO-GO FOR LIVE CLIENT OPERATIONS.** This branch stacks on W6 Draft PR #39 and therefore includes the work from W2–W5. It adds independently reviewed W3 quotation issuance, supervised W4 contributor assignments, and a private file-metadata security foundation. No production operations have been enabled, and none of the review-only SQL is an approved hosted migration.

## New integrated workflow controls

1. **Quotation review and issue:** `docs/sql/works_integration_quote_issue_review.sql` defines a private per-proposal issue review, independently verified active reviewer and distinct active lead. The reviewer approves the exact SHA-256 scope digest, and a lead may issue that exact draft once. Concurrent/stale/altered proposals are rejected and audited. It does **not** deliver the quote to a real customer or establish contract acceptance.
2. **Staff APIs:** `/api/works/staff/proposals/review` and `.../issue` are gated behind `WORKS_W3_ISSUANCE_ENABLED=true`, verified Auth, active staff role, an exact trusted Origin, bounded JSON and a database-side role recheck.
3. **Supervised assignments:** `docs/sql/works_integration_supervised_assignments_review.sql` adds private, operator-provisioned skill/eligibility clearances and separate independent reviewer sign-off for a given project, candidate and named lead. The lead may assign only a cleared candidate with the skills required, qualified active supervision and a project already in delivery. Client grants cannot activate and a candidate cannot self-approve.
4. **Assignment APIs:** `/api/works/staff/projects/assignments/review` and `.../assign` require `WORKS_W4_ASSIGNMENTS_ENABLED=true`, project-scoped active reviewer/lead permission and DB authorization. Absent flags, all APIs return 503 without writing data.
5. **Private artifacts:** `docs/sql/works_integration_private_artifacts_review.sql` separates project artifact metadata from storage keys. Only scanned, rights-cleared metadata can be read by active non-client project members through RLS. No raw key reads, object uploads or signed URLs are offered. Object scanning and actual storage integration remain unbuilt.
6. **Tests:** `scripts/works/works-integration-quote-verify.sql`, `works-integration-assignment-verify.sql` and `works-integration-artifacts-verify.sql` are wired to disposable PostgreSQL 16 CI after the W2–W5 fixtures. `tests/learn/works-integration-private-operations.spec.mjs` verifies default-closed HTTP routes. W6 still requires exact-head green CI and independent real-identity staging tests.

## What cannot be called complete yet

- Real client contact delivery, invitation/verification and written acceptance of the exact quote, all bound to approved lawful terms and an auditable identity.
- W4 truly secure client portal activation and private object storage with malware scanning, signed URLs, ownership and revocation; the current file registry stores metadata only.
- W5 legal invoicing/tax/refund policy, actual verified provider sandbox signatures and reconciliation, compliant ledger/audit, and a supported aftercare team.
- Full journey with multiple real *non-production* Auth identities and independently verified RLS, revocation and recovery.
- External privacy, safeguarding and business approval decisions, plus rollback rehearsal, on the exact release commit.
- CI for these **new** integration commits has not yet been confirmed. The Vercel preview currently reports a provider build-rate-limit condition; this is not equivalent to an application build pass.

## Release rules

- W1 PR #35, W2 PR #34, W3 PR #36, W4 PR #37, W5 PR #38, W6 PR #39 and this PR must remain Draft.
- Do not apply `docs/sql/*_review.sql` to hosted Supabase.
- Do not set the enabling flags or expose real client records, payments or confidential files.
- No implied quote issuance, signed contract, monetary transfer, client invitation or project assignment has occurred.
- W6 manifest remains explicitly **NO_GO** until every blocking requirement has independently verifiable evidence and founder authorization.

This is a development acceptance candidate, not a business operating system ready for production.
