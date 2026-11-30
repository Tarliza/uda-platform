import {test,expect} from "@playwright/test";

const privatePages=[
 "/works/request",
 "/works/staff",
 "/works/staff/enquiry/00000000-0000-4000-8000-000000000001",
 "/works/staff/proposals",
 "/works/staff/projects",
 "/works/staff/projects/00000000-0000-4000-8000-000000000001",
 "/works/client",
 "/works/staff/finance",
 "/works/staff/aftercare",
];
const blockedWrites=[
 {path:"/api/works/enquiries",body:{}},
 {path:"/api/works/staff/enquiries/triage",body:{}},
 {path:"/api/works/staff/proposals/drafts",body:{}},
 {path:"/api/works/staff/projects/open",body:{}},
 {path:"/api/works/projects/milestones/transition",body:{}},
 {path:"/api/works/projects/support",body:{}},
 {path:"/api/works/internal/notifications",body:{}},
];

test("W6 public information stays accessible without exposing commercial promises",async ({page})=>{
 const response=await page.goto("/works");
 expect(response?.status()).toBe(200);
 await expect(page.getByRole("heading",{name:"Digital services with professional accountability."})).toBeVisible();
 await expect(page.getByText("UDA Works is not yet accepting client projects.",{exact:false})).toBeVisible();
 await expect(page.locator('input[type="password"],input[name*="card"],input[name*="cvv"]')).toHaveCount(0);
});

test("W6 all protected client and staff pages remain unpublished",async ({request})=>{
 for(const path of privatePages){
   const response=await request.get(path);
   expect(response.status(),path).toBe(404);
 }
});
test("W6 every unfinished write endpoint refuses requests by default",async ({request})=>{
 for(const {path,body} of blockedWrites){
   const response=await request.post(path,{
     data:body,
     headers:{origin:"https://example.invalid"},
   });
   expect(response.status(),path).toBe(503);
   expect(response.headers()["cache-control"],path).toContain("no-store");
 }
});
test("W6 public page has no client intake, checkout, or payment actions",async ({page})=>{
 await page.goto("/works");
 await expect(page.locator('form[action*="enquiries"],form[action*="payment"],form[action*="checkout"]')).toHaveCount(0);
 await expect(page.getByRole("button",{name:/pay now|complete payment|submit enquiry/i})).toHaveCount(0);
});
