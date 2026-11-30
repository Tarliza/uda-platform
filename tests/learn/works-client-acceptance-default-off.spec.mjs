import {test,expect} from "@playwright/test";

const example="00000000-0000-4000-8000-000000000005";
const privateActions=[
 "/api/works/staff/client-access/verify",
 "/api/works/staff/client-access/authorize",
 "/api/works/staff/client-access/revoke",
 "/api/works/staff/client-access/review-capacity",
 "/api/works/staff/client-access/finalize",
];

test("client identity and staff authorization routes cannot be enabled implicitly",async ({request})=>{
 for(const path of privateActions){
  const response=await request.post(path,{
   headers:{"content-type":"application/json",origin:"https://example.invalid"},
   data:{enquiryId:example,clientId:example,proposalId:example,
    scopeDigest:"a".repeat(64),
    adultEligibilityRef:"Synthetic verified adult eligibility",
    reason:"Synthetic browser denial test, not a real client acceptance"}
  });
  expect(response.status(),path).toBe(503);
  expect(response.headers()["cache-control"],path).toContain("no-store");
 }
});

test("new client quote API remains closed to unapproved users",async ({request})=>{
 const response=await request.get(`/api/works/client/quotes/${example}`);
 expect(response.status()).toBe(503);
 expect(response.headers()["cache-control"]).toContain("no-store");
});

test("a fabricated client cannot acknowledge a quotation",async ({request})=>{
 const response=await request.post(`/api/works/client/quotes/${example}/acknowledge`,{
  headers:{"content-type":"application/json",origin:"https://example.invalid"},
  data:{scopeDigest:"a".repeat(64),termsVersion:"synthetic-v1",agreed:true}
 });
 expect(response.status()).toBe(503);
 expect(response.headers()["cache-control"]).toContain("no-store");
});

test("client quotation page stays hidden until identity and terms gates are reviewed",async ({request,page})=>{
 const url=`/works/client/quotes/${example}`;
 expect((await request.get(url)).status()).toBe(404);
 expect((await page.goto(url))?.status()).toBe(404);
 await expect(page.getByRole("button",{name:"Submit quotation acknowledgement"})).toHaveCount(0);
});

test("W4 verified client portal grants remain default-off",async ({request})=>{
 const response=await request.post("/api/works/staff/projects/client-access/grant",{
  headers:{"content-type":"application/json",origin:"https://example.invalid"},
  data:{projectId:example,reason:"Synthetic grant must not activate real client projects"}
 });
 expect(response.status()).toBe(503);
 expect(response.headers()["cache-control"]).toContain("no-store");
});
