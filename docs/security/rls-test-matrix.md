# UDA row-level-security test matrix — draft 1

These are **required acceptance tests**, not claims of existing implementation.

| Actor / context | Attempt | Expected |
|---|---|---|
| Guest with publishable key | Read an individual member profile or portfolio | DENY |
| Authenticated member A | Read safe profile of adult member B | ALLOW safe fields only, only when B's account is active and visible |
| Authenticated member A | Read minor B's legal name, birth date, guardian data, email | DENY |
| Authenticated member A | Read minor B's allowed username and published competency | ALLOW only approved safe fields |
| Member A | Change their own display username, per validation | ALLOW |
| Member A | Change their protected minor flag, age, verified mentor designation, or role | DENY |
| Member A | Change profile/user_id to B's ID | DENY |
| Guest | Read publicly released curriculum content | ALLOW only explicitly public content |
| Unverified club representative | Administer community | DENY |
| Authorized club primary administrator | Transfer designated ownership via reviewed workflow | ALLOW only after verified and audited |
| Club operational representative | Grant themselves primary administrator privilege | DENY |
| Cohort facilitator assigned to cohort X | Read approved sponsored progress of X | ALLOW read-only |
| Cohort facilitator assigned to cohort X | Read cohort Y, unrelated personal projects or private posts | DENY |
| Revoked facilitator | Read former cohort progress even with previously issued JWT | DENY immediately via active grant checks |
| Company user | Direct message a developer or see non-public client details | DENY |
| Adult | Open private unsupervised direct conversation with a minor | DENY; no direct messaging feature |
| Mentor | View unrelated learner private identity due solely to mentor designation | DENY |
| Works reviewer without MFA | Read/export confidential selection record | DENY |
| Works reviewer with MFA and project-specific grant | Read assigned selection record | ALLOW with access audit |
| Works reviewer with MFA | Read unrelated project selection record | DENY |
| Unauthorized signed-in member | List confidential selection access logs | DENY |
| Appointed independent security investigator | Review scoped audit records for investigation | ALLOW with separately auditable access |
| Service client | See confidential client code without a project grant | DENY |
| Any user | Change owner/scope to bypass UPDATE RLS WITH CHECK | DENY |

## Test harness requirements

- Use distinct seeded identities: adult member A and B, minor member, mentor, club reps, facilitator, institution admin, business representative, Works delivery lead, selection reviewer, safeguarding officer and security investigator.
- Never seed real learner or client data.
- Execute SQL policy tests with distinct user JWT contexts and verify direct API behavior with publishable keys. Test server actions independently.
- Test negative cases and revoked access, expired sessions, bypass attempts, attempted direct REST/RPC calls, and forced assignment transitions.
- Run lint/security advisors, RLS checks, and integration tests before database deployments.
- Record evidence of passed tests in the pull request. An application `next build` does **not** count as an authorization test.
