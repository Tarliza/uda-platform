# UDA Learn — Private project evidence storage review

**Status:** Draft protected text-file Storage pilot implemented on PR #31. Review-only SQL; NOT a hosted migration or authorized release.

## Why Storage cannot simply be enabled

The existing project submission flow accepts bounded *text evidence*. A separately gated **private .txt file** pilot now has a user-scoped upload action, RLS-limited listing and no-cache authenticated downloads. PDF/images remain unsupported, and malware scanning, retention policies and immutable metadata/audit linking are not yet delivered. The authenticated learner-to-mentor and verified mentor role tests operate against disposable test users. The public UDA Learn courses remain available without accounts.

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

**Known limits blocking release:** the interface uses a pre-upload list check to discourage multiple files, but this is not an atomic quota; concurrent direct Storage uploads can still create additional objects within the permitted submission prefix. There is no permanent file-to-attempt audit record, content scanning or retention/deletion management. A separate authoritative metadata/quota design and cleanup procedure are required before production. All features remain off by default.
