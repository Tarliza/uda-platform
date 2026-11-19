/* UDA Learn: offline public reading only, no account data or API storage. */
const CACHE_NAME = "uda-public-learn-html-v2";
const ASSET_CACHE = "uda-public-learn-assets-v2";
const PREFIX = "uda-public-learn-";
const ROUTES = new Set([
  "/learn", "/learn/", "/learn/web-development",
  "/learn/python-programming", "/learn/data-analysis",
]);
const BRAND = new Set(["/brand/uda-240.webp", "/brand/uda-480.webp"]);
const sameOrigin = url => url.origin === self.location.origin && !url.search && !url.hash;
const publicPage = url => sameOrigin(url) && ROUTES.has(url.pathname);
const publicAsset = url => sameOrigin(url) && (
  BRAND.has(url.pathname) ||
  (url.pathname.startsWith("/_next/static/") && url.pathname.endsWith(".css"))
);
const cacheable = response => response && response.status === 200 &&
  !response.redirected && response.type !== "opaque" &&
  response.type !== "opaqueredirect" &&
  !/(?:private|no-store)/i.test(response.headers.get("cache-control") || "");

async function savePublicPage(pathname, response) {
  if (!cacheable(response) ||
      !response.headers.get("content-type")?.includes("text/html")) return;
  // Never cache a protected-login page, even if it uses HTTP 200.
  const markup = await response.clone().text();
  if (!markup.includes('id="main-content"') || !markup.includes("UDA Learn")) return;
  await (await caches.open(CACHE_NAME)).put(pathname, response.clone());
}

async function savePublicAsset(pathname, response) {
  if (!cacheable(response)) return;
  const contentType = response.headers.get("content-type") || "";
  const css = pathname.startsWith("/_next/static/") && pathname.endsWith(".css");
  if (css ? !contentType.includes("text/css") : !contentType.includes("image/webp")) return;
  await (await caches.open(ASSET_CACHE)).put(pathname, response.clone());
}

self.addEventListener("install", event => event.waitUntil(self.skipWaiting()));
self.addEventListener("activate", event => event.waitUntil((async () => {
  const names = await caches.keys();
  await Promise.all(names.filter(name => name.startsWith(PREFIX) &&
    ![CACHE_NAME, ASSET_CACHE].includes(name)).map(name => caches.delete(name)));
  await self.clients.claim();
})()));

// Only exact approved public routes, CSS and two logos can be cached.
// Origin, scheme, path and search parameters are validated for every request.
self.addEventListener("message", event => {
  if (event.data?.type !== "UDA_CACHE_PUBLIC_LEARN") return;
  const pathname = event.data.pathname;
  if (typeof pathname !== "string") return;
  const page = new URL(pathname, self.location.origin);
  if (!publicPage(page)) return;
  event.waitUntil((async () => {
    try {
      const response = await fetch(new Request(page.href, {
        method: "GET", credentials: "same-origin", redirect: "manual",
        cache: "no-store", headers: { Accept: "text/html" },
      }));
      await savePublicPage(page.pathname, response);
    } catch {}
    const assets = Array.isArray(event.data.assets) ? event.data.assets.slice(0, 12) : [];
    await Promise.allSettled(assets.map(async candidate => {
      if (typeof candidate !== "string") return;
      const url = new URL(candidate, self.location.origin);
      if (!publicAsset(url)) return;
      const response = await fetch(new Request(url.href, {
        method: "GET", credentials: "same-origin", redirect: "manual",
        cache: "force-cache",
      }));
      await savePublicAsset(url.pathname, response);
    }));
  })());
});

// Never handle private member routes, auth, APIs, form submissions, RSC,
// Next.js prefetch, arbitrary images, or search-query variants.
self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (publicAsset(url) && ["style", "image"].includes(request.destination)) {
    event.respondWith((async () => {
      const cache = await caches.open(ASSET_CACHE);
      const hit = await cache.match(url.pathname);
      if (hit) return hit;
      const fresh = await fetch(request);
      await savePublicAsset(url.pathname, fresh).catch(() => {});
      return fresh;
    })());
    return;
  }
  if (request.mode !== "navigate" || !publicPage(url)) return;
  event.respondWith((async () => {
    try {
      const response = await fetch(request);
      await savePublicPage(url.pathname, response).catch(() => {});
      return response;
    } catch {
      return await (await caches.open(CACHE_NAME)).match(url.pathname) || Response.error();
    }
  })());
});
