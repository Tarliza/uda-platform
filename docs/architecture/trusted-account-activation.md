# UDA trusted member activation — design proposal 1

**Status: A1 governance rules approved by UDA owner on 18 November 2026; implementation review only. A2 DOB screening with simplified risk-based verification direction approved; A2 implementation details, A3 except the approved two-approver rule, A4 minor activation, and A5–A8 are NOT approved and no activation service has been deployed.**  
**Depends on:** `docs/architecture/identity-and-authorization.md`, `docs/sql/identity_foundation_review.sql` and the synthetic-account provisioning review in PR #4.

## Approved A1 — risk-based activation governance (18 November 2026)

**Approved by UDA owner in conversation:**

1. One explicitly authorized Membership Administrator may approve a **routine, verified eligible adult** application. A1 does not decide how adulthood is verified (A2).
2. Sensitive applications require a second, independent approval by a separately authorized reviewer.
3. No self-approval; a person cannot be both the first and second approver for the same application.
4. Safeguarding Officers and Security Investigators provide specialist review and clearance, **not automatic activation authority**.
5. Real minors and applicants whose adult eligibility is not verified **remain pending** until additional age, consent and safeguarding rules are approved.

**Permission boundaries:** No implicit right for founders, leadership, mentors, institution staff or club officials to approve membership. No self-assignment of activation rights. Baseline activation never grants Works, mentoring or administrator capabilities. The membership-approver role and assignment authority are **not yet implemented or assigned**.

**Open A1 operational definitions:** who appoints and revokes administrators/reviewers; exact risk-classification triggers and escalation; appeals and overrides. In addition, A2–A8 remain unresolved and must be satisfied before any real-user approval endpoint or database transition exists.

**Code safety:** `src/lib/activation/approval-policy.ts` is a non-authoritative, fail-closed policy scaffold with negative tests. It *always* returns not eligible for live activation, even when the A1 checks pass. It never authenticates someone, verifies evidence, activates a user or writes SQL.

## Automation-first UDA development principle (approved 18 November 2026)

See [automation-first design guide](./automation-first-principle.md). Automate repetitive validation, summaries and controlled routing where reliable, while preserving required human decisions, scope, MFA, audit and privacy. No spending, real onboarding or privilege assignments follow from this direction. An offline synthetic A2 DOB screening helper with automated tests is included in this PR; no live form or endpoint exists.

## A2 adult eligibility verification — risk-based, tiered model approved; implementation gates open

See [A2 verification options and privacy safeguards](./adult-eligibility-verification-a2.md). Legal majority at 18 is the baseline. The owner approved DOB screening and an automation-first **risk-based** verification approach, replacing blanket manual document checks for routine adults as the default; manual review is reserved for risk-based escalation, with exact adult eligibility and activation standards still open. paid options may only be reconsidered in or after 2028 with fresh approval. Acceptable evidence, storage, verifier authority, recheck schedule and inclusion alternatives remain subject to review. No identity documents or activation have been collected or authorized.

## Three-level adult membership model (approved 18 November 2026)

UDA approved the [tiered adult participation model](./adult-membership-trust-levels.md): basic low-risk learning/community participation using self-declared age and email confirmation, verified capability-specific participation, and privileged separately appointed, scoped roles with MFA and audit. The categories are **not** active roles/statuses in hosted Supabase. Basic self-declared adulthood must **not** write `adult_verified_at`, update `is_minor` or bypass A1 eligibility/activation controls. The exact activation workflow and data/security safeguards are still to be approved; the current scaffold stays fail-closed. Minors remain on separate A3/A4 safeguards.

## Approved A4 dual-audience initial-release design (18 November 2026)

The owner chose to **design the initial UDA release for both adults and minors**. This rejects an adult-only architectural scope; it does **not** enable real child onboarding or activation. Minor accounts remain `pending` until guardian eligibility, lawful consent, age transitions, safeguarding roles, age-appropriate privacy, cohort access and supervised communications are reviewed, approved, implemented and tested under A3 and a separate minor-release authorization. A self-reported date of birth does not verify age, identity or guardianship. Do not silently reduce UDA Learn or Connect to an adult-only product, or turn on minor access based solely on this design decision.

## A3 guardian verification and child safeguarding — dual approval rule approved; remaining details proposed

See [A3 review proposal](./guardian-child-safeguarding-a3.md). It maps the proposed guardian authority, legal-consent and child-safeguarding workflow, including restricted records, moderated communications, age transition, disputes, negative tests and release gates. **A3-2 approved:** every minor account activation needs **two distinct, explicitly authorized approvers**, neither of whom may be the applicant or serve twice. This is a necessary condition, **not sufficient permission to activate**. Other guardian proof, consent, safeguarding, authority appointment, MFA, auditing and lawful processing decisions remain under review. No parent, school official, guardian or founder is implicitly appointed. Real minor activation is disabled under A4 until A3 is separately approved, implemented, tested and expressly released.

