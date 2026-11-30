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

test("W5 private support submission is refused until approved gates are enabled",async ({request})=>{
 const response=await request.post("/api/works/projects/support",{
  headers:{origin:"https://example.invalid"},
  data:{projectId:"00000000-0000-4000-8000-000000000001",
   idempotencyKey:"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
   category:"bug",priority:"normal",summary:"Synthetic browser support",
   description:"This fictional issue must not be accepted while W5 is disabled."}
 });
 expect(response.status()).toBe(503);
 expect(response.headers()["cache-control"]).toContain("no-store");
});
