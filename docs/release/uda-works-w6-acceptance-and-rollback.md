# W6 — UDA Works end-to-end release acceptance, rollback and launch decision

**Date:** 30 November 2026  
**Release decision:** **NO-GO — development validation only.**  
**Scope:** W1 service discovery, W2 private enquiry intake, W3 quotations and written acceptance, W4 supervised delivery, W5 finance, handover and aftercare. The public information site is a separate previously accepted release.

## 1. Dependency map and status

| Stage | Development evidence | Remaining acceptance condition |
|---|---|---|
| W1 | PR #35: proposed service catalogue, offline worksheet, browser CI | Founder confirms actual service categories, contact/response owner, commercial conditions, visuals and client communications |
| W2 | PR #34: intake, Auth/RLS staff queue, anti-bot, audit and outbox; disposable SQL tests | Approved POPIA notice/retention, live-but-nonproduction Auth identities, Turnstile, staff grant/revocation, abuse tests and verified notification delivery |
| W3 | PR #36: proposal versions, lead-only drafting, scope digest and review SQL | Properly authorized issuer, legal terms, quote issuance, revision/expiration, secure identity-bound written client acceptance |
| W4 | PR #37: project RLS, delivery board, gated milestone transitions | Actual fair assignment, qualified supervisors and vetted identities, private storage, client invitations, verified client signoff, accessibility/safeguarding |
| W5 | PR #38: invoice/support/handover contracts, payment-event schema and tests | Commercial/tax/legal approval, verified sandbox provider signatures/reconciliation, real support and handover process, refunds/disputes, support ownership |
| W6 | PR #39: independent release gate, NO-GO evidence manifest, end-to-end closed-surface tests, acceptance/rollback plan | All earlier blockers closed with verifiable evidence tied to one exact tested commit and explicit owner approval |

All six stages are **not** equivalent to an operationally approved marketplace or client management system. Passing isolated automated tests does not establish lawful/secure production readiness.

## 2. Source-of-truth release decision

- `docs/release/works-w6-readiness.json` is committed as explicit `NO_GO`, no release SHA, no reviewer and no accepted evidence.
- `scripts/works/w6-release-gates.mjs` defines 17 *mandatory* approval categories and rejects missing, stale, wrong-commit, unreviewed or inconsistent evidence. A passing result is only `REVIEWABLE_FOR_HUMAN_APPROVAL`, never an automatic deployment.
- `scripts/works/w6-verify-no-go.mjs` must pass on every W6 CI run. Do **not** flip to GO by merely changing environment variables or editing the manifest.
- GitHub CI executes the earlier W1–W5 regression tests, disposable Postgres SQL fixtures (no hosted project access), typecheck, lint, build and Chromium browser tests. W6 adds an exhaustive closed-by-default surface inventory.
- **Actual go/no-go authority:** founder/authorized business operator and independent release/security reviewer. Any proposed release must be tied to the exact Git SHA, with independent, dated evidence links; a separate approved deployment action remains necessary.

## 3. End-to-end acceptance journey — synthetic, non-production only

1. **Discovery:** external adult visitor reviews W1 service categories, creates and downloads a brief on a 320px phone, and is told no contract or quote exists.
2. **Submission:** approved isolated W2 staging preview (never production first) validates consent, rejects spam/bots/missing privacy version and contact/role injection, enforces retry idempotency and rate caps, confirms exactly one enquiry/audit/outbox event. Exercise privacy deletion and retention.
3. **Staff triage:** real authenticated intake identity sees only authorized summary/contact fields, another user sees none, revoked access loses visibility and cannot act; email delivery worker retries without leaking client details.
4. **Quotation:** independently authorized lead prepares a scope version, disclosures, third-party costs and commercial terms; wrong role cannot read/issue. Client receives only their verified proposal version; updated/expired proposal cannot be accepted. Store exact digest, acceptance and approved capacity as independently verifiable evidence.
5. **Assignment:** only an accepted W3 proposal can open delivery. Fairness checks use verified fit, history and conflict recusal, then human supervisor approval. No unvetted mentor, minor direct messaging or client-contact leakage.
6. **Delivery:** active contributor sees assigned project only. Lead, contributor and independent reviewer move milestones in valid order; wrong role, cross-project, stale status and unauthorized sharing fail. Client sees only own project.
7. **Quality, handover:** client independently accepts exact milestone evidence; team documents code/domain ownership, accessibility, security testing, backups, restoration, access handoff, support terms and revocation.
8. **Finance:** authorized invoice issuer approves exact W3 amounts, tax and costs; provider sandbox webhook signature and replay tests verify reconciliation and refund/chargeback controls. Test no PAN/CVV ever enters UDA systems.
9. **Aftercare:** permitted adult test client opens support ticket; authorized staff triages and resolves; revoked accounts cannot view or change it, and escalation/retention/response owner are verified.
10. **Failure recovery:** simulate Auth outage, webhook retries, duplicate submissions, unavailable mail provider, storage permission failure and rollback; verify no cross-client leaks, lost audit events or unauthorized charges.