## A5/A6 privileged MFA and auditable decisions — draft review

See [A5 privileged MFA design](./privileged-mfa-a5.md) and [A6 private decision audit design](./privileged-audit-a6.md). These proposals explore existing Supabase Auth TOTP/\`aal2\` capabilities and minimum append-only, atomic audit outcomes without a paid provider. A synthetic-only helper at \`scripts/activation/privileged-preflight.mjs\` and offline negative tests check missing MFA, revoked grants, missing audit, minor dual approvals and sensitive adult approvals. **These are not deployed MFA, trusted role grants, real audit infrastructure, or permission to activate anyone.** Enrollment, recovery, actor assignments, retention, incident authority and hosting require separate approval.

## A7/A8 account safety and deployment reconciliation — draft review

See [A7 restricted/suspended/reinstatement and appeals design](./account-safety-lifecycle-a7.md) and [A8 read-only Supabase baseline reconciliation findings](./hosted-schema-reconciliation-a8.md). A7 proposes separate authorities for restriction, suspension, reinstatement and appeal; no operational appointments or transitions were made. A8 found that identity foundation tables exist in the hosted project but only the later RLS security migration appears in migration history. **Do not add any new SQL or history entries until the baseline is reconciled and deployment is explicitly authorized.**

## Safeguard decisions and release readiness

See [activation security decision register](./activation-security-decision-register.md) for the prioritized owner questions A2-E0 through A8 and the zero-vendor-cost automation approach. A pure, offline, fail-closed checklist in `scripts/activation/readiness-checklist.mjs` reports missing release gates; it **never** authorizes activation or changes any account. A2-E0 exact-DOB handling remains unapproved; A4 initial-release dual-audience design is approved, **but authorization to activate real minors is not**.

## Purpose and boundaries

Provisioning creates a linked Supabase Auth + UDA `member_profiles` identity in the **pending** state; it does not prove adulthood or confer member access. Activation is a **separate, trusted authorization decision**. An Auth session alone never changes membership status.

Existing UDA safeguards retained:
- One Auth identity per person; a member can participate in several contexts without inheriting all permissions.
- Default-deny. No ordinary member may modify `account_status`, `is_minor`, privileged identity or assignments. The existing self-read and username-only update policies stay in place.
- `private.member_identity` stays outside the exposed Data API; legal name, date of birth and guardian information never enter `public.member_profiles`.
- Minor identity remains pseudonymous in permitted contexts. No unsupervised adult/minor direct messaging or guest member directory.
- School and Allied Community representatives have **scoped** capabilities; no authority to activate unrelated members merely by holding a community or facilitator role.
- Public sign-up disabled, Vercel protected; no real users or minor records in development.
- PR #4's synthetic-only CLI **does not activate accounts**. Reverting an existing profile to pending is a separate administrative action, not provisioning.

## Proposed workflow (subject to decisions below)

1. **Create and link identity.** An authorized operator provisions a pre-existing Auth identity and a `pending` UDA profile. The process checks the Auth UID against the intended email/account and rejects duplicate mappings.
2. **Screen claimed age and apply future risk-appropriate checks.** DOB alone establishes only a claimed age, not proof of adulthood. Automate checks and escalate to manual evidence review only as required by the separately approved risk and feature-access policy. Until adult activation eligibility rules and trusted evidence controls are approved and implemented, absent authoritative approval blocks activation. No invented birth date, guardian relationship or `adult_verified_at` value.
3. **Submit approval request.** A dedicated private record (proposed, not created) names target Auth UID, requested transition, requestor, evidence reference, reason, and status. Do not put confidential evidence in user-editable metadata.
4. **Independent authorization.** Server validates the acting Auth user, current database role/scope assignment, revocation state, MFA assurance when applicable, eligibility checks, and an approved approval policy. Requested target UID is never itself proof of authorization.
5. **Atomic decision and audit.** Server/database transaction rechecks current profile status and proof; records approved/denied outcome and prior/new status with actor, time, policy version and reason; performs **only** the permitted status change. Refuse a stale/duplicate decision. Tamper-resistance, access retention and roles require further review.
6. **Authorization on every protected request.** The member page continues to require `auth.getUser()` and a current `active` profile. An `active` profile grants only baseline member access, **not** mentor/admin/Works/institution privileges.
7. **Revocation and appeals.** Restrictions, suspensions, status reversals and review paths require explicit policy. An account change must not depend on stale JWT custom metadata. Previously issued tokens/session invalidation require a separate threat-model check.

### Proposed logical states

```text
Unlinked Auth identity
   │ trusted synthetic/manual provisioning only
   ▼
PENDING ── verified approval request + authorized decision ──▶ ACTIVE
   │                        ▲                                 │
   │ missing/denied proof: remain pending                      │ review/disciplinary decision
   │                                                           ▼
   └──────────── no automatic approval ─────────────────  RESTRICTED / SUSPENDED
