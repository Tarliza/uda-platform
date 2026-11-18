# UDA activation safeguarding and implementation decision register

**Status:** review proposal, 18 November 2026. This register records the owner's approved A4 dual-audience direction, A3-2 independent dual approvals and simplified risk-based verification direction, but is **not approval** of A2-E0, the remaining A3 conditions, A4 minor activation, A5–A8, any identity processing, privileges, user activation or public launch.

## Decisions already given by UDA owner

- **A1:** Risk-based approval: one explicitly authorized administrator for routine verified eligible adult cases; a distinct second approver for sensitive cases; no self-approval or same-person double approvals; safeguarding/security reviewers have no implicit activation power; minor/unverified-age accounts stay pending.
- **A2 tiered adult membership (approved 18 November 2026):** [Three-level design](./adult-membership-trust-levels.md) distinguishes low-friction basic adult learners, verified capability-specific members, and explicitly appointed privileged members. The tiers are **not** automatic grants or deployed account-status fields; the baseline activation workflow and evidence remain unapproved. Minors are separate under A3/A4.
- **A2 revised direction (18 November 2026):** Self-reported DOB is screened automatically. Verification should be **risk-based and proportionate**, rather than requiring every routine adult to undergo manual review. Manual verification may be required for higher-risk cases and privileged capabilities. A claimed DOB remains unverified and the exact low-risk activation threshold is not approved. Zero paid verification providers. Optional paid-service review **in or after 2028** requires fresh approval and funding.
- **A3-2 (approved 18 November 2026):** Every minor activation requires two **distinct, explicitly authorized** approvers. No self-approval, same-person double approval or automatic appointment of guardians, founders or school officials. Guardian authority, lawful consent, safeguarding, MFA, audit and release approval are still independent unsatisfied requirements.
- **A4 initial-release scope (approved 18 November 2026):** Design for **both adults and minors** from the beginning. **Real minor activation remains blocked** until guardian verification, lawful consent, safeguarding rules and tested permissions are separately approved and implemented. Design readiness does NOT mean minor onboarding or launch approval.
- **Cross-platform:** Automation-first on predictable low-risk tasks; staff intervene only for verification, safeguarding, appeals and privileged decisions.

## Recommended decision order (pending approvals)

| Priority | ID | Next owner decision | Safe proposed starting position — NOT approved |
|---|---|---|---|
| 1 | **A2-E0** | Discard exact DOB immediately after server-side screening vs retain it; whether to store restricted screening outcome | Transient DOB, minimal private unverified screening result if necessary; no live collection now |
| 2 | **A4** | **Dual-audience initial-release design chosen**; separate minor activation authorization still pending | Structure for adults and minors; keep actual minor accounts pending until A3/guardian/consent/safeguarding protections are approved, implemented and tested |
| 3 | **A2-E1/E2** | What is the minimum acceptable evidence for routine adult participation, and which higher-risk conditions require manual verification? | Prefer proportionate checks, no default document uploads, no reliance on DOB as verified age |
| 4 | **A3** | Review [guardian, consent and safeguarding proposal](./guardian-child-safeguarding-a3.md), including legal authority, consent scope, safe communications, appeals and age transitions | **A3-2 dual approvals approved; remainder of A3 is design review only**; real minor enrollment stays disabled until safeguards and separate release authorization |
| 5 | **A1 operations / A2-E3** | Who can appoint/revoke verifiers, administrators and second reviewers? May a verifier also approve routine cases? | Explicit time-bound grants, independent second reviewer on sensitive cases; no founder privileges by default |
| 6 | **A5** | How should an appointed approver enroll in MFA, what assurance is required, and how does recovery work? | Enforce fresh server-verified MFA for each privileged decision; tightly controlled recovery, no SMS paid dependency |
| 7 | **A6** | Who accesses audit events, what must be logged, integrity/retention/incident response? | Private, append-only decision events, minimum necessary fields, no raw DOB/ID in logs |
| 8 | **A7** | Who can restrict, suspend, reinstate, and decide appeals? | Separate capabilities; reinstatement never an automatic reapproval |
| 9 | **A8** | Reconcile hosted SQL baseline, choose protected non-production environment and controlled deploy process | No hosted schema writes before reconciliation and explicit deploy decision |
| 10 | **Testing** | Evidence that all approved gates are enforced | Synthetic JWT/RLS and API negative cases, retries, MFA and audit integrity, account cross-access isolation |

