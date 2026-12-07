# UDA Learn — controlled production activation runbook

**Status: PREPARED, NOT EXECUTED.** Nothing in this document has been applied to the hosted Supabase
project or the production site. Applying hosted migrations, enabling features and admitting real
users each need separate, explicit owner approval (see "Approval gates").

Budget rule: R0. Everything below uses the Supabase Free and Vercel Hobby plans. Resend is not part of UDA.

## 1. What is being activated

| Area | Implemented in | Verified by (automated) |
| --- | --- | --- |
| Feature flags, all default OFF | `docs/sql/governance_controls_review_20261202.sql` | `scripts/governance/governance-rls-verify.sql` |
| TOTP freshness ≤ 15 min on privileged actions | same | same + `totp-mfa.integration.mjs` (CI, real GoTrue) |
| Two-person, single-use, 24 h approvals; replay-proof | same | SQL tests + `approval-concurrency-test.sh` |
| Append-only audit | same | SQL tests |
| Staff appointment, adult verification, suspension | same | SQL tests |
| Appeal adjudication (independent), one controlled reassessment | `docs/sql/appeals_and_certificates_review_20261202.sql` | `scripts/governance/appeals-certificates-rls-verify.sql` |
| Certificates: issue, dispute, revoke, public verification | same | same |
| Staff dashboard, MFA page, certificates, verification, PDF, password reset | `src/app/staff`, `src/app/verify`, `src/app/member/certificates`, `src/app/auth`, `src/app/sign-in/forgot` | `tests/learn/uda-learn-surfaces.spec.mjs` |

Earlier approved work (accounts, cloud progress, submissions, mentor review, independent verification,
appeal intake, private evidence storage) is unchanged and still gated by its existing `UDA_*_PILOT` variables.

## 2. Approval gates (stop and ask the owner)

1. Applying any SQL to the **hosted** database.
2. Enabling any feature flag in production.
3. Creating the first real staff accounts.
4. Admitting the first real learner and recording any real identity evidence.
5. Anything involving minors (stays disabled; see §9).

## 3. Environment configuration

Vercel → Project → Settings → Environment Variables (Production):

| Variable | Value | Notes |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | project URL | public |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | publishable key | public by design |
| `NEXT_PUBLIC_SITE_URL` | `https://uda-platform-eight.vercel.app` | no trailing slash |
| Approved privacy contact | owner-designated monitored channel | publish in the privacy notice before admitting learners; no Resend integration |
| `UDA_*_PILOT` | **leave unset** | existing pilot gates stay off until each feature is approved |

**Never** expose a service-role/secret key, database password or JWT secret to browser bundles or commit them to GitHub. Existing integration-managed server credentials must not be used by this candidate; review their necessity separately before removal.
Operator tools use a secret only in the operator's own shell session.

## 4. Supabase dashboard checklist (do before any flag is enabled)

Authentication → Sign In / Providers
- [ ] **Allow new users to sign up: OFF** (also keep it off for email; public registration is closed)
- [ ] **Allow anonymous sign-ins: OFF**
- [ ] Email provider: confirm email **ON**; minimum password length **12**
- [ ] **Multi-factor → TOTP: enrollment ON and verification ON** (required for staff)

Authentication → URL Configuration
- [ ] Site URL = the production URL; Redirect URLs allow-list contains only `https://uda-platform-eight.vercel.app/auth/callback`

Authentication → Sessions / Rate limits
- [ ] JWT expiry 3600 s (default); refresh-token reuse detection ON (default)
- [ ] Review the built-in rate limits for sign-in and email.

**Free-plan limitations (honest list):** session time-boxing and inactivity timeouts are paid-plan features, so sessions
last until sign-out or refresh-token expiry; built-in email sending is rate-limited (a handful per hour) and cannot be
raised without custom SMTP; no point-in-time recovery or downloadable daily backups. Mitigations are in §6 and §8.

## 5. Migration sequence (hosted, only after owner approval)

