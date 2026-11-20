import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

const courses = [
  ["web-development","Web Development Foundations",
    ["Web Development: Your First Web Page","Unit 2 — Organise a useful HTML page","Unit 3 — Style a page using CSS","Unit 4 — Add your first JavaScript interaction"]],
  ["python-programming","Python Programming Foundations",
    ["Python Programming: From Zero to Your First Loop","Unit 2","Unit 3","Unit 4"]],
  ["data-analysis","Data Analysis Foundations",
    ["Data Analysis: Understand Your First Small Dataset","Unit 2","Unit 3","Unit 4"]],
];
for (const [pathway,name,titles] of courses) {
  test(pathway + " downloads a complete standalone four-unit course", async ({page,context,request})=>{
    await page.goto("/learn/" + pathway + "/course");
    const link=page.getByRole("link",{name:"Download the entire four-unit course (.html) for offline reading"});
    await expect(link).toHaveAttribute("href","/learn/" + pathway + "/course/offline");
    const download=page.waitForEvent("download");
    await link.click();
    const file=await download;
    expect(file.suggestedFilename()).toBe("uda-" + pathway + "-complete-course.html");
    const path=test.info().outputPath(file.suggestedFilename());
    await file.saveAs(path);
    const html=await readFile(path,"utf8");
    expect(html).toMatch(/^<!doctype html>/i);
    expect(html).toContain(name);
    for (const title of titles) expect(html).toContain(title);
    for (let n=1;n<=4;n++) expect(html).toContain('id="unit-' + n + '"');
    expect(html).toContain("Check your understanding");
    expect(html).toContain("How to check your project");
    expect(html).toContain("Show a possible answer");
    expect(html).not.toMatch(/<script\b|<iframe\b|<form\b|<link\b|<img\b/i);
    expect(Buffer.byteLength(html)).toBeGreaterThan(10000);
    const response=await request.get("/learn/"+pathway+"/course/offline");
    expect(response.status()).toBe(200);
    expect(response.headers()["content-disposition"]).toContain("attachment");
    expect(response.headers()["content-security-policy"]).toContain("default-src 'none'");
    expect(response.headers()["x-content-type-options"]).toBe("nosniff");

    await context.setOffline(true);
    const saved=await context.newPage();
    await saved.goto(pathToFileURL(path).href);
    await expect(saved.getByRole("heading",{level:1,name})).toBeVisible();
    await expect(saved.getByRole("navigation",{name:"Course contents"}).getByRole("link")).toHaveCount(4);
    await saved.getByRole("link",{name:/Unit 4/}).click();
    await expect(saved.locator("#unit-4")).toBeVisible();
    const answers=saved.getByText("Show a possible answer",{exact:true});
    expect(await answers.count()).toBeGreaterThan(4);
    await answers.first().focus();
    await saved.keyboard.press("Enter");
    await expect(saved.locator("details").first()).toHaveAttribute("open","");
    expect(await saved.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  });
}
test("offline complete course never serves an unknown pathway",async ({request})=>{
  const response=await request.get("/learn/not-a-course/course/offline");
  expect(response.status()).toBe(404);
});
