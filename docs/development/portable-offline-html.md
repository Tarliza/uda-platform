# UDA Learn — portable offline HTML lessons (review)

**Scope:** Public course material only, not identity, enrollment or offline account storage. Draft for independent review.

Each introductory pathway offers an optional download of one self-contained, accessible HTML file in addition to the existing text worksheet. Once downloaded, learners can open the saved HTML from their device file manager without a network connection. It includes the lesson, example, answer reveal, project brief and self-check, with no scripts, external stylesheets, external images, fonts, third-party calls or forms.

The export endpoint uses a fixed allowlist from the pathways module, escapes teaching text (including HTML snippets), sends Content-Disposition attachment, a restrictive CSP and nosniff, and generates static content only. Files contain no progress, identities, preferences or authentication tokens.

**Privacy and safety:** No service worker is installed. No private page, cookie or Auth response is cached. No remote database changes. Device files are saved only when a learner chooses to download, and can be deleted in the device file manager.

**Limits:** Not full offline website browsing; does not establish PWA installability. Browser tests verify saved HTML renders and native answer disclosure works while offline. Android device/browser and screen-reader testing remains a human acceptance task.

**Release gates:** CI on this exact PR head, protected preview, and explicit approval before merge or public launch. Keep PR #5 independent.
