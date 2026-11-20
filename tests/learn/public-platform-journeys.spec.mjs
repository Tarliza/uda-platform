import { test, expect } from "@playwright/test";

const pages = [
  ["/", "Uniting Talent.", "Start learning for free"],
  ["/connect", "Independent communities. Shared opportunities.", "UDA Learn beginner courses"],
  ["/get-involved", "Help shape a more accessible technology community.", "free four-unit learning pathway"],
  ["/works", "Digital services with professional accountability.", "Prepare your project idea"],
];

for (const [path, heading, action] of pages) {
  test("public destination " + path + " is complete and works without JS", async ({page}) => {
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", {level:1})).toContainText(heading);
    if (path === "/works") {
      await expect(page.getByRole("heading", {name:action})).toBeVisible();
      await expect(page.getByText("UDA Works is not yet accepting client projects.", {exact:false})).toBeVisible();
    } else {
      await expect(page.getByRole("link", {name:new RegExp(action)})).toBeVisible();
    }
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  });
}

test("visitor can move between all UDA public pillars and courses", async ({page}) => {
  await page.goto("/");
  await page.getByRole("link", {name:"Start learning for free"}).click();
  await expect(page).toHaveURL(/\/learn\/?$/);
  await page.getByRole("link", {name:"UDA Connect",exact:true}).click();
  await expect(page).toHaveURL(/\/connect\/?$/);
  await expect(page.getByText("private adult-to-minor", {exact:false})).toBeVisible();
  await page.getByRole("link", {name:"how learners, mentors and communities may eventually take part"}).click();
  await expect(page).toHaveURL(/\/get-involved\/?$/);
  await page.getByRole("link", {name:"prepare a project brief",exact:true}).click();
  await expect(page).toHaveURL(/\/works\/?$/);
});

test("public community and involvement pages do not claim live member registration",async ({page})=>{
  await page.goto("/connect");
  await expect(page.getByText("Community registration, discussion forums, mentor access, events and club affiliation are not yet operating.",{exact:false})).toBeVisible();
  await page.goto("/get-involved");
  await expect(page.getByText("Membership registration, formal mentoring applications, affiliations and business project intake will open only", {exact:false})).toBeVisible();
});
