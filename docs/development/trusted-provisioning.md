# Trusted *synthetic* member provisioning — phase 1

**Status: PR review, not production onboarding.** This deliberately narrow administrator-only utility links an already-created, verified Supabase Auth user to an initial `public.member_profiles` record.

The operation is available only as a **manual Node CLI**. It is **not** a server action, public endpoint, middleware route, signup form, background trigger, or role delegation workflow.

## Trust model

- A trusted operator first creates a **fictional, email-confirmed test identity** using Supabase Dashboard → Authentication → Users (not public self-registration).
- The operator verifies the Auth UID mapping. A previous test incident accidentally swapped UIDs, so the utility refuses an existing UID or username instead of overwriting it.
- The script uses a server-only elevated Supabase key **in the operator's environment** to read the Auth identity and insert a profile. It must never be placed in a browser, a `NEXT_PUBLIC_*` setting, client bundle, CI log, committed file, or Vercel Preview/Production runtime just for this operation.
- The utility refuses users that are missing, anonymous or not email-confirmed.
- Profile is created with `account_status = 'pending'` and `is_minor = true` as conservative, unverified status **regardless of the operator's belief that the test account is an adult**. It does not verify age and does not decide guardian consent.
- **No activation**, role grants, writes to `private.member_identity`, legal names, birth dates, or user metadata.
- The existing `/member` server check denies pending, restricted and suspended accounts.
- This is intentionally test-only: the requested username must begin with `uda_test_` and match the schema's length and character rules.

## Operator procedure (no Docker)

1. Confirm the UDA Supabase project is `hgemgzzywqzbydqhpjct`. Keep signup disabled. Obtain a **server-only elevated key** from the project's Supabase dashboard in a secure secret manager. Do not share the key with ChatGPT or commit it. Never use `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` as an admin key.
2. Install repo dependencies with `npm ci` if not already installed; no Docker is needed.
3. Set **local environment** `UDA_SUPABASE_URL=https://hgemgzzywqzbydqhpjct.supabase.co` and `UDA_SUPABASE_ADMIN_KEY` using your private secret manager/session. Never print the key, place it in a command-line argument, or save it in a tracked file.
4. Create a fictional Auth test user in **Authentication → Users**, optionally using the project's manual admin-user creation dialog. Confirm its email and copy its User UID directly from Supabase.
5. Run a read-only dry run, substituting the generated UUID:

   ```sh
   node scripts/provision-test-member.mjs --uid <AUTH_USER_UUID> --username uda_test_newmember
   ```

6. Inspect the expected dry-run result, verify you have the intended Auth UID and that the email maps to the correct fictional test identity.
7. Run the write **only for that verified test account**:

   ```sh
   node scripts/provision-test-member.mjs --uid <AUTH_USER_UUID> --username uda_test_newmember --apply
   ```

8. Verify with a read-only SQL query in the hosted Supabase SQL Editor:

   ```sql
   select p.username, p.account_status, p.is_minor
   from public.member_profiles p
   where p.username = 'uda_test_newmember';
   ```

   Expected: one profile, `pending`, `true`. A valid login must **not** access the protected member workspace until a future *separately authorized* activation workflow exists. Do not activate via this script.

## Repeatable non-network tests

```sh
node --test scripts/lib/provisioning-validation.test.mjs
npm run typecheck
npm run lint
npm run build
```

Negative and integration test cases for controlled synthetic accounts: invalid UUID, illegal username, non-test username, duplicate UID, taken username, missing/unconfirmed/anonymous Auth user, missing elevated secret, accidental public key, retry of existing profile, and API login into a still-pending account. Run with distinct authenticated JWT identities for end-to-end access-control evidence.

## Constraints and unresolved design decisions

- **Existing hosted schema is drifted from Supabase migration history**: the identity foundation was applied via SQL Editor, so do not replay it as an ordinary new migration until reconciled.
- No account creation in this script, invitation email flow, approved account activation authority, verification of age, guardian consent, audited elevated operation trail, MFA enforcement, real member support, retention policy, or production lifecycle yet.
- The interim script itself is not appropriate for general account onboarding or a public launch; it provides an auditable code-reviewed setup procedure for only fake test identities.
- A future privileged onboarding API should be threat-modeled, authenticated independently, restricted to specifically delegated personnel, MFA-protected and audited before enabling it.
- Supabase GitHub integration **Deploy to production stays OFF**; Vercel authentication protection and the public signup ban remain intact.
