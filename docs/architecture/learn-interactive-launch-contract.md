# UDA Learn launch-critical workflow — technical foundation (review draft)

**Scope from approved Balanced Foundation:** full interactive learning later requires enrolment, recorded progress, learner project submissions, mentor feedback, competency verification, learner management, plus public UDA Learn. UDA Connect and UDA Works enquiries are separate launch workstreams.

## What this PR actually implements
- `scripts/learning/learning-workflow.mjs` is a pure, synthetic transition contract for project start, submission, reviewer feedback, revision, acceptance and independent competency review.
- `scripts/learning/learning-workflow.test.mjs` covers ownership, scoped reviewer checks, self-review attempts, duplicate/stale updates, safeguarding, evidence requirements and independent review boundaries.
- GitHub CI runs these tests. No user interface, Supabase migration, live progress storage or account activation is included.

## Intended workflow, pending server-side policy and implementation
1. Active eligible learner starts an assigned project and works through lessons.
2. Learner submits project evidence; an authenticated server checks ownership, file access and safeguarding before securely recording it.
3. An independently assigned mentor sees **only assigned work**, reviews it and requests revisions or accepts the project. Feedback is recorded and auditable.
4. The learner can revise and resubmit without penalty. Peer help and supervised mentor escalation are supported, but private adult–minor messaging is prohibited.
5. Competency verification is a separate, privileged step with approved criteria, demonstrated practical ability, team collaboration evidence and independent review. **Lesson views, worksheets and project upload alone never award competency.**
6. Evidence/portfolio visibility for minors remains restricted; identities, DOB, guardian data, private mentor notes and file storage credentials are not publicly exposed.

## Engineering requirements before live implementation
- Approved detailed table designs, reviewed Supabase CLI-generated migrations and disposable DB/Auth tests.
- RLS ownership checks for progress/submissions and scoped access for mentors; deny anonymous reads of learner records. Never authorize by client-submitted user IDs or mutable metadata.
- Authoritative state/revision check in one DB transaction (optimistic concurrency) with an idempotency key and audited decision; reject duplicate, stale and revoked operations.
- Server-side session validation and current account/scope status; safeguarding and age policy gates before any real account/mentor interactions.
- Private evidence storage with authorized download, upload limits, content review and safe handling; do not put files or real users in tests.
- Accessibility, mobile, low-bandwidth and real-device testing. No automatic certificates or self-approved competence.
- Clear retention, appeal/independent reviewer and dispute policy approvals before activating real learner workflow.
- Owner approval prior to merging or deploying. Do not mutate the hosted Supabase project or production configuration through this PR.

## Completion truth
This PR is a **tested domain contract**, not a completed launch feature. Further branches must implement safe persistence, user interfaces, supervised access and approved verification independently. Keep draft PR #5 security boundaries separate.
