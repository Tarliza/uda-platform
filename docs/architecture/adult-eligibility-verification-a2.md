# UDA A2 — adult eligibility verification proposal

**Status:** UDA owner approved a **simplified, automation-first, risk-based verification design direction** on 18 November 2026, revising the earlier blanket manual-first approach. DOB remains an initial *self-reported* screen. The tiered adult design is now approved, but its exact low-risk activation evidence and authority are still undecided, and no live verification/activation is enabled. Detailed evidence, verifier authority, storage, security, legal review and retention remain UNAPPROVED. Not implemented. A1 risk-based approval is approved; A3–A8 remain unresolved.

## Approved three-level adult membership design (18 November 2026)

The owner approved the [three-level adult participation and trust model](./adult-membership-trust-levels.md): **basic** self-declared adult learner/member access (no routine documents), **verified** capability-specific trust for mentors and comparable responsibilities, and **privileged** access only by explicit scoped appointment with appropriate MFA/audit. Public learning material may remain available without an account. These levels describe differentiated future permissions, not three live database roles or immediate signup/activation. Existing A1 approval safeguards remain until the specific low-risk activation process is separately approved. Minors follow A3/A4 instead; no real minors may be activated.

## Updated approval — proportionate, risk-based verification (18 November 2026)

The owner approved **moving toward simple automated registration with verification proportional to risk**. This supersedes the earlier *blanket manual verification of every adult as the only possible design*. It does **not** authorize automatic adult activation, treat a DOB as proven age or identity, authorize paid services or approve specific legal/guardian handling.

- Automate DOB validation, claimed-age classification, application completeness, routine status handling and suspicious-claim flags where lawful.
- **Ordinary adult applications:** plan a low-friction self-declaration path for low-risk participation, with no routine document uploads. The exact lawful evidence standard and trusted membership-approval controls are **not yet approved**. No automatic activation based solely on DOB is permitted in the current system.
- **Higher-risk participation** (e.g. verified mentor, privileged moderator, Works sensitive access or conflicting/flagged identity) should require additional checks designed for that capability, not blanket identity-document collection.
- **Minors:** maintain guardian/competent-person legal requirements, supervised communication and the already approved **two independent authorized activation approvals**. The new risk-based direction does not remove those safeguards.
- Distinguish `self_reported_adult_unverified`, `identity_evidence_reviewed` and `adult_verified`; a self-attestation must never write `adult_verified_at`.
- **No real onboarding, account activation, new SQL, privileged appointment or paid service** is authorized by this change.

## Previous manual-first direction (revised for routine adult cases)

- Retain **self-reported DOB initial screening**. Restricted, trained manual verification (A2-M2) is an **optional escalation method for cases that require stronger assurance**, not a blanket requirement for every adult in the revised design; the exact acceptable evidence and activation policy remain open.
- Do **not** subscribe to, procure, configure or incur charges for any identity-verification provider or other paid service for A2.
- **2028 is an optional future reconsideration window**, NOT a deadline or commitment to spend. Any paid option in or after 2028 requires a new explicit budget and owner approval.
- Continue using synthetic accounts only while security, evidence categories, lawful processing, access controls and review/appeal practices are defined.
- Prefer recording only the trusted adult-eligibility outcome and minimal traceable audit metadata. **No ID-document image, selfie, biometric or national ID number collection/storage is authorized** by this decision.
- No new active account, adult-verified flag or guardian status is implied by manual verification design. Existing conservative pending and `is_minor=true` defaults remain.
- Free software or free-tier plans can still have usage limits or future pricing changes; do not enable upgrades, billing or tools with costs without separate approval.


## Source basis and legal review

- South Africa's Children's Act 38 of 2005, section 17, sets age of majority at **18**: https://www.justice.gov.za/legislation/acts/2005-038%20childrensact.pdf
- The Protection of Personal Information Act (POPIA) section 10 requires personal information processed to be adequate, relevant and not excessive for the purpose: https://www.justice.gov.za/legislation/acts/2013-004.pdf
- POPIA section 14 deals with retention/restriction, and sections 34–35 impose special controls on processing children's information: https://www.justice.gov.za/legislation/acts/2013-004.pdf
- Information Regulator guidance on processing children's personal information: https://inforegulator.org.za/popia/

