# Contributing to Unified Digital Alliance (UDA)

UDA welcomes contributions from team members and learners. This guide describes a **proposed, review-first development workflow**; it does not grant anyone repository or production access.

## Current project boundaries (19 November 2026)
- `main` contains the approved public six-page foundation, official artwork and UDA Learn starter pathways. Original logos are preserved in `public/brand/originals/`; do not edit or replace them.
- [Draft PR #5](https://github.com/Tarliza/uda-platform/pull/5) contains **unreleased** trusted-account and safeguarding designs, synthetic tests and disposable database fixtures. It is not authorization to activate members.
- [Draft PR #8](https://github.com/Tarliza/uda-platform/pull/8) contains self-contained downloadable HTML lessons. It needs human mobile/offline acceptance before a merge decision.
- No new contributor should deploy to production, change Supabase hosted data or policy, activate users, change auth settings, add paid services, or merge security-sensitive work without explicit project-lead approval.

## Before your first contribution
1. Introduce the type of work you'd like to do (design, frontend, learning materials, tests, documentation or backend) and your familiarity with Git and the stack. An initial task should be small and reviewable.
2. The project lead decides whether to invite you to the private repository. **Do not share GitHub passwords, personal access tokens, service-role keys, or a shared account.** Use your own account with 2FA.
3. Start by reading this guide, `docs/DEVELOPMENT.md`, the public pages and the current open PRs. Record questions or suggested changes before implementing.
4. Obtain a clearly scoped issue or task. Public UI, accessibility, offline learning and documentation are preferred first contributions. Treat identity, minors, authorization and database schema as restricted review areas.

## Safe local setup
1. Use a supported Node.js LTS version and npm; follow `docs/DEVELOPMENT.md`. Run `npm ci`.
2. You can contribute to public pages and local tests without any hosted secret. If an environment variable is truly necessary, request an approved **non-secret publishable** value through the project lead; do not paste credentials into issues, commits, screenshots or chat.
3. Develop on a new branch based on current `main`, named `docs/<topic>`, `fix/<topic>` or `feat/<topic>`. Never commit directly to `main`.
4. Run `npm run typecheck`, `npm run lint`, `npm run build` and the relevant tests (including `node --test scripts/brand/*.test.mjs` for brand-related changes; `npx playwright test` for public-page/browser changes). Report any unrun checks clearly.
5. Open a **draft pull request** explaining the goal, changed files, test results, screenshots for UI work, risks and what you need reviewed. Link the assigned task. Keep unrelated changes in separate PRs.

## Pull-request review checklist
- [ ] Work is limited to the assigned scope; no unrelated reformatting or asset changes
- [ ] No secrets, real member records, private documents, or real child data added
- [ ] Mobile width, keyboard navigation, reduced-motion preferences and low-bandwidth behavior considered where relevant
- [ ] Accessible labels/semantic HTML and functional without unavailable backends
- [ ] Tests run and failures or untested assumptions described honestly
- [ ] No production, Supabase policy, account status or permissions changes
- [ ] Project lead or authorized reviewer approves before merge

## Collaboration rules
- Discuss requirements in a task or PR, not in untracked direct messages. Avoid posting personal data in discussions.
- Be constructive in code reviews, credit contributors and document design decisions.
- GitHub access is **not** membership approval or appointment as a privileged UDA platform actor.
- For safeguarding/security issues, stop and inform the project lead privately. Do not post exploit details or sensitive user information in public issues.
- New team members receive only the repository permissions necessary for their tasks; permission grants are a separate owner decision.

## Suggested starter tasks
- Manually verify a downloaded Learn HTML lesson on a phone with Wi-Fi and mobile data disabled; document the browser, file-opening method, accessibility findings and whether the worked example/answer disclosure function.
- Review public pages at 320px width with a keyboard and screen reader, submitting reproducible findings without collecting personal data.
- Improve typo-level copy, semantic markup or documentation via a small draft PR.

**Current release policy:** keep PR #5 and PR #8 draft until their own acceptance and owner-approval gates are satisfied. This guide itself does not authorize publishing UDA or onboarding real members.
