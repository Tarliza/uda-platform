import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";

test("UDA Works is transparent that it is not accepting projects", async ({ page }) => {
  const response = await page.goto("/works");
  expect(response?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1, name: "Digital services with professional accountability." })).toBeVisible();
  await expect(page.getByText("UDA Works is not yet accepting client projects.", { exact: false })).toBeVisible();
  await expect(page.getByText("Nothing is sent to UDA.", { exact: false })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("local project brief cannot be downloaded without meaningful details", async ({ page }) => {
  test.skip(test.info().project.name === "small-screen-no-js", "Download builder requires browser JavaScript");
  await page.goto("/works");
  await page.getByRole("button", { name: "Download my project brief (.txt)" }).click();
  await expect(page.locator('section[aria-labelledby="works-brief-heading"] [role="alert"]')).toContainText("at least 20 characters");
  await expect(page.getByLabel("What problem would this project solve? (20–1500 characters)")).toHaveAttribute("aria-invalid", "true");
});

test("brief is downloaded locally without any API submission or identifying fields", async ({ page }) => {
  test.skip(test.info().project.name === "small-screen-no-js", "Download builder requires browser JavaScript");
  await page.goto("/works");
  await page.getByLabel("What problem would this project solve? (20–1500 characters)")
    .fill("A fictional coding club needs a website to publish its workshop schedule.");
  await page.getByLabel("What would a successful result look like? (10–1500 characters)")
    .fill("A mobile-readable page listing upcoming workshops and public venue directions.");
  await page.getByLabel("Preferred timeframe (optional)").fill("Flexible");
  const requests = [];
  page.on("request", request => {
    if (["POST", "PUT", "PATCH", "DELETE"].includes(request.method())) requests.push(request.url());
  });
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download my project brief (.txt)" }).click();
  const result = await downloading;
  expect(result.suggestedFilename()).toBe("uda-works-project-brief.txt");
  const content = await readFile(await result.path(), "utf8");
  expect(content).toContain("A fictional coding club needs a website");
  expect(content).toContain("Prepared locally in my browser.");
  expect(content).toContain("NOT a submitted enquiry");
  expect(requests).toEqual([]);
  await expect(page.locator('section[aria-labelledby="works-brief-heading"] [role="alert"]')).toHaveCount(0);
});

test("brief builder inputs and buttons fit narrow mobile screens", async ({ page }) => {
  test.skip(test.info().project.name === "small-screen-no-js", "Interactive controls require browser JavaScript");
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/works");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(await page.getByRole("button", { name: "Download my project brief (.txt)" }).evaluate(el => el.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44);
});