**Interpretation limit:** These authorities do not select a single mandatory ID-check method for UDA. The legal basis, notices, processor contracts, safe evidence-handling procedure and appropriate retention periods must be assessed by qualified local counsel before real onboarding.

## Draft no-fee operating procedure

The proposed [restricted manual verification checklist and review gates](../development/manual-adult-verification-procedure.md) describes how future trained verifiers would check evidence and record only minimal outcomes. **It is a draft, not permission to collect or retain documents.** Proof categories, verifier appointments and handling procedures still require owner/security/legal approval.

## Automation-first principle approved (18 November 2026)

UDA owner approved [automation-first development across UDA](./automation-first-principle.md): software should handle routine validation, calculations, case organization and auditing wherever safe; humans remain responsible for authenticity checks, safeguarding and privileged decisions. A pure offline test-only screening helper at `scripts/activation/age-screening.mjs` is implemented and tested using synthetic DOBs. It **does not collect data**, verify identity or grant access. The app is not connected to this helper and no live onboarding exists. Leap-day age screening uses a **provisional conservative 1 March rule for non-leap years**, subject to legal/business review before live use. A2-E0 exact-DOB retention and evidence acceptance remain undecided.

## Age screening followed by risk-based verification (revised 18 November 2026)

1. **Initial screening (self-report):** At a future, separately authorized application step, the applicant enters their **date of birth**, not a South African ID number. A server-side calculation checks whether the declared date indicates age 18 or older **on the screening date**. Reject nonexistent/future dates, handle calendar boundaries and leap years, and do not use a client-computed age as a trusted result.
2. **Screening outcome only:** A declared adult is `self_reported_adult_unverified`, **never** `adult_verified`. Missing, invalid, under-18 or disputed dates remain ineligible for adult activation and `pending`. Under-18 safeguarding flows are outside A2 and await A3/A4 decisions.
3. **Risk assessment:** Automated checks identify missing, inconsistent or high-risk information. Additional independent manual verification is reserved for risk levels/capabilities requiring stronger assurance, under a separately approved evidence policy. **No live account activation from a self-reported DOB alone.**
4. **Approval and activation:** Only a separately authorized, MFA-protected A1 approval workflow, with the A5/A6 controls and audit implementation, may later activate eligible applicants.
5. **Privacy by design:** Do not put DOB, declared age, ID numbers or age-screening responses in `public.member_profiles`, JWT claims, logs or analytics. Whether the **exact DOB is stored at all**, where, for how long, and how user corrections work require privacy/security review. Prefer minimal screening outcomes where legally sufficient. This update authorizes **design documentation only**, not a live input field, API, storage or processing.
6. **No paid service:** Keep the current zero-vendor-fee requirement; reconsideration in or after 2028 is optional and requires fresh owner approval.

**Decision boundary:** Initial screening establishes only a *claim*, not identity, date-of-birth authenticity, consent or verified eligibility. It does not set `member_identity.adult_verified_at`, change `is_minor` or change `account_status`.

## A2-E0 — date-of-birth handling proposal (owner decision pending)

**Recommendation, NOT YET APPROVED:** Use DOB only to calculate the **self-reported adult-age screening result**, and **do not retain the exact self-reported date** after the request has been screened, unless a separately justified, reviewed legal or operational requirement is identified. This does not change the existing private identity table or its previously designed fields.

### Proposed data flow (not deployed)

1. In a future privately handled application flow, explain the age-screening purpose and data-handling notice before entering DOB. The applicant submits DOB using a secure, short-lived request; the value is not put in URLs, analytics, browser persistence, request logs, telemetry or member-readable fields.
2. Server validates calendar date and computes whether the **claimed** person is 18+ on the screening date, including leap-day and exact-birthday boundaries. Discard the raw self-reported DOB after computing the outcome; avoid logging validation input or returned exact DOB.
3. Store, **only if a private schema, notice, legal basis and retention plan are separately approved**, a minimal result bound to the correct Auth UID: `self_reported_adult_unverified` or `adult_screen_not_passed`, screening timestamp and screening-policy version. These are claims, **not verification evidence** and never directly authorize activation.
4. If the applicant needs to correct an entry or disputes the screen, require a new screening submission rather than retrieving an old raw DOB. Record a minimal correction/audit reference under separately approved access/retention controls.
5. In cases where a **trusted verified-adult outcome** is necessary, independent verification must meet a separately approved assurance standard, using manual review when the approved risk policy calls for it. No DOB screening result may set `adult_verified_at`, `is_minor` or `account_status`.
6. Do not repurpose screened DOB or results for profiles, advertising, age-targeting, analytics, member directories, or cross-module access decisions. No real-user collection until A2-E0 and the other security/privacy decisions are approved.

