# PR #8 — offline lesson acceptance evidence and real-device checklist

**Review date:** 19 November 2026. **Branch:** `feat/learn-portable-offline-html-20261119`. **Scope:** three static downloadable HTML lessons only.

## Verified automated evidence
- GitHub workflow **Validate UDA public Learn candidate** completed successfully for commit `035df0deb1bb8522195d1a3f6774b728c7ac6bd0` (per exact-commit workflow query).
- `tests/learn/offline-html.spec.mjs` drives Chromium downloads, saves each HTML file, sets the browser context offline, checks the expected lesson headings and answer disclosure using Enter, and verifies horizontal fit.
- The test asserts the saved files contain no `script`, `iframe`, `form`, `link` or `img` elements, have a viewport meta tag, and are below 8192 bytes.
- The route uses three fixed pathway slugs, escaped teaching text, a download content-disposition, restrictive CSP and nosniff headers.
- **Testing limit:** Chromium's `page.setContent(saved)` while offline is not the same as opening a `file://` document from Android Files. No actual handset, Android file manager, offline mobile browser, TalkBack or VoiceOver has been tested here.

## Mandatory real-device acceptance (NOT YET EXECUTED)
Tester: __________  Date: __________  Device/OS: __________  Browser/version: __________

Repeat this sequence for **Web Development, Python Programming, Data Analysis**:

1. While online, open the protected preview `/learn` and download the complete HTML lesson for the pathway. Record download success and filename `uda-<slug>-offline.html`.
2. Turn **off Wi-Fi and mobile data**, and verify airplane/offline mode if appropriate. Do not rely on the still-open online browser tab.
3. Use the device's **Files/Downloads application** to locate and open the actual saved `.html` file with the intended browser. Record browser chooser, file URI/content URI handling or any blocked opening.
4. Confirm the title, example/code text, explanatory text, challenge, project steps and self-check appear without a loading spinner or network error.
5. Tap **Check your answer**; confirm it opens and closes. For desktop, repeat with keyboard focus and Enter/Space.
6. On a narrow phone, verify text remains readable without sideways page scrolling, zoom, clipping or overlapping controls. Rotate the phone if supported.
7. Test with the device's screen reader if available; inspect heading structure, challenge/answer disclosure name and expanded/collapsed announcement.
8. Reopen the file offline after closing the browser and after a device restart if practical. Confirm it still works.
9. Record pass/fail and any screenshots without personal data. If failed, record exact step, file app/browser and reproduction.

| Pathway | Actual saved file opened offline | Content readable | Answer reveal | No horizontal overflow | Screen reader | Result |
| --- | --- | --- | --- | --- | --- | --- |
| Web Development | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | PENDING |
| Python Programming | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | PENDING |
| Data Analysis | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | PENDING |

## Release decision
**Automated verification: PASS on the recorded commit. Physical device acceptance: PENDING. Overall human release acceptance: NOT COMPLETE.** Maintain PR #8 as draft/unmerged until device evidence and project-owner merge approval. No service worker, account storage, Supabase write, member enrollment or production launch is part of this work.
