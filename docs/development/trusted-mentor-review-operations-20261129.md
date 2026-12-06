# UDA Learn — trusted mentor review operations (draft)

**Status:** Protected development contract, NOT a live administrative console. No production permission changes authorized.

## Roles and eligibility

Only vetted, active adult accounts may receive the `verified_mentor` grant. The account's declared profile or browser-provided fields are not proof of vetting. A human UDA administrator must confirm the mentor's identity, eligibility, training and any conflict of interest before a trusted role grant is provisioned. Learners cannot grant roles, create assignments, approve their own projects or contact minors privately.

The current SQL review candidate validates an active `verified_mentor` grant before creating a per-submission assignment. It denies self-assignment, unvetted reviewers, inactive accounts and minors. Revoking either the global mentor role or individual assignment removes access to affected submissions and private-file downloads even if a previously issued access token remains valid.

## Trusted operations workflow

1. Obtain an independently authorized staff decision with a separate `UDA-...` approval reference, reason, target account, exact submission, reviewer identity, and conflict-of-interest check. Preserve evidence of the approval **outside** public member data.
2. Verify current `member_profiles` eligibility and `private.role_assignments` in a trusted, explicitly approved environment. Never accept a mentor role or assignment directly from a client form.
3. Provision an approved global verified mentor grant through a dedicated trusted operator process. Assign the mentor to a specific submission through the authorized database/administrative path. Do not grant client INSERT/UPDATE access on assignment or role tables.
4. Verify the assigned mentor sees only their approved submission. Check a second adult and an unapproved reviewer cannot read the work or private attachment.
5. On conflict, complaint, expiry or safeguarding incident, revoke the individual assignment and, when appropriate, the global mentor role. Verify authorization is denied immediately and record why.
6. Keep independent competency verification and certificate issuance separate from ordinary revision feedback; the pilot permits `changes_requested` only.

## Audit and retention

The protected operator action separately requires an external approval reference and a reason, and denies operations where the operator is the submission owner or the nominated reviewer. **A syntactically valid reference is not proof of approval:** staff must verify the referenced approval record outside the application. The SQL review candidate appends `assigned` and `revoked` events to `private.uda_project_review_assignment_events`, and file slot `reserved`/`confirmed` events to `private.uda_project_file_events`. Neither audit table is directly readable or writable by the authenticated REST role. These records capture technical transitions but **not** complete human approval evidence, operator accountability or full immutable retention.

Before release: bind approval references to an independently verified, signed/append-only governance record; implement a second-person approval check, vetting attestation and conflict-declaration records. The draft audit captures operator ID, approval reference, reason and timestamp but cannot prove that a real human authorization exists. Restrict and monitor administrative credentials; specify retention and deletion/legal-hold procedures. Prohibit use with real learner submissions until independently reviewed.

## Acceptance and rollout

Only synthetic users on disposable CI Supabase are permitted at this stage. Require a verified protected-preview administration workflow, explicit staff review, test of attempted privilege escalation, safeguarding review, accessibility acceptance, and written release approval before migrating or deploying. Never manually run review SQL on hosted databases as a shortcut.
