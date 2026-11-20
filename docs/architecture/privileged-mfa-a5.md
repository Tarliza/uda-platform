# UDA A5 — privileged MFA enrollment and assurance design

**Status: REVIEW PROPOSAL, NOT OWNER APPROVAL OR LIVE MFA ENABLEMENT.** The owner approved A1 risk-based membership governance and A3-2 two independent minor approvers, but has **not** chosen the factor, enrollment/recovery authority, actor appointments or deployment. No real privilege grants or account transitions.

## Proposed no-fee first choice

Explore application-based **TOTP** for explicitly appointed privileged reviewers. Supabase Auth supports MFA assurance levels: an authenticated session at `aal2` reflects a completed second factor; `aal1` alone does not. Relevant current documentation: https://supabase.com/docs/guides/auth/auth-mfa and https://supabase.com/docs/reference/javascript/auth-mfa-getauthenticatorassurancelevel and https://supabase.com/docs/guides/auth/auth-mfa/totp .

This is **not** approval of TOTP as final policy or evidence of its availability without additional costs for the project's exact plan; check pricing, actual Auth capabilities and limits **before** enrollment. Do not enable SMS/phone factor, paid OTP provider, billing/trial or upgrades. Baseline adult learners need not enroll in privileged MFA merely to read lessons.

## Future privileged-action requirements (proposal, not implemented)

1. Confirm the actor via fresh trusted Auth `getUser()` on the server; never use client-editable role flags, unverified cookies or an input `user_id` to establish identity.
2. Read current, scoped, time-valid, nonrevoked role assignment from an approved restricted backend. The holder of a school or club role does **not** implicitly gain membership-approval authority.
3. Verify the session's **current `aal2` assurance** using a trusted server-side Auth check, and establish an approved recency/re-authentication threshold for sensitive operations. `nextLevel === "aal2"` means upgrade is possible, **not** that MFA was completed.
4. Require verified factor enrollment status. Factor changes, unenrollment, recovery and loss/theft procedures need restricted authorized review, explicit audit and tested reauthentication controls. No support-agent "reset MFA" shortcut.
5. Re-check target eligibility, approval-record state and A1/A3 distinct-approver requirements at decision time. Neither approver can approve their own account; a minor needs **two** authorized affirmative decisions.
6. Coordinate an append-only authoritative audit event with the database state change in the eventual trusted backend. If audit cannot be persisted, **deny the privileged mutation**. Do not use browser logs or a nontransactional fire-and-forget event as sufficient audit.
7. Deny on missing authorization, `aal1`, revoked role/factor, stale decision, inability to log audit, absence of guardian safeguards or contradictory account state.
8. Privilege changes must not depend only on old JWT custom claims; recheck live authorization and enforce RLS/DB restrictions.

## Open owner decisions (approval needed before operational work)

- A5-1: Prefer authenticator-app TOTP over paid SMS for privileged staff? Provide a feasible, accessible fallback for staff without a compatible device.
- A5-2: Who can enroll, recover, suspend or remove a second factor, and what independent identity checks and review are required for recovery?
- A5-3: Required authentication recency for sensitive decisions; immediate session invalidation and lost-device incident procedure.
- A5-4: Which distinct roles must have MFA, including verifiers, first/second minor approvers, safeguarding staff, Works confidential-record reviewers and institutional admins?
- A5-5: Validate free-plan support, abuse limits, operational burden and safe nonproduction testing without creating paid services.

## Offline safety work included in PR #5

`scripts/activation/privileged-preflight.mjs` with `privileged-preflight.test.mjs` tests *fictional* AAL1/AAL2, verified factor, current scoped role, revocation, audit availability and minor dual approval. No real Auth APIs are called, and **`realActionAuthorized` always remains false**. These flags are not security proofs and must not be used in production.

## Release gate

**Do not expose privileged review routes, enable MFA for members, grant roles or activate anyone** until the preceding decisions are approved and an independently tested, least-privilege, authenticated backend can enforce them. Existing pending accounts stay pending. No hosted SQL or environment changes.
