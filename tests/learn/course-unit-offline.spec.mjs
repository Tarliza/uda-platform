import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

const pathways = [
  ["web-development", ["html-content","css-first-styles","javascript-first-interaction"]],
  ["python-programming", ["strings-and-input","conditions","functions"]],
  ["data-analysis", ["clean-tables","averages-and-comparisons","charts-and-reporting"]],
];

for (const [pathway, slugs] of pathways) {
  for (const unit of slugs) {
    test(pathway + "/" + unit + " saves the full standalone course unit", async ({ page, context }) => {
      await page.goto("/learn/" + pathway + "/course/" + unit);
      const title = await page.getByRole("heading", { level: 1 }).innerText();
      const download = page.waitForEvent("download");
      await page.getByRole("link", { name: "Download this complete unit (.html) for offline reading" }).click();
      const file = await download;
      expect(file.suggestedFilename()).toBe("uda-" + pathway + "-" + unit + "-offline.html");
      const savedPath = test.info().outputPath(file.suggestedFilename());
      await file.saveAs(savedPath);
      const text = await readFile(savedPath, "utf8");
      expect(text).toMatch(/^<!doctype html>/i);
      expect(text).toContain("Worked example");
      expect(text).toContain("How to check your project");
      expect(text).toContain("Show a possible answer");
      expect(text).toContain(title);
      expect(text).not.toMatch(/<script\b|<iframe\b|<form\b|<link\b|<img\b/i);
      expect(Buffer.byteLength(text)).toBeGreaterThan(1000);

      await context.setOffline(true);
      const offlinePage = await context.newPage();
      await offlinePage.goto(pathToFileURL(savedPath).href);
      await expect(offlinePage.getByRole("heading", { level: 1, name: title })).toBeVisible();
      await expect(offlinePage.getByRole("heading", { name: "Worked example" })).toHaveCount(3);
      const toggle = offlinePage.getByText("Show a possible answer", { exact: true }).first();
      await toggle.focus();
      await offlinePage.keyboard.press("Enter");
      await expect(offlinePage.locator("details").first()).toHaveAttribute("open", "");
      expect(await offlinePage.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    });
  }
}
test("course offline export uses strict content download headers", async ({ request }) => {
  const r=await request.get("/learn/data-analysis/course/charts-and-reporting/offline");
  expect(r.status()).toBe(200);
  expect(r.headers()["content-type"]).toContain("text/html");
  expect(r.headers()["content-disposition"]).toContain("attachment");
  expect(r.headers()["content-security-policy"]).toContain("default-src 'none'");
  expect(r.headers()["x-content-type-options"]).toBe("nosniff");
});
