# Learning data foundation — review and deployment gates

**20 November 2026. REVIEW DRAFT ONLY.** This SQL is *not* an approved Supabase migration or a live UDA learner backend. Do not apply to any hosted database. It may be exercised by the disposable CI PostgreSQL job only.

## Proposed private tables
- `private.learning_progress`: per-user, per-pathway, per-unit progress with a nonnegative revision.
- `private.learning_projects`: a project catalog with explicit criteria versions and an unapproved default.
- `private.learning_submissions`: learner-owned project attempts and private object-storage references, with unique attempt numbers and nonnegative revisions.
- `private.learning_review_assignments`: specific submission-to-mentor assignments with revocation timestamps.
- `private.learning_reviews`: review records with outcomes and private feedback references.
- `private.learning_competencies`: proposed verified evidence with a composite FK that ties a submission to the same learner, avoiding cross-learner evidence attachment.

## Enforced now
All six tables are in the non-exposed `private` schema and have RLS plus FORCE RLS. The proposal grants no Data API access even to `authenticated` or `service_role`. No public RLS policies are created. Basic database constraints prevent duplicate progress, duplicate numbered submissions, invalid statuses, negative revisions and cross-learner competency links.

The dedicated GitHub CI job builds a synthetic `auth.users` fixture in a disposable PostgreSQL 16 service, applies this review SQL, and attempts malicious cross-learner/duplicate/invalid inserts using synthetic identities. It cannot reach any hosted Supabase project. The schema is intentionally inaccessible to real users until review.

## Not yet enforced (launch blockers)
- Real auth identity and account activation, age/guardian policies, current-session and eligibility checks.
- Proper RLS and trusted server-only operations, or separately approved scoped service access; currently no real writes or learner dashboard.
- Per-submission mentor assignment *authorization*, independent project acceptance, verifier permissions, case revisions and append-only audit. A database foreign key alone does not prove these.
- Private storage bucket object ownership, quotas, content safety, virus/file validation, upload and signed-download rules.
- Course/lesson authoring, published curriculum versions, learner enrollment, progress resume and user interface.
- Mentor oversight of minors, moderation, reporting, legal retention, privacy and appeals.
- Cross-tenant negative tests using actual authenticated JWTs after approved backend implementation.

## Future migration procedure
1. Complete domain-policy and safeguarding reviews and decide field visibility/retention.
2. Add a trusted service interface with actual role/scope checks; resolve data API exposure and RLS policies through independent security review.
3. Generate a proper migration using the currently approved Supabase CLI (do not invent migration filenames).
4. Run complete local/disposable Supabase Auth, JWT/RLS, Data API, and storage tests. Reconcile hosted migration history.
5. Obtain explicit owner authorization *separately* before any hosted database change.
6. Inspect deployment linkage/protection and only then roll out to a controlled staging target.

**No production schema or account changes were made by this PR.**
