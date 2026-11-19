# UDA public Learn and branding — release review candidate

**Status:** DRAFT PR for review only. **Not approved for merge, public launch, registration, or operational services.**
**Source:** selected public UI and test assets from PR #5, commit `3fe6fd8`, copied onto the current `main` baseline `bc20bc1`. Original PR #5 remains open and unmerged.

## Exact scope

- Approved UDA horizontal logo and square badge originals, their optimized variants and documented SHA-256 checks.
- Public Home, About, UDA Learn, UDA Connect, UDA Works and Get Involved copy; all services and memberships are explicitly presented as in development or planned.
- Three beginner public Learn pathways, self-check practice, local text worksheet downloads that can be read without internet **after downloading**.
- Accessible shared navigation, skip link, responsive styling, keyboard-operable solution reveals, minimum-sized mobile practice touch targets, and reduced-motion support.
- Test-only Playwright and logo integrity checks, using public/static pages and the existing synthetic provisioning suite.

## Explicit exclusions

- No changes to authentication/session middleware, sign-in, member workspace, account activation, private identity data, database schema, Supabase grants/RLS, or hosted user records.
- No new learner submissions, persisted progress, formal competency decisions, credentials, mentor assignment, member registration or child activation.
- No activation/safeguarding policy implementation or privileged API endpoints. Those remain in PR #5 and their approval gates remain unresolved.
- No release to a publicly available site and no change to Vercel deployment protection.

## Review and verification

The complete PR #5 had passing application and disposable database/Auth CI at commit `3fe6fd8`. **Those results are not sufficient to prove this extracted branch is green.** Require the new public Learn CI run, protected Vercel preview and manual check of the exact extracted branch, including mobile and keyboard interaction.

Before any merge: (1) verify all checks green on the final candidate head, (2) inspect the diff for unrelated identity/data changes, (3) review the protected preview and original approved artwork, (4) explicitly authorize the merge and evaluate whether a push to `main` would trigger any production-target deployment. **Do not merge automatically.**

The PWA manifest includes the approved icons but this does not establish installability or full offline website browsing. Offline use currently means the downloaded text worksheets are readable without a network connection. Screen-reader and real-device acceptance remain open.
