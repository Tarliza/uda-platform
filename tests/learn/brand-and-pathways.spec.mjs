import { expect, test } from "@playwright/test";

test("the six public pages share the official responsive brand and readable navigation", async ({ page }) => {
  for (const path of ["/", "/about", "/learn", "/connect", "/works", "/get-involved"]) {
    expect((await page.goto(path)).status()).toBe(200);
    for (const landmark of ["banner", "contentinfo"]) {
      const home = page.getByRole(landmark).getByRole("link", { name: "Unified Digital Alliance home" });
      await expect(home).toHaveAttribute("href", "/");
      const logo = home.locator("img");
      await logo.scrollIntoViewIfNeeded();
      await expect.poll(() => logo.evaluate(image =>
        image.complete && image.naturalWidth > 0 && /\/brand\/uda-(240|480)\.webp$/.test(image.currentSrc)
      )).toBe(true);
    }
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior)).toBe("auto");
  }
});

for (const [title, exercise, slug] of [
  ["Web Development", "web", "web-development"],
  ["Python Programming", "python", "python-programming"],
  ["Data Analysis", "data", "data-analysis"],
]) {
  test(title + " lesson, exercise and project round trip", async ({ page }) => {
    await page.goto("/learn");
    await page.getByRole("link", { name: title + " lesson and project" }).click();
    await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
    await page.getByRole("link", { name: "Try the practice exercise" }).click();
    await expect(page).toHaveURL(new RegExp("/learn#" + exercise + "$"));
    await page.getByRole("link", { name: "Continue to the " + title + " project" }).click();
    await expect(page).toHaveURL(new RegExp("/learn/" + slug + "#project$"));
    await expect(page.locator("#project")).toBeInViewport();
    await expect(page.getByRole("heading", { name: "Check your work" })).toBeVisible();
    await page.getByRole("link", { name: "Explore another pathway" }).click();
    await expect(page).toHaveURL(/\/learn$/);
  });
}

test("favicon and manifest resolve to the supplied square artwork in the declared sizes", async ({ page, request }) => {
  await page.goto("/");
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute("href", "/brand/uda-icon-32.png");
  const manifest = await request.get("/manifest.webmanifest");
  expect(manifest.ok()).toBe(true);
  const { icons } = await manifest.json();
  expect(icons.map(icon => icon.sizes)).toEqual(["192x192", "512x512"]);
  for (const size of [32, 192, 512]) {
    const url = "/brand/uda-icon-" + size + ".png";
    if (size !== 32) expect(icons).toContainEqual({ src: url, sizes: size + "x" + size, type: "image/png", purpose: "any" });
    const image = await request.get(url);
    expect(image.headers()["content-type"]).toContain("image/png");
    const bytes = await image.body();
    expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([size, size]);
  }
});
