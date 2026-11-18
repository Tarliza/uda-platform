# UDA activation safeguarding and implementation decision register

**Status:** review proposal, 18 November 2026. This register is **not approval** of A2-E0, A3–A8, any identity processing, privileges, user activation or public launch.

## Decisions already given by UDA owner

- **A1:** Risk-based approval: one explicitly authorized administrator for routine verified eligible adult cases; a distinct second approver for sensitive cases; no self-approval or same-person double approvals; safeguarding/security reviewers have no implicit activation power; minor/unverified-age accounts stay pending.
- **A2 direction:** Self-reported DOB screen is computed automatically, followed by an actual restricted manual adult verification; self-reported age is not proof. Zero paid verification providers. Optional paid-service review **in or after 2028** requires fresh approval and funding.
- **Cross-platform:** Automation-first on predictable low-risk tasks; staff intervene only for verification, safeguarding, appeals and privileged decisions.

## Recommended decision order (pending approvals)

| Priority | ID | Next owner decision | Safe proposed starting position — NOT approved |
|---|---|---|---|
| 1 | **A2-E0** | Discard exact DOB immediately after server-side screening vs retain it; whether to store restricted screening outcome | Transient DOB, minimal private unverified screening result if necessary; no live collection now |
| 2 | **A4** | Can any minors be activated in the initial release? | **Adult-only pilot** initially; children remain pending without collecting documents, avoiding an unready guardian workflow |
| 3 | **A2-E1/E2** | Which evidence and accessible alternatives can a trained verifier inspect, and in person or remotely? | Design fraud/UID-match controls, no copied ID scans or personal-messaging collection |
| 4 | **A3** | Requirements for any future minor/guardian route and age transition | Defer real minor enrollment; conduct South African child/POPIA legal and safeguarding review |
| 5 | **A1 operations / A2-E3** | Who can appoint/revoke verifiers, administrators and second reviewers? May a verifier also approve routine cases? | Explicit time-bound grants, independent second reviewer on sensitive cases; no founder privileges by default |
| 6 | **A5** | How should an appointed approver enroll in MFA, what assurance is required, and how does recovery work? | Enforce fresh server-verified MFA for each privileged decision; tightly controlled recovery, no SMS paid dependency |
| 7 | **A6** | Who accesses audit events, what must be logged, integrity/retention/incident response? | Private, append-only decision events, minimum necessary fields, no raw DOB/ID in logs |
| 8 | **A7** | Who can restrict, suspend, reinstate, and decide appeals? | Separate capabilities; reinstatement never an automatic reapproval |
| 9 | **A8** | Reconcile hosted SQL baseline, choose protected non-production environment and controlled deploy process | No hosted schema writes before reconciliation and explicit deploy decision |
| 10 | **Testing** | Evidence that all approved gates are enforced | Synthetic JWT/RLS and API negative cases, retries, MFA and audit integrity, account cross-access isolation |

### Why adult-only is suggested but not yet decided

A narrow adult-only initial phase may let UDA validate learning/Connect/Works foundations without prematurely enrolling real minors. It would **not** settle the broader mission to serve students and other minors. Choosing this path is an owner policy decision, not an engineering default, and cannot be inferred from A1's current pending-state safeguards. Even an adult-only launch still requires lawful identity processing, appointed verifiers/approvers, MFA, audits, tests and explicit launch authority.

### Automation and cost approach

- Automate: form validation, claimed-age categorization, case completeness flags, assignment visibility, review queue routing, duplicate request detection, expiration reminders where justified, and audit event creation once approved.
- Keep human-only: authenticating identity evidence, deciding disputed cases, approving membership, safeguarding, suspensions/reinstatements and appeals.
- Do not procure paid identity verification, OTP/SMS, logging/storage upgrades or business plans. Free tiers have usage ceilings; estimate resource consumption before enabling users, and do not upgrade without owner authorization.
- Keep public signup off and protection enabled until policies and technical gates pass.

### Developer verification tool — non-authoritative

The pure helper in `scripts/activation/readiness-checklist.mjs` generates an offline list of missing policy/security gates. Run its synthetic tests with `node --test scripts/activation/readiness-checklist.test.mjs`. **Even when every checkbox is passed, `activationAuthorized` remains false**. This checklist is not coupled to Supabase or runtime authorization and must never be used to open the activation endpoint.

## Owner review prompts

**Decision 1 (A2-E0):** Does UDA approve **transient** self-reported DOB (no exact-date retention), and a *minimal private screening claim* only if needed once notice/access/retention have been approved?

**Decision 2 (A4):** For initial public release, should UDA permit **verified adults only** and defer any real minor activation until its separate child/guardian safeguards are approved, or plan an initial minor-capable release?

**Decision 3 (A2-E1):** Which reliable, accessible adult-age evidence categories will UDA approve for verification, including people without South African IDs?

Other decisions remain open for subsequent reviews; this document does not define their final policies.

## Stop conditions

Until explicit approval and technical validation: no live DOB collection, no actual age verification, no public registration, no actual member activation, no auto assignment of authority, no processing minors' data, no new paid service. Existing synthetic accounts remain `pending`.
