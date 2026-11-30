import {test,expect} from "@playwright/test";
const id="00000000-0000-4000-8000-000000000001";
test("all controlled invoice actions remain disabled without approval",async ({request})=>{
 for(const [path,body] of [
  ["/api/works/staff/finance/draft",{
   projectId:id,reference:"SYN-W5-INVOICE",
   description:"Synthetic invoice creation must not activate before release",
   taxCents:0,dueOn:"2027-01-15",
   reason:"Synthetic finance release gate test"}],
  ["/api/works/staff/finance/review",{
   invoiceId:id,reason:"Unapproved review must be rejected"}],
  ["/api/works/staff/finance/issue",{
   invoiceId:id,reason:"Unapproved issuance must be rejected"}]
 ]){
  const response=await request.post(path,{
   headers:{origin:"https://example.invalid","content-type":"application/json"},
   data:body
  });
  expect(response.status(),path).toBe(503);
  expect(response.headers()["cache-control"],path).toContain("no-store");
 }
});
test("public Works page has no payment or invoice issuance interface",async ({page})=>{
 await page.goto("/works");
 await expect(page.getByRole("button",{name:/issue invoice|pay now/i})).toHaveCount(0);
 await expect(page.locator('form[action*="invoice"],form[action*="checkout"]')).toHaveCount(0);
});
