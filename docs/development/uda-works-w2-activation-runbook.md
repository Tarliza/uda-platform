# UDA Works W2 — deployment and activation runbook

**Status: development-only; disabled by default.** This is not permission to change hosted Supabase, collect real client personal data, or activate staff accounts. PR #35 (W1) remains Draft.

## Gating and environment contract

Set only after explicit owner privacy/operations approval, successful disposable database tests and an authorized hosted migration.

| Environment variable | Purpose |
|---|---|
| `WORKS_INTAKE_ENABLED` | Must equal `true` to expose request submission. Omit otherwise. |
| `WORKS_STAFF_QUEUE_ENABLED` | Must equal `true` to expose private staff views/APIs. Omit otherwise. |
| `WORKS_OUTBOX_PROCESSOR_ENABLED` | Must equal `true` before the internal staff-alert worker can send email. Omit otherwise. |\n| `WORKS_OUTBOX_WORKER_SECRET` | Separate high-entropy bearer credential for the private worker (at least 32 characters). |\n| `WORKS_NOTIFICATION_FROM` | Approved verified sender identity; never invent an address. |\n| `WORKS_NOTIFICATION_TO` | Approved monitored staff notification inbox; never invent an address. |\n| `RESEND_API_KEY` | Server-only Resend sending key for minimal no-PII alerts. |\n| `WORKS_W2_DB_READY` | Separate explicit acknowledgment that the reviewed W2 schema is deployed, grants/RLS tested and operators approved. |
| `WORKS_APPROVED_PRIVACY_NOTICE_VERSION` | Version identifier for an actually approved consent notice; NOT a placeholder. |
| `WORKS_APPROVED_PRIVACY_NOTICE_URL` | HTTPS URL of that published notice, shown alongside consent. |
| `WORKS_INTAKE_TRUSTED_ORIGIN` | Exact scheme/host origin authorized for browser POSTs. |
| `WORKS_STAFF_TRUSTED_ORIGIN` | Exact scheme/host origin authorized for staff triage POSTs. |
| `WORKS_TURNSTILE_SECRET_KEY` | Private, server-only Cloudflare Turnstile secret. |
| `NEXT_PUBLIC_WORKS_TURNSTILE_SITE_KEY` | Public Turnstile widget key. |
| `WORKS_TURNSTILE_EXPECTED_HOSTNAME` | Expected public hostname; the server also requires challenge action `works_enquiry`. |
| `WORKS_INTAKE_HMAC_SECRET` | Unique high-entropy server secret (at least 32 characters) for pseudonymous rate keys and integrity digests. |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only Supabase credential. Never in `NEXT_PUBLIC_`, browser code or logs. |
| `NEXT_PUBLIC_SUPABASE_URL` | Server deployment's correct Supabase project endpoint. |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable key used for separately verified user-scoped staff sessions. |

**Do not configure these values merely to make a preview pass.** Keep all default-off switches unset until reviews are complete.

## Database

The file `docs/sql/works_w2_private_intake_review.sql` is a **review-only schema**, not an approved migration. It defines RLS-protected staff grants, enquiry summaries, separate contacts, audit events, intake rate windows, idempotency keys, and notification outbox.

- Anonymous and authenticated clients have no INSERT/UPDATE/DELETE privileges on records.
- Active `intake`, `lead`, and `reviewer` staff can see non-contact queue summaries; active `intake` staff alone can view contact rows, all subject to verified `auth.uid()`.
- `works_accept_enquiry` is a security-definer function **callable only by server-side service_role**, with atomic idempotency and per-contact rate limiting; no public function EXECUTE grants.
- `works_review_enquiry` checks the trusted authenticated intake grant on every call and atomically advances `enquiry` to `discovery` with an audit event.
- All real operator grants must have independent grant/revoke approval, MFA, role review, age safeguards and deprovisioning. No automatic self-provisioning.
- The outbox has a **default-off** internal worker (`/api/works/internal/notifications`) with a protected bearer token, exclusive short database lease and provider idempotency key. Alerts contain **no client personal information**. It is not scheduled, enabled or connected to an approved sender/recipient, and no email has been sent.

## Safe verification order

1. Independent review of W2 code and SQL, Supabase documentation and credentials custody. Require approved privacy officer, service capacity, abuse response and contact management.
2. Run GitHub CI for the exact candidate commit. Confirm TypeScript, lint, production build, browser 404/503 denial tests, separate pure lifecycle tests and all SQL verification scripts.
3. Use a disposable PostgreSQL database: `scripts/learning/db-test-fixture.sql`, `scripts/works/db-auth-test-fixture.sql`, `docs/sql/works_w2_private_intake_review.sql`, `scripts/works/works-w2-rls-verify.sql`, `scripts/works/works-w2-intake-verify.sql`, then `scripts/works/works-w2-triage-verify.sql`. These run in GitHub's test job; they must not be pointed at live Supabase.
4. Generate a clean Supabase CLI migration from verified schema, run security advisors, and test in a separate non-production Supabase project with *real* Auth identities and RLS. Review that no columns or functions are exposed by default grants.
5. Test challenged public submissions, Origin checks, repeated requests, duplicate/edited idempotency keys, rate limits, database errors, signed-out users and credential revocation.
6. Approve delivery/ownership for contact responses. Verify the implemented worker and outbox delivery against a Resend sandbox/approved domain; confirm sender and monitored recipient, retry/idempotency behavior, provider failures and an operational schedule before promising alerts. Never put client PII into email.
7. Test the staff queue, stage filters, pagination, intake-only contact view and triage through actual authorized, unauthorized, inactive and revoked sessions. Verify no-store and indexing exclusion.
8. Confirm deployed CSP permits required Turnstile resources only for the authorized form, while retaining existing security headers.
9. Perform a security/privacy acceptance review, incident and rollback rehearsal, and obtain specific owner release approval. Only then consider toggling the minimum required gates.

## Outstanding risks and blockers

- No actually approved POPIA notice, lawful basis, data retention/deletion schedule or client contact handling policy has been supplied.
- Staff grant management, account activation/MFA and audit append hardening require independent production readiness; do not lift existing account gates.
- The default-off Resend outbox processor exists in code, but no verified domain, sending credentials, monitored response mailbox or worker schedule has been approved; real email delivery is untested.
- Per-contact HMAC rate limits plus Turnstile mitigate automated abuse, but distributed IP/network rate controls, CAPTCHA operation and abuse response still require realistic testing.
- No hosted database changes have been authorized or performed. Exact-head CI and protected preview results may be blocked by provider build rate limits.
- End-to-end tests with multiple *real* sessions and a safe test client have not yet been conducted.

**Release policy:** W2 functionality can be considered code-complete only after compilation, SQL and browser tests pass. It cannot be considered *operationally complete* until the owner approves data collection and confirms secure intake-to-response acceptance. No early deployment, account activation or real client data.
