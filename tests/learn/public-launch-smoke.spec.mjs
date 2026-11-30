import {test,expect} from "@playwright/test";

const pages=[
  ["/","Uniting Talent."],
  ["/about","Building opportunity through technology."],
  ["/learn","Learn by building."],
  ["/connect","Independent communities."],
  ["/works","Digital services"],
  ["/get-involved","Help shape"],
];

test("public launch pages load without accounts and keep working at 320px",async({page})=>{
 for(const [route,heading] of pages){
  const response=await page.goto(route);
  expect(response?.status(),route).toBe(200);
  await expect(page.locator("main h1")).toContainText(heading,{ignoreCase:true});
  await expect(page.locator('a[href="#main-content"]')).toHaveCount(1);
  await expect(page.locator('nav[aria-label="Main navigation"]')).toBeVisible();
  const overflowing=await page.evaluate(()=>
   document.documentElement.scrollWidth>document.documentElement.clientWidth+1
  );
  expect(overflowing,route+" horizontal overflow").toBe(false);
 }
});

test("public Works describes its limits; no checkout, account signup or client intake",async({page})=>{
 await page.goto("/works");
 await expect(page.getByText(/not yet accepting client projects/i)).toBeVisible();
 await expect(page.getByText(/no client contact details are collected here/i)).toHaveCount(0);
 await expect(page.getByText(/nothing is sent to UDA/i)).toBeVisible();
 await expect(page.locator('input[type="password"],input[type="email"]')).toHaveCount(0);
 await expect(page.getByRole("button",{name:/pay|checkout|submit enquiry|create account/i})).toHaveCount(0);
});

test("free learning content clearly discloses unlaunched private features",async({page})=>{
 const response=await page.goto("/learn");
 expect(response?.status()).toBe(200);
 await expect(page.getByText(/free to read without an account/i)).toBeVisible();
 await expect(page.getByText(/cloud-saved progress, mentor assessment and certificates are not yet available/i)).toBeVisible();
});
