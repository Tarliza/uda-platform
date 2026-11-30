# UDA Works W4 — supervised delivery, fair assignments and restricted client portal

**30 November 2026 — protected development milestone.** W4 stacks on W3, W2 and W1, all of which remain Draft. No hosted Supabase migration, real client project, account activation, payments or public release.

## W4 delivery model

1. **Project readiness** — require an accepted, properly evidenced W3 proposal and designated qualified lead before converting an enquiry into delivery. Never rely on browser-provided approval booleans.
2. **Fair contributor opportunities** — verify actual capability, conflict disclosures and recusal, number of previous paid opportunities, supervisor availability and appeal path. Equal baseline fit first, fewer previous paid opportunities next; a human reviewer must authorize the final outcome. Pair first-time contributors with experienced supervisors.
3. **Restricted workspace** — each member sees only projects assigned to them through independently approved, time-bounded database grants. Only the current owner/client sees their own scoped milestones/files; operators must use active staff grants and least privilege. Client invitations cannot self-register or grant themselves roles.
4. **Delivery milestones** — planned → in_progress → internal_review → client_review → approved, with explicit blocked and rework flows. Evidence of an independent reviewer before client review; client signoff before approval. Every transition needs verified actor permissions, current state/revision checks and an append-only audit.
5. **File sharing** — private object storage buckets, short-lived scoped signed URLs, MIME/size checks, malware checks, explicit client file rights, retention and revocation. No raw storage bucket exposed or unreviewed upload activated.
6. **Safeguarding** — prohibit unsupervised minors and direct messaging; educator oversight and vetted supervisors required for any future under-18 participation. No client contact details to general developers. No default public profiles.
7. **Operational management** — deadline and blocker tracking, client change requests, incident escalation, QA evidence, complete handover and ownership records. Defer billing to W5.

## Current first increment
- `scripts/works/w4-delivery-contract.mjs` provides *pure advisory* assignment and milestone transition validation. It does not grant project permissions, collect personal data, assign work or confirm a real signature.
- `scripts/works/w4-delivery-contract.test.mjs` asserts conflict, qualification, independent supervision, minor restrictions, blocker handling, QA and client-signoff gates.
- No W4 account, client portal or project APIs are activated or exposed.

## Next implementation and acceptance gates
- [ ] Review-only W4 proposal for project, participants, milestones, evidence, assignment and append-only audit schema, all RLS and least-privilege scoped.
- [ ] Disposable SQL tests proving cross-project isolation, revocation and wrong-role denial; real Auth integration only in approved non-production Supabase.
- [ ] Private staff project board, client-only read-only portal, independently gated service APIs, no unverified signups or unsupervised minors.
- [ ] Atomic role grants and milestone transitions, signed change-control and independent client signoff evidence; concurrency, replay and audit tests.
- [ ] Private file storage with expiry/revocation, content checks, signed links and retention policies.
- [ ] Approved project leads, privacy retention, safeguarding, escalation, and support ownership; formal owner review before any production activation.

W4 is not complete until a full supervised client-to-contributor project workflow passes independent end-to-end acceptance. This branch must remain **Draft** and cannot merge before its prerequisite W1–W3 changes and owner approvals.
