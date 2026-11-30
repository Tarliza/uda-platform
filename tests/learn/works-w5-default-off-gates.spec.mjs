import {test,expect} from "@playwright/test";

test("W5 finance review is not available to anonymous visitors",async ({request,page})=>{
 const response=await request.get("/works/staff/finance");
 expect(response.status()).toBe(404);
 const browser=await page.goto("/works/staff/finance");
 expect(browser?.status()).toBe(404);
 await expect(page.getByRole("heading",{name:"Unissued billing review"})).toHaveCount(0);
});

test("W5 support and handover review remain private until release",async ({request,page})=>{
 const response=await request.get("/works/staff/aftercare");
 expect(response.status()).toBe(404);
 const browser=await page.goto("/works/staff/aftercare");
 expect(browser?.status()).toBe(404);
 await expect(page.getByRole("heading",{name:"Support and handover review"})).toHaveCount(0);
});

test("Public Works page cannot collect payments or accept service orders",async ({page})=>{
 await page.goto("/works");
 await expect(page.getByText("UDA Works is not yet accepting client projects.",{exact:false})).toBeVisible();
 await expect(page.locator('form[action*="payment"],form[action*="invoice"]')).toHaveCount(0);
});
