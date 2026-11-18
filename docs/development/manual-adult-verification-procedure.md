# UDA A2 — manual adult-verification procedure (zero vendor fees)

**Status:** DRAFT **ESCALATED / HIGHER-RISK ADULT VERIFICATION** PROCEDURE for review, not mandatory for every routine adult under the updated automation-first risk-based A2 direction; **not authorization to process real identities**. Owner has approved **DOB screening and a proportional, risk-based design rather than blanket manual verification for every adult, with no paid third-party services**, not the proof categories, verifier appointments, processing notices, or retention schedule. No live verification or activation is enabled by this document.

**Applies to:** cases that a **future, separately approved adult verification risk policy** routes for manual evidence review. The exact eligibility threshold for routine low-risk adult participation/activation is still unapproved under A1/A2. This document must not be used to impose a blanket manual requirement. All participants, screenshots and IDs used during development must be **fictional/synthetic**. This procedure assumes the adult eligibility threshold of **18 years** under South African law, subject to legal review of the actual processing setup.

## Zero-cost and infrastructure boundaries

- Operate with the project's existing free-tier resources where capacity allows. **Do not order, activate or trial a paid identity-verification provider, SMS service, biometric service, email service or storage upgrade.**
- No card, trial conversion, paid API, provider contract or usage-based billing may be accepted without a **new explicit UDA budget approval**.
- The owner may **reconsider** paid services in or after **2028**, but that is neither automatic nor a spending commitment.
- Current hosted Supabase schema is not fully reconciled with migration history. Do not apply a verification schema or create public endpoints until it is reviewed and approved.

## Proposed personnel and separation of duties (not yet appointed)

1. **Restricted Adult Eligibility Verifier:** a trained and explicitly authorized person who inspects only the minimum necessary approved proof and records a result. No automatic right to activate or change `is_minor`.
2. **Membership Administrator:** sees only trusted verified-eligibility outcome, match assurance and risk classification (not the underlying document by default); may approve routine verified adult application under A1 only after A5/A6 and operational authorization are implemented.
3. **Independent Membership Reviewer:** separate individual for sensitive or flagged cases. Cannot be the applicant or first approver.
4. **Safeguarding/Security Specialist:** separately scoped to assess relevant risk flags; may request a hold/clearance as approved, never automatically approve or activate.

Who appoints/revokes these roles, whether the verifier can also be the routine-case approver, and who can access original evidence **remain open decisions**. Pending those decisions, no one is authorized to conduct real verification.

## Approved screening direction — not a deployed registration flow

At a future separately authorized application, a person would provide a **self-reported date of birth** for initial adult-age screening. The updated A2 direction routes only cases requiring additional assurance into this manual procedure. The backend should calculate whether the date claims an age of at least **18 years as of the check date** and handle invalid/future dates, February 29 birthdays and year boundaries. The computed result is an **unverified claim**, not proof of adulthood or of account ownership.

- Claimed age 18+ => *eligible to request manual adult verification*, never automatically `adult_verified` or `active`.
- Claimed under 18, unknown or invalid age => **pending**; do not process through the adult-only activation workflow. A3/A4 rules are required for any minor route.
- **Do not ask for an SA ID number** as the initial screening field.
- Whether exact DOB is retained at all, its restricted storage location, lawful purpose, notice and deletion period remain unresolved. No public-profile DOB, JWT/user metadata, logs or analytics.
- **No live DOB form, handler, collection or DB migration is authorized by this documentation update.** Synthetic DOB values may be used in offline tests.

## Proposed privacy handling of the self-reported DOB — pending A2-E0 approval

**Recommended option E0-1 (not yet approved):** Compute a claimed-adult screening result on the trusted server and **discard the exact self-reported DOB after that calculation**. If needed for later manual review, retain only a minimal private `self_reported_adult_unverified` / `adult_screen_not_passed` result with Auth UID, timestamp and policy version, **only after** the restricted data model, access rights, notices and retention requirements are approved.

- No raw DOB in URL/query strings, browser storage, JWTs, public member profiles, analytics, request/application logs or error tracking.
- No public onboarding or DOB input fields yet. Use invented DOBs in offline tests only.
- A correction requires a fresh screening submission, not retrieval of the old self-reported DOB.
- A claimed adult remains **unverified** until independent manual verification; unknown/under-18 claims remain pending.
- Real data processing, retention periods and any exceptional raw DOB storage require additional UDA approval and appropriate South African privacy/legal review.

