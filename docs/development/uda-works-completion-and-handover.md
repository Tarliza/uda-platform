# UDA Works — verified milestone signoff and full handover

**Development-only protected Draft, 30 November 2026.** Stacked after controlled W5 finance, private project files, verified client access and W1–W6. This closes a major missing *code-path* but **does not authorize live client projects**.

## Exact verified workflow in code

1. **Project start:** an active MFA AAL2 project lead advances a planning project, but only if the W3 proposal and acceptance evidence are valid and its independently approved client identity and project grant remain current. A private handover checklist is initialized.
2. **Contributor work:** existing W4 role-scoped milestone progression requires an independent reviewer before `client_review`; direct `approved` remains forbidden.
3. **Verified client signoff:** a currently authorized client with a verified email and active project membership acknowledges a milestone in `client_review`, referencing an independently scanned, lead-rights-approved **QA artifact shared with that client**. This adds evidence and an audit event; it does not automatically approve delivery.
4. **Lead final approval:** a distinct MFA-verified project lead checks the current client identity link, exact accepted W3 scope digest, QA evidence and milestone status before atomically changing the milestone to `approved`. A revoked client signature cannot be used.
5. **Handover preparation:** when every milestone is approved, a project lead submits a scanner-cleared, rights-approved and client-shared handover package plus QA/backup/ownership/support checklist evidence.
6. **Independent handover review:** a current project reviewer endorses the complete package before the status becomes `client_review`.
7. **Client handover acknowledgement:** the currently authorized client acknowledges the final handover in their restricted portal; it remains pending lead closure.
8. **Project closure:** a current MFA-verified lead verifies that both client and independent reviewer grants are still valid, there is no issued/partial/disputed invoice requiring reconciliation, and all evidence exists, then atomically closes the project and completes its handover.
9. **Aftercare:** existing W5 scoped support submission and audited triage remain available separately through currently authorized staff.

## Protection

- `public.works_completion_release_controls.enabled` initializes **false** and is inaccessible to normal authenticated/anonymous users.
- All three new evidence tables have RLS and no browser direct read/write grant. Seven transactional RPCs enforce verified Auth, live roles, project-specific permissions and state transitions.
- New restricted staff and client endpoints require `WORKS_CLIENT_HANDOVER_ENABLED`, `WORKS_COMPLETION_DB_READY`, approved DB readiness, exact browser origin and current project membership. Staff must have MFA AAL2. The functions recheck authority inside the DB.
- Staff and client project pages display these actions only behind separate private-file and completion flags; no public acceptance or payment path.
- The W5 payment stage is not bypassed: unresolved issued/partial/disputed invoices prohibit final handover closure.

## Verification and operations

- Disposable SQL: `docs/sql/works_client_signoff_handover_review.sql` and `scripts/works/works-client-signoff-handover-verify.sql`. They cover synthetic accepted-project initiation, missing signoff, client approval, revoked identity denial, lead approval, independent handover, client acceptance, one-time closure and final database state.
- Browser tests assert seven new completion endpoints default to HTTP 503 with no-store; W6 static safeguards check independent gate names.
- The Windows disposable runner now includes **37** ordered SQL files. Previous owner-confirmed 31/31 and 198 Playwright results apply only to previous commit `2a35bf19`, **not** this unverified branch.

## Still required before actual production

1. Execute **37/37** disposable SQL scripts and node/TypeScript/lint/build/Playwright on the new exact head; repair any failures.
2. Test genuine separate Supabase Auth and Storage identities, MFA, scanner verdicts, client revocation and handover with an approved isolated non-production project. The connected UDA Supabase project is not an isolated test database and remains untouched.
3. Independently approve the actual adult verification, signed commercial terms, POPIA/retention, lawful contracting entity, tax/invoicing, payment-provider sandbox and webhook/refund policies.
4. Verify private file scanning, content rights, backup/restore, incident handling, fair team assignment, accessibility and real client acceptance.
5. Complete W6 independent release security/operational acceptance, then request an **explicit separate approval** for any hosted migration/merge/feature activation/payment processing.

**W6 remains NO-GO.** No merges, account activation, hosted Supabase changes, production deployment, client contracts or real transactions occur from this draft.