### Alternatives for explicit UDA review

| Option | Trade-off | Status |
|---|---|---|
| **E0-1: Transient DOB only**; retain no exact self-report, only a minimally necessary private screening result if approved | Lowest data exposure; a correction requires resubmission and audit design | **Recommended, not approved** |
| **E0-2: Retain exact DOB in `private.member_identity` under strict access and retention limits** | May help later age-transition/safeguarding needs but retains substantially more sensitive data; purpose and access must be justified separately | **Not approved** |
| **E0-3: Do not retain DOB or even an initial screening result** | Minimizes retention, but requires repeat screening and complicates asynchronous manual verification | **Not approved** |

**Unresolved:** Whether E0-1 is accepted; whether a private screening result is necessary; lawful basis and notice; approved retention and deletion schedule; access and audit roles; screening correction/appeal process; A3/A4 treatment of under-18 claims. This proposal does **not** set a retention period, assign a verifier, authorize real-data collection or create a database field. Minors and unknown-age applicants remain pending.

## Offline risk-routing implementation aid (synthetic only)

The PR contains a pure helper `scripts/activation/risk-triage.mjs` and synthetic tests in `scripts/activation/risk-triage.test.mjs`. It suggests either a low-friction self-declaration queue or additional human review for account mismatch, conflicting evidence, prior restriction, privileged access or safeguarding flags. It **never** proves age, clears a guardian claim or authorizes membership activation. Flags are fake inputs in tests; risk signal collection and escalation thresholds still need privacy/policy approval. The offline helper conservatively routes any missing, non-boolean or ambiguous risk flag into review rather than treating absence of a flag as evidence of safety. This is not an approved classification or activation policy. GitHub validation runs the tests on PR updates.

## A2 outcome to establish

For purposes of **verified-adult eligibility status and protected adult-only capabilities**, an approved verification process must establish that the applicant was **18 or older at the time eligibility was checked**, and that the result belongs to the correct Auth account. A claimed birth date, email confirmation, existing `is_minor` flag, synthetic-account label or user-editable metadata alone is not proof.

If the outcome cannot be established, keep `public.member_profiles.account_status = 'pending'` and the conservative `is_minor = true`. A previous account that was active is not grandfathered into verified adulthood without approved evidence.

## Verification approaches (risk-based design direction; specific thresholds not yet selected)

| Approach | What it provides | Drawback / open issue |
|---|---|---|
| **A2-M1: Verified adult assertion from a vetted identity verification provider** | Provider validates evidence and returns a signed/verified over-18 outcome associated with this user, reducing documents UDA needs to receive | Provider selection, availability for SA/foreign nationals, pricing, accuracy, contractual POPIA due diligence and redress not decided |
| **A2-M2: Restricted, trained manual verifier** | Human reviews accepted evidence in a controlled workflow and records the minimal approved outcome | Security of inspection, fraud resistance, staffing, access auditing and evidence-handling/retention must be designed; avoid routine image retention |
| **A2-M3: Self-attested birth date only** | Low cost and low friction | **Not acceptable as sole evidence** for reliable verified adult eligibility |

**Updated chosen direction:** DOB screening followed by **risk-based verification**. A2-M2 restricted manual review applies when justified by approved risk criteria, not automatically to every adult. A2-M1 may only be reconsidered in or after 2028 with explicit authorization and a confirmed budget. A2-M3 self-attestation alone remains insufficient to establish **verified adulthood**; any future low-risk participation based on self-declaration requires a distinct explicitly approved access policy. No verification evidence type or fee has been authorized.

## Minimal verification record — proposed fields, not SQL

Store only in a restricted schema, never `public.member_profiles`, public logs, or JWT/user-editable metadata:

