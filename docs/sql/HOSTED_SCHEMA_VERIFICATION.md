# Hosted UDA development schema — verification record

**Recorded:** 12 November 2026 (UTC)  
**Project:** `uda-platform` (`hgemgzzywqzbydqhpjct`)  
**Application SQL:** `docs/sql/identity_foundation_review.sql`  
**Applied by:** project owner manually using Supabase SQL Editor (reported by owner; independently verified by the connected Supabase API).

## Verified database state

The three tables exist and all have RLS enabled:

| Table | Rows | RLS |
|---|---:|---|
| `public.member_profiles` | 0 | Enabled |
| `private.member_identity` | 0 | Enabled |
| `private.role_assignments` | 0 | Enabled |

The two profile RLS policies were independently read from `pg_policies`:

- `member_read_own_profile`: SELECT limited to `user_id = auth.uid()`
- `active_member_update_own_username`: UPDATE USING/WITH CHECK both require `user_id = auth.uid()` and `account_status = 'active'`

No ordinary-user policies are present on the two `private` tables.

Checked database privileges:
- `anon` SELECT on profiles = false
- `authenticated` SELECT on profiles = true, constrained by RLS
- `authenticated` UPDATE on `username` = true, constrained by RLS
- `authenticated` UPDATE on `is_minor` = false
- `authenticated` SELECT on private identity = false
- `authenticated` INSERT on private role assignment = false

Supabase security advisors returned two **INFO** notices `rls_enabled_no_policy` for `private.member_identity` and `private.role_assignments`, consistent with intentional deny-by-default policies. This is not a comprehensive security audit.

## Migration drift — action needed

The hosted database migration history contains only:

- `20261112132405_restrict_rls_auto_enable_execution`

**The dashboard-executed identity SQL is not recorded as a Supabase migration.** Do not run a future CLI migration that blindly recreates these tables. Reconcile the already-applied SQL and remote migration ledger first, and keep the executed version in Git history.

## Outstanding gates

- Verify actual API behavior with separate fake authenticated accounts and revoked/expired sessions, beyond privilege/policy metadata checks.
- Build trusted account creation, username uniqueness error handling, age verification, guardian authorization, public/registered member profile projections, and account-status enforcement.
- Implement audited scoped role-grant and revocation workflows, MFA enforcement and tamper-resistant audit architecture.
- Confirm Data API exposure configuration and explicitly authorize any future API grants.
- Do not onboard real users or enable public registration until account safety and authorization flows are tested.
- Keep Supabase GitHub integration **Deploy to production OFF**. Hosted UDA project is currently a temporary development target, not production-approved.
