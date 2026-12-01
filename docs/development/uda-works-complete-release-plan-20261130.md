# UDA Works — complete-service release plan (30 November 2026)

**Status:** Draft implementation work, NOT authorization to accept projects, collect client data or payments. Existing public informational website release is separate. The client worksheet in draft PR #32 is local-only. This plan defines the release standard for the requested *complete* UDA Works pillar.

## Intended end-to-end experience

1. **Public service catalogue:** clear real offerings (websites first, later software/automation/data), exclusions, capabilities, service status, accessibility, contact and honest price framing. No invented testimonials or unapproved promise.
2. **Secure client enquiries:** data-minimized enquiry form, required privacy notice and consent, anti-spam / throttling, validation, abuse prevention, secure transport, attachment size/type checks, confidentiality and receipts. No direct routing to learners.
3. **Staff intake and qualification:** restricted queue, assigning a qualified lead, lifecycle status/audit log, consent and retention controls, safe email notifications; no public member directory.
4. **Discovery and quotation:** written scope, delivery milestones, dependencies, explicit exclusions, revision/change requests, cost estimate and third-party fees; signed written acceptance from authorized client and UDA operator before execution.
5. **Delivery management:** qualified project lead, restricted team access, scoped client portal, milestones, status, client feedback, incident handling, versioned artifacts and approval logs. Audit role changes and rescind access promptly.
6. **Fair opportunity allocation:** baseline skills fit, distribute fairly using past paid opportunities, pair first-timers with supervised experienced contributors, conflicts disclosed and recused, document appeal channel; no unsupervised or unvetted minor access to client data.
7. **Payments / commercial readiness:** approve legal entity or trading approach, invoice responsibility, taxes, consumer terms, privacy and refund policy, verified approved payment provider, webhooks/reconciliation/idempotency and funds allocation. Never store card numbers.
8. **QA and handover:** mobile, accessibility, security, performance, SEO, privacy and backup tests; client signoff, ownership of domain/accounts/source, training, documented warranties/support and renewal responsibilities.
9. **Aftercare:** support ticket intake, incident escalation, defined maintenance plans, backups and restore rehearsals, data export/deletion with audit and retention compliance.
10. **Operations:** dashboard metrics (without exposing client identity), audit reporting, disaster recovery, secret rotation, monitoring, ownership and support rota.

## Delivery increments and release gates

### W1 — Discovery and service definition
- Review PR #32 alongside current `main` rather than blindly merging stale work.
- Founder approves first service catalogue, capacity, response contact, scope/quote policy and service boundaries.
- No public lead capture until privacy and staffing are approved.

### W2 — Client intake and staff queue
- Review migrations on disposable Supabase, role and RLS isolation tests, signed-in API/browser tests, spoof/replay/rate tests and secure email delivery.
- No hosted migration or live personal records until authorized.

### W3 — Proposal, approval and project lifecycle
- This branch adds a **pure offline validation contract** for stage changes. It is **not** an access control system or persistent database.
- Implement durable append-only event audit, actual user identity checks, signed approvals, role grants, revocation, client acceptance and cross-client isolation.
- Test stale decisions, duplicated requests, and wrong-role attempts.

### W4 — Supervised team delivery, client portal and fair assignment
- Verified operator authority, conflicts, oversight, appeal process, no exposing work to unauthorized learners.
- Client-only project updates/files, revocable access, secure document storage and download.

### W5 — Payments, handover, support and operational readiness
- Legal/commercial/financial approval, provider sandbox tests, error and refund reconciliation.
- Written acceptance, security review, accessibility, mobile and recovery testing, incident response and support handover.

### W6 — Controlled production acceptance
- Exact-head CI, protected preview, authorized test clients with consent and no minor accounts, independent security and privacy review, rollback rehearsal and release approval.
- Verify every workflow through production under approved controls before calling UDA Works 100% complete.

## Fail-closed lifecycle transition contract

`enquiry → discovery → feasibility → proposal → accepted → delivery → client_review → handover → closed`

Stages can be cancelled/returned only through explicit documented transitions. The pure validator in `scripts/works/lifecycle.mjs` checks actor role, meaningful audit reason, explicit scope/terms/capacity before acceptance, independent QA before client review, client acceptance before handover and acknowledgement before closure. **Its caller MUST perform real user authentication, real grant lookup, durable permission checks and tamper-evident event writing.** Booleans provided by a browser do not constitute actual authorization or evidence.

## Evidence to record before launch

- Founder approval: contact method, service list, quote/terms, legal/privacy owner, payment approach, staffing and support hours
- Verified deployment SHA, test links/results, actual authenticated isolation tests, client pilot acceptance, no-SMS/email leaks
- Approved safeguarding / background check if any under-18 person might participate
- Rollback and incident runbook, monitoring, named responsible leads, backup restore evidence

**Scope warning:** This is a complete-product target and cannot honestly be marked finished merely because the public information pages or local-only worksheet have shipped. Linked issue: #16.
