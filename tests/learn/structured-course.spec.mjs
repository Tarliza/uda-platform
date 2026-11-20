import { test, expect } from "@playwright/test";

const courses = [
  { slug: "web-development", title: "Web Development Foundations", units: ["html-content", "css-first-styles", "javascript-first-interaction"] },
  { slug: "python-programming", title: "Python Programming Foundations", units: ["strings-and-input", "conditions", "functions"] },
  { slug: "data-analysis", title: "Data Analysis Foundations", units: ["clean-tables", "averages-and-comparisons", "charts-and-reporting"] },
];

for (const course of courses) {
  test(course.slug + " has four meaningful course units", async ({ page }) => {
    await page.goto("/learn/" + course.slug + "/guide");
    await page.getByRole("link", { name: "View the full four-unit beginner course" }).click();
    await expect(page).toHaveURL(new RegExp("/learn/" + course.slug + "/course/?$"));
    await expect(page.getByRole("heading", { name: course.title, exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Open Unit 1" })).toHaveAttribute("href", "/learn/" + course.slug + "/guide");
    await expect(page.getByRole("link", { name: "Open this unit" })).toHaveCount(3);
    for (const unit of course.units) {
      const response = await page.goto("/learn/" + course.slug + "/course/" + unit);
      expect(response?.status()).toBe(200);
      await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
      await expect(page.locator("article section[aria-labelledby]")).toHaveCount(4);
      await expect(page.getByRole("heading", { name: "Worked example" })).toHaveCount(3);
      await expect(page.getByText("Show a possible answer", { exact: true })).toHaveCount(3);
      await expect(page.getByRole("heading", { name: "Check your work" })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
  });
}
test("all course units work at 320px and allow keyboard answer reveal", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  for (const course of courses) {
    await page.goto("/learn/" + course.slug + "/course/" + course.units[0]);
    const reveal = page.getByText("Show a possible answer", { exact: true }).first();
    await reveal.focus();
    await page.keyboard.press("Enter");
    await expect(page.locator("details").first()).toHaveAttribute("open", "");
    await page.keyboard.press("Space");
    await expect(page.locator("details").first()).not.toHaveAttribute("open", "");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
});
