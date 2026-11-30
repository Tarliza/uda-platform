# UDA Works — verified client identity and quote acceptance

**Status:** Protected Draft, non-production only. This stage extends PR #40 and remains behind existing W1–W6 safeguards. No customer invitations have been sent, no genuine contract has been accepted, and no hosted Supabase migrations have been applied.

## Intended trust flow

1. An external client has an **already-provisioned, email-confirmed Auth identity**. This branch does not create accounts, invite users or change Auth configuration.
2. An active MFA-verified **intake operator** confirms that the exact enquiry contact email matches the confirmed Auth email, checks eligibility for the adult client pathway, and records a private *adult-eligibility evidence reference*. Do not store identity numbers or birth dates in the reference.
3. A different, MFA-verified active **lead** independently authorizes that verified link; only then is a client eligible to see a currently issued, unexpired quote. Both authorizers must remain active.
4. A verified client can read only the quote matched to their enquiry through `works_read_client_quote`, never staff UUIDs, raw contacts, other quotations, or audit rows. An unrelated account, changed email or revoked link sees no quote.
5. The client must review the exact version, digest, price and linked HTTPS commercial terms. The server and database reject acknowledgement if the approved terms version is missing or changed. Acknowledgement is evidence of the verified user's action, **not** automatic project acceptance or payment.
6. A different active MFA-verified **reviewer** confirms project capacity. An active MFA-verified lead, distinct from that reviewer and the client, can finalize only the issued, unexpired, exact-digest acknowledged quote; the proposal, enquiry and acceptance evidence update atomically.
7. An intake operator can revoke a client's link. The quote reader checks current link state on every call, so revocation blocks access immediately without relying on stale JWT role claims.

## Independent release controls

The **database** table `public.works_client_release_controls` is private, has RLS, is initialized with `enabled=false`, and cannot be modified by `anon` or `authenticated`. It also requires an explicitly approved terms version and HTTPS URL before enabling. Application flags alone cannot grant database access.

The **server** adds separate default-OFF flags:

| Flag | Meaning |
|---|---|
| `WORKS_CLIENT_APPROVALS_ENABLED` | Staff verification, independent authorization and final reviews |
| `WORKS_CLIENT_QUOTES_ENABLED` | Sanitized client quote read |
| `WORKS_CLIENT_ACCEPTANCE_ENABLED` | Client explicit acknowledgement |
| `WORKS_CLIENT_IDENTITY_DB_READY` | Separate confirmation of migration/real Auth security reviews |
| `WORKS_W3_DB_READY` | Existing W3 prerequisite |
| `WORKS_STAFF_QUEUE_ENABLED` | Existing private staff prerequisite |
| `WORKS_STAFF_TRUSTED_ORIGIN` | Exact approved staff browser origin |
| `WORKS_CLIENT_TRUSTED_ORIGIN` | Exact approved adult client browser origin |
| `WORKS_APPROVED_COMMERCIAL_TERMS_VERSION` | Exact reviewed contract version matching the quote |
| `WORKS_APPROVED_COMMERCIAL_TERMS_URL` | HTTPS location of actually approved commercial terms |

No feature flags or values should be configured solely to make a preview appear functional. The **database release control must remain OFF** until the separate non-production and security acceptance gates are met.

## New code and tests

- `docs/sql/works_client_identity_acceptance_review.sql`: private identity/acknowledgement/capacity review tables and seven guarded transactional RPCs. Review-only, **not** a production migration.
- `scripts/works/works-client-identity-acceptance-verify.sql`: synthetic wrong-email, unconfirmed-email, MFA, pending authorization, digest mismatch, unauthorized reader, independent capacity, replay, atomic acceptance and issued-quote revocation tests.
- `src/lib/works/client-approval-server.ts`: origin, role, MFA AAL2, bounded JSON, verified Auth, and default-OFF staff API checks.
- `/api/works/staff/client-access/{verify,authorize,revoke,review-capacity,finalize}`: protected operations, not client administration or client signup.
- `/api/works/client/quotes/[id]` and `/acknowledge`: sanitized read and gated explicit acknowledgement.
- `/works/client/quotes/[id]`: protected quotation page that refuses to offer an acknowledgement action until a matching approved HTTPS terms document is configured.
- Browser tests validate that all routes refuse access or writes when disabled; W6 static checks require these flags.
- `scripts/works/run-disposable-acceptance.ps1` includes the existing 27 scripts plus these two, for **31 total**.

## W4 verified client project access\n\n- `docs/sql/works_client_project_portal_access_review.sql` proposes the *controlled* replacement of W4's initial blanket client-grant denial, using a verified accepted W3 proposal and a lead-authorized client identity. It does not turn on accounts or grant any real user access.\n- `works_grant_verified_client_project` accepts **only a project ID and an audit reason**, deriving the client Auth user from independently verified records. It requires current MFA AAL2, active project lead membership, current identity-link approval and matching confirmed Auth email. Normal authenticated users still have no direct table INSERT/UPDATE rights.\n- A SECURITY DEFINER helper rechecks the identity link for every client membership, project and milestone SELECT; an intake revocation immediately hides all three, even if the membership record remains active. Staff memberships and restricted finance remain separate.\n- `/api/works/staff/projects/client-access/grant` and `/works/client` require separate default-off flags, including `WORKS_W4_CLIENT_GRANTS_ENABLED`, `WORKS_W4_CLIENT_PORTAL_ENABLED` and `WORKS_CLIENT_IDENTITY_DB_READY`.\n- `scripts/works/works-client-project-portal-verify.sql` exercises private project isolation, wrong-account denial, duplicate grant refusal, no finance/support leakage and immediate revocation in a synthetic disposable database.\n- These add two more files to the verification runner: **31 disposable SQL files** total.\n\n## Mandatory before operational use

- Run **all 31 scripts** on the new exact Git commit, plus lint, TypeScript, build and Playwright. The earlier 27/27 passing result applies only to PR #40 commit `2ea60f7`, not this branch.
- Use genuine separate non-production Supabase Auth users and verify two-person approval, AAL2, email changes, age/eligibility evidence custody, RLS/column grants, direct-RPC bypass denial, client revocation and signed client consent.
- Review the email-confirmation and redirect/OTP policy; do not create users via self-service or store identity documents without a separate secure processing policy.
- Confirm actual approved client terms, commercial issuer/authority, pricing/tax treatment, age safeguards, retention and incident response.
- Do not turn a staged acknowledgement into an enforceable legal contract or commence delivery without legal/business authorization and an independently verified capacity review.
- Do not merge, enable email invitations, client portal grants, file upload, invoices, payments, production secrets or hosted migrations through this PR.

**W6 remains NO_GO until all W1–W6 functional and operational acceptance evidence is independently verified and the founder explicitly authorizes a release.**
