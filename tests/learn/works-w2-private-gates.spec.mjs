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

test("W2 staff triage is unreachable without the approved deployment gates",async ({request})=>{
  const response=await request.post("/api/works/staff/enquiries/triage",{
    headers:{origin:"https://example.invalid"},
    data:{enquiryId:"00000000-0000-4000-8000-000000000001",
      reason:"Synthetic discovery review from automated browser tests"}
  });
  expect(response.status()).toBe(503);
  expect(response.headers()["cache-control"]).toContain("no-store");
  expect((await response.json()).error).toContain("not available");
});

test("W2 cannot be triggered by posting client-controlled privilege fields",async ({request})=>{
  const response=await request.post("/api/works/enquiries",{
    data:{service:"business_site",goal:"A simple synthetic project request with a complete description.",
      desiredPages:"Home, About, Contact", contactName:"Example",
      contactEmail:"example@example.invalid", role:"admin", stage:"accepted",
      privacyNoticeVersion:"pending_approval",privacyConsent:true}
  });
  expect(response.status()).toBe(503);
  expect(response.headers()["cache-control"]).toContain("no-store");
});

test("W2 client request form stays hidden until privacy and service readiness approvals",async ({request,page})=>{
  const response=await request.get("/works/request");
  expect(response.status()).toBe(404);
  const pageResponse=await page.goto("/works/request");
  expect(pageResponse?.status()).toBe(404);
  await expect(page.getByRole("button",{name:"Submit enquiry"})).toHaveCount(0);
});

test("W2 public enquiry remains off even for valid idempotency key and consent",async ({request})=>{
  const response=await request.post("/api/works/enquiries",{
    headers:{
      "idempotency-key":"11111111-1111-4111-8111-111111111111",
      "x-works-challenge-token":"fictional-token-unverified",
      origin:"https://example.invalid",
    },
    data:{
      service:"business_site",
      goal:"A fictional community group wants a simple mobile-friendly information website.",
      desiredPages:"Home, Programmes, Contact",
      contactName:"Synthetic Contact",contactEmail:"nobody@example.invalid",
      privacyNoticeVersion:"synthetic-v1",privacyConsent:true,
    }
  });
  expect(response.status()).toBe(503);
  expect(response.headers()["cache-control"]).toContain("no-store");
});

test("W2 private contact details are not browsable when staff gates are off", async ({request})=>{
  const response=await request.get("/works/staff/enquiry/00000000-0000-4000-8000-000000000001");
  expect(response.status()).toBe(404);
  expect(await response.text()).not.toContain("nobody@example.invalid");
});

test("W2 internal notification worker cannot be invoked while disabled",async ({request})=>{
  const response=await request.post("/api/works/internal/notifications",{
    headers:{authorization:"Bearer fictional-worker-key"}
  });
  expect(response.status()).toBe(503);
  expect(response.headers()["cache-control"]).toContain("no-store");
});
