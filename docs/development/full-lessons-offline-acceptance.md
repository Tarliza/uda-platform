# UDA Learn — full beginner lessons offline HTML

**Status:** Review candidate. Requires exact-head GitHub CI and **physical device acceptance** before release.

The original offline HTML PR #8 exported obsolete short lessons. This version builds from the long-form `beginnerGuides` published by PR #11. It keeps the three supported slugs: `web-development`, `python-programming`, and `data-analysis`.

Each full guide page offers a downloadable self-contained HTML file alongside the full text worksheet. The HTML contains all five teaching sections, goals, preparation instructions, worked examples, explanations, common mistakes, guided practice answers, three self-check questions, and the project instructions.

### Safety boundaries
- Generated content is public, static, escaped for HTML entities and limited to the three known lesson slugs.
- No external scripts, stylesheets, fonts, images, forms, remote requests, API credentials, user identities or stored progress.
- Download headers set attachment disposition, `nosniff`, and restrictive CSP.
- No service worker or offline caching of private content. This is **downloaded-file offline reading**, not full offline access to UDA.

### Automated evidence
`tests/learn/offline-html.spec.mjs` downloads each HTML, checks its full content, toggles offline Chromium mode, injects the saved markup, verifies headings and native keyboard answer disclosure, and checks for horizontal overflow. **This is not proof that Android Files can open it.**

### Real-device acceptance — PENDING
Tester: __________ Date: __________ Device/OS: __________ Browser/version: __________

For each of the three pathways:
1. Download the `.html` on the protected preview while connected.
2. Turn off Wi-Fi and mobile data. Close the online page.
3. Locate the actual file in Files/Downloads and open it with the browser.
4. Confirm all five sections, code examples, answer reveals and final project are readable.
5. Test reveal open/close by touch; check the page at narrow phone width and after restarting the browser.
6. If possible, test with TalkBack or VoiceOver and check headings and disclosure announcements.
7. Record pass/fail, device and file-opening method. Report failures without personal data.

| Pathway | Actual saved file opened offline | Full lesson visible | Answer reveal | Narrow screen | Screen reader |
| --- | --- | --- | --- | --- | --- |
| Web Development | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN |
| Python Programming | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN |
| Data Analysis | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN |

**Release gate:** do not merge until device testing and project-lead review, plus integration review with the teammate's frontend work.
