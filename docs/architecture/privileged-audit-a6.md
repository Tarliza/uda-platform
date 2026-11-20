# UDA A6 — privileged access and account-decision audit design

**Status: DESIGN PROPOSAL ONLY.** No live audit store, role appointment, retention schedule, incident policy, migration or account transition is authorized. A1 activation governance, A3-2 minor dual approval, A4 dual-audience design and automation-first direction are approved; exact A6 logging, retention and release decisions are not.

## What the audit should establish

- Who **actually authenticated** and acted (trusted Auth UID, current scoped role/authorization, MFA assurance), not claimed username or a client-supplied ID.
- Which target account, requested **purpose**, request ID and decision outcome; when it occurred; active policy/version and authorized review evidence references.
- What prior/new state was approved and actually applied, including declined/blocked attempts without exposing raw evidence.
- For every minor activation: two distinct affirmative authorized decisions linked to the **same** child and request, plus approved guardian/consent/safeguarding evidence outcomes.
- Whether an operation was rejected for stale decision, revoked role, missing MFA, conflict, duplicate/replay, or missing audit. Reasons should be coded, not pasted from personally sensitive notes.

## Minimum logical event (NOT SQL)

`event_id`, `occurred_at`, `actor_uid`, `target_uid`, `request_id`, `action_kind`, `decision_outcome`, `old_status`, `new_status`, `role_scope_reference`, `policy_version`, `mfa_assurance`, `reason_code`, `related_prior_event_id` and authorized review references **where actually necessary**.

**Do not include:** raw DOB, ID numbers, photo/identity-document images, guardian contact details, consent narrative, passwords, token values, session cookies, authentication secrets, free-text sensitive notes or confidential Works client material. The audit event should be private and access controlled, not member-readable, a JWT custom claim or frontend analytics.

## Future access and integrity requirements

1. Generate event details from **trusted server/database context**; never treat a client-provided audit actor, target, scope or `aal2` as authoritative.
2. Enforce current role scope and revocation checks, including separation of membership approver, safeguarding investigator, guardian verifier and Works reviewer duties. No automatic founder/leader global access.
3. Append-only decision ledger with an approved mechanism for tamper detection and correction links. Do not permit ordinary member UPDATE/DELETE or broad read/export; periodically test privileged reviewer access.
4. For decisions that change account state, use a **single transaction** to validate authority, insert audit event and update account status. Deny mutation if audit fails. Where DB triggers are used, verify they cannot be disabled or bypassed by permitted actors.
5. Record denied attempts safely when feasible without creating log-injection or availability abuse risks; sensitive evidence and secrets remain excluded.
6. Decide separately: retention and deletion/legal-hold rules under POPIA; who can inspect/export events; incident access, response escalation and data-subject correction/appeal process.
7. Build negative tests with synthetic JWT sessions for absent/revoked grants, impersonated UIDs, `aal1`, two identical approvers, cross-child access, stale status, duplicate requests and audit-store outage.
8. Keep prior minor safeguarding requirements intact on transition to adulthood; a birthday or basic adult-level claim must not automatically strip protections.

## Design/test status

- `scripts/activation/privileged-preflight.mjs` exercises a **pure, synthetic-only** fail-closed checklist for MFA, grant, audit and minor-approval conditions.
- It cannot authenticate anyone, persist an audit event, approve an access request or change Supabase state. An empty list of synthetic concerns is **not** real authorization.
- Existing hosted foundational SQL was created outside full migration history. **Reconcile and review** the baseline before introducing any audit tables or policies. No migration in this PR.

## Decisions requiring owner/specialist review

- **A6-1:** exact audited actions and fields, including baseline profile administration and protected document access.
- **A6-2:** which authorized positions can inspect/export/retain the ledger and the scope of incident investigator access.
- **A6-3:** retention schedule, erasure/correction/legal hold, incident-response workflow and audit infrastructure budget.
- **A6-4:** tamper resistance/integrity protection and operational alerts within approved free-tier capacity.
- **A6-5:** monitoring and recovery procedures for outages, duplicate events and stale/partially completed requests.

**Stop gate:** No account approvals, real child processing, private audit storage, role assignments, database writes or deployment protections changed by this document.
