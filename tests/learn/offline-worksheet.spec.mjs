import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

for (const [slug, section] of [
  ["web-development", "What happens when you open a website?"],
  ["python-programming", "What is programming?"],
  ["data-analysis", "What counts as data?"],
]) {
  test(slug + " full-length lesson can be read after disconnecting", async ({ page, context }) => {
    await page.goto("/learn/" + slug + "/guide");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const downloading = page.waitForEvent("download");
    await page.getByRole("link", { name: "Download this complete lesson (.txt) for offline reading" }).click();
    const download = await downloading;
    expect(download.suggestedFilename()).toBe("uda-" + slug + ".txt");
    const path = await download.path();
    await context.setOffline(true);
    const saved = await readFile(path, "utf8");
    for (const expected of [section, "Check your understanding", "How to check your project", "UDA Learn", "Possible answer"]) {
      expect(saved).toContain(expected);
    }
    expect(Buffer.byteLength(saved)).toBeGreaterThan(3000);
  });
}

test("full lesson downloads and answer reveals have touch-sized controls at 320px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  for (const slug of ["web-development", "python-programming", "data-analysis"]) {
    const response = await page.goto("/learn/" + slug + "/guide");
    expect(response?.status()).toBe(200);
    const download = page.getByRole("link", { name: "Download this complete lesson (.txt) for offline reading" });
    const reveal = page.getByText("Show a possible answer", { exact: true }).first();
    for (const target of [download, reveal]) {
      await expect(target).toBeVisible();
      expect(await target.evaluate(node => node.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
});
