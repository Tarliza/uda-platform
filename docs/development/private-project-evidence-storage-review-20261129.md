# UDA Learn — Private project evidence storage review

**Status:** Review-only design for a future protected development batch. NOT implemented, NOT a migration, NOT authorized for hosted release.

## Why Storage cannot simply be enabled

The current PR #31 submission pilot accepts bounded *text evidence* only. It has no file upload, download, malware scanning or object-retention implementation. The authenticated learner-to-mentor and verified mentor role tests operate against disposable test users. The public UDA Learn courses remain available without accounts.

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
