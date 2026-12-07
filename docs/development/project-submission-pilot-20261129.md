# UDA Learn — protected adult project evidence and competency pilot

**Status (30 November 2026): DRAFT ONLY, feature flags OFF by default.** This documentation describes code in draft PR #31, not a deployed feature or approved hosted migration. The draft builds on `feat/uda-launch-completion`.

## Protected pilot workflow

1. An active, eligible adult submits a bounded plain-text beginner project. The server derives learner identity from the current authenticated session; database RLS independently verifies ownership.
2. A trusted UDA operator can assign an **already verified** mentor to a specific submission. The operator must have an active `leadership_admin` grant, provide a structured approval reference and explanation, and cannot approve their own work or assign themselves. The current `UDA-...` reference format is **not evidence of real-world authorization**; independent human vetting and approval governance remain mandatory.
3. The assigned mentor can inspect permitted project evidence, request constructive revisions and record one immutable four-criterion rubric for the attempt: functioning behavior, explanation, testing and accessibility.
4. A learner can read their own revision feedback and submit the permitted second attempt after `changes_requested` feedback. Additional attempts and unrelated submissions are denied.
5. A distinct authorized staff operator can read the applicable rubric and project text in a restricted queue and record one independently verified evidence decision. A positive decision requires all four rubric criteria; the interface disables that choice for incomplete rubrics and the database independently enforces it.
6. The learner can see the recorded rubric and independent review result. If the independent decision is disputed, the eligible adult learner can submit one immutable reasoned appeal for a separate staff intake queue. The appeal does not alter the assessment, reassign the original mentor or award a certificate. Independent adjudication is **not implemented**.
7. **No certificate, public credential, learner placement, qualification or progression unlock is issued by this pilot.**

## Private attachments and retention

A separate pilot accepts one small plain-text `.txt` attachment per project attempt into a private Supabase Storage bucket. Database reservation and confirmation records use one immutable object path per submission, with a private event audit. Authorized owners and currently assigned verified mentors can access their permitted evidence using authenticated requests; revoked mentor role or assignment removes access to new downloads. A high-confidence credential-pattern check is only a narrow safeguard, **not malware scanning or comprehensive content moderation**.

An owner can request human review of their own confirmed private attachment. A separately gated staff disposition path now supports two-person/MFA review, exact-object Storage removal, and an append-only deletion event. It retains the submission, file-slot record, owner request, and audit history. It is not a general data-subject erasure tool. The retention schedule, legal-hold process, privacy/legal basis, and complete file scanning remain unapproved; no real evidence or accounts are authorized for this pilot.

## Current implementation locations

- Submissions, revisions and rubric actions: `src/app/member/`, including `submit-project-evidence.ts`, `resubmit-project-evidence.ts`, `request-project-revision.ts`, `submit-project-rubric.ts` and `submit-independent-check.ts`.
- Role-gated administrative and reviewer UI: `mentor-operator-panel.tsx`, `assigned-project-reviews.tsx`, `independent-review-queue.tsx`; learner-visible results: `own-project-submissions.tsx`.
- Review-only SQL (not migrations): `docs/sql/project_submissions_review_20261129.sql`, `mentor_operator_review_20261129.sql`, `project_competency_review_20261130.sql`, `project_assessment_appeals_review_20261130.sql`, `project_evidence_private_storage_review_20261129.sql`, `project_evidence_deletion_request_review_20261129.sql`, and `project_evidence_removal_operations_review_20261207.sql`.
- Reproducible disposable tests: `scripts/learning/project-submission-rls-verify.sql`, `mentor-operator-rls-verify.sql`, `project-competency-rls-verify.sql`, `private-storage-auth.integration.mjs`, `tests/integration/project-submission.spec.mjs`.
- Assessment appeal request and read-only queue: `request-project-assessment-appeal.ts`, `project-assessment-appeal-form.tsx`, `independent-appeal-queue.tsx`. The SQL owner and operator checks are verified by `scripts/learning/project-appeals-rls-verify.sql`.
- CI: `.github/workflows/project-review.yml`, testing PostgreSQL RLS, Next.js build, real local Supabase Auth/Storage and browser journey.

## Server-only feature gates

`UDA_PROJECT_SUBMISSIONS_PILOT`, `UDA_PRIVATE_STORAGE_PILOT`, `UDA_EVIDENCE_REMOVAL_REQUEST_PILOT`, `UDA_EVIDENCE_REMOVAL_DISPOSITION_PILOT`, `UDA_MENTOR_OPERATOR_PILOT`, `UDA_COMPETENCY_REVIEW_PILOT`, `UDA_ASSESSMENT_APPEALS_PILOT` are **OFF unless explicitly enabled** in a disposable or separately approved preview environment. `evidence_removal_disposition` also has a database feature flag that defaults off. Do not enable any of these in production on the strength of local CI alone.

## Launch blockers (not covered by passing CI)

- Independent authorization/vetting records, staff separation-of-duties governance, conflict checks, **actual appeal adjudication** and audit retention.
- Safeguarding for minors, supervised mentorship, guardian/educator procedures; the current workflow is adult-only.
- Complete scanning, abuse controls, approved legal retention/erasure policy and operator appointments before the implemented disposition path can be used with real evidence.
- Independent real-world acceptance of competency methodology, certificate validation/issuance design and learner progression.
- Hosted migration drift reconciliation, recovery/rollback, mobile accessibility and offline real-device acceptance, release review and explicit owner approval.

**Never merge, migrate, activate real accounts or deploy these protected features without the required approval.**
