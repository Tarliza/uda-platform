# UDA Learn offline reading — review-only candidate

**Scope:** Draft public Learn enhancement. This is not a public launch, a
service-worker cache of member information or permission to change Supabase.

## Behaviour

- After opening a UDA Learn page online in a browser supporting service workers,
  its static **public HTML** is eligible for local offline caching.
- Once saved, the same public page can be visited again without connectivity.
- The worker is registered only for the `/learn` URL scope, and the fetch handler
  additionally enforces an exact allowlist for the Learn homepage and the
  Web Development, Python and Data Analysis lesson pages.
- Requests for `/member`, `/sign-in`, `/auth`, external URLs, private API,
  HTTP writes, Next.js RSC/preload requests and query-string variants are not
  intercepted or cached. It stores no learner answers or progress.
- Non-HTML responses, redirects, protected/login pages and `no-store`/`private`
  responses are not cached. Vercel SSO may intentionally prevent caching in a
  protected preview; never bypass deployment protection to force it.
- The worker caches public HTML, explicitly referenced Next.js CSS stylesheets
  and the two small approved logo WebP variants. It **does not** cache any
  application JavaScript bundles, so client-side interactivity and full PWA
  installability are **not guaranteed**. Lesson content, built-in answer
  disclosures and previously cached CSS remain readable offline.
- The already available tiny text worksheet downloads remain the reliable
  offline option, including for browsers without service worker support.
- Browser storage is local to the device; users can clear offline copies by
  clearing site data in their browser. No accounts or database writes are involved.

## Acceptance gates

- GitHub CI: app build, typecheck, lint, existing public accessibility tests
  and Chromium offline navigation tests pass on this draft branch.
- Verify that worker scope is `/learn`, cache keys are only exact public
  lesson URLs, and offline reload shows readable lesson content.
- Check keyboard navigation and small screens. Validate real-device offline
  behaviour separately.
- No registration/auth flow, stored personal information, analytics or
  site-wide caching. Keep draft until UDA owner approves merge.

Relevant implementation notes:
[Next.js PWA guide](https://nextjs.org/docs/app/guides/progressive-web-apps);
[MDN service-worker use](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers).
