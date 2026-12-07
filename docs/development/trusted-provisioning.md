# Trusted account provisioning and adult verification

**Status:** Controlled operator procedure; no public registration or unattended account activation. Review-only SQL in this repository is not a hosted migration.

## Provisioning a pending account

1. Confirm a named operator has authority to create the account and use the project's approved Auth process. Public self-registration stays disabled. Create the Auth user in Supabase Dashboard → Authentication → Users; do not use a client signup endpoint.
2. Verify the Auth UID directly in the dashboard and ensure the Auth account has a confirmed email and is not anonymous. Do not copy the email or UID into tickets, chat, or logs. In PowerShell, use `Read-Host` rather than pasting the UID into a command so it is not saved in command history.
3. Use a protected operator terminal with `UDA_SUPABASE_URL` and `UDA_SUPABASE_ADMIN_KEY` supplied by the approved secret manager. The elevated key must never be in a browser, `NEXT_PUBLIC_*` setting, command-line argument, CI output, tracked file, or Vercel runtime solely for provisioning.
4. Run a dry run. Test identities remain the default:

   ```powershell
   $uid = Read-Host "Verified Auth UID"
   node scripts/provision-member.mjs --uid $uid --username uda_test_newmember
   ```

   For an authorized real account, explicitly pass `--production` and use a non-test username:

   ```powershell
   $uid = Read-Host "Verified Auth UID"
   node scripts/provision-member.mjs --uid $uid --username newmember --production
   ```

5. Confirm the dry-run result and UID mapping. Only then repeat the exact command with `--apply`. Run `Remove-Variable uid` when finished.
6. The script creates only a `pending`, `is_minor=true` profile. It does not create Auth users, collect identity information, grant roles, or activate accounts. A failed, duplicate, or ambiguous lookup stops without writing.
7. Verify the profile using an authorized, read-only database view. Do not promote it manually with SQL or through the member client.

The script defaults to synthetic-only mode. It rejects mismatched Auth UIDs, anonymous/unconfirmed Auth users, existing profiles, and usernames already in use. The production flag does not weaken any of those checks.

## Recording manually verified adult identity and age

Identity and age entry is a separate, restricted operation. A pending profile remains pending until evidence is checked and the subsequent adult-verification decision is separately authorized.

1. Stop unless the applicable privacy notice/legal basis, accepted proof and alternatives, trained verifier appointment, secure handling channel, correction/appeal route, and retention/deletion rules have been approved. The PR #5 procedure is draft material, not permission to process real identity data.
2. Do not accept a self-declared DOB, email confirmation, profile flag, or UID supplied by the applicant as identity/age proof. Inspect only evidence permitted by the approved procedure. Do not copy ID images, ID numbers, biometrics, or documents into the application, logs, or personal storage.
3. In the staff dashboard, request `identity_recording` approval for the exact pending member UID. A different authorized staff member must approve it. The recorder must have a current staff appointment and fresh TOTP MFA.
4. With the `trusted_identity_recording` database feature flag and `UDA_TRUSTED_IDENTITY_RECORDING_PILOT=1` server gate explicitly enabled after separate release approval, enter the verified legal name and DOB in the staff-only identity form using the approved secure session. The database accepts adults only and writes to `private.member_identity`; it does not change `member_profiles`, mark the identity verified, or activate the account. Raw values are not included in application audit details.
5. Request a separate `adult_verification` approval for that same UID. A different staff member approves it. A leadership administrator with fresh TOTP MFA consumes it through the staff dashboard. The database checks the recorded DOB is at least 18, the profile is still pending/unverified, and the feature is enabled. Only then does the existing verified-adult transition mark identity/age verified and activate the profile.
6. If the person is under 18, the age is uncertain, records conflict, identity cannot be matched, or an account is restricted/suspended, stop; do not run the adult workflow. Suspension/restriction is not undone by identity verification. Reactivation uses the separate two-person account-reactivation process and still enforces verified-adult eligibility.

`trusted_identity_recording` defaults to disabled, and the staff form is hidden unless `UDA_TRUSTED_IDENTITY_RECORDING_PILOT=1`. Do not enable either gate or apply review SQL to hosted Supabase as part of this task. Feature enablement, policy approval, schema reconciliation, and any production rollout require separate authorization.

## Security boundaries

- The staff RPC requires a current active, verified adult leadership administrator, TOTP verification no older than 15 minutes, an exact single-use approval from a second staff member, and an append-only audit event.
- Identity entry and adult verification use distinct approval actions. Entry never changes account status. Verification can activate only a pending account; restricted/suspended accounts require the established reactivation route.
- `private.member_identity` remains outside member-readable profile data. The provisioning CLI never writes to it. Do not enable public self-registration, minor private access, or any disabled v1 feature.
- Account suspension/restriction immediately revokes sessions through the existing governance transition. Do not bypass it with direct status or session-table writes.

## Local checks

```sh
node --test scripts/lib/provisioning-validation.test.mjs
npm run typecheck
npm run lint
npm run build
```

The SQL and hosted integration review scripts use synthetic users only and must be run only against their guarded disposable database.
