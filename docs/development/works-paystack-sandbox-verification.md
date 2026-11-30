# UDA Works payment adapter — Paystack test-mode verification candidate

**Not an activated payment integration.** This protected development branch explores Paystack as a compatible *South African test-mode candidate*, **not** a provider selected or contracted by UDA. No merchant account or test keys are connected; no real charge or refund can occur from this work.

The pure helper `src/lib/works/paystack-sandbox.ts` verifies the raw-body HMAC-SHA512 Paystack signature using constant-time comparison and then requires a **separate provider transaction verify response** with the exact expected invoice reference, ZAR amount in integer cents, provider transaction ID and `domain=test`. A signed webhook alone is insufficient. It rejects live transactions, foreign currency, different invoices, mismatched/invalid amounts and failed or pending transactions. `scripts/works/paystack-sandbox.test.mjs` exercises these failure cases without network traffic, secrets or database access.

This module is a **test-mode verification component only**. It does not initialize checkout sessions, expose a webhook endpoint, update invoice status, call the Paystack API, record money received, initiate refunds or change any real financial records.

Before full payment functionality can be declared complete, UDA must approve the contracting merchant/legal issuer, the payment service provider, real South African bank/business onboarding, applicable taxes and refunds, test keys in an isolated staging environment, webhook URL, idempotent invoice reconciliation and chargeback/reversal procedures. An independent security review and provider sandbox transactions are required. Production credentials or any live transactions must not be introduced by this Draft.

The full W6 release decision remains NO_GO. The 37-file SQL acceptance and 220 Playwright tests from earlier commit `d2dbecf` do not certify newly added code. This branch contains only synthetic payment-verification logic and its targeted Node test.
