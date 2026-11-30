import {test,expect} from "@playwright/test";
const testId="00000000-0000-4000-8000-000000000001";
test("private upload and direct downloads stay closed by default",async ({request})=>{
 const upload=await request.post("/api/works/projects/files/upload",{
  headers:{"content-type":"application/pdf",
   "origin":"https://example.invalid","x-works-project-id":testId,
   "x-works-file-kind":"qa","x-works-file-title":"Synthetic PDF report"},
  data:"%PDF-1.7\nsynthetic"
 });
 expect(upload.status()).toBe(503);
 expect(upload.headers()["cache-control"]).toContain("no-store");
 const download=await request.get(
  `/api/works/projects/files/${testId}?projectId=${testId}`);
 expect(download.status()).toBe(503);
 expect(download.headers()["cache-control"]).toContain("no-store");
});
test("staff cannot approve quarantine rights without enabled release gate",async ({request})=>{
 const response=await request.post("/api/works/staff/files/approve",{
  headers:{"content-type":"application/json","origin":"https://example.invalid"},
  data:{artifactId:testId,
   reason:"Synthetic test must not approve any actual private files",
   shareWithClient:false}
 });
 expect(response.status()).toBe(503);
 expect(response.headers()["cache-control"]).toContain("no-store");
});
