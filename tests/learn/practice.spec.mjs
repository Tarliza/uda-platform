import { test, expect } from "@playwright/test";

test("skip navigation and read the complete practice page", async ({ page }) => {
  const response = await page.goto("/learn");
  expect(response.status()).toBe(200);
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to main content" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

const exercises = [
  ["Organise a web page", "web", "Check the heading structure", "Bus routes"],
  ["Trace a Python loop", "python", "Check the running total", "2, 7 and 10"],
  ["Compare project counts", "data", "Check your reasoning", "10 projects"],
];

for (const [link, id, summary, solution] of exercises) {
  test(link + " works by keyboard and direct link", async ({ page }) => {
    await page.goto("/learn");
    const entry = page.getByRole("navigation", { name: "Practice exercises" }).getByRole("link", { name: link });
    await entry.focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(new RegExp("#" + id + "$"));
    await expect(page.locator("#" + id)).toBeFocused();
    await page.keyboard.press("Tab");
    const disclosure = page.locator("summary").filter({ hasText: summary });
    await expect(disclosure).toBeFocused();
    const answer = page.locator("details").filter({ has: disclosure }).locator("p");
    await expect(answer).toBeHidden();
    await page.keyboard.press("Enter");
    await expect(answer).toContainText(solution);
    await expect(answer).toBeVisible();
    await page.keyboard.press("Space");
    await expect(answer).toBeHidden();
    await page.reload();
    await expect(page.locator("#" + id)).toBeInViewport();
  });
}
