import { test, expect } from "@playwright/test";

test("robots.txt discourages crawling account routes and points to sitemap", async ({ request }) => {
  const res = await request.get("/robots.txt");
  expect(res.status()).toBe(200);
  const body = await res.text();
  expect(body).toContain("Disallow: /member");
  expect(body).toContain("Disallow: /sign-in");
  expect(body).toMatch(/Sitemap: https:\/\/.+\/sitemap\.xml/);
  expect(body).not.toContain("localhost");
});

test("sitemap lists public pages and never account routes", async ({ request }) => {
  const res = await request.get("/sitemap.xml");
  expect(res.status()).toBe(200);
  const body = await res.text();
  for (const path of ["/about", "/learn", "/connect", "/works", "/get-involved", "/privacy"]) {
    expect(body, path).toContain(path + "</loc>");
  }
  expect(body).not.toContain("/member");
  expect(body).not.toContain("/sign-in");
  expect(body).not.toContain("localhost");
  expect(body).not.toContain("/auth/");
});

test("unknown URLs return a helpful 404 page", async ({ page }) => {
  const res = await page.goto("/this-page-does-not-exist");
  expect(res?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("could not find");
  await expect(page.getByRole("link", { name: "UDA Learn (free courses)" })).toBeVisible();
});

test("privacy page explains public scope and has no forms", async ({ page }) => {
  const res = await page.goto("/privacy");
  expect(res?.status()).toBe(200);
  await expect(page.locator("main h1")).toContainText("privacy", { ignoreCase: true });
  await expect(page.getByText(/does not offer registration, client intake or applications/i)).toBeVisible();
  await expect(page.locator("form")).toHaveCount(0);
  await expect(page.locator('footer a[href="/privacy"]')).toHaveCount(1);
});

test("transport and isolation headers are set", async ({ request }) => {
  const h = (await request.get("/")).headers();
  expect(h["strict-transport-security"]).toContain("max-age=");
  expect(h["cross-origin-opener-policy"]).toBe("same-origin");
});

test("social metadata is present on the home page", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator('meta[property="og:title"]')).toHaveCount(1);
  await expect(page.locator('meta[property="og:image"]')).toHaveCount(1);
});
