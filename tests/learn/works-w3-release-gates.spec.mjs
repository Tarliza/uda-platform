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

test("W3 private proposal draft API remains disabled even for plausible requests",async ({request})=>{
 const response=await request.post("/api/works/staff/proposals/drafts",{
   headers:{origin:"https://example.invalid"},
   data:{enquiryId:"00000000-0000-4000-8000-000000000001",expectedVersion:0,
     title:"Fictional web quote",
     summary:"A proposed mobile-friendly fictional website with contact information.",
     scope:{deliverables:["Accessible home page"],exclusions:["No online payments"],
       dependencies:["Client provides approved text"],
       milestones:[{sequence:1,label:"Review preview",
         acceptanceCriteria:"Client checks responsive layout"}],
       revisionsIncluded:2,supportDays:14},
     priceCents:650000,thirdPartyCents:0,termsVersion:"draft-terms-v1",
     privacyVersion:"draft-notice-v1",validUntil:"2027-01-31"}
 });
 expect(response.status()).toBe(503);
 expect(response.headers()["cache-control"]).toContain("no-store");
});
