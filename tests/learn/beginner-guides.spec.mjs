import { test, expect } from "@playwright/test";

const lessons = [
  ["web-development", "Web Development: Your First Web Page", "Make a complete first page"],
  ["python-programming", "Python Programming: From Zero to Your First Loop", "Build a running total"],
  ["data-analysis", "Data Analysis: Understand Your First Small Dataset", "Find a total and a difference"],
];

for (const [slug, title, concept] of lessons) {
  test(`beginner lesson for ${slug} is complete, navigable and readable`, async ({ page }) => {
    const response = await page.goto(`/learn/${slug}`);
    expect(response?.status()).toBe(200);
    await page.getByRole("link", { name: /Start with the full beginner lesson/i }).click();
    await expect(page).toHaveURL(new RegExp(`/learn/${slug}/guide/?$`));
    await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Before you start" })).toBeVisible();
    await expect(page.getByRole("heading", { name: new RegExp(concept) })).toBeVisible();
    await expect(page.locator("article section[aria-labelledby]")).toHaveCount(7);
    await expect(page.getByRole("heading", { name: "Check your understanding" })).toBeVisible();
    await expect(page.getByRole("heading", { name: /Project:/ })).toBeVisible();
    await expect(page.getByText("These lessons are free practice material.", { exact: false })).toBeVisible();
    const firstAnswer = page.getByText("Show a possible answer", { exact: true }).first();
    await firstAnswer.focus();
    await page.keyboard.press("Enter");
    await expect(page.locator("details").first()).toHaveAttribute("open", "");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}

test("all lessons have several worked examples and short questions", async ({ page }) => {
  for (const [slug] of lessons) {
    await page.goto(`/learn/${slug}/guide`);
    expect(await page.locator("pre code").count()).toBeGreaterThanOrEqual(2);
    await expect(page.getByRole("heading", { name: "Question 3" })).toBeVisible();
    await expect(page.getByRole("link", { name: /short practice and worksheet/i })).toHaveAttribute("href", `/learn/${slug}`);
  }
});
