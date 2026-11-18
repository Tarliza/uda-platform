# UDA A2 — adult eligibility verification proposal

**Status:** A2 **manual-first, no-paid-provider direction approved by UDA owner on 18 November 2026**. Detailed evidence, verifier authority, storage, security, legal review and retention remain UNAPPROVED. Not implemented. A1 risk-based approval is approved; A3–A8 remain unresolved.

## Approved A2 direction — no vendor fees (18 November 2026)

- Use **restricted, trained manual verification (A2-M2) first**, subject to an approved evidence and safeguarding workflow.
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

## A2 outcome to establish

For purposes of **adult-only membership activation**, an approved verification process must establish that the applicant was **18 or older at the time eligibility was checked**, and that the result belongs to the correct Auth account. A claimed birth date, email confirmation, existing `is_minor` flag, synthetic-account label or user-editable metadata alone is not proof.

If the outcome cannot be established, keep `public.member_profiles.account_status = 'pending'` and the conservative `is_minor = true`. A previous account that was active is not grandfathered into verified adulthood without approved evidence.

## Verification approaches (manual-first approved; other options not selected)

| Approach | What it provides | Drawback / open issue |
|---|---|---|
| **A2-M1: Verified adult assertion from a vetted identity verification provider** | Provider validates evidence and returns a signed/verified over-18 outcome associated with this user, reducing documents UDA needs to receive | Provider selection, availability for SA/foreign nationals, pricing, accuracy, contractual POPIA due diligence and redress not decided |
| **A2-M2: Restricted, trained manual verifier** | Human reviews accepted evidence in a controlled workflow and records the minimal approved outcome | Security of inspection, fraud resistance, staffing, access auditing and evidence-handling/retention must be designed; avoid routine image retention |
| **A2-M3: Self-attested birth date only** | Low cost and low friction | **Not acceptable as sole evidence** for reliable verified adult eligibility |

**Chosen direction:** A2-M2 restricted manual verification first, without a paid provider. A2-M1 may only be reconsidered in or after 2028 with explicit authorization and a confirmed budget. A2-M3 self-attestation alone remains insufficient. No verification evidence type or fee has been authorized.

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
2. An independently approved verification mechanism returns verified adult status tied to that exact `auth.users.id`.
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
- Email confirmation or DOB claim alone => not accepted as adult verification.
- Adult result with no trusted signature/verifier or expired/revoked verification => rejected.
- Applicant/ordinary member cannot set `adult_verified_at`, modify `is_minor` or activate themselves.
- Distinct synthetic accounts cannot read or alter each other's evidence.
- Authorized and MFA-enforced approver accesses only the minimum verification result; audit captures action.
- Reused verifier assertion for another Auth UID fails; manual recheck handles provider error/appeals.
- No ID documents, biometric data or real minor identity are introduced in testing.

## Decisions to approve before building A2

1. **Method:** A2-M2 manual-first **approved**. Still decide which evidence categories and alternatives are acceptable for actual verification.
2. **Who verifies:** separate verifier function vs Membership Administrator permitted to verify and approve routine cases (with audit)?
3. **Evidence handling:** may UDA ever store images/documents, or only a signed adult-outcome assertion?
4. **Validity/rechecks:** whether and when to reverify, correction and appeals routes.
5. **Inclusion:** accepted alternatives for users without standard ID and availability for resource-limited members.
6. **Legal and service-review gate:** assess POPIA lawful basis, access security, retention and notices before real processing; third-party contracts are not needed unless a future provider is separately approved.

**Operational restriction:** A1 code scaffold remains fail-closed; do not activate Alex, change `is_minor`, populate `adult_verified_at`, enable signup, or issue any privileged verification/activation key without a further implementation review.
