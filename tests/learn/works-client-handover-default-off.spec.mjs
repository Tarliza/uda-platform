import {test,expect} from "@playwright/test";
const id="00000000-0000-4000-8000-000000000001";
const actions=[
 ["/api/works/staff/projects/start",{projectId:id,reason:"Synthetic delivery gate denial"}],
 ["/api/works/client/milestones/signoff",{projectId:id,milestoneId:id,
   artifactId:id,statement:"I reviewed and approve the synthetic QA evidence"}],
 ["/api/works/staff/milestones/finalize",{projectId:id,milestoneId:id,
   reason:"Synthetic milestone must stay blocked"}],
 ["/api/works/staff/handover/prepare",{projectId:id,artifactId:id,
   qaReference:"Synthetic private QA evidence",
   reason:"Synthetic handover preparation must remain blocked"}],
 ["/api/works/staff/handover/review",{projectId:id,
   reason:"Synthetic independent review must remain blocked"}],
 ["/api/works/client/handover/accept",{projectId:id,
   statement:"I accept the synthetic handover and support documentation"}],
 ["/api/works/staff/handover/complete",{projectId:id,
   reason:"Synthetic final closure must remain blocked"}]
];
test("all W4 and W5 project completion APIs remain closed by default",async ({request})=>{
 for(const [path,body] of actions){
  const response=await request.post(path,{
   headers:{"content-type":"application/json",origin:"https://example.invalid"},
   data:body
  });
  expect(response.status(),path).toBe(503);
  expect(response.headers()["cache-control"],path).toContain("no-store");
 }
});
test("public Works page never provides project sign-off to anonymous visitors",async ({page})=>{
 await page.goto("/works");
 await expect(page.getByRole("button",{
  name:/submit milestone sign-off|acknowledge final handover|finalize accepted/i
 })).toHaveCount(0);
});
