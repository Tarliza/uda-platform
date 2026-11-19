import { expect, test } from "@playwright/test";

test("public lesson and styles remain readable offline after a visit", async ({ page, context }) => {
  test.skip(test.info().project.name === "small-screen-no-js",
    "Initial service-worker registration requires JavaScript");
  await page.goto("/learn/web-development");
  await expect(page.getByRole("heading", { name: "Web Development", level: 1 })).toBeVisible();
  await expect.poll(async () => page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready;
    if (new URL(registration.scope).pathname !== "/learn") return false;
    const html = await caches.open("uda-public-learn-html-v2");
    const css = await caches.open("uda-public-learn-assets-v2");
    const assets = [...document.querySelectorAll('link[rel="stylesheet"][href]')]
      .map(link => link.getAttribute("href")).filter(Boolean)
      .filter(href => new URL(href, location.origin).pathname.startsWith("/_next/static/"));
    if (assets.length === 0 || !(await html.match("/learn/web-development"))) return false;
    return (await Promise.all(assets.map(href =>
      css.match(new URL(href, location.origin).pathname)))).every(Boolean);
  }), { timeout: 30000 }).toBe(true);

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Web Development", level: 1 })).toBeVisible();
  await expect(page.getByRole("heading", {
    name: "Give a page a readable structure", level: 2,
  })).toBeVisible();
  expect(await page.evaluate(() => getComputedStyle(document.body).fontFamily)).toContain("Arial");
  await context.setOffline(false);
});

test("cached keys and worker scope exclude every private route and API", async ({ page }) => {
  test.skip(test.info().project.name === "small-screen-no-js",
    "Initial service-worker registration requires JavaScript");
  await page.goto("/learn");
  await expect.poll(async () => page.evaluate(async () =>
    Boolean(await (await caches.open("uda-public-learn-html-v2")).match("/learn"))
  ), { timeout: 30000 }).toBe(true);

  const state = await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready;
    const pages = await (await caches.open("uda-public-learn-html-v2")).keys();
    const assets = await (await caches.open("uda-public-learn-assets-v2")).keys();
    return { scope: new URL(registration.scope).pathname,
      pages: pages.map(request => new URL(request.url).pathname),
      assets: assets.map(request => new URL(request.url).pathname) };
  });
  expect(state.scope).toBe("/learn");
  expect(state.pages.length).toBeGreaterThan(0);
  const approved = new Set(["/learn", "/learn/", "/learn/web-development",
    "/learn/python-programming", "/learn/data-analysis"]);
  for (const path of state.pages) expect(approved.has(path)).toBe(true);
  for (const path of state.assets) {
    expect(path.startsWith("/_next/static/") && path.endsWith(".css") ||
      ["/brand/uda-240.webp", "/brand/uda-480.webp"].includes(path)).toBe(true);
  }
});
