# Authentication session foundation — review branch

This implementation is restricted to developer-controlled, pre-provisioned test accounts. It does **not** enable signup or onboard learners. The public Vercel site must remain protected.

## Routes / trust boundaries

- `/sign-in`: email/password login form; **no sign-up link or registration path**.
- `/member`: server-rendered, verified Auth identity via `auth.getUser()`, then RLS-scoped profile query with `account_status = 'active'` required to expose even the temporary member page.
- `/member/actions.ts`: server action signs out and redirects.
- `src/proxy.ts`: synchronizes user-scoped session cookies and checks the current GoTrue session plus restricted/suspended status before serving protected member/staff/auth routes. It clears revoked cookies and redirects protected requests; database RLS and RPC checks remain authoritative for data access.
- `src/lib/supabase/server.ts`: cookie-backed user-scoped SSR client using the public publishable key. It has no secret or service-role privileges.

A test auth identity without a profile, or with a pending/suspended/restricted profile, sees no member functionality. This is deliberate: trusted provisioning and verification do not exist yet.

## Required configuration

Vercel must have `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` for the deployment environment (Preview and Production when appropriate). Do not use database passwords, secret keys, or service-role credentials in `NEXT_PUBLIC_*` settings. The Supabase-Vercel integration's Postgres variables are **not substitutes** for the publishable key.

## Verification matrix (synthetic accounts only)

1. No session: `/member` redirects to `/sign-in`.
2. Invalid credentials: generic error, no account-existence disclosure.
3. Valid Auth identity with no `member_profiles` row: access blocked.
4. Valid identity with `account_status = pending`: access blocked.
5. Valid identity with `restricted` or `suspended`: access blocked.
6. Valid identity with `active`: only own username shown.
7. A different identity cannot read another member's profile (RLS).
8. Authenticated account cannot update `is_minor`, `account_status`, or assign roles.
9. Expired credentials refresh correctly; after sign-out, protected route redirects.
10. No signup form or registration API is exposed in the app; Supabase public signup remains disabled at project configuration level.

Account restriction and suspension revoke all GoTrue sessions. A session is also checked against its current GoTrue session ID, so a previously revoked access JWT cannot regain access after reactivation. Local GoTrue integration and browser tests cover these flows.

## Known gaps

- The hosted identity schema was applied via SQL Editor and has **unreconciled migration history**. Do not run it again as a fresh migration.
- There is no trusted account provisioning or approved age/guardian verification process.
- Username update is allowed only to active owners by RLS; the UI is not exposed yet.
- Login throttling, secure minor-safe directories, privacy requests, and Works confidentiality policies are still incomplete. MFA recovery remains a trusted manual Auth-dashboard operation; completion is recorded in the administrative audit log after session revocation and two-person approval.
- Production rollout, public registration, and real-user data remain prohibited.

Supabase SSR references: https://supabase.com/docs/guides/auth/server-side/creating-a-client and https://supabase.com/docs/guides/auth/server-side/nextjs.
