# UDA platform

Unified Digital Alliance — **Uniting Talent. Building Futures.**

Next.js, TypeScript, Tailwind CSS and Supabase. Public reading is available without an account. Private services, registration, client intake and payments remain outside the approved public release.

## Local development

Use Node.js 24 for the candidate CI environment. The current Vercel production runtime remains Node 22 until independently reviewed and aligned.

```sh
npm ci --no-audit --no-fund
npm run dev
```

Copy .env.example to .env.local if needed. Do not use hosted credentials for disposable database tests.

## Acceptance

```sh
npm run typecheck
npm run lint
npm run build
npx playwright install chromium
npx playwright test
```

Preserve all existing synthetic provisioning, learning, branding and disposable PostgreSQL tests in GitHub Actions. The public validation workflow also runs on pushes to main.

## Configuration

| Variable | Purpose |
| --- | --- |
| NEXT_PUBLIC_SITE_URL | Canonical HTTPS public origin; defaults to the assigned UDA domain. |
| NEXT_PUBLIC_SUPABASE_URL | Public Supabase endpoint for restricted authentication infrastructure. |
| NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY | Public key; never expose service-role or secret keys. |

Public email contact remains deferred; do not use another project's email infrastructure.

## Release and rollback

Follow docs/release/uda-public-zero-cost-launch.md. Confirm exact commit provenance, full CI, public accessibility, disabled private gates and the free-tier build allowance before any authorized production release. Verify registration and anonymous sign-ins are disabled. Perform real-device, screen-reader and low-bandwidth acceptance. No paid upgrades, hosted migrations, payments, live accounts or new intake are authorized by this candidate.

For rollback, identify a previously verified production deployment, check its source and compatibility, and obtain approval before promotion or reverting main. Do not promote unverified preview builds.

See docs/ and CONTRIBUTING.md for further project guidance.
