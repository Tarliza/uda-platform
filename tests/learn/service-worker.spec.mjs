import { expect, test } from "@playwright/test";

test("previously visited public Learn lesson remains readable offline", async ({ page, context }) => {
  test.skip(test.info().project.name === "small-screen-no-js",
    "A service worker requires JavaScript for initial registration");
  await page.goto("/learn/web-development");
  await expect(page.getByRole("heading", { name: "Web Development", level: 1 })).toBeVisible();
  await expect.poll(async () => page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready;
    if (new URL(registration.scope).pathname !== "/learn") return false;
    const cache = await caches.open("uda-public-learn-html-v1");
    return Boolean(await cache.match("/learn/web-development"));
  }), { timeout: 30000 }).toBe(true);

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Web Development", level: 1 })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Give a page a readable structure", level: 2 })).toBeVisible();
  await context.setOffline(false);
});

test("Learn worker never caches private routes, account APIs or arbitrary pages", async ({ page }) => {
  test.skip(test.info().project.name === "small-screen-no-js",
    "A service worker requires JavaScript");
  await page.goto("/learn");
  await expect.poll(async () => page.evaluate(async () => {
    const cache = await caches.open("uda-public-learn-html-v1");
    return Boolean(await cache.match("/learn"));
  }), { timeout: 30000 }).toBe(true);

  const state = await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready;
    const cache = await caches.open("uda-public-learn-html-v1");
    const keys = await cache.keys();
    return { scope: new URL(registration.scope).pathname,
      paths: keys.map(request => new URL(request.url).pathname) };
  });
  expect(state.scope).toBe("/learn");
  expect(state.paths.length).toBeGreaterThan(0);
  const approved = new Set(["/learn", "/learn/", "/learn/web-development",
    "/learn/python-programming", "/learn/data-analysis"]);
  for (const path of state.paths) expect(approved.has(path)).toBe(true);
  expect(state.paths.some(path => /member|auth|sign-in|api|worksheet/.test(path))).toBe(false);
});