### A4: Design for both adults and minors, but keep real minor activation blocked

**Approved direction:** The initial UDA release should be **designed for both adult and minor participation**, not deliberately architected as adult-only. Develop age-aware authorization and data minimization, pseudonymous minor profiles, school/cohort-scoped views, guardian/consent workflows and moderated communication boundaries with synthetic data first. **This does not authorize actual minor enrollment or activation.** The adult verification rules in A2 do not determine child consent, parental authority or safeguarding criteria.

**Separate release gate:** Real minor activation stays disabled until A3 is approved after South African legal/safeguarding review, guardian identity/authority and consent verification are defined, minor-specific access controls and communications are tested, and UDA explicitly authorizes the release. If those gates are incomplete, do **not** silently omit minors from the designed product: preserve the dual-audience design but keep that pathway inaccessible to real users. Do not claim a simultaneous real-user launch is guaranteed until both tracks are demonstrably safe.

### Automation and cost approach

- Automate: form validation, claimed-age categorization, case completeness flags, assignment visibility, review queue routing, duplicate request detection, expiration reminders where justified, and audit event creation once approved.
- Keep human-only: authenticating identity evidence, deciding disputed cases, approving membership, safeguarding, suspensions/reinstatements and appeals.
- Do not procure paid identity verification, OTP/SMS, logging/storage upgrades or business plans. Free tiers have usage ceilings; estimate resource consumption before enabling users, and do not upgrade without owner authorization.
- Keep public signup off and protection enabled until policies and technical gates pass.

### Developer verification tool — non-authoritative

The pure helper in `scripts/activation/readiness-checklist.mjs` generates an offline list of missing policy/security gates. Run its synthetic tests with `node --test scripts/activation/readiness-checklist.test.mjs`. **Even when every checkbox is passed, `activationAuthorized` remains false**. This checklist is not coupled to Supabase or runtime authorization and must never be used to open the activation endpoint.

## A5–A8 draft engineering progress

- [A5 MFA design](./privileged-mfa-a5.md): proposed authenticator-app TOTP/`aal2` for appointed privileged staff, subject to approved factor/recovery/recency rules and free-plan verification.
- [A6 private audit design](./privileged-audit-a6.md): append-only minimum audit events and atomic status+audit decisions, with retention and access not yet approved.
- [A7 account safety lifecycle](./account-safety-lifecycle-a7.md): independent restriction, suspension, reinstatement and appeal powers; no automatic reinstatement or implied actor rights.
- [A8 hosted schema reconciliation](./hosted-schema-reconciliation-a8.md): read-only verification that the foundation tables exist while migration history is incomplete; do not apply migrations or repair the ledger blindly.
- Offline privileged preflight and negative tests under `scripts/activation/privileged-preflight.*` cannot authorize real operations and are included in CI. They are planning/test aids only.

## New A3 review document

A staged, privacy-minimizing [guardian verification and child safeguarding A3 proposal](./guardian-child-safeguarding-a3.md) has been drafted. It includes A3-1 through A3-6 owner decisions, automated queue/completeness checks, scoped guardian authority, consent withdrawal and age-transition controls. **Only A3-2 is explicitly approved**: two different authorized approvers are mandatory for all minor activations; all other specific guardian/safeguarding decisions remain open. A4 design for both audiences remains approved while real minor activation stays blocked.

## Owner review prompts

**Decision 1 (A2-E0):** Does UDA approve **transient** self-reported DOB (no exact-date retention), and a *minimal private screening claim* only if needed once notice/access/retention have been approved?

**Decision 2 (A4):** **Answered:** design the initial release for both adults and minors. **Still unresolved:** the independent permission to activate real minors after A3 guardian, consent and safeguarding requirements have been approved, implemented and tested.

**Decision 3 (A2-R1, implementation pending):** The **three-level adult model is approved**: ordinary learning and suitable community participation should be available at basic adult level, with verified and privileged capability-specific access requiring stronger checks. **Still open:** exact basic activation authority and evidence, what features require cohort/moderation restrictions, and risk escalation triggers. An age claim alone cannot create `adult_verified` status.

Other decisions remain open for subsequent reviews; this document does not define their final policies.

## Stop conditions

Until explicit approval and technical validation: no live DOB collection, no actual age verification, no public registration, no actual member activation, no auto assignment of authority, no processing minors' data, no new paid service. Existing synthetic accounts remain `pending`.
