# UDA three-level adult participation and trust model

**Status: DESIGN DIRECTION APPROVED by UDA owner on 18 November 2026. Not a deployed access-control scheme or permission to enable signup, activate members, grant roles, collect real DOB, or spend money.** This document refines A2-R1 and works alongside A1 risk-based membership approvals, A3 child safeguarding and A4 dual-audience design.

## Key distinction: membership vs assurance vs privileges

The **three levels represent increasing assurance and capabilities, not three automatically assigned global user roles**. A single Supabase Auth identity can have several scoped activities. Baseline membership is not blanket authority to mentor, see other members' records, access Works projects, or manage communities.

| Level | Suggested future access | Minimum proposed safeguards | Not implied |
|---|---|---|---|
| **1. Basic adult member** | Free learning, own progress, suitable ordinary community participation, safe own workspace | Confirmed email, self-reported DOB indicating adult, acknowledgement of accurate information and conduct/privacy terms, account in good standing and approved low-risk activation workflow. **No routine identity-document upload.** | Verified identity, `adult_verified`, authority over others, access to minors' private information |
| **2. Verified member (purpose-scoped)** | Mentoring, instructing or another specifically reviewed trust-sensitive capability | Added suitability/identity or affiliation checks appropriate to the activity, independent outcome linked to same Auth UID, audit, fresh current scope/eligibility | All verified capabilities, Works authority, safeguarding authority or global role |
| **3. Privileged member (explicitly appointed)** | School/community administration, confidential Works access, membership approvals, sensitive incident operations, as individually assigned | Explicit appointment by an authorized process, scope, MFA, current nonrevoked grants, audit, stronger checks when justified; separate approval and role delegation | Automatic leadership/founder role, unrestricted child/client data, power to assign own grants |

**Read-only public learning resources** may remain accessible without an account via intentionally public content endpoints; no public member directory or private profiles. Basic community participation must respect cohort boundaries, moderation and minor-safety restrictions. An account with a verified capability need not have every privileged permission.

## Approved design principles, unresolved implementation decisions

- Adopt **simple self-declared adult registration for basic low-risk participation as the future design direction**, without universal manual ID-document inspection. Email confirmation shows control of an email inbox, **not verified legal identity**; the DOB is an unverified age claim.
- Keep adult-age claim, account activation status, verified adult outcome, scoped capabilities and privileged appointments **separate** in the eventual data model. Do not falsely set `private.member_identity.adult_verified_at` or `is_minor=false` based on self-declaration.
- The current hosted `public.member_profiles.account_status` has only `pending|active|restricted|suspended`. The levels are **not** columns or statuses today. Current `/member` continues to reject pending accounts. No automatic `pending→active` transition is approved.
- A1 approved routine one-approver and sensitive independent-second-approver governance remains the present rule for cases within its scope. Whether and how future **basic self-declared adult membership** could be safely activated without stronger proof, its exact decision authority and any automation must be defined and approved separately. Do not silently bypass A1's existing `eligibilityVerified` gate or the fail-closed policy scaffold.
- Require stronger assurance *per capability*, not simply because a member has completed lessons or joined a community; do not require premium tools or fees. Trust and scope may be revoked and must be checked against current server-side records on access.
- Children are **not** placed into these adult trust levels by DOB alone. A4 design includes both audiences, but real minor activation is blocked under A3 and requires **two distinct, authorized approvers** plus lawful consent/guardian and safeguarding conditions.
- No routine collection of identity scans, ID numbers, selfies or biometrics. Evidence lists, lawful basis, privacy notices, retention, exact DOB handling (A2-E0), verifier appointment, MFA, audit and hosted schema remain open.
- Free-tier first, avoid paid verification services. Paid tools in or after 2028 require a separate budget decision.

## Suggested capability mapping — not yet authorization

| Feature/request | Basic | Verified (specific capability) | Privileged and scoped |
|---|---|---|---|
| Public educational material | No account required | Not required | Not required |
| Own course progress / participation | Proposed yes once basic membership enabled | Not required | Not required |
| Standard adult community participation | Proposed yes, subject to moderation and scope | Only where special duties call for it | Not required for ordinary participation |
| Mentor/instructor capacity | No automatic capability | Activity-specific eligibility and suitability check | Not implied |
| School/cohort administration | No | Evidence of affiliation may be prerequisite | Explicit scoped role and safeguards |
| UDA Works confidential projects / selection records | No | Activity-specific checks as prerequisite | Explicit project capability, MFA, audit |
| Membership/guardian reviews and other safeguarding actions | No | Evidence/suitability checks as prerequisite | Separate explicitly assigned specialist/approver role, MFA and audit |

## Offline acceptance criteria for future development

- Basic self-declared adult **cannot** set `adult_verified_at`, promote membership, set `is_minor=false`, assign privileged roles or access unrelated member data.
- A verified mentor's capability does not grant school administration, Works selection or safeguarding authority.
- A privileged grant without current scope, appointment, MFA or audit protection denies access.
- Revocation or restriction denies next access even with stale JWT claims; no self-upgrade from client fields.
- Adult claims under 18/unknown/invalid remain pending minor-specific safeguards.
- A minor cannot be activated under the adult-basic route; A3's two distinct approvals stay mandatory.
- Automated risk triage may suggest review queues but never authorize an account or approve guardian evidence.
- Test all trust boundaries using synthetic user-scoped JWT/RLS and API negative cases before real feature deployment.

## Next explicit policy/deployment gates

1. Approve the **exact low-risk activation pathway** (A2-R1): who authorizes basic access, which features are permitted, what assurance is adequate, and how to distinguish it from `adult_verified`.
2. Approve A2-E0 DOB processing and lawful notice/retention, and A2 higher-risk verification criteria.
3. Review A1 operations, A5 MFA, A6 audit and A8 hosted migration reconciliation before any trusted backend or data model is deployed.
4. Complete A3 consent/guardian safeguarding prior to *any* real minor signup or activation. Do not launch public registration without explicit authorization.

**No live feature, role grant, activation transition, schema or real identity collection is enabled by this design decision.**
