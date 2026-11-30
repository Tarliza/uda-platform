# UDA Works W5 — finance readiness, handover and aftercare

**30 November 2026. Status: development-only, stacked Draft.** W5 builds on W4 PR #37; W1 PR #35, W2 PR #34 and W3 PR #36 remain protected. **No real invoices, funds, refunds, payment links, account activation, customer data or hosted schema changes are approved.**

## W5 responsibilities

1. **Billing readiness:** An authorized legal seller/invoice issuer, South African tax review, approved payment policy, agreed W3 scope, customer identity, explicit third-party expenses and client payment terms. No invented VAT rate or charge.
2. **Financial records:** Use integer ZAR cents, immutable provider event identifiers and verified webhook signatures, provider-level idempotency, atomic reconciliation, balanced/refund audit history, safe status transitions. Never handle card PAN/CVV or send live payment requests until the lawful provider and operating controls are approved.
3. **Handover:** Independent QA evidence, exact client acceptance, domain/source/account ownership, access transfer, tested backups and restoration, documented warranty/support terms, and client acknowledgement.
4. **Aftercare:** Restricted support requests, triage, severity escalation, agreed response hours/coverage, maintenance responsibility, backup schedule, retention/deletion, and incidents.
5. **Access:** Project-specific active memberships. Project leads can inspect only their own invoice draft, handover and support summaries. Contributors may inspect own project support summaries but never finances. Revoked members see nothing. Client portal grants still cannot activate; no customer-facing service is offered yet.

## W5 initial code and SQL

- `scripts/works/w5-finance-handover-contract.mjs`: pure validations for bill drafts, trustworthy provider evidence, finance authorization, handover checks and support issues. These never charge, approve money, or complete handover.
- `scripts/works/w5-finance-handover-contract.test.mjs`: validates rejection of fabricated states, financial injection, non-integer amounts, unverified events, unauthorized refunds and omitted sign-offs.
- `docs/sql/works_w5_finance_aftercare_review.sql`: **review-only** five-table schema for invoice drafts, verified payment-event references, handover, support and events, all with RLS and deny-by-default privileges. Provider events/audit have no browser SELECT. There are **no write RPCs**.
- `scripts/works/works-w5-isolation-verify.sql`: disposable SQL assertions for grants, project isolation, stale/revoked permissions, invoice arithmetic, provider replay uniqueness and blocked premature handover.
- `/works/staff/finance`: independently disabled, read-only project-lead draft invoice review with no issue/pay/refund actions. Requires `WORKS_W5_FINANCE_ENABLED=true`, `WORKS_W5_DB_READY=true`, and W4 project gate; user must hold active staff lead role and active project-level lead membership (verified through RLS).
- `/works/staff/aftercare`: independently disabled, read-only tickets and handover review, with verified staff identity and RLS membership scope; requires `WORKS_W5_AFTERCARE_ENABLED=true`, `WORKS_W5_DB_READY=true` and W4 project gate. Client submission and completion actions remain off.
- `tests/learn/works-w5-default-off-gates.spec.mjs`: Playwright tests that ensure the finance/aftercare pages return 404 and the public Works page contains no checkout.
- `works_create_support_ticket`: authenticated active project member check, per-day per-project cap, idempotency-key conflict detection, trusted authorship, single audit event and cross-project denial. No direct browser table writes.
- `POST /api/works/projects/support`: independently disabled unless `WORKS_W5_SUPPORT_WRITES_ENABLED=true`, `WORKS_W5_DB_READY=true`, `WORKS_W4_PROJECTS_ENABLED=true`. Requires verified Auth, live project membership, trusted origin, bounded input and database-side revalidation. It is not a public or client-facing support intake.
- `scripts/works/works-w5-support-create-verify.sql`: disposable replay, wrong-project, revoked-member and audit scenarios. Browser test verifies 503 when disabled.
- W5 SQL should run in CI after synthetic W4 fixture scripts, never against production.

## Remaining features and acceptance

- [ ] Founder approval of legal issuer, terms, tax treatment, invoice and refund authority, dispute policy and payment processor or offline bank-transfer approach.
- [ ] Provider sandbox integration: verified signatures on raw webhook bytes, durable event inbox and deduplication, no card storage; explicit two-person finance release review; reconciliation with external provider and failure/chargeback handling.
- [ ] Actual authenticated invoice creation/issuance and approval workflow bound to accepted W3 proposal, amounts, audit, idempotency and staff authorization.
- [ ] Private scoped handover workflow with independent QA evidence, client sign-off and evidence export. Final client permissions require verified adult identity and separate W4 authorization.
- [ ] Support ticket submission/triage, retention and escalation, genuine staff ownership and alert handling; realistic client-access revocation and cross-project integration tests.
- [ ] Security/privacy/legal review, backups and restore exercise, operational support SLA, release rollback and explicit approval to enable any deployment flag.

**Launch gate:** W5 should remain a Draft, with no merges, live payments, real tax/invoice commitments, hosted migrations, client portal activation or production feature toggles.
