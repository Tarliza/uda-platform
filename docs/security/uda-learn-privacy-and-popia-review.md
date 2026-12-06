# UDA Learn — privacy notice review against implemented functionality and POPIA

**This is an engineering review, not legal advice and not a statement of legal compliance.** UDA must not claim
POPIA compliance until a qualified South African privacy practitioner or attorney has reviewed the items marked
**OWNER/LEGAL**. Nothing here asserts accreditation of any UDA certificate.

## 1. Does the public privacy page match what the software actually does?

`/privacy` currently says: no account/enquiry/application forms; Works brief and worksheets run in the browser; no ad
or marketing trackers; the host may keep standard logs; children's data must not be sent; the page will be updated
before sign-in, forms or analytics are switched on.

| Claim | Reality in this release | Match |
| --- | --- | --- |
| No account forms on the public site | Sign-in, password reset, staff and certificate pages **exist in the code** but every private feature is OFF by default and sign-up is closed | True **only while flags stay off** |
| Nothing typed is sent to UDA | True for public courses/worksheets. Private features (when enabled) store progress, submissions, evidence and feedback | True for public pages only |
| Updated before features switch on | Procedure requirement, not enforced by code | **Must be done at activation** |

**Required before enabling any account feature:** publish an updated notice covering the data in §2 (what, why,
retention, who sees it, rights, complaints route, cross-border processing). The runbook lists this as a gate.

## 2. Personal information the implemented features would process

| Data | Where | Who can see it | Notes |
| --- | --- | --- | --- |
| Email, password hash, sessions | Supabase Auth | Supabase; UDA owner via dashboard | MFA factors for staff |
| Username, account status, minor flag | `member_profiles` | the member; staff (list) | username only for minors |
| Legal name, date of birth, verification times | `private.member_identity` | leadership admins (adults' names only) | never exposed to browsers by table grant |
| Course progress | learner progress tables | the learner; no staff view of other learners except as designed | |
| Project evidence text/files, rubric scores, feedback, appeals | submission/assessment tables, private storage | learner, assigned mentor, authorized reviewers | files private; deny by default |
| Certificates (code, pathway, date, holder) | `uda_certificates` | holder; staff overview (username) | public verification reveals **no** personal data |
| Staff actions | `private.uda_admin_audit` (append-only) | leadership admins, security investigators | contains actor IDs, targets, reasons |

## 3. POPIA points to confirm (OWNER/LEGAL)

- **Responsible party and Information Officer:** identify who the responsible party is and whether the Information Officer must be registered with the Information Regulator.
- **Lawful basis and purpose specification (conditions 1–3):** document why each item in §2 is needed; collect only that.
- **Operators and cross-border transfer (s72):** Supabase and Vercel are operators. Confirm written operator terms and where data is hosted (the Supabase region chosen at project creation), and whether the transfer conditions are met.
- **Children (ss34–35):** processing a child's personal information needs special authorization/consent of a competent person. Private minor access is **disabled by a database constraint**; keep it so until legal sign-off.
- **Security safeguards (s19) and breach notification (s22):** technical controls are in this repo (RLS, deny-by-default, MFA, audit). A written breach response plan naming who notifies the Regulator and data subjects is **not in the repo and is needed**.
- **Retention and deletion:** there is **no automated retention or deletion**. Define periods (e.g. evidence after assessment, account after inactivity) and a deletion/export procedure for data-subject requests. This is a known gap.
- **Data-subject rights (access, correction, deletion, objection):** no self-service. They must be handled manually through the contact address.
- **Direct marketing:** none is built; do not add any without consent mechanics.
- **Certificates:** state plainly that they record competency shown in assessed project work and are **not** accredited qualifications.

## 4. Controls that support (but do not prove) compliance

Row-level security everywhere with FORCE RLS; no browser grants on private tables; verified-adult gating for private learning
data; username-only display for minors; least-privilege staff views (legal names only for leadership admins, adults only);
MFA ≤ 15 min for privileged reads and writes; two-person approvals for identity verification, appointments, activation,
certificate issue/revocation and appeal decisions; append-only audit; no service-role key in the browser or repository.

## 5. Known gaps (do not hide these)

1. No retention/deletion automation or data-subject request tooling.
2. No written breach-response plan or operator agreements in the repository.
3. Free-plan limits: no inactivity timeout, no downloadable managed backups, built-in email rate limit.
4. MFA recovery done in the Supabase dashboard is not written to the database audit log.
5. No production-capable tool for recording real identity evidence (deliberately not built without owner approval).
6. No rate limiting on `/verify` beyond Vercel defaults; codes carry 64 bits of randomness so guessing is impractical, but add monitoring.
