import { test, expect } from "@playwright/test";

test("device checkpoints persist only inside this browser and can be undone", async ({ page }) => {
  test.skip(test.info().project.name === "small-screen-no-js", "Local browser storage needs JavaScript");
  await page.goto("/learn/web-development/course");
  await expect(page.getByText("0 of 4 units marked complete on this device.")).toBeVisible();
  const first = page.getByRole("checkbox", { name: /Unit 1/ });
  await first.check();
  await expect(page.getByText("1 of 4 units marked complete on this device.")).toBeVisible();
  await page.goto("/learn/web-development/course/html-content");
  const button = page.getByRole("button", { name: "Mark this unit complete on this device" });
  await button.click();
  await expect(page.getByText("2 of 4 units marked complete on this device.")).toBeVisible();
  await page.reload();
  await expect(page.getByText("2 of 4 units marked complete on this device.")).toBeVisible();
  await page.getByRole("button", { name: "Undo completion on this device" }).click();
  await expect(page.getByText("1 of 4 units marked complete on this device.")).toBeVisible();
  const stored = await page.evaluate(() => localStorage.getItem("uda-learn-device-checkpoints-v1:web-development"));
  expect(JSON.parse(stored)).toEqual(["intro"]);
});

test("course progress is pathway-isolated and never grants verified competency", async ({ page }) => {
  test.skip(test.info().project.name === "small-screen-no-js", "Local browser storage needs JavaScript");
  await page.goto("/learn/python-programming/course");
  await page.getByRole("checkbox", { name: /Unit 1/ }).check();
  await page.goto("/learn/data-analysis/course");
  await expect(page.getByText("0 of 4 units marked complete on this device.")).toBeVisible();
  await expect(page.getByText(/not an account, project assessment, certificate or verified competency/i)).toBeVisible();
  expect(await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith("uda-learn-device-checkpoints-v1:")))).toEqual(["uda-learn-device-checkpoints-v1:python-programming"]);
});

test("corrupt checkpoint data never breaks public course", async ({ page }) => {
  test.skip(test.info().project.name === "small-screen-no-js", "Local browser storage needs JavaScript");
  await page.goto("/learn/web-development/course");
  await page.evaluate(() => localStorage.setItem("uda-learn-device-checkpoints-v1:web-development", "{corrupt"));
  await page.reload();
  await expect(page.getByRole("heading", { name: "Web Development Foundations" })).toBeVisible();
  await expect(page.getByText("This browser cannot save your checkpoints.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Open this unit" })).toHaveCount(3);
});
