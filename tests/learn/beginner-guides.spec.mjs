import { test, expect } from "@playwright/test";

const lessons = [
  ["web-development", "Web Development: Your First Web Page", "Make a complete first page"],
  ["python-programming", "Python Programming: From Zero to Your First Loop", "Build a running total"],
  ["data-analysis", "Data Analysis: Understand Your First Small Dataset", "Find a total and a difference"],
];

for (const [slug, title, concept] of lessons) {
  test(`beginner lesson for ${slug} is complete, navigable and readable`, async ({ page }) => {
    await page.goto("/learn");
    const card = page.locator("article.card").filter({ hasText: title });
    await card.getByRole("link", { name: "Start the full beginner lesson" }).click();
    await expect(page).toHaveURL(new RegExp(`/learn/${slug}/guide/?$`));
    await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Before you start" })).toBeVisible();
    await expect(page.getByRole("heading", { name: new RegExp(concept) })).toBeVisible();
    await expect(page.locator("article section[aria-labelledby]")).toHaveCount(7);
    await expect(page.getByRole("heading", { name: "Check your understanding" })).toBeVisible();
    await expect(page.getByRole("heading", { name: /Project:/ })).toBeVisible();
    const firstAnswer = page.getByText("Show a possible answer", { exact: true }).first();
    await firstAnswer.focus();
    await page.keyboard.press("Enter");
    await expect(page.locator("details").first()).toHaveAttribute("open", "");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}
test("full beginner lessons contain examples, questions and the complete offline worksheet", async ({ page }) => {
  for (const [slug] of lessons) {
    await page.goto(`/learn/${slug}/guide`);
    expect(await page.locator("pre code").count()).toBeGreaterThanOrEqual(2);
    await expect(page.getByRole("heading", { name: "Question 3" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Download this complete lesson (.txt) for offline reading" })).toHaveAttribute("href", `/learn/${slug}/worksheet`);
  }
});
test("old pathway URL forwards to the full lesson without showing legacy short exercises", async ({ page }) => {
  for (const [slug, title] of lessons) {
    await page.goto("/learn/" + slug);
    await expect(page).toHaveURL(new RegExp(`/learn/${slug}/guide/?$`));
    await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
  }
});
