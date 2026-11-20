import { test, expect } from "@playwright/test";

test("skip navigation works on UDA Learn", async ({ page }) => {
  const response = await page.goto("/learn");
  expect(response.status()).toBe(200);
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to main content" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

for (const slug of ["web-development", "python-programming", "data-analysis"]) {
  test(slug + " opens the full beginner lesson and answers work by keyboard", async ({ page }) => {
    await page.goto("/learn/" + slug + "/guide");
    const disclosure = page.getByText("Show a possible answer", { exact: true }).first();
    await disclosure.focus();
    await page.keyboard.press("Enter");
    await expect(page.locator("details").first()).toHaveAttribute("open", "");
    await page.keyboard.press("Space");
    await expect(page.locator("details").first()).not.toHaveAttribute("open", "");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}