```

These statuses **already exist** in `member_profiles`; the diagram does **not** authorize particular transitions. For example, who may restore a suspended account has not been decided.

## Technical architecture for later implementation — not yet authorized

- A privileged, server-only activation boundary, separate from public login and from test provisioning. No privileged key in `NEXT_PUBLIC_*`, browser bundles or user-controlled API requests; no publicly callable `SECURITY DEFINER` bypass.
- Use an explicit private request/decision ledger with immutable decision events and minimal metadata. No schema is committed here; event schema, storage provider and retention must be reviewed before design turns into SQL.
- Require live server verification of actor account status and role assignment from a trustworthy store. Existing `private.role_assignments` is not a fully implemented delegation/approval system; **no founder or other approver role is implied**.
- MFA must be enforced for privileged decisions at the trusted backend and verified against current assurance level, with tested enrollment/recovery. Exact enforcement mechanisms and privileged positions remain open.
- Transactionally recheck target's present status, supporting evidence and approval state; write audit and state together; fail safely on absent or conflicting evidence.
- Separate review of privileges to **activate**, **restrict**, **suspend**, **reinstate** and **assign roles**. An activation reviewer should not automatically gain access to identity documents or unrelated institutional/Works data.
- Keep cross-member profile visibility unchanged. Baseline `active` membership alone must not expose other members' data.

## Explicit decisions required before implementation

| ID | Decision | Currently approved | Proposed guardrail (not policy approval) |
|---|---|---|---|
| A1 | Risk-based approval authority and independent review | **Five governance rules approved; detailed appointments/risk triggers remain open** | Least privilege; no implicit founder or leadership grants |
| A2 | Tiered adult membership and risk-based verification | **Basic / verified / privileged adult model approved; exact baseline activation evidence/authority, storage and controls open; no paid vendors** | Do not infer adulthood from a test-user label or `is_minor` default |
| A3 | Guardian verification, lawful processing and age transition for minors | **Two independent approvers required for every minor activation (A3-2 approved); all other A3 conditions unresolved** | No real minor onboarding until safeguarding and South African legal review |
| A4 | Initial-release scope and minor activation | **Both adult and minor pathways in design approved; real minor activation NOT authorized** | Block activation until A3 guardian/consent/safeguarding requirements and child-specific tests pass |
| A5 | MFA method, assurance, enrollment and recovery for approvers | **No** | No privileged activation endpoint until enforced |
| A6 | Required audit fields, audit storage, access, retention and incident response | **No** | No approval action without authoritative reviewable record |
| A7 | Restriction/suspension/reinstatement authority and appeal process | **No** | Prevent silent reactivation |
| A8 | Operational hosting: dedicated non-production environment and migration-history reconciliation | **No** | No new SQL applied to existing hosted project yet |

Legal review must address applicable South African requirements (including POPIA and the Children's Act), but this document **does not assert specific age or consent thresholds**.

## Proposed acceptance tests for the implementation phase

| Actor/condition | Attempt | Expected |
|---|---|---|
| Unauthenticated or ordinary member | Call activation directly | Denied; target remains pending |
| Pending account | Self-activate via profile update/REST | Denied; no status change |
| Holder of unrelated community/cohort role | Activate an unrelated person | Denied, even if role exists |
| Unapproved/expired/revoked privileged grant | Approve activation | Denied |
| Privileged actor without required MFA | Approve activation | Denied |
| Approver with verified authority but no acceptable identity/consent evidence | Approve activation | Denied |
| Approved adult test identity, authorized actor and evidence | Activate exactly once | One atomic state transition and auditable decision |
| Concurrent duplicate or changed-status request | Repeat approval | No duplicate state change or ambiguous audit |
| Authenticated pending account | Visit `/member` | Account access not enabled |
| Authenticated active account | Visit `/member` | Baseline own workspace only |
| Active member | Read private identity/roles or cross-member profile | Denied |
| Privileged grant revoked | Attempt later approval with existing JWT | Denied using current database authority |

Include **real user-scoped JWT/API tests**, negative cases and audit integrity tests; SQL simulation alone is insufficient.

## Delivery gates and current status

- **Current:** A1 approved design plus fail-closed code scaffold only. No SQL migration, service-role action, public endpoint, activation capability, approval assignment or real identity storage.
- **Next:** review decisions A1–A8 with UDA owner; security/legal input for age and guardian processing.
- **Then:** reconcile hosted SQL migration history; write a separately reviewed schema and authorization implementation; run tests with synthetic accounts; review pull request before any deployment.
- **Until authorized:** leave `uda_test_alex` pending and `is_minor=true`, public registration disabled, deployment protected, and no automatic signup/profile triggers. Do not treat successful synthetic provisioning as verified adulthood.
