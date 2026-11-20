import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

for (const [slug, title, sample] of [
  ["web-development", "Web Development: Your First Web Page", "&lt;p&gt;Hello, I am learning HTML.&lt;/p&gt;"],
  ["python-programming", "Python Programming: From Zero to Your First Loop", "total += count"],
  ["data-analysis", "Data Analysis: Understand Your First Small Dataset", "Highest = 5"],
]) {
  test(slug + " full beginner lesson saves as standalone HTML", async ({ page, context }) => {
    await page.goto("/learn/" + slug + "/guide");
    const downloading = page.waitForEvent("download");
    await page.getByRole("link", { name: "Download the complete offline lesson (.html)" }).click();
    const file = await downloading;
    expect(file.suggestedFilename()).toBe("uda-" + slug + "-offline.html");
    // Playwright download.path() uses a temporary UUID without .html; saveAs
    // preserves the real extension so Chromium renders the local document.
    const localFile = test.info().outputPath(file.suggestedFilename());
    await file.saveAs(localFile);
    const saved = await readFile(localFile, "utf8");

    expect(saved).toMatch(/^<!doctype html>/i);
    expect(saved).toContain('<meta name="viewport"');
    expect(saved).toContain(title);
    expect(saved).toContain("What you will learn");
    expect(saved).toContain("Before you start");
    expect(saved).toContain("Check your understanding");
    expect(saved).toContain("How to check your project");
    expect(saved).toContain(sample);
    expect(saved).toContain("no answers, progress or personal information");
    expect(saved).not.toMatch(/<script\b|<iframe\b|<form\b|<link\b|<img\b/i);
    expect(Buffer.byteLength(saved)).toBeGreaterThan(3000);

    // Open the actual saved file URL with networking disabled. This is
    // stronger than injecting HTML via setContent, although not an Android test.
    await context.setOffline(true);
    const filePage = await context.newPage();
    await filePage.goto(pathToFileURL(await file.path()).href);
    await expect(filePage).toHaveURL(/^file:\/\//);
    await expect(filePage.getByRole("heading", { level: 2 })).toHaveCount(9);
    await expect(filePage.getByRole("heading", { level: 1, name: title })).toBeVisible();
    await expect(filePage.getByRole("heading", { name: "Question 3" })).toBeVisible();
    await expect(filePage.getByRole("heading", { name: /Project:/ })).toBeVisible();
    const answer = filePage.getByText("Show a possible answer", { exact: true }).first();
    await answer.focus();
    await filePage.keyboard.press("Enter");
    await expect(filePage.locator("details").first()).toHaveAttribute("open", "");
    await filePage.keyboard.press("Space");
    await expect(filePage.locator("details").first()).not.toHaveAttribute("open", "");
    expect(await filePage.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}

test("offline HTML route uses safe download and no executable scripts", async ({ request }) => {
  const response = await request.get("/learn/python-programming/offline");
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toContain("text/html");
  expect(response.headers()["content-disposition"]).toContain("attachment;");
  expect(response.headers()["content-security-policy"]).toContain("default-src 'none'");
  expect(response.headers()["x-content-type-options"]).toBe("nosniff");
});
