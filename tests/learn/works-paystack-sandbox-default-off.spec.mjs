import {test,expect} from "@playwright/test";
test("Paystack verification endpoint remains closed by default",async ({request})=>{
 const response=await request.post(
  "/api/works/staff/finance/paystack-sandbox/verify",{
   headers:{"content-type":"application/json",origin:"https://example.invalid"},
   data:{invoiceId:"00000000-0000-4000-8000-000000000001"}
  }
 );
 expect(response.status()).toBe(503);
 expect(response.headers()["cache-control"]).toContain("no-store");
 const data=await response.json();
 expect(JSON.stringify(data)).not.toMatch(/secret|bearer|token|sk_test_/i);
});
