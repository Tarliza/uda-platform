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

- **No secure public submit capability is active yet**. This is intentional: schema validation alone is not spam defense, informed consent, or reliable delivery.
- **No staff accounts are enabled**. The private page and API are implemented as protected, read-only shells requiring real user-scoped Auth and grants, and are still blocked by default.
- The database schema has not been applied anywhere; it requires a clean CLI-generated migration, test setup, security advisors, and local independent RLS assertions before any hosted integration.
- No user contact information is written to GitHub, browser local storage, logs, or Supabase.
- Enquiry state transitions and fairness logic in PR #34 remain advisory / pure functions; real permissions and durable audit writes must be enforced separately.

## Release acceptance checklist

- [ ] Exact-head CI green including W2 endpoint closed-gate browser tests.
- [ ] Review drafted SQL for privilege escalation, cross-client leaks, grant spoofing, inserts, updates, deletes and indirect joins.
- [ ] Apply draft only in a **disposable test environment** and verify RLS for anonymous, unrelated authenticated, revoked staff, active staff and service-side operations.
- [ ] Integrate authenticated staff UI with role revocation and cross-request session validation; decide if queue remains staff-only when public form is launched.
- [ ] Founder approves UDA Works data controller, privacy notice version, retention, staffed mailbox/response owner, lawful basis, service types, operating terms and abuse handling.
- [ ] Build hardened intake persistence and proof of rate-limit/spam/idempotency/notifications before changing disabled endpoint behavior.
- [ ] Confirm accounts stay gated, sign-off on deployment and smoke-test private permissions.

**No new production exposure, migrations or service-role secrets.** Rollouts of the W1 draft and W2 review branch must be reconciled before release.
