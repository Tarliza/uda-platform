# UDA identity and authorization — design draft 1

**Status:** implementation proposal for review, **not** a deployed schema or an approved new policy.  
**Source of requirements:** UDA Master Requirements and Decision Register and prior project decisions. The security constraints below reflect established decisions; table names and data layout are engineering proposals.

## Approved adult trust model (18 November 2026)

See [three-level adult participation and trust model](./adult-membership-trust-levels.md). UDA has approved a design with **basic**, **verified per capability**, and **explicitly appointed privileged** adult trust levels. These are assurance categories, **not** three automatically granted global roles or current SQL statuses. Basic self-reported adult membership is intended for suitable ordinary learning/community participation; verified mentors/instructors require activity-specific checks; privileged school/Works/approver operations require current scoped appointment, MFA and audit. The exact basic activation workflow, lawful evidence threshold, role-grant mechanism and retention remain separately unapproved. The current pending/active access gate and child safeguarding must stay unchanged. No real signup or data collection is enabled by this design update.

## Principles

1. **One Supabase Auth identity per person** (auth.users.id). A person's competencies, portfolio and history are portable across clubs and institution-sponsored cohorts.
2. **Five audiences are participation contexts, not mutually exclusive login roles:** learner; instructor/experienced developer; Allied Community; school/institution; business/organization. One person may act in multiple contexts.
3. **Role assignments must be scoped.** Club administrators act for their club, school facilitators for assigned cohorts, Works leads for assigned projects. No global permission is inferred from a club or school role.
4. **Deny by default:** all application tables use RLS, explicit API grants, narrowly scoped policies, and independent server-side validation. Never authorize from client-editable user_metadata or UI visibility.
5. **Minors:** protect legal identity and age information in a private table. Registered members may see only a minor's permitted username, appropriate competencies and projects. Unregistered visitors may not see member profiles/portfolios. No private adult-minor direct messages; moderated communications only.
6. **Business inquiries:** go to UDA Works, not directly to members. Sensitive business/client materials cannot be repurposed publicly without written permission.
7. **High-trust operations:** leadership and persons reading confidential Works selection records must pass MFA and have tamper-resistant, least-privilege read/update/export audit logging. Security investigators are specially appointed.
8. **Access removal must be immediate:** changes to cohort/facilitator/club permissions checked against active database grants per request, not solely long-lived JWT claims.
9. **No guest access to member identities.** Guests may read intentionally published educational/public content through dedicated public content endpoints or tables only.

## Proposed data model (subject to review)

| Domain | Proposed table/view | Key columns / relationship | Read/write boundary |
|---|---|---|---|
| Account profile | `public.member_profiles` | `user_id` FK to `auth.users`, `username`, display fields | Member-facing safe fields only; logged-in members only |
| Protected identity | `private.member_identity` | `user_id`, legal name, date-of-birth / protected age determination, verification state | Self + specifically authorized safeguarding/identity operations, not normal member profiles |
| User status | `private.account_safety_state` | `user_id`, restricted/suspended flags, updated_at | Authorized safety team; no public API |
| Scoped assignments | `private.role_assignments` | `user_id`, role kind, scope type+id, grant/revoke metadata | Only authorized delegation workflows; never user-editable |
| Allied Communities | `public.communities`, `private.community_roles` | Institution/club ownership and administrator assignments | Membership scoped; primary vs operational representatives separated |
| Community membership | `public.community_memberships` | user and community, active status | Individual affiliation visible only under member-visibility rules |
| School cohorts | `private.institution_cohorts`, `private.cohort_facilitators`, `private.cohort_enrolments` | institution, cohort, assigned facilitator and voluntary student link | Assigned cohort-only read access; revocable and audited |
| Works | `private.works_selection_records`, `private.works_access_audit` | selection/project reference, actor/action/time/outcome | Named authorized roles, MFA, full access audit; no normal browser Data API access |
| Learning | later separate `learning_*` tables | activities, submissions, competencies | Participation data restricted to learner and specifically authorized supervised contexts |

