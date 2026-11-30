# UDA Works W5 — controlled invoice preparation and independent review

**Status: development-only, all switches OFF.** This branch builds on the protected private-file and client-identity branches. No legal seller, approved VAT/tax position, bank account or payment provider has been selected or activated by this PR.

## Functional changes
- `docs/sql/works_controlled_invoice_review.sql` defines private finance release controls, initialized `enabled=false`. Enabling them requires an approved legal-issuer name, tax-policy version and matching commercial terms version. Browser identities cannot toggle this table.
- `works_create_controlled_invoice`: an MFA AAL2-verified active project lead can create **only an unissued draft**, from an accepted proposal and exact ZAR cents/third-party amount. The tax amount is explicit rather than invented. Limit 10 billion cents, due date in an acceptable window, idempotent reference conflict protection, and atomic audit.
- The issuer identity and tax-policy version are snapshotted into the invoice record; they must still match approved release controls during review/issuance.
- `works_review_controlled_invoice`: a *different* current project reviewer verifies the exact amount/due-date/terms digest, then marks `approved_for_issue`, with an audit. A creator cannot review their own invoice.
- `works_issue_controlled_invoice`: a current project lead with MFA AAL2 and a still-authorized, independent reviewer issues exactly the previously reviewed amount and terms. Replays and changed quote/policy conditions fail. This **does not contact the client, request money, record provider payment events, or issue a legally authorized invoice without external policy approvals**.
- New default-off APIs: `/api/works/staff/finance/draft`, `/review`, `/issue`; `src/lib/works/finance-server.ts` centralizes trusted browser origin, bounded input, verified Supabase Auth, role/MFA and DB-side checks.
- The private finance workspace now supports review and controlled issue actions for appropriately scoped leads/reviewers. Reviewer access is RLS-scoped to current project reviewer membership.
- `scripts/works/works-controlled-invoice-verify.sql`: synthetic OFF-by-default, wrong-role, exact accepted-price, self-review denial, independent reviewer, replay, amount and audit checks.
- Browser tests and W6 static release-gate tests cover the new endpoints. The local disposable runner now includes **35 SQL files**.

## Before any real financial operation

- Approve a lawful contracting/invoicing entity, exact customer terms, South African VAT/tax treatment and payment/refund/chargeback authority.
- Approve a real payment provider or manual bank-transfer reconciliation policy; verify provider webhook signatures, total due, partial payment, refunds, reversals and independent provider event evidence in an isolated sandbox.
- Define accounting controls for invoice numbering, immutable legal invoice export, cancellations and record retention.
- Run all 35 disposable SQL files and complete lint/TypeScript/build/Playwright tests on this exact branch. Then validate with genuine separate non-production Supabase Auth identities and MFA.
- Obtain founder and independent finance/privacy/security sign-off tied to the exact release commit before hosted migration or changing flags.

Until then, **no client invoices, money movement, refunds, email notices, private account activations, deployments or production data changes**. W6 remains **NO-GO**.
