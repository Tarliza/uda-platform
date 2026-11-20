# A3-1 — guardian/competent-person authority verification: owner decision proposal

**Not approved. No real data or document collection authorized.** A4 dual-audience design and A3-2 independent two-person approval for all real minor activations are approved. Everything below requires explicit owner review, local legal/safeguarding input and controlled implementation.

## Why a simple checkbox is not sufficient

A self-declared relationship, shared surname, school affiliation, email control, identity number or date of birth does **not** establish which adult has legal authority to make the relevant decision for a particular child. Actual parental responsibilities, guardianship and court/care restrictions may affect legal authority. The applicant may be supported by a non-parent competent person. Do not assume one guardian per child. Refer to Children's Act section 18 and POPIA sections 34–35, and obtain South African legal review of the chosen operational method.

## Zero-vendor-fee options to consider

| Proposed pathway | Future evidence/control approach (subject to approval) | Privacy, inclusion and security limitation |
|---|---|---|
| **G1 — supervised in-person inspection** | Appointment with a specifically trained verifier; inspect legally appropriate original documents, check the child's account linkage and authority for the specific purpose; enter only the outcome into restricted workflow | Excludes some remote families; visual inspection cannot establish all legal disputes; no ad hoc photocopies or insecure spreadsheets |
| **G2 — live remote review** | Restricted appointment over an approved secure channel, supported by a separately approved proof list and account linkage check; no uploading or recording by default | Greater impersonation and document-fraud risks; bandwidth/accessibility barriers; do not claim that video proves legal authority |
| **G3 — exceptional safeguarding/legal referral** | Complex, disputed or nonstandard care/guardian cases receive specialist review and an accessible alternative, not automatic rejection | May require trained personnel and independent legal review; until resolved the child stays pending |
| **G4 — self-certification alone** | Claim relationship using checkbox, surname, SMS or email alone | **Not recommended** as proof of legal authority |

**Recommended starting DESIGN only:** G1 or G2 depending on accessibility, with G3 for disputed and exceptional arrangements, no paid provider or required document retention. These are proposals, not an approved guardian verification standard. A shared family email address is not proof of competent-person authority. No service signup or paid calls authorized.

## Suggested case handling, after future approval

1. Explain data purpose, risks, notices and available alternatives *before collection*.
2. Link the exact minor Auth account to an independently authenticated adult record or appropriately supervised verification reference; do not allow one claim to bind to the wrong child or be replayed across accounts.
3. Trained and explicitly scoped verifier reviews minimum approved evidence, records method category, *verified/legal-authority outcome*, verifier ID, policy version, timestamp and protected evidence reference only when necessary; do not store source document images by default.
4. Identity and legal competence must be determined for the relevant consent/processing purpose. Unclear or conflicting relationships, protective orders, contradictory claims or a revoked authorization go to G3 and remain pending.
5. The later child-activation workflow requires separately verified lawful basis/consent, safeguarding clearance, two independently authorized approvers, MFA, audit and a separate explicit minor-release decision. A guardian alone cannot activate the child.
6. Provide an accessible correction, withdrawal and appeal route. Revoke future permissions promptly when authority is withdrawn, with retention/deletion and incident preservation handled under separately approved policy.
7. Keep restricted guardian/child identity outside public/member-readable profile tables, analytics and token metadata. No uploads/recordings, storage or real review process until lawful basis, evidence rules, access roles, notice and retention are approved.

## A3-1 approval questions for UDA owner

1. Should UDA **prepare** both G1 supervised in-person and G2 secure live remote verification as no-vendor-fee options, with G3 referral for disputes/nonstandard caregivers? Or should it prepare only G1 while remote verification receives further review?
2. Are copies of source ID/guardian documents prohibited by default? If exceptional retention is needed, should it require a separate explicit decision and lawful basis/retention review?
3. Should cases with conflicting guardian claims remain pending until appointed specialist/legal review rather than forcing a single guardian choice?

**Do not turn this document into permission to collect a child's or guardian's real personal information.** All tests remain synthetic, and project paid-service prohibition stands. The optional 2028 funding discussion is not an authorization to spend.
