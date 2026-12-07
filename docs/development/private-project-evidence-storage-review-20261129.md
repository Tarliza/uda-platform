# UDA Learn — Private project evidence storage review

**Status:** Draft protected text-file Storage pilot implemented on PR #31. Review-only SQL; NOT a hosted migration or authorized release.

## Why Storage cannot simply be enabled

The existing project submission flow accepts bounded *text evidence*. A separately gated **private .txt file** pilot now has a user-scoped upload action, RLS-limited listing and no-cache authenticated downloads. PDF/images remain unsupported, and malware scanning and retention policies are not yet delivered. Immutable upload/deletion events link to the submission and object path but do not establish a retention schedule or legal hold. The authenticated learner-to-mentor and verified mentor role tests operate against disposable test users. The public UDA Learn courses remain available without accounts.

## Proposed v1 constraints for approval

- Supabase Storage **private** bucket, never a public bucket. Proposed bucket name: `uda-project-evidence-private`. No user-facing public file URL.
- Prefer a narrow file allowlist after safety review: simple text/PDF and non-executable images, with MIME and extension validation, content signature inspection where possible, filename normalization, a small per-object maximum, and total quota per user. Explicitly reject SVG, HTML, executables and active content.
- The trusted server derives the learner ID and submitted project ID from current Supabase Auth and database ownership; the browser cannot choose ownership, mentor identity, administrative approval or an arbitrary object path.
- Random server-generated object names under an immutable per-submission prefix. Never overwrite original evidence; retain revision history, timestamps, reviewer decision IDs and auditable records.
- **Download access** checks each current Auth session and account status, including current `verified_mentor` grant, an unrevoked assignment to the exact submission, and safeguarding eligibility. A reviewer must not read other projects or earlier members' private evidence.
- Do not issue durable signed URLs to mentors. A signed URL can remain usable after role revocation until its expiry, so prefer authenticated, RLS-enforced downloads checked at request time. If short signed URLs are considered, the risk and expiry must be explicitly approved.
- For under-18 learners, defer uploads and reviewer access until supervised safeguarding, educator oversight and age-specific policies are implemented.
- Define content scanning/moderation, abuse/rate-limit controls, privacy/legal retention, deletion procedures, appeals and incident response before hosted activation.

## Required disposable acceptance tests

1. Active verified adult owner can upload an approved, small test file to their own assigned submission prefix; other adults, pending accounts, minors and anonymous users cannot upload or read it.
2. A trusted, verified, actively assigned mentor can download only that submission's approved evidence using their own authenticated session; reviewer receives no cross-learner or arbitrary folder access.
3. Revoking either the mentor's trusted role or the individual assignment immediately denies new authenticated downloads, even with an otherwise valid JWT.
4. Path traversal, forged owner/project IDs, unexpected MIME/extension/content, oversized files, object overwrites and repeated submissions are rejected server-side, not only in the UI.
5. Mobile-width upload affordance, cancellation/error states, server errors and interruptions leave no orphaned accessible objects. Object cleanup uses trusted, audited operations.
6. All tests execute against disposable local Supabase Storage/Auth/PostgreSQL, never hosted member data.

## Reference

Supabase official docs: [Private bucket access model](https://supabase.com/docs/guides/storage/buckets/fundamentals); [Storage helper functions](https://supabase.com/docs/guides/storage/schema/helper-functions).

**Launch blockers:** vetted mentor assignment administration; separate reviewed Storage migration; file security and retention; approvals; real E2E. Existing `UDA_PROJECT_SUBMISSIONS_PILOT` flag must remain disabled in production.

## Draft implementation (29 November 2026)

- `docs/sql/project_evidence_private_storage_review_20261129.sql`: private text-only 64 KiB bucket and per-submission owner/active verified mentor RLS (not a migration).
- `src/app/member/upload-project-file.ts`: server-action text file validation, current actor checks, random object naming and no-overwrite upload.
- `src/app/member/private-project-files.tsx`: guarded owner/assigned reviewer listing and links.
- `src/app/member/evidence/[submissionId]/[fileId]/route.ts`: on-demand authenticated, no-store, attachment-only download; no durable signed links.
- `scripts/learning/private-storage-auth.integration.mjs`: disposable real Supabase Auth + Storage tests for ownership, size/type, unauthorized reads/list, and revoked mentor access.
- `tests/integration/project-submission.spec.mjs`: mobile browser upload/download/revocation acceptance.

**Current technical baseline:** one immutable object path per attempt is reserved by a database uniqueness constraint; confirmation and private audit events are recorded. High-confidence secret detection is a narrow safeguard, **not malware scanning or full data-loss prevention**. Retention periods, legal holds, and incident-response policy remain unapproved. All features remain off by default.

## Non-destructive evidence-removal review pilot

- `docs/sql/project_evidence_deletion_request_review_20261129.sql`: active adult owners may submit one pending request for their own **confirmed** file; another account cannot target that file or read the request.
- `src/app/member/request-evidence-removal.ts` and `evidence-removal-request-form.tsx`: protected, reason-required server action and accessible UI.
- `UDA_EVIDENCE_REMOVAL_REQUEST_PILOT=1` is needed **in addition to** the other protected pilot flags; never set this in hosted production without release review.
- Tests require that the file continues to exist after a request and that clients cannot approve requests, overwrite/delete evidence, or target other submissions.
- `docs/sql/project_evidence_removal_operations_review_20261207.sql` and the staff review queue add a two-person, MFA-protected disposition path. Only an exact private Storage object can be removed; a retained submission, file-slot record, owner request, and append-only deletion event preserve the review history.
- Approval requires an independently authorized, single-use `evidence_removal_disposition` approval and affirmative human checks for retention, appeals, safeguarding, and legal holds. The database also blocks removal while an appeal is unresolved. The checks are not a substitute for an approved retention schedule or legal-hold system.
- `UDA_EVIDENCE_REMOVAL_DISPOSITION_PILOT=1`, `UDA_EVIDENCE_REMOVAL_REQUEST_PILOT=1`, `UDA_PRIVATE_STORAGE_PILOT=1`, and `UDA_PROJECT_SUBMISSIONS_PILOT=1` must all be set in addition to the disabled database feature flag. Physical removal also requires an elevated server-only `UDA_SUPABASE_ADMIN_KEY`; it is never passed to the browser. Do not set these in hosted production or apply the review SQL without separate release approval.
- If Storage removal succeeds but the completion audit cannot be recorded, the request stays `approved`; an authorized staff member can safely resume. The action checks exact object absence before recording completion and preserves a retry path.
- **Scope limit:** this removes a private `.txt` attachment only. The project submission's text evidence, assessment records, file-slot metadata, and audit history are retained. Data-subject erasure of those records is not implemented.
- Real evidence removal remains blocked until UDA approves its privacy/legal basis, retention schedule, eligible reviewer appointments, and hold/correction procedures. No automatic retention deadline or blanket erasure policy is introduced.
