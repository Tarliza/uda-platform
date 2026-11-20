# UDA A8 — read-only hosted schema and security inspection (20 November 2026)

**Status: inspection only. No migration, grant, RLS policy, account operation, Auth change, personal-data query or deployment performed.**

## Scope and evidence
Connected Supabase project ID: `hgemgzzywqzbydqhpjct`. Inspection used metadata-only tools `list_tables`, `list_migrations`, and the security advisor. This report deliberately omits real member identifiers, names, emails, contents and credentials.

### Observed table schema (public/private)
| Table | RLS | Relevant schema summary |
| --- | --- | --- |
| `public.member_profiles` | enabled | user_id PK/FK to Auth, username, is_minor default true, account_status default pending; permitted statuses pending/active/restricted/suspended |
| `private.member_identity` | enabled | user_id PK/FK to Auth; optional legal_name, date_of_birth, adult_verified_at, identity_verified_at |
| `private.role_assignments` | enabled | role/scope assignments and optional revocation markers |

**Important:** The presence of the DOB column is not permission to collect or retain DOBs. Keep A2-E0 legal basis, collection, retention, access and correction policy blocked until explicitly approved. This inspection did **not** read any values.

### Hosted migration ledger
The Supabase migration tool currently lists just one recorded migration:
- `20261112132405` — `restrict_rls_auto_enable_execution`.

The application tables above exist on the hosted database, but their creation does not appear in this recorded ledger. **Do not blindly apply the repository's foundation schema**; first reconcile the actual schema, ownership, grants and ledger with the intended migration source, then test the exact proposed migration on a disposable database, review impact and receive owner approval.

### Security advisor
- `INFO` **RLS enabled with no policy** on `private.member_identity` and `private.role_assignments`. This may be intentional deny-by-default isolation and is **not a reason to add permissive policies**. Verify schema exposure/grants/authority before making any policy.
- `WARN` **Leaked password protection disabled** for Supabase Auth. Requires an explicit Auth configuration review, documented impact and owner approval before changing hosted settings. Official remediation reference: https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection
- Security advisor reference for no-policy condition: https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy

## Required release work
1. Compare hosted DDL/columns/constraints/owner, sequence and role grants with reviewed repository SQL; record exact differences without exposing data.
2. Identify missing migration history and agree on a safe baseline/reconciliation strategy before any hosted DDL.
3. Define approved adult/minor evidence handling and role appointments; keep minor activation disabled.
4. Implement privileged MFA, grant revocation, atomic audit and appeals only after design and privacy approvals.
5. Review password protection and other Auth risk settings; do not silently enable/disable anything.
6. Run full JWT/RLS tests in a disposable instance, then independent review and owner-authorized staged deployment.

**Release decision:** A8 is still BLOCKED. PR #5's synthetic passing tests do not authorize live changes.
