# PR #5 — independent security design review, 19 November 2026

**Status: design review, NOT implementation authorization.** Head examined: `10f9d97976ae095e8a9a8ab81712ad6dc7095878`. Application/browser and disposable PostgreSQL/API/Auth workflows passed on this head. Synthetic tests do not prove production safeguards.

## Approval separation
- **Approved direction only:** A1 single expressly appointed routine adult approver with independent second approval for sensitive cases; A2 three-level risk-based adult participation design; A3-2 two *distinct authorized* approvers for each minor activation; A4 design for both audiences while real minor activation remains disabled.
- **Not approved:** actual approver appointments, DOB collection/retention, evidence thresholds, direct live registration, any minor processing/activation, guardian consent rules, privileged MFA recovery, audit storage/retention, reinstatement authority, hosted migration and public launch.
- **Absolute stop:** A passing checklist, test, reviewed UI, successful draft PR or developer GitHub permission must never create activation authority.

## Threat-oriented review matrix

| Area | Primary failure mode | Required design and negative-test evidence | Current conclusion |
| --- | --- | --- | --- |
| A2-E0 age screen | Unapproved DOB collection or accidental personal-data retention | Explicit notice/legal basis and retention decision; reject malformed/unverified claims; do not store precise DOB or derived status until approved | **BLOCKED: owner/privacy decision** |
| A2-E1/E2 baseline adult access | Claimed adulthood silently treated as verified age or privileged capability | Separately define low-risk activation authority, manual escalation indicators and capability boundaries; negative tests for risk unknown/missing | **BLOCKED: evidence/authority** |
| A3 guardian/minor | Guardian impersonation, invalid consent, minor activation by one actor | Independent verified guardian authority, consent scope and revocation; two appointed distinct approvers, no self-approval; deny cross-child/cohort visibility | **BLOCKED: full A3 review** |
| A5 privileged MFA | Forged or stale client `aal2`, unsafe factor reset or revoked approver | Trusted session assurance/recency checks, current scoped grant verification, independent approved recovery path, revocation race tests | **BLOCKED: MFA/recovery policy** |
| A6 audit | State changed without audit, actor spoofed, logs leak child/identity data | Atomic trusted decision/status+append-only event, no DOB/ID/secret fields, failure rollback, access controls, correction links and retention rules | **BLOCKED: integrity/retention** |
| A7 suspension and appeals | Appeal or expiration quietly reactivates a restricted account | Distinct restrict/suspend/reinstate/appeal grants, current-state revalidation, independent review, explicit child reactivation gates | **BLOCKED: authority/review rules** |
| A8 hosted SQL | Blindly applying baseline SQL to existing tables, granting broad service access | Read-only baseline comparison to migration ledger; clean disposable reproduction; controlled signed-off migration and scoped DB grants | **BLOCKED: reconciliation** |

## High-priority cross-cutting checks for implementation planning
1. Deny when an approver grant has been revoked since issuance of a JWT, when MFA is too old, or when the scope targets another institution/cohort.
2. Deny when `actor_uid`, `target_uid`, request ID, guardian ID, or independently appointed second approver is missing, malformed or duplicated.
3. Use transactionally enforced state machine transitions and idempotency keys; prove stale requests, concurrent approvals and audit-storage failures do not partially activate an account.
4. Do not confuse possession of a `service_role` token with the required database table/column grant. Hosted inspection previously found no service-role SELECT/INSERT on `public.member_profiles`; do not “repair” by adding unrestricted grants.
5. Keep private identity, guardian evidence, works-client materials and child incident data outside public member profiles, analytics, error logs and client bundles.
6. Design safeguarding behavior for transitioning minors to adulthood without automatic removal of prior protection or access grants.

## Review outcome and recommended order
**Engineering posture:** retain fail-closed synthetic helpers and disposable CI; do not wire them into live routes. Review A2-E0 and low-risk authority first, then A3/guardian consent, then A5/A6 authority and audit, A7 lifecycle and A8 deployment reconciliation. Independently verify any South African POPIA/child-protection legal basis with qualified reviewers before live personal-data processing. No date or policy approval is inferred from this document.

**No production authorization granted.** Keep PR #5 draft/unmerged, protected preview in place, real account activation disabled, and hosted Supabase untouched.
