import {test,expect} from "@playwright/test";

test("W4 staff project board and detailed milestones remain hidden",async ({request,page})=>{
 const board=await request.get("/works/staff/projects");
 expect(board.status()).toBe(404);
 const details=await request.get("/works/staff/projects/00000000-0000-4000-8000-000000000001");
 expect(details.status()).toBe(404);
 const visit=await page.goto("/works/staff/projects");
 expect(visit?.status()).toBe(404);
 await expect(page.getByRole("heading",{name:"Restricted project board"})).toHaveCount(0);
});

test("W4 client portal is independently disabled and never exposes project data",async ({request,page})=>{
 const response=await request.get("/works/client");
 expect(response.status()).toBe(404);
 const browser=await page.goto("/works/client");
 expect(browser?.status()).toBe(404);
 await expect(page.getByRole("heading",{name:"Your project updates"})).toHaveCount(0);
});

test("W4 cannot open a delivery project while approval gates are disabled",async ({request})=>{
 const response=await request.post("/api/works/staff/projects/open",{
  headers:{origin:"https://example.invalid"},
  data:{proposalId:"00000000-0000-4000-8000-000000000001",
   projectCode:"SYN-W4-CHECK",reason:"Synthetic release denial test only"}
 });
 expect(response.status()).toBe(503);
 expect(response.headers()["cache-control"]).toContain("no-store");
});

test("W4 milestone transitions remain blocked until release approval",async ({request})=>{
 const response=await request.post("/api/works/projects/milestones/transition",{
  headers:{origin:"https://example.invalid"},
  data:{milestoneId:"00000000-0000-4000-8000-000000000001",
   expectedStatus:"planned",nextStatus:"in_progress",
   reason:"Synthetic transition must remain blocked before release"}
 });
 expect(response.status()).toBe(503);
 expect(response.headers()["cache-control"]).toContain("no-store");
});
