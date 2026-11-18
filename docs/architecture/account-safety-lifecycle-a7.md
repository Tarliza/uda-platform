# UDA A7 — restriction, suspension, reinstatement and appeal authority

**Status: review-only design, not a permission change or approved disciplinary policy.** A1 approved risk-based new member activation, but did not appoint who restricts, suspends or reinstates accounts. A3-2 requires two distinct approvers for **minor activation**, and does not authorize a bypass by calling a restricted member a "reinstatement".

## Separation of decisions (proposed)

| Decision | Risk | Proposed safety boundary (NOT policy approval) |
|---|---|---|
| Safety hold / restriction | Immediate harm or violation risk | Authorized safeguarding/security role; minimum necessary limitations, recorded reason and review path |
| Suspension | Member access temporarily denied | Separately authorized disciplinary/safety decision with evidence minimization, reason code, notice and appeal (subject to exceptions and legal review) |
| Reinstatement | Reopening account access after a hold/suspension | Do not reuse an old activation decision; verify current role/grant, safeguarding status, eligibility and necessary review. Never automatic on timeout |
| Appeal/correction | Challenge mistaken identity, factual finding or disproportionate sanction | Independent reviewer not involved in original decision when practicable; safe evidence access and correction linked to decision ledger |
| Immediate protective response | Risk to a minor or others | Fail-safe deny dangerous operations; escalation to appointed staff and appropriate lawful procedures; no emergency self-appointment to leadership |

## Rules to review before implementation

- Separate capabilities to **restrict**, **suspend**, **reinstate**, **appeal**, **activate** and **appoint roles**. One capability must not silently inherit another.
- Current account status and authorization must be checked in a trusted backend with MFA where high trust is involved; never depend solely on JWT custom metadata or a UI button.
- An appeal must not silently restore access. Reinstatement needs a fresh specific authority, review of active safeguarding flags and an atomic decision-and-audit process.
- For any minor, do **not** bypass the approved two-independent-approver requirement on any transition that effectively activates the account. Exact reinstatement review threshold requires UDA owner decision and child-safeguarding review.
- Protect sensitive incident evidence from other members, unrelated cohorts, Works leads and routine approvers. Avoid storing personal stories in broad account-status logs.
- Define staff rotation, revocation, time-based review, notification, correction, legal hold, POPIA retention and access to the appeals channel before real use.
- Suspended accounts should not regain protected learning, private member or role access just because they remain signed in. Test with real scoped JWT/API calls using synthetic identities.

## Synthetic acceptance cases for future tests

1. Former approver tries to reinstate with a revoked role: deny.
2. Member tries to self-reinstate via profile update or API: deny.
3. Administrative role for one school acts on another school: deny.
4. Suspended mentor retains an old JWT: privileged mentoring/cohort operation denied.
5. Staff marks review timeout complete: no automatic reinstatement.
6. A minor account is reinstated into active state without dual independent authorization and A3 safeguards: deny.
7. Two conflicting outcomes race: no double change; authoritative status, reason and linked audit event remain consistent.
8. Appeal reviewer attempts to read unrelated child/Works evidence: deny.

## Open A7 approvals

- **A7-1:** Who may issue short-term protective holds, and with what maximum review interval and notification?
- **A7-2:** Who may suspend, reinstate and hear appeals; which sensitive cases require independent second review?
- **A7-3:** What happens for a serious safeguarding incident involving a minor, guardian, school or UDA Works role?
- **A7-4:** Which suspension/appeal records must be retained, for how long, and what access, deletion and correction controls apply?
- **A7-5:** How do account status and scoped role revocation interact across Learn, Connect and Works?

**Stop condition:** No live restriction, suspension, reinstatement or appeal endpoint is authorized; existing account status and protected preview remain unchanged.