- Supabase Auth `user_id` referencing the verified applicant;
- verified outcome `adult_verified` / `unverified` / `review_required`, never a fabricated date of birth;
- verification source identifier or reviewer role (minimal trusted reference), verification timestamp and policy/version;
- a protected evidence/reference token where absolutely necessary, **not** an ID number, photo or full document by default;
- optional expiration/recheck marker where justified; review status and correction reference;
- authoritative audit event for access/change and identity/account mapping.

`private.member_identity.adult_verified_at` already exists but **must not be written solely on the basis of an operator's claim, simulated age or fake adult test account**. Only a future approved trusted workflow may write it.

## Risk-based decision path under approved A1

1. Auth identity exists and has a pending UDA profile.
2. The future activation policy checks the evidence actually required for that access level. Verified-adult status requires independently approved proof linked to the exact `auth.users.id`; a self-attested DOB cannot substitute.
3. Risk classifier checks for conflicting evidence, duplicate/mismatched identity, prior restrictions or manual review flags. **Exact classifiers are still an A1 operational detail.**
4. Routine verified eligible adult: exactly one explicitly authorized Membership Administrator can approve, provided MFA, review records and auditable activation are implemented (A5/A6).
5. Sensitive or exceptional: independent second authorized reviewer; no approver may approve their own account or count twice. Safeguarding/security specialists can block/clear related concerns, not activate automatically.
6. Unverified, under-18, disputed or suspected fraud: **remain pending**, referred for appropriate process.
7. Atomic activation and revocation require separate authorized implementation. Until then, **there is no real activation operation**.

## Privacy and inclusion safeguards

- Do not request ID photos, selfies, biometrics or national ID numbers for development/synthetic testing.
- Never assume a person is ineligible solely because they lack a South African ID; plan an accessible, lawful alternative for foreign nationals and other people without standard documents.
- Publish understandable privacy notice and purpose before real collection; assess processor access, security, cross-border transfers and deletion/correction routes.
- Restrict verification workers to minimum required data. Account approvers normally see the verified result and risk flags, not source documents.
- Set evidence/document retention only after POPIA/legal and operational review; never claim an automatic 30/90-day limit is prescribed.
- Support manual dispute, error correction and rejection review before irreversible status transitions.
- Under-18 cases transition to the separate A3/A4 safeguarding track only if authorized; until then they stay pending.

## Acceptance tests for future implementation

- Under-18 claim, unknown age, contradictory proof or mismatched UID => remains pending.
- Invalid/future DOB, leap-day birthdays, exactly-18 boundary and timezone/calendar differences => correct screening classification and no activation.
- Claimed 18+ DOB with no independently trusted age evidence => never `adult_verified`; current activation remains disabled. Risk-based low-friction pathways require a separately approved eligibility/activation design.
- DOB is not stored in member-readable fields, frontend logs or JWT metadata; persistence requires separate approval.
- Email confirmation or DOB claim alone => not accepted as adult verification.
- Adult result with no trusted signature/verifier or expired/revoked verification => rejected.
- Applicant/ordinary member cannot set `adult_verified_at`, modify `is_minor` or activate themselves.
- Distinct synthetic accounts cannot read or alter each other's evidence.
- Authorized and MFA-enforced approver accesses only the minimum verification result; audit captures action.
- Reused verifier assertion for another Auth UID fails; manual recheck handles provider error/appeals.
- No ID documents, biometric data or real minor identity are introduced in testing.

## Decisions to approve before building A2

1. **Method:** DOB screening with **automation-first, risk-based verification approved as design direction**. Exact routine low-risk adult evidence/activation threshold, escalation criteria, acceptable documents, and access tiers are NOT approved.
2. **Who verifies:** separate verifier function vs Membership Administrator permitted to verify and approve routine cases (with audit)?
3. **Evidence handling:** may UDA ever store images/documents, or only a signed adult-outcome assertion?
4. **Validity/rechecks:** whether and when to reverify, correction and appeals routes.
5. **Inclusion:** accepted alternatives for users without standard ID and availability for resource-limited members.
6. **Legal and service-review gate:** assess POPIA lawful basis, access security, retention and notices before real processing; third-party contracts are not needed unless a future provider is separately approved.

**Operational restriction:** A1 code scaffold remains fail-closed; do not activate Alex, change `is_minor`, populate `adult_verified_at`, enable signup, or issue any privileged verification/activation key without a further implementation review.
