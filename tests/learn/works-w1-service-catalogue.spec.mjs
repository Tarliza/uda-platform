import {test,expect} from "@playwright/test";

test("W1 service catalogue distinguishes proposed from available services",async ({page})=>{
  const response=await page.goto("/works");
  expect(response?.status()).toBe(200);
  await expect(page.getByRole("heading",{name:"Digital services under consideration"})).toBeVisible();
  for(const name of ["Business information websites","Portfolios and organisation websites","Website improvements and maintenance","Online stores, bookings and custom applications"]){
    await expect(page.getByRole("heading",{name,exact:true})).toBeVisible();
  }
  await expect(page.getByText("UDA Works is not yet accepting client projects.",{exact:false})).toBeVisible();
  await expect(page.getByText("Discovery only — not offered yet")).toBeVisible();
  await expect(page.getByRole("heading",{name:"How a future project would work"})).toBeVisible();
  await expect(page.getByRole("heading",{name:"What to prepare before requesting a website"})).toBeVisible();
  await expect(page.getByRole("heading",{name:"Website discovery worksheet"})).toBeVisible();
});
test("W1 remains mobile accessible and never exposes an unapproved intake endpoint",async ({page})=>{
  await page.setViewportSize({width:320,height:640});
  const writes=[];
  page.on("request",req=>{if(["POST","PUT","PATCH","DELETE"].includes(req.method()))writes.push(req.url());});
  await page.goto("/works");
  const metrics=await page.evaluate(()=>({
    documentWidth:document.documentElement.scrollWidth,
    viewportWidth:innerWidth,
  }));
  expect(metrics.documentWidth).toBeLessThanOrEqual(metrics.viewportWidth);
  await expect(page.locator('form[action]')).toHaveCount(0);
  await expect(page.getByText("No client contact details are collected here.",{exact:false})).toBeVisible();
  expect(writes).toEqual([]);
});
