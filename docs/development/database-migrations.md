# Database development workflow (UDA)

**Approved approach:** use the Supabase CLI locally, Git-tracked SQL migration files, pull request review and controlled application. **Supabase GitHub integration production deployment is OFF.**

## Local setup — operators only

Use a machine with Node.js, Docker Desktop (or supported Docker engine), Git and Supabase CLI installed. Check `supabase --version` and each command's `--help` before execution, and follow the current Supabase documentation.

1. Clone the private `Tarliza/uda-platform` repository.
2. Install/configure the Supabase CLI according to its official installation instructions.
3. `supabase init` from repository root if the `supabase/` directory does not exist. Commit generated config after reviewing defaults.
4. `supabase start` to start a **local**, isolated environment.
5. `supabase migration new identity_foundation` to obtain the CLI-generated timestamped file.
6. Write reviewed SQL with explicit RLS, private schemas, constrained privileges, scoped capabilities, and rollback/compatibility notes.
7. `supabase db reset` runs the migrations **against the local database only**; never run destructive reset commands against a hosted database.
8. Run local role-based tests and verify API behavior. Commit generated SQL and tests in a feature branch.
9. Open a GitHub PR; require security review and passing tests.
10. Apply reviewed migrations to the **explicitly designated hosted target** in a controlled release; verify migration history, grants, RLS and security advisors afterward.

### Existing hosted project

The UDA hosted project is `hgemgzzywqzbydqhpjct`, region `eu-west-1`. It was created with auto-RLS and no automatic table exposure. A separate security fix revoked general execution of `public.rls_auto_enable()`. **The remote project has a recorded migration for this security adjustment.** Reconcile the remote migration history with CLI migration history before the first schema push; do **not** assume the hosted database has an empty migration ledger or overwrite the security adjustment.

### Controls

- No connection strings, access tokens, database passwords, API secret keys, JWT secrets or service-role keys committed to Git.
- Keep environment configuration in Vercel protected settings. Browser code may use only the public URL and publishable key.
- Don't use a shared hosted project as a replacement for local tests; UDA production deployment automation remains disabled.
- Prefer a dedicated staging project before production data exists; do not allow feature-branch schema pushes into the single hosted project.
- If Docker/CLI are unavailable in an execution environment, produce design docs only and record that migrations have **not** been generated or applied. Never handcraft a timestamped migration filename and misrepresent it as CLI-generated.

## Documentation

- https://supabase.com/docs/guides/deployment/managing-environments
- https://supabase.com/docs/guides/database/postgres/row-level-security
- https://supabase.com/docs/guides/api/securing-your-api
