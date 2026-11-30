import { test, expect } from "@playwright/test";

test("W2 anonymous enquiry endpoint denies writes even with valid-looking content",async ({ request })=>{
  const response=await request.post("/api/works/enquiries",{
    data:{
      service:"business_site",
      goal:"A fictional cafe wants to display its menu and opening hours.",
      desiredPages:"Home, Menu, About", contactName:"Fictional Client",
      contactEmail:"fictional@example.invalid", privacyNoticeVersion:"pending_approval",
      privacyConsent:true
    }
  });
  expect(response.status()).toBe(503);
  expect(response.headers()["cache-control"]).toContain("no-store");
  expect(await response.json()).toMatchObject({error:"UDA Works client intake is not open."});
});

test("W2 staff queue rejects anonymous access while not approved",async ({request,page})=>{
  const response=await request.get("/api/works/staff/enquiries");
  expect(response.status()).toBe(503);
  expect(response.headers()["cache-control"]).toContain("no-store");
  const pageResponse=await page.goto("/works/staff");
  expect(pageResponse?.status()).toBe(404);
});

test("W2 public Works page still makes no client intake promise",async ({page})=>{
  await page.goto("/works");
  await expect(page.getByText("UDA Works is not yet accepting client projects.",{exact:false})).toBeVisible();
  await expect(page.locator("main form[action]")).toHaveCount(0);
});
