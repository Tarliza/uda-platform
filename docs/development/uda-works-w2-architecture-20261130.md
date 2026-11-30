# W2 — Secure client enquiries and private operations queue

**Status: protected implementation draft, 30 November 2026.** No public intake, hosted migration, staff activation, payment, email dispatch or client data storage is authorized by this design. W1 remains PR #35 in Draft.

## Data flow and trust boundaries

1. **Public /works** remains an informational page with local-only discovery downloads. No client details leave the browser. W2's new POST API is present at `/api/works/enquiries` but responds **503 unavailable** under the default settings and has **no storage/notification path**.
2. **Submission contract** `src/lib/works/enquiry-validation.ts` accepts only a strict, bounded set of fields. Unexpected keys (including attempted staff roles, assignments or status) fail validation. The consent version must match an approved, server-controlled version. Even when validated, requests still return 503 until trusted durable abuse control and atomic persistence are implemented.
3. **Future abuse protection** is mandatory before opening submissions: distributed rate limiting (not local process memory), bot / spam protection, request size limits, privacy notice approval and explicit consent, idempotency keys, least-privilege database insert transaction, notification delivery with retries and redacted error logs.
4. **Staff queue API** `GET /api/works/staff/enquiries` and **private page** `/works/staff` are both off by default. With a separately approved `WORKS_STAFF_QUEUE_ENABLED=true`, the server checks `auth.getUser()` rather than trusting a cookie/session claim, then checks a server-side **active** staff grant. The database independently enforces RLS, column grants and a 25-row read limit. No client contact details appear.
5. **Database proposal** `docs/sql/works_w2_private_intake_review.sql` is NOT a migration. It defines enquiry summaries, separate encrypted-at-rest/provider-protected contact records, restricted staff grants and append-only audit-event table skeleton. RLS is enabled, all anonymous grants are revoked, and normal authenticated users receive only strictly scoped read privileges. No client contact read policy or write policy exists yet.
6. **Operational controls before release:** grant administration with MFA, expiry/revocation, immutable event auditing, client-data deletion/retention and POPIA responsibilities, no minor accounts, incident handling, rollback and actual cross-identity RLS tests.

## Current implementation limitations — important

- **No public submit capability is active yet.** Behind explicit deployment approval gates, the server now validates origin, body size, privacy notice version, server-verified Turnstile challenge, signed contact fingerprint and idempotency key before calling an atomic database procedure. This has not yet been exercised against a deployed database or an approved Turnstile site and must not be enabled prematurely.
- **No staff accounts are enabled.** The private page and API require verified user-scoped Auth and current active staff grants, and are still blocked by default. A narrowly scoped intake-only triage control and API call a database procedure that re-verifies role and writes an audit event atomically. Other project transitions remain out of scope for W2.
- The database schema has not been applied anywhere; it remains review-only SQL. It includes a gated, security-definer, service-role-only atomic intake procedure, a durable per-contact rate limit, replay-safe idempotency, a private notification outbox, and a separately authenticated staff triage procedure. Before hosted integration it requires a CLI-generated migration, disposable database verification, security advisors, and independent RLS assertions.
- No user contact information is written to GitHub, browser local storage, logs, or Supabase.
- Enquiry state transitions and fairness logic in PR #34 remain advisory / pure functions; real permissions and durable audit writes must be enforced separately.

## Remaining work before live acceptance\n\n- Connect an approved client request form, accessible challenge widget and a versioned, lawful privacy notice to the strictly gated endpoint; complete a real opt-in client pilot.\n- Approve who may grant/revoke staff roles with MFA and session revocation; authorize qualified intake operators and validate across two actual identities.\n- Add secure outbox delivery/retry handling with a monitored staff recipient, deduplication and no client details in logs.\n- Complete privacy retention/deletion, abuse and incident handling, plus production rollback and visibility of intake failures without exposing PII.\n- Run full exact-head CI and disposable Postgres tests for atomic intake, idempotency, rate limits, staff queue isolation and audit triage.\n\n## Release acceptance checklist

- [ ] Exact-head CI green including W2 endpoint closed-gate browser tests.
- [ ] Review drafted SQL for privilege escalation, cross-client leaks, grant spoofing, inserts, updates, deletes and indirect joins.
- [ ] Apply draft only in a **disposable test environment** and verify RLS for anonymous, unrelated authenticated, revoked staff, active staff and service-side operations.
- [ ] Integrate authenticated staff UI with role revocation and cross-request session validation; decide if queue remains staff-only when public form is launched.
- [ ] Founder approves UDA Works data controller, privacy notice version, retention, staffed mailbox/response owner, lawful basis, service types, operating terms and abuse handling.
- [ ] Verify hardened intake persistence, rate-limit/spam/idempotency and safe notification delivery end-to-end before changing disabled endpoint behavior.
- [ ] Confirm accounts stay gated, sign-off on deployment and smoke-test private permissions.

**No new production exposure, migrations or service-role secrets.** Rollouts of the W1 draft and W2 review branch must be reconciled before release.

## W2 full-stack implementation checkpoint (latest draft)

- **Public intake page:** `/works/request`, hidden via `notFound()` until approved privacy notice, anti-bot site key and both intake/database flags are configured. The client form requires consent and uses a stable idempotency token across unchanged retries.
- **Atomic submission:** `POST /api/works/enquiries`, strict origin and bounded streamed JSON, server-only Turnstile verification, per-contact HMAC rate fingerprint, service-role RPC and DB-side atomic insert of enquiry/contact/audit/idempotency/outbox. All paths fail closed without runtime approval.
- **Staff operations:** verified-Auth/RLS-backed queue with stage filters and pages; an active intake operator can inspect a separate restricted contact page and initiate a strictly limited audited triage. Lead/reviewer roles do not receive contact records.
- **Notifications:** internal default-off `POST /api/works/internal/notifications` worker uses a separate bearer secret, database lease, provider idempotency key and minimal staff-only email without PII. There is **no schedule, approved recipient or sender, or real notification delivery** yet.
- **Evidence:** read-only tests and disposable SQL scripts now cover all default-closed endpoints, role-specific contact row visibility, atomic intake, replay, rate limits, audit triage and exclusive notification claims. These scripts have **not yet been confirmed passing** on the latest branch commit.

No actual privacy notice, company/service onboarding policy, hosted migration, staff grants or real clients have been enabled. The current goal is a reviewable W2 implementation, not an unauthorized business launch.

