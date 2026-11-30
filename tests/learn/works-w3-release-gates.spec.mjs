import {test,expect} from "@playwright/test";

test("W3 proposals are not exposed to unauthenticated visitors",async ({request,page})=>{
 const response=await request.get("/works/staff/proposals");
 expect(response.status()).toBe(404);
 const browser=await page.goto("/works/staff/proposals");
 expect(browser?.status()).toBe(404);
 await expect(page.getByText("Private proposal review",{exact:true})).toHaveCount(0);
});
test("W3 public services still cannot issue or accept quotations",async ({page})=>{
 await page.goto("/works");
 await expect(page.getByText("UDA Works is not yet accepting client projects.",{exact:false})).toBeVisible();
 await expect(page.locator('form[action*="proposals"]')).toHaveCount(0);
});
