import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

for (const slug of ["web-development", "python-programming", "data-analysis"]) {
  test(slug + " worksheet can be read after disconnecting", async ({ page, context }) => {
    await page.goto("/learn/" + slug);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const challenge = await page.getByRole("heading", { name: "Try it yourself" }).locator("+ p").innerText();
    const summary = page.locator("summary", { hasText: "Check your answer" });
    await summary.focus();
    await page.keyboard.press("Enter");
    const solution = await page.locator("details[open] p").innerText();

    const downloading = page.waitForEvent("download");
    await page.getByRole("link", { name: /Download .* worksheet/ }).click();
    const download = await downloading;
    expect(download.suggestedFilename()).toBe("uda-" + slug + ".txt");
    const path = await download.path();
    await context.setOffline(true);
    const saved = await readFile(path, "utf8");
    for (const expected of [challenge, solution, "Check your work", "UDA Learn"]) {
      expect(saved).toContain(expected);
    }
    expect(Buffer.byteLength(saved)).toBeLessThan(4096);
  });
}
