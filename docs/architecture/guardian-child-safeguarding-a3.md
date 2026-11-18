# UDA A3 — guardian consent and safeguarding workflow proposal

**Status: A3-2 two-independent-approver rule APPROVED by UDA owner (18 November 2026); remaining A3 guardian, consent, privacy and safeguarding rules are REVIEW-ONLY and NOT approved or implemented.** A4: UDA owner approved designing the initial release for **both adults and minors**. Real minor onboarding, personal-information collection, consent processing and activation remain **disabled** pending explicit A3 decisions, legal/safeguarding review and tested operational authorization. Zero paid-service requirement continues.

## Relationship to simplified risk-based verification (18 November 2026)

The owner approved **simpler, automated, risk-based registration** rather than routine blanket identity-document checks for every applicant. This changes the proposed *administrative burden*, **not the legal standards or the approved A3-2 dual-approval rule**. Do not demand documents as a blanket default without approved justification; automate basic completeness, consent-scope tracking, reminders and escalation queues when privacy requirements permit. But **a self-declared parent/guardian relationship or checkbox does not establish legal authority or valid consent**, and current real minor activation stays disabled until lawful, accessible verification, safeguarding, audit and explicit release controls are approved and working. No new real collection is authorized.

## Approved A3-2 rule — independent dual approval for every minor activation

**Approved by UDA owner on 18 November 2026:**

- **Every minor activation must receive two separate, affirmative decisions from two different explicitly authorized approvers**. This applies to *all* minor cases, not just those classified as sensitive.
- Neither approver may be the minor applicant, approve their own account, or count as both first and second approver. No implied approval authority arises from being a guardian, founder, school facilitator, safeguarding officer, mentor or existing adult membership administrator.
- Each approver's authority must be separately established and current at decision time; role appointment, revocation, MFA assurance, audit and workflow controls remain pending implementation.
- **Two approvals are necessary, never sufficient:** verified guardian/competent-person legal authority, applicable lawful consent/processing grounds, minor-specific safeguarding checks and a separate release authorization are also required.
- Both decisions must relate to the *same* child account and approval request. A future trusted backend must reject duplicates, stale or revoked approvals and conflicting decisions, enforce status checks and produce an audit trail before an atomic transition.
- **No exception or emergency bypass is approved.** Appeals, special cases, identity evidence criteria and who appoints approvers require subsequent decisions.
- This approval **does not activate any minor account, appoint any reviewer, collect guardian information, write SQL, or enable registration**.

This rule is more restrictive than the approved A1 one-approver pathway for routine verified adults. A minor must never inherit that adult-only exception.

## Source basis, limits and legal review

- **Children's Act 38 of 2005**, section 17: majority at age 18; section 18 sets out parental responsibilities and rights including guardianship. Guardianship, parental responsibilities and permission to consent depend on the person's actual legal status; merely claiming to be a parent, being a school facilitator or having a matching surname does not establish authority. Review the applicable Act as amended and specific circumstances with a South African legal professional: https://lawlibrary.org.za/akn/za/act/2005/38/eng@2025-05-28
- **POPIA 4 of 2013**, sections 34–35: special protection and conditions for processing children's personal information. Section 35 describes specific grounds, including prior consent of a **competent person**; do not assume every case always has the same lawful basis or that an unchecked online checkbox proves such consent. Section 11 and the Act's definitions additionally matter for lawful, informed consent, withdrawal and processing. Review under local counsel before any live collection: https://lawlibrary.org.za/akn/za/act/2013/4/eng@2013-11-26
- **UDA baseline:** pseudonymous minor identity, no public minor directory, no unsupervised adult/minor 1:1 DMs, scoped school/cohort access, no implicit membership activation rights. See `identity-and-authorization.md`.

No single child-registration age floor, proof category, guardian relationship test, consent type, retention schedule, or exception authority is silently assumed. Requirements may differ by feature and legal basis; professional legal and safeguarding review is a release prerequisite, not merely a suggested nice-to-have.

## Suggested stages, all future/disabled in current software

```
Minor application (NOT available)
    │  minimal private claimed-age screen; no real minor data yet
    ▼
PENDING CHILD REVIEW
    │ guardian/competent-person claim + relationship proof (criteria TBD)
    ▼
GUARDIAN AUTHORITY CHECK (restricted verifier)
    │ identity, legal authority, conflicts, revocation, case-specific review
    ▼
CONSENT REVIEW (lawful basis and scope separately approved)
    │ specific purposes/version, evidence of informed and voluntary choice
    ▼
SAFEGUARDING CHECK
    │ communications, pseudonyms, assigned cohorts, visibility, incident path
    ▼
MINOR MEMBERSHIP DECISION (two independent authorized approvals REQUIRED)
    │ distinct first + second approvers; MFA and auditable decisions; all remaining safeguards
    ▼
ACTIVE MINOR (DISABLED; requires explicit owner minor-release approval)
```