Each file is a single transaction (`BEGIN … COMMIT`) so a failure changes nothing. Apply in this order, in the
Supabase SQL editor or `psql`, **after the backup in §6**. Do not assume files 1–6 are already applied to the hosted project. Inspect the actual schema, functions, grants, policies and migration history read-only; reconcile each reviewed migration against that inventory. The earlier hosted inventory showed identity and progress tables only. Apply only confirmed missing migrations, in dependency order, after an approved backup and restore rehearsal.

1. `identity_foundation_review.sql`
2. `learner_unit_progress_review.sql`
3. `project_submissions_review_20261129.sql`
4. `mentor_operator_review_20261129.sql`
5. `project_competency_review_20261130.sql`
6. `project_assessment_appeals_review_20261130.sql`
7. **`governance_controls_review_20261202.sql`**
8. **`appeals_and_certificates_review_20261202.sql`**

(`project_evidence_*` storage files follow the existing storage review notes and are independent of 7–8.)

Rehearsal evidence (run in CI and locally on a disposable database): `scripts/governance/migration-rehearsal.sh`
applies 7–8, proves a refused unsafe rollback leaves the schema untouched, proves a confirmed rollback restores a
schema **byte-identical** to the pre-migration schema, and re-applies cleanly.

Post-migration checks (run as the project owner, expect the stated results):

```sql
-- every private feature is off
select flag_key, enabled from private.uda_feature_flags order by 1;           -- all false
-- no browser role can touch the new private tables
select has_table_privilege('authenticated','private.uda_trusted_approvals','select');   -- false
select has_table_privilege('anon','public.uda_certificates','select');                   -- false
-- RLS on all new public tables
select relname, relrowsecurity, relforcerowsecurity from pg_class
 where relname in ('uda_certificates','uda_certificate_disputes','uda_project_appeal_decisions','uda_project_reassessments');  -- all true/true
```

Also run Supabase **Security Advisor** and confirm no new warnings.

## 6. Backup and recovery (Free plan)

Before any hosted change, from an operator machine (database password stays local; never commit it):

```sh
pg_dump --format=custom --no-owner "postgresql://postgres:<password>@db.<ref>.supabase.co:5432/postgres" \
  --file uda-pre-governance-$(date +%Y%m%d-%H%M).dump
pg_restore --list uda-pre-governance-*.dump | head   # proves the file is readable
```

Store the dump encrypted and **outside the repository**. Test a restore into a local disposable PostgreSQL before relying on it.

## 7. Rollback

Order matters. Stop the harm first, then remove structure.

1. **Switch features off** (fastest, no data loss): leadership admins use `/staff` → feature flag change for each
   enabled flag → `false` (each needs a second person). Break-glass if staff access is unavailable: an operator with the
   database owner login runs `update private.uda_feature_flags set enabled=false;` and records it in the incident log.
2. **Roll back the website**: Vercel → Deployments → previous good deployment → *Promote to Production*.
3. **Remove the schema** only if required: export certificates, disputes, appeal decisions and audit history first, then
   run `docs/sql/rollback_governance_and_certificates_20261202.sql` preceded by
   `SET uda.confirm_destroy_records = 'yes';`. The script refuses to run if a second assessment round exists
   (it cannot restore the one-assessment rule without losing evidence) and refuses to destroy records without that confirmation.
4. Restore from the §6 dump only for corruption that the above cannot fix.

## 8. Exact-commit release verification

Do not assume a green build means the intended code is live. The earlier production deployment came from the CLI and its
commit is unproven.

1. Record the release commit SHA. Confirm **all** CI checks are green on exactly that SHA
   (`validate`, `project-review`, `governance`).
2. Deploy through the **Git integration** (merge → automatic production deployment), not `vercel deploy`.
   If the Hobby build-rate limit blocks the build, wait for the limit to reset; do not upgrade.
3. Open `https://uda-platform-eight.vercel.app/release.json`. `commit` **must equal the recorded SHA**.
   `"commit":"unknown"` means the deployment did not come from Git and must not be accepted as the release.
4. Cross-check in Vercel → Deployment → Source (commit SHA and branch).

## 9. Controlled onboarding procedures

