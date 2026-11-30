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
- Review-only W4 database schema in `docs/sql/works_w4_delivery_review.sql`: project summaries, scoped memberships, milestones, and private audit events with RLS. Default browser sessions cannot write records. A strict temporary database check blocks **all active client grants** until independently verified client invitations exist.
- `scripts/works/works-w4-rls-verify.sql` runs anonymous, unrelated-project, revoked membership, direct-write denial and staff-without-project-access checks using synthetic identities.
- Authenticated-but-default-off staff board `/works/staff/projects`, detail `/works/staff/projects/[id]` and separate client shell `/works/client`. The client shell remains inaccessible without a verified active client grant, which the current review schema explicitly refuses to create.
- `works_open_delivery_project`: database function requiring current active lead authority, matching W3 accepted proposal + verified digest acceptance evidence and W2 accepted enquiry, then atomically creating a planning project, lead membership and audit event. The API `/api/works/staff/projects/open` adds separate disabled write gates, verified Auth, strict request validation and an origin check.
- `scripts/works/works-w4-open-delivery-verify.sql` covers authorized opening, unauthorized roles, duplicate attempts, event attribution and rejection of unaccepted W3 proposals.
- `works_advance_milestone` enforces project membership, distinct lead/contributor/reviewer actions, current-status checks, independent QA evidence, and an audit event written in the same transaction. **Final client approval intentionally returns `client_signoff_not_implemented`.**
- `/api/works/projects/milestones/transition` adds independent default-off write gates, bounded JSON, exact trusted origin, verified Auth and membership lookup before the database revalidates access. `scripts/works/works-w4-milestone-verify.sql` tests positive progression, wrong-project denial, stale replay and missing client signoff.
- No W4 accounts or client portal features are activated or exposed.

## Next implementation and acceptance gates
- [x] Review-only database schema for projects, participants, milestones and audit events, with RLS and least-privilege tests. This is **not** an approved hosted migration.
- [ ] Verify **latest exact-head CI** for disposable SQL cross-project isolation, revocation and authorized delivery opening, then test real Auth in an approved non-production Supabase.
- [x] Default-off read-only staff board, client-only portal shell and gated trusted project-opening API implemented; no unverified signups or unsupervised minors. Real portal activation still requires identity invitations and external tests.
- [ ] Milestone transitions are implemented behind default-off gates with disposable tests; **real grant administration, signed change control, client signoff and multi-session concurrency/security acceptance** remain.
- [ ] Private file storage with expiry/revocation, content checks, signed links and retention policies.
- [ ] Approved project leads, privacy retention, safeguarding, escalation, and support ownership; formal owner review before any production activation.

W4 is not complete until a full supervised client-to-contributor project workflow passes independent end-to-end acceptance. This branch must remain **Draft** and cannot merge before its prerequisite W1–W3 changes and owner approvals.