**Every absent, disputed, withdrawn, expired or revoked prerequisite means NO minor activation.** The pending and review states above are *logical design stages*, not implemented database enums; existing `public.member_profiles` continues to use its current statuses. Avoid creating live user IDs, guardian relationships, identity documents or DOB entries during development.

## Proposed permissions: least privilege

| Actor | Permitted future scope (subject to approval) | Explicitly forbidden by default |
|---|---|---|
| Child applicant | Understand age-appropriate notice, request correction or assistance | Self-verify guardian authority, self-activate, expose legal identity to public |
| Claimed guardian | Submit information through an approved verified channel, view their own scoped consent status after lawful verification | Activate child directly, access other children, inherit school/admin roles |
| Restricted relationship verifier | Inspect *only approved* minimal authority evidence, log outcome under controlled role | Grant membership, grant role assignments, automatically share original evidence |
| Safeguarding officer | Review necessary welfare flags, restrict unsafe flows under a separate policy | General read access to all child documents, automatically activate users |
| Membership approver | Review verified eligibility/consent *outcomes* and approved risk flags | Infer guardian status from email/checkbox, bypass A1, view all source documents |
| Assigned school facilitator | Read only expressly permitted progress for assigned cohorts once separately scoped | Consent on behalf of a guardian by virtue of employment, cross-school access |
| UDA Works staff or mentors | Only specifically approved, supervised role-specific workflows | Unsupervised minor communications, unrestricted minor profiles or identity data |

**Resolved A3-2:** Two different authorized approvers are required for **every** minor activation. **Unresolved:** who appoints/revokes these roles, specific minor-approval capability/grant scope, required MFA/audit controls and any additional safeguarding sign-off. No person has been appointed. Do not infer the adult routine one-approver rule is sufficient for minors.

## Minimum safeguards, proposed

1. **Account/authority match:** a claimed guardian must have a verified identity and defensible legal authority for that specific child and consent purpose; address separated parents, disputes, court restrictions, foster/care arrangements, and non-parent competent persons explicitly. School enrollment does not substitute for legal guardian authority.
2. **Consent scope:** future consent record should refer to the exact child account, legally competent consenting actor, specific processing purposes, policy version and timestamp, independent proof/reference and withdrawal/expiry status. No pre-ticked checkbox, silent marketing permission or blanket cross-feature consent.
3. **Privacy:** child and guardian legal identity, proof, DOB and contact information remain in restricted data, never normal `member_profiles`, public pages, analytics or unverified JWT metadata. Prefer minimal *verified outcome* records over scanned documents. Exact evidence, storage and retention remain undecided under POPIA review.
4. **Communications:** no unsupervised adult/minor direct messaging; require moderated/cohort-specific communications with approved assignment and incident reporting. Review content moderation staffing, escalation and complaints before enabling any child communication.
5. **Access changes:** revoked guardianship/consent/school assignment must invalidate *future actions* based on fresh database authority, not stale tokens. Whether prior data must be retained or deleted is a separately reviewed legal/incident decision, not an automatic cascade.
6. **Age transition:** nearing or reaching 18 must **not** automatically reclassify an account or remove safeguarding. Transition and consent-reassessment requirements must be approved, including review of existing lawful basis and record retention.
7. **Safeguarding incident:** clear in-app reporting, restricted review access, escalation, emergency guidance, evidence preservation and notification decision procedures with appointed responsible personnel; do not automate serious welfare judgments.
8. **Inclusion:** allow for nonstandard family or legal arrangements and learners outside school partnerships; provide accessible alternatives without forcing someone to disclose documents through WhatsApp, email or public uploads.

## Automate, but never self-authorize

**Good candidates for automation after approved policies and secure storage exist:** completeness checks, approved task reminders, duplicate consent-request detection, case queue routing, revoked-status blocks, expiration notices, privacy notice version recording, audit events and reviewer-visible missing-evidence flags.

**Requires review by authorized humans:** actual identity/guardian authority, unusual care or court arrangements, evidence conflicts, safeguarding incidents, consent disputes or withdrawals with complex implications, membership approval and role appointment.