### 9.1 Staff (privileged) provisioning — two-person
1. Two trusted people (A and B) are present. Each creates their own account in Supabase Auth (dashboard, manual user
   creation; sign-ups stay closed) and records identity evidence per §9.3.
2. The first two `leadership_admin` role rows are inserted by the database owner login in the SQL editor
   (the only moment a role is created outside the approval workflow). Both people witness it; the SQL is saved in the incident log.
3. Each signs in, opens `/staff/mfa`, enrolls an authenticator app and verifies.
4. All later appointments use `/staff` → request approval (`staff_appointment`, target `<member-id>:<role>`) → a *different* admin approves → the requester appoints.
5. Staff must use a different account from any learner account.

### 9.2 Learner onboarding (adults only)
1. Learner is given an account by the trusted process (§9.3). Profile starts `pending`, `is_minor = true`.
2. Staff verify identity and age **manually** (document seen by two staff; no document copies stored in UDA systems).
3. A record of the verified date of birth and legal name is entered into `private.member_identity` by the database owner (owner approval required, real personal data).
4. `/staff` → request `adult_verification` approval → second admin approves → requester verifies. Only an 18+ recorded date of birth succeeds.
5. Learner signs in; `/member` shows their private features only when the matching feature flag is on.

### 9.3 Trusted account creation
Use `docs/development/trusted-provisioning.md` (synthetic-only today). A production-capable provisioning utility that
records real identity evidence does **not** exist yet and needs owner approval because it handles real personal data.

### 9.4 MFA recovery (lost authenticator)
1. Two other staff independently verify the person's identity (live video + a document seen by both). Record both names in the incident log.
2. In `/staff`, request `mfa_recovery` approval for the exact member UUID; a different staff member approves it.
3. The performing leadership administrator removes the lost TOTP factor and ends all of that user's sessions (Supabase dashboard → Authentication → Users → the user → remove factor, then *Sign out* all sessions).
4. While signed in as the performing administrator, submit the member UUID and approved request ID under **Record MFA recovery**. This consumes the approval and records `mfa.recovery_completed` in `private.uda_admin_audit` with performer, approver, target, approval ID and timestamp. It refuses completion while any target session remains.
5. The user signs in (aal1 only: privileged actions are refused), re-enrolls at `/staff/mfa`, verifies.

## 10. Minors

`minor_private_access` and `public_registration` are protected by a database CHECK constraint: no function in this
release can switch them on, even with two approvals. Enabling either needs a new, separately reviewed migration that changes
that constraint, plus written safeguarding sign-off.

## 11. Feature activation order (one at a time; each needs two-person approval and a smoke test)

`learner_sign_in` → `cloud_progress` → `project_submissions` → `assessments` → `appeals` → `certificate_verification` → `certificates`.

Do not enable `certificates` until: at least one independent assessment + verification has been completed end to end in a
*test* environment, the issuer/approver independence has been exercised, and the owner has agreed the certificate wording.

## 12. Post-deployment smoke tests

```sh
BASE=https://uda-platform-eight.vercel.app
curl -sI $BASE/ | grep -iE "strict-transport|x-frame|x-content-type"
curl -s  $BASE/release.json                       # commit equals the release SHA
curl -s  $BASE/robots.txt | grep -E "Disallow: /(member|staff|verify)"
curl -s -o /dev/null -w "%{http_code}\n" $BASE/staff                # 307 to /sign-in
curl -s -o /dev/null -w "%{http_code}\n" "$BASE/member/certificates/UDA-C-0123456789ABCDEF/pdf"   # 401
curl -s "$BASE/verify?code=UDA-C-0123456789ABCDEF" | grep -iE "No certificate was found|unavailable"
```

Manual checks that **no automated test here can replace** (nothing below has been done by Claude):
- Real phone (320–414 px): sign-in, password reset email, MFA enrollment, certificate PDF download and print.
- Screen reader (NVDA/VoiceOver): staff forms are labelled; status messages are announced.
- Throttled 3G connection: public courses and offline downloads still work.
- Password-reset email actually arrives from the production Supabase project and the link works once.
