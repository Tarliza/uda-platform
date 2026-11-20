import { test, expect } from "@playwright/test";

const route="/demo/learning-workspace";
test("demonstration clearly discloses no real accounts or persisted progress",async({page})=>{
  const response=await page.goto(route);
  expect(response?.status()).toBe(200);
  await expect(page.getByRole("heading",{name:"Try the complete learning journey"})).toBeVisible();
  await expect(page.getByText("fictional demonstration",{exact:false})).toBeVisible();
  await expect(page.getByText("Nothing is uploaded or shared.",{exact:false})).toBeVisible();
  await expect(page.getByRole("link",{name:"open this UDA Learn pathway"})).toHaveAttribute("href","/learn/web-development/course");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content",/noindex/);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test("synthetic learner submits, mentor requests changes, resubmission is accepted and reset works",async({page})=>{
  test.skip(test.info().project.name==="small-screen-no-js","Interactive demo requires JavaScript");
  await page.goto(route);
  const project=page.locator('section[aria-labelledby="selected-project-heading"]');
  const status=project.getByRole("status");
  await expect(status).toHaveText("Not started");
  await page.getByRole("button",{name:"Start practice project"}).click();
  await expect(status).toHaveText("In progress");
  const evidence=page.getByLabel("Describe the page you built and what you tested.");
  await evidence.fill("I created an HTML page for a fictional club and tested headings, lists and links.");
  await page.getByRole("button",{name:"Submit practice project for fictional review"}).click();
  await expect(status).toHaveText("Submitted for review");
  await page.getByRole("button",{name:"Mentor review view (fictional)"}).click();
  await page.getByRole("button",{name:"Begin fictional review"}).click();
  await expect(status).toHaveText("Under mentor review");
  await page.getByLabel("Practice feedback (at least 10 characters)").fill("Please improve the descriptive link labels.");
  await page.getByRole("button",{name:"Request changes"}).click();
  await expect(status).toHaveText("Changes requested");
  await page.getByRole("button",{name:"Learner view"}).click();
  await expect(project.getByText("Please improve the descriptive link labels.")).toBeVisible();
  await page.getByLabel("Describe the page you built and what you tested.").fill("I fixed the descriptive links and checked keyboard navigation on my fictional page.");
  await page.getByRole("button",{name:"Submit practice project for fictional review"}).click();
  await page.getByRole("button",{name:"Mentor review view (fictional)"}).click();
  await page.getByRole("button",{name:"Begin fictional review"}).click();
  await page.getByLabel("Practice feedback (at least 10 characters)").fill("This demonstrates the expected introductory project skills.");
  await page.getByRole("button",{name:"Accept practice project"}).click();
  await expect(status).toHaveText("Project accepted (simulation)");
  await page.getByRole("button",{name:"Learner view"}).click();
  await expect(project.getByText("not an award of competency",{exact:false})).toBeVisible();
  await page.getByText("View fictional activity history").click();
  await expect(project.locator("details li")).toHaveCount(7);
  await page.reload();
  await expect(status).toHaveText("Project accepted (simulation)");
  await page.getByRole("button",{name:"Reset all practice projects"}).click();
  await expect(status).toHaveText("Not started");
});

test("pathway selection isolates fictional project state and no network mutations occur",async({page})=>{
  test.skip(test.info().project.name==="small-screen-no-js","Interactive demo requires JavaScript");
  await page.goto(route);
  const mutations=[];
  page.on("request",r=>{if(["POST","PUT","PATCH","DELETE"].includes(r.method()))mutations.push(r.url());});
  await page.getByRole("button",{name:"Start practice project"}).click();
  await page.getByRole("radio",{name:"Build a Python project counter"}).check();
  await expect(page.locator('section[aria-labelledby="selected-project-heading"]').getByRole("status")).toHaveText("Not started");
  await page.getByRole("radio",{name:"Build your first community web page"}).check();
  await expect(page.locator('section[aria-labelledby="selected-project-heading"]').getByRole("status")).toHaveText("In progress");
  expect(mutations).toEqual([]);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
