import { test, expect } from "@playwright/test";

const publicRoutes = [
  { path: "/", label: "Home" },
  { path: "/about", label: "About UDA" },
  { path: "/learn", label: "UDA Learn" },
  { path: "/connect", label: "UDA Connect" },
  { path: "/works", label: "UDA Works" },
  { path: "/get-involved", label: "Get Involved" },
];

for (const { path } of publicRoutes) {
  test(`public release basics on ${path}`, async ({ page }) => {
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.locator("main#main-content")).toHaveCount(1);
    await expect(page.locator("main h1")).toHaveCount(1);
    expect((await page.title()).trim().length).toBeGreaterThan(0);
    const description = await page.locator('meta[name="description"]').getAttribute("content");
    expect(description?.trim().length ?? 0).toBeGreaterThanOrEqual(20);
    await expect(page.getByRole("navigation", { name: "Main navigation" })).toBeVisible();
    await expect(page.locator("footer")).toContainText("in development");
    const width = await page.evaluate(() => ({
      document: document.documentElement.scrollWidth,
      viewport: window.innerWidth,
    }));
    expect(width.document, `horizontal overflow on ${path}`).toBeLessThanOrEqual(width.viewport);
  });
}

test("all six public navigation links resolve to working public pages", async ({ page }) => {
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Main navigation" });
  for (const { path, label } of publicRoutes) {
    const link = nav.getByRole("link", { name: label, exact: true });
    await expect(link).toHaveAttribute("href", path);
    const result = await page.request.get(path);
    expect(result.status(), `navigation target ${path}`).toBe(200);
  }
});

test("keyboard users can skip navigation to main content", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to main content" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#main-content")).toBeFocused();
});

test("320px and 375px home navigation stays within viewport", async ({ page }) => {
  for (const width of [320, 375]) {
    await page.setViewportSize({ width, height: 720 });
    await page.goto("/");
    const metrics = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth);
  }
});
