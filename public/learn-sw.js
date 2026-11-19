/* UDA public Learn offline reading. No personal data, members or account APIs. */
const CACHE_NAME = "uda-public-learn-html-v1";
const PREFIX = "uda-public-learn-html-";
const PUBLIC_ROUTES = new Set([
  "/learn", "/learn/",
  "/learn/web-development", "/learn/python-programming", "/learn/data-analysis",
]);

function publicRoute(url) {
  return url.origin === self.location.origin &&
    PUBLIC_ROUTES.has(url.pathname) && !url.search && !url.hash;
}

async function maybeCachePage(pathname, response) {
  if (!response || response.status !== 200 || response.redirected ||
      response.type === "opaque" || response.type === "opaqueredirect" ||
      !response.headers.get("content-type")?.includes("text/html") ||
      /(?:private|no-store)/i.test(response.headers.get("cache-control") || "")) return;
  // A protected preview/login page must never be mistaken for a Learn lesson.
  const content = await response.clone().text();
  if (!content.includes('id="main-content"') || !content.includes("UDA Learn")) return;
  const cache = await caches.open(CACHE_NAME);
  await cache.put(pathname, response.clone());
}

self.addEventListener("install", event => {
  event.waitUntil(self.skipWaiting());
});
self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith(PREFIX) && name !== CACHE_NAME)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

// A public lesson opened before the worker took control can be saved after
// registration. Never accept an arbitrary URL or a private account path.
self.addEventListener("message", event => {
  if (event.data?.type !== "UDA_CACHE_PUBLIC_LEARN") return;
  const path = event.data.pathname;
  if (typeof path !== "string") return;
  const url = new URL(path, self.location.origin);
  if (!publicRoute(url)) return;
  event.waitUntil((async () => {
    try {
      const request = new Request(url.href, {
        method: "GET", credentials: "same-origin", redirect: "manual",
        cache: "no-store", headers: { Accept: "text/html" },
      });
      await maybeCachePage(url.pathname, await fetch(request));
    } catch {
      // Downloaded worksheets remain available even if caching is unavailable.
    }
  })());
});

// Strictly allowlisted navigations ONLY. Auth, private member routes, POSTs,
// search queries, Next.js RSC/prefetch responses and API calls bypass the worker.
self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET" || request.mode !== "navigate") return;
  const url = new URL(request.url);
  if (!publicRoute(url)) return;
  event.respondWith((async () => {
    try {
      const response = await fetch(request);
      await maybeCachePage(url.pathname, response).catch(() => {});
      return response;
    } catch {
      const cache = await caches.open(CACHE_NAME);
      return await cache.match(url.pathname) || Response.error();
    }
  })());
});
