# UDA public information website — release acceptance (30 November 2026)

Scope: **Home, About UDA, UDA Learn, UDA Connect, UDA Works, Get Involved**, and publicly available course content. This checklist **does not** authorize public account registration, payment collection, mentorship, minor activation, production migrations, or business enquiry submissions.

## Automated release gates

- [ ] CI passes at the exact proposed commit, including the six-page public release suite (`tests/learn/public-release-gates.spec.mjs`), existing Playwright suites, lint, typecheck, build and security/header checks.
- [ ] Review the actual Playwright output; do not treat a green job as proof that manual accessibility and phone tests passed.
- [ ] All links and downloadable offline course HTML function on the production candidate.
- [ ] Confirm logo originals remain in `public/brand/originals/` and rendered derivatives match approved brand direction.

## Required human acceptance — record tester, device, browser, date and PASS/FAIL

- [ ] Physical Android phone, narrow screen: six pages, menu/navigation, footer, readable text, no clipping or horizontal scrolling.
- [ ] Second device or browser, including Firefox or Safari if available: same basic journey, assets and downloads.
- [ ] Keyboard only: reach every public link/control, visible focus, working skip link and logical focus order.
- [ ] Screen reader: headings and landmarks, image alt text, links and interactive disclosures have meaningful accessible names; document observed issues.
- [ ] Low-bandwidth or offline: check poor connection loading; save each full course HTML and open through Android Files/browser with network off; document limitations. Offline course downloads are not the same as a complete offline website.
- [ ] Content/owner review: text, approved mission/vision/values, logo, no invented endorsements or operating programmes, and clear labels for planned-only Connect/Works services.
- [ ] Validate mobile screenshots for 320px, 375px and desktop; assess performance and actual load experience on a low-spec phone.

## Final protected release review

- [ ] Confirm production Vercel target and protected preview point at the *same reviewed Git SHA* and correct domain/environment.
- [ ] Review cache/security headers, no unintended public member routes, no secrets in browser bundles, and no forms storing confidential data.
- [ ] Confirm fallback/rollback procedure and identify who can revert the release.
- [ ] Owner explicitly approves merging the public-site PR and the exact deployment.
- [ ] After deployment, smoke-test all six pages, assets and offline HTML in the target public environment.

**Outcome:** Keep public launch **NOT APPROVED** until every required item is verified with evidence. Do not claim the other UDA pillars are operational. This document is a test plan, not a completed test report. Related tracker: #16.