See [A2-E0 options and unresolved questions](../architecture/adult-eligibility-verification-a2.md#a2-e0--date-of-birth-handling-proposal-owner-decision-pending).

## Proposed checklist for each future case

### 0. Readiness gate — STOP if any requirement is missing
- Approved privacy notice and legal basis; suitable security, complaints and correction procedures reviewed for POPIA.
- Explicit approved acceptable proof categories and alternatives, without assuming that everyone has a South African identity document.
- Named, trained and authorized verifier; verified session/MFA requirements and access-log design.
- Private evidence-result records and tamper-resistant approval-audit design, with reviewed retention/deletion rules.
- Separate confirmed Auth-account matching step (the previous synthetic test mapped UIDs incorrectly).
- Approved processing location/method; no casual WhatsApp, email, shared spreadsheets or personal cloud folders for sending or storing identity documents.

If any gate is missing, leave `account_status='pending'` and `is_minor=true` and stop.

### 1. Identify the correct application and initial DOB claim
- Retrieve the target record by the trusted **Supabase Auth user ID** using an approved restricted operator workflow.
- For any case escalated by approved risk rules, verify the initial DOB screening was present and indicated a **claimed adult**, but never accept it as evidence of age or identity.
- Show the verifier only the minimum account matching fields necessary to avoid another UID swap.
- Do not trust a user-supplied UID, display username or client-editable metadata as proof of account ownership.

### 2. Obtain lawful, minimal evidence
- Explain the purpose (checking whether applicant is 18+), available alternatives, who may inspect information, corrections, retention and complaint channels **before** any real evidence is presented.
- **Evidence options for owner/legal review, not yet approved:** in-person inspection of an authentic age-bearing government identity document; a secure remote visual inspection process with strong anti-fraud/account matching controls; other authoritative documentary evidence for foreign nationals or people lacking standard IDs.
- Accept **no specific identity-document list** until UDA approves it. A self-declared date of birth, email confirmation or `is_minor` flag alone is insufficient.
- Do **not** request/store document photos, full ID numbers, biometrics, selfies, birth certificates or guardianship records at this stage. In particular, do not ask users to send documents through chat, email, WhatsApp or uploads.

### 3. Check age and account correspondence
- Verify the approved proof belongs to the applicant's Auth account using the separately agreed matching approach.
- Confirm that the person was **at least 18** on the date of the check; do not rely on the birth date typed into a form.
- If documents conflict, evidence is unreliable, match fails, age is unknown or person appears under 18, record `review_required` / `unverified` (when a restricted audit system exists), and leave the account pending.
- Manual checking does **not** constitute biometric verification, an official state identity certification, or fraud-proof assurance.

### 4. Record minimum outcome — ONLY after secure storage approval
Proposed **restricted** record:
- `user_id`, `decision = adult_verified | unverified | review_required`;
- verifier actor ID, timestamp, method category and policy version;
- trusted evidence-reference token only if necessary for a lawful appeal or audit;
- account-match result, any risk flag and approved next-review marker;
- immutable event identifier / correction linkage.

Never copy a full ID number, image, national identifier, legal name or exact date of birth into public profile, application logs, client metadata or an email. **Do not write `private.member_identity.adult_verified_at` or flip `is_minor` until the reviewed trusted workflow exists.** The SQL Editor is not the eventual reviewer interface.

### 5. Pass only the result into risk-based A1 review
- Routine verified adult + no unresolved flags: send the eligibility outcome to one specifically authorized Membership Administrator.
- Conflicting identity, fraud indicators, account linkage issue, prior restriction or other *approved* escalation flag: require a distinct Independent Membership Reviewer and specialist clearance where necessary.
- Minor/unverified-age: remains pending. Minor-specific A3/A4 rules and South African legal/safeguarding review are prerequisites.
- Separate first/second approval IDs, fresh privileged MFA, current role assignments and auditable atomic transition will be enforced by a later trusted activation backend. The current scaffold **always denies live activation**.

### 6. Disputes, correction and deletion
- Give applicants an accessible way to question a decision or correct an erroneous account mapping.
- Do not re-use old evidence for a different Auth identity; require the approved re-verification route after a mismatch or suspected fraud.
- Limit access to those with an approved need, record each access, and delete evidence according to the future approved retention schedule. No arbitrary retention period is claimed as a legal mandate.
- No automated rejection with no human review; keep disputed applications pending rather than activating or silently classifying someone as a minor.

## Draft testing plan — synthetic data only

| Test scenario | Expected result |
|---|---|
| Two synthetic Auth UIDs accidentally swapped | Stop; no verification outcome attributed or account activated |
| Escalated case with no approved evidence / self-declared DOB only | Pending, never adult-verified |
| Synthetic DOB is invalid, future, under-18 or missing | Pending; no adult verification or activation |
| Synthetic DOB indicates 18+ but manual proof missing | Pending; only initial screening may pass |
| DOB is logged, copied to public profile or JWT | Fail privacy/security acceptance tests |
| Under 18 or disputed/unknown age | Pending, refer to A3/A4 when ready |
| Missing approved verifier/MFA/audit controls | Stop before evidence processing |
| Approver attempts own application | Denied |
| Sensitive application with same first and second approver | Denied |
| Different user tries to read or edit verification outcome | Denied (direct JWT/RLS tests, not SQL-only simulation) |
| Suspended or restricted account attempts routine activation | Denied; special reinstatement policy needed |
| Retried/duplicate approval or stale approval | Denied; no duplicate mutation or inconsistent audit |
| No funded provider or external subscription | Procedure still works in synthetic, manual design/testing mode |

## Pending UDA decisions (do not silently approve)

- **A2-R1:** exact features permitted for adults on self-declaration, if any; threshold for full adult activation; risk signals and escalation rules; no DOB claim may write `adult_verified_at` or grant privileged access.

- **A2-E0:** recommended transient DOB processing (**E0-1**, not approved); decide if/when to retain only a private screening outcome, plus notice, access, lawful basis, retention/deletion and correction process.
- **A2-E1:** exact permitted documents/proof categories, including accessible alternatives for persons without SA ID.
- **A2-E2:** in-person vs secure remote verification; proof of account-holder correspondence and fraud mitigations.
- **A2-E3:** who can be appointed as verifier, and whether one person can verify and routinely approve a case.
- **A2-E4:** no-retention by default vs tightly restricted exceptional evidence storage; privacy notice, lawful basis, retention and disposal.
- **A2-E5:** expiry/reverification and appeal/correction procedure.
- **A5/A6:** actual MFA, audit storage, logging, actor revocation and operational access controls.
- **A3/A4:** children/guardian safeguarding design, separately reviewed.
- **A8:** migration history reconciliation and secure non-production deployment path.

**Current phase:** Document review and tests with synthetic identities only. No real documents, verified-age flags, approval assignments, paid services, registration or account activation.
