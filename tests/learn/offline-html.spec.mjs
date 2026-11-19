import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

for (const [slug, title] of [
  ["web-development", "Web Development"],
  ["python-programming", "Python Programming"],
  ["data-analysis", "Data Analysis"],
]) {
  test(slug + " offline HTML contains complete safe, accessible teaching material", async ({ page, context }) => {
    const response = await page.goto("/learn/" + slug);
    expect(response?.status()).toBe(200);
    const downloading = page.waitForEvent("download");
    await page.getByRole("link", { name: "Download the complete " + title + " offline lesson (.html)" }).click();
    const file = await downloading;
    expect(file.suggestedFilename()).toBe("uda-" + slug + "-offline.html");
    const saved = await readFile(await file.path(), "utf8");

    expect(saved).toMatch(/^<!doctype html>/);
    expect(saved).toContain('<meta name="viewport"');
    expect(saved).toContain("<details>");
    expect(saved).toContain("Check your work");
    expect(saved).toContain("no answers, progress or personal information");
    expect(saved).not.toMatch(/<script|<iframe|<form|<link|<img/i);
    expect(Buffer.byteLength(saved)).toBeLessThan(8192);
    if (slug === "web-development") {
      expect(saved).toContain("&lt;h1&gt;Club day&lt;/h1&gt;");
      expect(saved).not.toContain("<h1>Club day</h1>");
    }

    await context.setOffline(true);
    await page.setContent(saved);
    await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Try it yourself" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Check your work" })).toBeVisible();
    const summary = page.getByText("Check your answer", { exact: true });
    await summary.focus();
    await page.keyboard.press("Enter");
    await expect(page.locator("details")).toHaveAttribute("open", "");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}

test("offline lesson endpoint serves downloadable HTML with no executable scripts", async ({ request }) => {
  const response = await request.get("/learn/python-programming/offline");
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toContain("text/html");
  expect(response.headers()["content-disposition"]).toContain("attachment;");
  expect(response.headers()["content-security-policy"]).toContain("default-src 'none'");
  expect(response.headers()["x-content-type-options"]).toBe("nosniff");
});
