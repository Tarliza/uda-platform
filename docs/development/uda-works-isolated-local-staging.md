# UDA Works isolated local Supabase Auth + Storage staging

**Purpose:** Test UDA Works with real Supabase Auth/GoTrue sessions and PostgREST RLS without new hosted compute charges, production data, live accounts, real mail or merchant keys.

## Absolute isolation rules

This is a new, **separate local project**, not `C:\Users\Admin\uda_platform\uda-local-supabase` and not connected hosted `hgemgzzywqzbydqhpjct`. The staging folder and Supabase config `project_id` must both equal `uda-works-staging`. The loading script refuses a missing, non-running, or nonempty `supabase_db_uda-works-staging` PostgreSQL container. Do not add `supabase link`, a cloud DB URL, production account credentials or real personal data to this folder.

1. In a separate Windows PowerShell terminal, create `C:\Users\Admin\uda_platform\uda-works-staging` and initialize it using your already-installed Supabase CLI: `npx supabase init` from within that new directory.
2. In the generated `supabase/config.toml`, set `project_id = "uda-works-staging"`. If the existing local Supabase instance is still running, configure **different local ports** for api, db and other enabled local services, or stop the existing local instance explicitly before starting the isolated one. Do **not** stop/erase any hosted service.
3. Start the new local Supabase stack using `npx supabase start` from that dedicated directory, with Auth, REST and Storage **enabled**. Run `npx supabase status` and `docker ps --format "{{.Names}}"` to confirm `supabase_db_uda-works-staging` is running. Never use a hosted URL.
4. Return to the `uda-platform` repository root. Run:

   `powershell -ExecutionPolicy Bypass -File scripts/works/provision-local-staging.ps1 -StagingFolder "C:\Users\Admin\uda_platform\uda-works-staging"`

The provisioning script checks an empty dedicated staging DB, loads the **actual 14 reviewed Works schemas** (W2–W5, integration workflows, client acceptance, private Storage, finance, handover), then reads `supabase status -o env` internally. It never prints the local service-role key. The Auth test creates **two confirmed synthetic local identities** with randomly generated passwords, exercises real signed-in REST requests and staff-grant RLS isolation, verifies revocation from an already-open client session, confirms private identity denial and attempts to delete the test grants and Auth identities in `finally`.

The script deliberately fails if a schema is missing, service calls cannot authenticate, the staging database is not empty, the local instance has an unexpected name, or an API URL is not HTTP loopback.

### Limitations

- This is **genuine local Auth/RLS integration**, not a hosted security audit. It does not yet test scan worker's running ClamAV engine, Storage upload/download bytes, real project acceptance with four roles, verified merchant transactions, taxes, banking, refunds or deployment.
- Client identity/finance reviewer/lead flows need their own real Auth fixtures and an independent security review before activating any actual client.
- The GitHub CI uses disposable PostgreSQL and checks source guards, but does **not** connect to your Windows Docker environment. The local staging command must be executed in the user's isolated local environment.
- If staging schema application fails, stop and inspect the exact error; **never retry the same schema against a partially initialized database**. Destroy only the dedicated local staging containers using the CLI after verifying the target, create a fresh isolated database, and fix the schema before retrying.

### Payment sandbox

The protected `/api/works/staff/finance/paystack-sandbox/verify` route requires exact feature gates `WORKS_PAYSTACK_SANDBOX_ENABLED=true`, `WORKS_CONTROLLED_FINANCE_ENABLED=true`, `WORKS_FINANCE_DB_READY=true` and `WORKS_W5_DB_READY=true`, a genuine `PAYSTACK_TEST_SECRET_KEY` beginning `sk_test_`, a trusted staff Origin, a signed-in MFA AAL2 active project lead, and an issued invoice scoped to that lead. It queries Paystack's fixed `/transaction/verify/` endpoint and compares the exact expected reference, ZAR integer cents and `domain=test` status. No output is treated as a payment ledger posting.

**Do not turn these flags on until the merchant test account, local DB and test invoice have actually been prepared and reviewed.** No test secret may be committed to GitHub or placed in a `NEXT_PUBLIC_` variable. The current adapter is read-only and does not issue a payment receipt, charge a card, or refund a client.

W6 status remains **NO_GO** until the independent genuine staging end-to-end tests, real provider sandbox payment and return/refund tests, legal/finance approvals, and healthy preview + rollback acceptance pass.