**Impossible to claim from self-report alone:** legal parent/guardian status, competent-person authority, genuine informed consent, adult age, fitness to mentor minors. An email link or OTP proves at most control of a channel, not legal authority.

## Offline implementation aid — synthetic A3 preflight (not authorization)

The PR includes `scripts/activation/minor-safeguards.mjs` with tests in `scripts/activation/minor-safeguards.test.mjs`, wired into GitHub CI. Its sole purpose is to **list missing safeguards in fictional cases**: pending account, two different affirmative approvers, same child/request, unrevoked decisions, verified guardian authority, reviewed lawful processing basis, scoped consent/exception, safeguarding readiness, current grants, MFA, audit and independent minor-release permission.

**Important limits:** The inputs are synthetic booleans and IDs, not trusted evidence. The preflight always returns `activationAuthorized: false` and cannot issue accounts, collect guardians' data, change Supabase records, or override the A1 approval boundary. Even "ready for policy review" means only that a fictional checklist has no omissions, never that an account may activate. A real implementation must validate authority from current trusted records and log an atomic, access-controlled decision after separate review.

## Proposed logical data model (NO SQL APPLIED)

- Private child case `child_uid`, request reference and status.
- Private guardian relationship `guardian_uid/reference`, `child_uid`, claim kind, verification **outcome**, method code, version and review timestamps, revocation state. No default assumption of single guardian or sole authority.
- Private consent decision events for exact purpose and version, legally competent actor, child link, timestamp, evidence reference, withdrawal and correction links, with tamper-resistant audit as reviewed under A6.
- Private safeguarding decision or hold with authorized reviewer reference and reason code; do not surface incident detail in member views.
- Role-scoped access boundaries for guardian, child, school cohort and safeguarding officer, and explicit approval/expiry/revocation; no generic `is_guardian=true` from editable metadata.
- No child processing, real records or evidence collection until legal review, privacy notice, retention and schema controls are authorized.

## Separate proposed A3 release gates (not yet satisfied)

- [ ] Child-specific legal basis, purpose limitation, privacy notice and lawful exception/consent grounds reviewed.
- [ ] Competent-person qualification and relationship evidence categories approved.
- [ ] Actual relationship/guardian verification and correction, contested/revoked authority process approved.
- [ ] Approved dual-approval rule **implemented and tested** with two distinct, currently authorized approvers; appointment and revocation policy separately approved. **The rule itself is approved; implementation and assignments are not.**
- [ ] Informed consent content, exact purpose/version, withdrawal, expiry and reconsent conditions approved.
- [ ] Private RLS/API scopes, audit and retention (A6), privileged MFA (A5), safe communications and incident response implemented.
- [ ] Tests cover forged guardian, multiple/disputed guardians, revoked consent, unauthorized facilitator, child self-consent, age transition, cross-child reads, direct messages, duplicate/replayed decisions and suspected abuse reporting.
- [ ] Explicit separate UDA owner release authorization for real minor processing and account activation.

## A3 owner decisions for next review

**A3-1:** Review the [zero-vendor-fee guardian-authority evidence options](./guardian-authority-evidence-a3-1.md), including supervised in-person inspection, secure live remote review and specialist referrals for disputed or nonstandard families. **No evidence categories or actual handling process have been approved.** The app can assist reviewers but not certify authority from a checkbox.

**A3-2 (APPROVED):** Every minor activation requires two different, explicitly authorized approvers, with no self-approval or double-counting. **Still open:** appointment authority, MFA, audit, safeguarding clearance and workflow enforcement.

**A3-3:** Which educational purposes and platform capabilities should be covered by what consent/other lawful legal basis? Guardian consent for participation should not silently become consent for portfolios, third-party projects, marketing or Works assignments.

**A3-4:** How will withdrawals, guardianship changes, contested authority, age transitions, and incidents affect account access? Precise authority and retention remain open.

**A3-5:** Who will be authorized to handle sensitive guardian documents, safeguarding and appeals? MFA, training, audit and controlled access are prerequisites, not implicit founder permissions.

**A3-6:** Which alternative verification access methods can be provided for families with no formal standard documents or internet/bandwidth capacity?

**Cost boundary:** No paid provider, SMS OTP, biometric verification, subscription or cloud-plan upgrade without fresh owner authorization. Optional consideration in or after 2028 is not permission to spend.

**Current stop condition:** All real minor account activation remains blocked. `uda_test_alex` and `uda_test_jordan` remain synthetic and pending. No live guardian consent collection, public sign-up, data migration or service-key action is authorized by this document.
