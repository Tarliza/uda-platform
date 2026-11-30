# UDA Works W3 — proposal, quotation and acceptance foundation

**Status:** Protected W3 draft, stacked on W2 PR #34, without changing W1 PR #35. No client issuance, acceptance, payments, hosted migrations, account activation or production launch.

## Scope for W3
1. A qualified project lead prepares a versioned **written proposal**, not an automatically binding agreement.
2. Scope includes deliverables, exclusions, client dependencies, ordered milestones with acceptance criteria, included revisions, support duration, proposed price in ZAR cents, separately disclosed third-party costs, expiry, and exact terms/privacy versions.
3. Only an active authorized lead may read proposal records. Client contact records from W2 remain separately restricted to intake staff.
4. Issuing a proposal will require a trusted server-side identity and project capacity approval; the client must receive the exact immutable version, not an editable draft.
5. Written client acceptance must be tied to **the exact version and digest**, verified client identity and authority, lead approval, capacity review and audit evidence before moving a project to `accepted`.
6. Edits after issuance must create a new version and invalidate prior unaccepted offers. No payment or production work begins automatically.

## Implemented in this branch
- `scripts/works/proposal-validation.mjs`: pure strict scope/financial/date/acceptance evaluation; caller-supplied booleans do not prove actual human consent.
- `scripts/works/proposal-validation.test.mjs`: invalid scope, role/metadata injection, invalid amount/date, missing client identity, stale revisions and expired proposal cases.
- `docs/sql/works_w3_proposals_review.sql`: **review-only** schema for immutable version references, proposed quote fields, separately recorded client acceptance evidence and append-only proposal event records; every table RLS-protected and normal browser users cannot write.
- `scripts/works/works-w3-proposals-verify.sql`: disposable database isolation checks for anonymous, unrelated, intake and authorized lead identities, write denial, digest mismatch and version uniqueness.
- `works_create_proposal_draft`: database-verified active lead, eligible enquiry stage and expected version; creates a new draft with SHA-256 scope digest and one audit event inside one transaction. Does **not** issue or accept a proposal.
- `POST /api/works/staff/proposals/drafts`: separately gated, bounded 15 KB JSON, exact staff origin, verified Supabase user, live lead grant and DB-side authorization. Disabled without `WORKS_W3_WRITES_ENABLED=true` and all other W3 gates.
- `scripts/works/works-w3-draft-verify.sql`: disposable test for active lead draft creation, stale revisions, atomic audit attribution and wrong-role denial.
- `/works/staff/proposals`: hidden/default-off, verified-auth, active-lead-only read-only workspace with bounded pagination, summary and version data. Includes a local-only downloadable **unissued** proposal worksheet; no issue/accept/edit buttons or browser-to-server write operations.
- `tests/learn/works-w3-release-gates.spec.mjs`: no public access when W3 flags are off.
- `WORKS_W3_PROPOSALS_ENABLED` and `WORKS_W3_DB_READY` must both explicitly equal `true` alongside W2 staff readiness to expose even the read-only route.

## Remaining W3 development and release gates
- [ ] Approve legal trading party, quotation authority, terms, privacy notice, tax and price treatment.
- [ ] Complete authenticated lead-only issuance, supersede and change-request endpoints; draft creation now exists only behind default-off W3 gates. No direct browser grants to modify proposal records.
- [ ] Verified client access to a single proposal without exposing other clients; safe invitation and identity confirmation; no unvetted minor account access.
- [ ] Signed/written acceptance and separate documented lead/capacity approval. Server must verify identity evidence and bind acceptance to precise digest, version and expiry in one transaction.
- [ ] Decline/expire/supersede/requote transitions, replay protection, concurrency tests and audit tamper defense.
- [ ] Disposable SQL, static checks and browser tests green at exact commit, then approved separate non-production Auth/RLS integration and independent security review.
- [ ] Hosted migration and feature activation only after explicit owner authorization; W1/W2 protected drafts remain untouched.

**Stacked branch policy:** Base PR #36 on `feat/works-lifecycle-foundation-20261130`; do not merge PR #34 or #35 to accelerate this milestone.
