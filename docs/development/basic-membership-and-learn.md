# Basic membership and UDA Learn · draft handover, 19 November 2026

## First usable slice

The Learn page includes a short, text-only practice exercise with an answer learners can reveal. Adults and younger learners can read it without giving a name, birthday, school or email. It records no answers or progress. The exercise is a preview. Curriculum selection is still open.

## Next implementation stages

| Stage | Development acceptance criteria | Release dependency |
| --- | --- | --- |
| Basic adult preview | Model a confirmed email, self-declared adult screening outcome, terms acknowledgement, current good standing and review outcome with fictional records. Unknown or inconsistent input stays pending. Test a returning learner and an interrupted submission. | Owner selects the basic activation threshold, who can authorize it and how DOB screening, correction and retention work. |
| Private Learn progress | Exercise save, reload and retry using fictional progress tied to one authenticated learner and one activity. Repeated submission must not duplicate progress. Check missing profiles and restricted or suspended accounts before each protected operation. Completing an activity never changes trust level. | Review progress fields, retention and erasure, schema reconciliation and isolated authorization tests before any hosted writes. |
| Both audiences | Keep shared reading material accessible without an account. Test small screens, keyboard use and low-bandwidth delivery. Keep younger learners out of the adult activation path. | Obtain separate approval of guardian authority, consent and revocation, safeguarding operations and two independent authorized approvals before real minor activation. |

Verified activities require their own scope. Privileged duties additionally require an explicit current appointment, MFA and audit. The sample exercise and synthetic adult capability checks confer no authority.

## Engineering record

GitHub reported a merge conflict with current main in the application workflow. The three recorded Actions runs for this draft before reconciliation were older application runs. There was no recorded PostgreSQL run for that head. Reconciliation preserves the provisioning tests added on main and the activation and fixture tests added here.

Local verification used the committed dependency lockfile. All 47 offline Node tests passed. TypeScript, ESLint and the Next.js production build passed. The SQL bootstrap, unchanged foundation review SQL and RLS assertions passed on a disposable PostgreSQL 16.15 instance. Both fixture guards rejected the wrong database and rollback left zero profiles. The fixture now includes an authenticated but unprovisioned identity.

The rendered Learn HTML contains the skip link, focus target, native answer disclosure and sample solution. Interactive keyboard and screen-reader verification remains open. The SQL checks simulate auth identities. End-to-end Supabase JWT/API enforcement, hosted migration reconciliation, trusted activation authority, audit and release approval remain separate work.

## Practice exercises and read-only API checks · 19 November 2026

The Learn preview now offers three independent exercises: outline an HTML page, trace a Python loop and compare project counts. Each opens from a link to a heading and has a native answer disclosure. Each can be completed without an account, personal data or saved answers. The examples are draft teaching material.

Run `npm ci`, `npm run build`, `npx playwright install chromium --only-shell` and `npx playwright test` to exercise the production build on loopback. The suite checks skip navigation, keyboard focus, opening and closing solutions, deep links after refresh and horizontal fit. It covers desktop and a 320-pixel viewport with JavaScript disabled. Screen-reader usability still needs human review.

The disposable database workflow now starts PostgREST after the foundation SQL tests. Its test-only login can assume the anonymous and authenticated database roles. The runner supplies a freshly generated JWT signing key. Four HTTP assertions cover two distinct pending members, an unprovisioned identity and an anonymous caller. They verify the Data API read boundary. Auth token issuance, expiry/refresh through Supabase Auth, gateway configuration and hosted migration parity still need separate testing in an isolated stack.

No approval is needed to review the sample activities. Enrolling learners, persisting progress, collecting identity information and activating accounts still depend on the decisions in the table above.

## Approved artwork and pathway projects · 19 November 2026

The shared header and footer use the supplied horizontal artwork on a light background. The two lossless WebP sizes preserve the full composition, including its lettering and tagline. The favicon and 192/512-pixel manifest icons use the entire supplied square UDA badge. Neither source was redrawn, recoloured or cropped. The icons declare ordinary use; installability and offline support need separate device testing.

Each pathway links a short lesson and worked example to its original exercise, then to a project brief with a deliverable and a self-check. Learners can keep their work on paper or on their own device. The prompts are practice examples. Competency assessment, formal rubrics, submissions and stored progress require separate review before implementation.

The member workspace continues to require a server-verified user and current active profile. A failed profile lookup shows a retry-later message. An unexpected rendering failure offers a retry and a link back to Learn. The disposable API suite checks the workspace projection for a fictional pending member. Hosted grants, registration and activation are outside this change.


## Offline worksheets, source artwork and disposable Auth lifecycle · 19 November 2026

The approved horizontal logo and square badge originals are retained at \`public/brand/originals/\`, alongside the optimized web versions. \`public/brand/README.md\` records their dimensions, intended usages and SHA-256 digests. Future sessions should reuse the repository originals instead of regenerating branding.

Every Learn pathway now serves a small downloadable UTF-8 text worksheet from \`/learn/[pathway]/worksheet\`. The worksheet contains its example, independent practice prompt, self-check and project brief. Once saved locally, the text file can be opened without network access. Browser tests confirm the download can be read after disconnecting. **This is offline worksheet access, not a claim that all website pages can be browsed offline or that PWA installation has been validated.** No service worker caches member pages, authentication responses or learner submissions.

The disposable database CI now has a second job that starts an unlinked local Supabase CLI stack, creates fictional Auth users, checks signed-in RLS-visible pending profiles, refreshes a session, and verifies that logout invalidates its refresh token. Additional regression assertions cover Auth user identity verification, anonymous and malformed token rejection, denial of member-written \`account_status\`, and the inability of pending members to change their own or another member's username. These tests use loopback endpoints and short-lived fictional data only. **A passing disposable test is not proof of hosted Supabase gateway/schema parity or deployed SSR-cookie refresh behavior.**

After any future database/API CI failure, check the specific failing job and investigate before changing authorization rules. Do not weaken grants/RLS, create production members, or change hosted Auth settings merely to satisfy these tests.

The remaining technical and owner gates are unchanged: hosted schema reconciliation, independently verified adult activation authority and handling of DOB evidence, guardian/minor safeguarding, privileged MFA/audit, learner-progress retention and erasure, screen-reader review, and deployment approval. No real learner submissions or progress are stored by these features.