**Design correction to preserve privacy:** do not place a minor's real name, birth date, email, guardian information or client-selection decision in a member-readable profile table. Likewise, adult real names should only be available to other *authenticated registered members*, never the public web or an unsupervised guest API.

## Proposed scope and permission vocabulary

- `member`: baseline registered-account participation, **not** permission to administer other users.
- `verified_mentor`: reviewed designation; does not grant Works delivery-lead authority or unrestricted learner access.
- `community_primary_admin` / `community_operational_rep`: scoped to a single community, with auditable distinct abilities and revocation.
- `institution_admin` / `cohort_facilitator`: institution/cohort-specific, read-only progress to explicitly assigned cohorts.
- `works_delivery_lead`: project-specific client delivery, separate from volunteer mentoring.
- `works_selection_reviewer`: highly restricted confidential project-selection records, with enforced MFA and access audits.
- `safeguarding_officer` / `security_investigator`: dedicated protective roles; investigator appointment separate from leadership by explicit delegation.
- `leadership_admin`: carefully restricted organization-wide operations; required MFA, no automatic unrestricted client/child data visibility.

These are **engineering labels**, not approval of final job titles or an automatic assignment to any founder.

## RLS architecture

- Prefer dedicated schema `private` for sensitive data, outside Data API exposure. Client API tables in `public` should contain only intentionally permissible fields.
- Enable RLS explicitly in migrations and set grants independently; automatic RLS is defense in depth, **not** the authorization implementation.
- Restrict `anon` to deliberately public educational/content data; no `anon` select on member profiles.
- Member profile read policies should require `auth.uid() IS NOT NULL`, an active account, and the age-appropriate field/view projection. **RLS filters rows, not columns:** separate safe profile tables/views from protected identity to prevent column leaks.
- A user may self-edit only permitted profile fields. Legal names, age flags, roles, verification, disciplinary state and access grants must have separate trusted paths.
- Never trust a `user_id`, `club_id`, `cohort_id` or `project_id` simply because a client submitted it. Use database membership/assignment checks plus ownership and scope checks.
- Avoid policies dependent solely on mutable or stale JWT custom role claims. For sensitive operations, read current assignments from the database.
- Server actions must verify sessions server-side; service-role keys, when justified, are server-only, with explicit authorization and recorded access decisions.
- MFA checks for privileged flows must be enforced in backend/database authorization and tested (not merely a UI prompt).
- Selection-record read, update and export must generate integrity-protected audit events with access limited to leadership and appointed security investigators; audit architecture needs a separate threat-model review before implementation.
- Never ship broad `USING (true)` policies on member/selection/child data. Validate both `USING` and `WITH CHECK` on updates.

## Initial relational sketch

```text
auth.users (one account per person)
  ├── member_profiles (safe registered-member-facing identity)
  ├── private.member_identity (legal identity/age, restricted)
  ├── private.account_safety_state
  ├── community_memberships ── communities ── community_roles
  ├── cohort_enrolments ── institution_cohorts ── cohort_facilitators
  ├── private.role_assignments (user, capability, scope, lifecycle)
  └── learning / works participation and competencies (separate modules)
```

## Explicitly unresolved — do not invent defaults

1. Legal consent/verification and age-transition process for minor registrations; determine POPIA and Children's Act obligations with legal review.
2. How institutional ownership and representatives are verified and periodically revalidated.
3. How Allied Communities are verified (manual/self-service/automatic remains undecided).
4. Which users can create or transfer leadership/privileged assignments; founder assignments are **not decided**.
5. Exact data retention periods, immutable audit storage provider, incident response runbooks and breach notification thresholds.
6. MFA enrollment and recovery method; security review needed before enabling leadership or selection workflows.
7. Whether there will be separate hosted staging database now or local-only staging until capacity allows.
8. Public/private field specification for adult real names, usernames, and permitted portfolio projects, including member blocks/reporting.

## Implementation gate

**Do not apply schema to the hosted UDA project until** a reviewed CLI-generated migration and repeatable test suite exist, tests pass locally, and deployment is explicitly authorized. Supabase GitHub integration **Deploy to production remains OFF**.
