import {test,expect} from "@playwright/test";
const operations=[
 "/api/works/staff/proposals/review",
 "/api/works/staff/proposals/issue",
 "/api/works/staff/projects/assignments/review",
 "/api/works/staff/projects/assignments/assign",
 "/api/works/staff/support/transition",
];
test("integration launch gates keep quote issuance and assignment completely disabled",async ({request})=>{
 for(const path of operations){
  const response=await request.post(path,{
   headers:{origin:"https://example.invalid"},
   data:{projectId:"00000000-0000-4000-8000-000000000001",
    proposalId:"00000000-0000-4000-8000-000000000001",
    candidateId:"00000000-0000-4000-8000-000000000002",
    supervisorId:"00000000-0000-4000-8000-000000000004",
    scopeDigest:"a".repeat(64),
    reason:"Synthetic request must not cause any real side effects"}
  });
  expect(response.status(),path).toBe(503);
  expect(response.headers()["cache-control"],path).toContain("no-store");
 }
});