**Current status:** Steps 2–10 are NOT end-to-end complete. Existing isolated tests and disabled-route checks cannot replace a genuine multi-identity staging run.

## 4. Security and privacy sign-off criteria

- POPIA responsibilities established: collecting party, approved notice, purpose limitation, consent/lawful basis, collection minimization, data deletion and retention, incident reporting and access requests.
- Real Auth tests: independent adult client and staff identities; server-verified sessions; MFA for privileged operations; grant and session revocation; no user-editable role claims.
- Independent threat model: abusive submissions, BOLA/IDOR, privilege escalation, CSRF/Origin, server-only credentials, email abuse, payment fraud, file upload malware, SSRF and stored XSS.
- Database: every exposed table has approved RLS, minimum grants, no unintended `SECURITY DEFINER` access, verified non-production migrations, Supabase advisors and cross-tenant SQL integration.
- Storage: quarantined private uploads, ownership checks, file type/size and scanning, short-lived scope-bound URLs, revoked tokens and retention; **not currently implemented for W4**.
- Safeguarding: no unsupervised minors, direct messaging, or unverifiable mentor credentials; role-based supervision and an escalation process.
- Browser/mobile: 320px layout, keyboard-only navigation, readable error states, screen-reader review, no-JS/low-bandwidth support for public content, privacy-preserving downloads.
- External-provider readiness: agreed transaction processor and business account, verified signatures, precise invoice/tax treatment, refunds/chargebacks, reliable support and notifications.

## 5. Protected release sequence — DO NOT EXECUTE BEFORE AUTHORIZATION

1. Freeze the proposed candidate Git SHA. Resolve dependencies PR #35 (W1), #34 (W2), #36 (W3), #37 (W4), #38 (W5), #39 (W6) without duplicating branches or combining stale histories. Obtain security code review and review CI against final exact head.
2. Generate **reviewed** Supabase CLI migrations and test on isolated non-production Supabase with genuine separate Auth identities, never run `docs/sql/*_review.sql` on hosted production. Re-review public RPC grants, default EXECUTE and service-role handling.
3. Validate non-production domain/host, staging keys, Turnstile, email, CSP, private storage and audit; run the full test journey and human acceptance.
4. Rehearse production backup, point-in-time recovery where available, reversible application changes and database backward compatibility. Feature flags start OFF; test restoration without deleting historical audit evidence.
5. Receive signed founder approval and independent security and operational sign-offs, each tied to the exact release commit and evidence.
6. Separately authorize deployment and hosted migration. Apply independently approved migrations with rollback plan; deploy while sensitive features remain OFF.
7. Smoke test public pages, then activate only the minimum individually authorized capability. Watch health, RLS denial metrics, payment errors, queue backlogs, provider webhooks and support load. Avoid a one-switch release for all stages.
8. If a guard fails: **disable the affected feature flag immediately**, stop new intake/charges, preserve immutable evidence and audit trails, revoke compromised keys/sessions, roll back app code if safe, and execute pre-rehearsed restoration decisions. Never automatically reverse financial events or delete audit rows.
9. Complete a post-release owner checklist for availability, private access, support ownership, real transactions only if expressly permitted, and a recorded go/no-go decision.

## 6. Current final decision

**NO-GO for full UDA Works production.** Production public information remains the accepted public release. W1–W5 remain Draft/partially approved; W6 establishes release evidence and guardrails but cannot complete unbuilt client identity/sign-off, private file sharing, actual provider integration or operational/legal approval by changing CI.

No hosted Supabase changes, production feature toggles, client collection, payment processing, PR merges or deployment are authorized by this document.
