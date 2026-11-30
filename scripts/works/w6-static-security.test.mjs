import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

/**
 * Static defense-in-depth: explicit OFF-by-default configuration names must
 * remain on every unfinished, commercially sensitive entry point.
 * Does not replace runtime E2E, SQL RLS, or real-account authorization tests.
 */
const routes=[
 ["src/lib/works/server-intake.ts",["WORKS_INTAKE_ENABLED","WORKS_W2_DB_READY"]],
 ["src/app/works/request/page.tsx",["WORKS_INTAKE_ENABLED","WORKS_W2_DB_READY"]],
 ["src/app/api/works/staff/enquiries/route.ts",["WORKS_STAFF_QUEUE_ENABLED","WORKS_W2_DB_READY"]],
 ["src/app/api/works/staff/enquiries/triage/route.ts",["WORKS_STAFF_QUEUE_ENABLED","WORKS_W2_DB_READY"]],
 ["src/app/api/works/internal/notifications/route.ts",["WORKS_OUTBOX_PROCESSOR_ENABLED","WORKS_W2_DB_READY"]],
 ["src/app/api/works/staff/proposals/drafts/route.ts",["WORKS_W3_WRITES_ENABLED","WORKS_W3_DB_READY"]],
 ["src/app/works/staff/proposals/page.tsx",["WORKS_W3_PROPOSALS_ENABLED","WORKS_W3_DB_READY"]],
 ["src/app/api/works/staff/projects/open/route.ts",["WORKS_W4_WRITES_ENABLED","WORKS_W4_DB_READY"]],
 ["src/app/api/works/projects/milestones/transition/route.ts",["WORKS_W4_WRITES_ENABLED","WORKS_W4_DB_READY"]],
 ["src/app/works/client/page.tsx",["WORKS_W4_CLIENT_PORTAL_ENABLED","WORKS_CLIENT_IDENTITY_DB_READY","WORKS_W4_DB_READY"]],
 ["src/app/works/staff/finance/page.tsx",["WORKS_W5_FINANCE_ENABLED","WORKS_W5_DB_READY"]],
 ["src/app/works/staff/aftercare/page.tsx",["WORKS_W5_AFTERCARE_ENABLED","WORKS_W5_DB_READY"]],
 ["src/app/api/works/projects/support/route.ts",["WORKS_W5_SUPPORT_WRITES_ENABLED","WORKS_W5_DB_READY"]],
 ["src/app/api/works/staff/proposals/review/route.ts",["WORKS_W3_ISSUANCE_ENABLED","WORKS_W3_DB_READY"]],
 ["src/app/api/works/staff/proposals/issue/route.ts",["WORKS_W3_ISSUANCE_ENABLED","WORKS_W3_DB_READY"]],
 ["src/app/api/works/staff/projects/assignments/review/route.ts",["WORKS_W4_ASSIGNMENTS_ENABLED","WORKS_W4_DB_READY"]],
 ["src/app/api/works/staff/projects/assignments/assign/route.ts",["WORKS_W4_ASSIGNMENTS_ENABLED","WORKS_W4_DB_READY"]],
 ["src/app/api/works/staff/support/transition/route.ts",["WORKS_W5_SUPPORT_TRIAGE_ENABLED","WORKS_W5_DB_READY"]],
 ["src/lib/works/client-approval-server.ts",["WORKS_CLIENT_APPROVALS_ENABLED","WORKS_CLIENT_IDENTITY_DB_READY"]],
 ["src/app/api/works/client/quotes/[id]/route.ts",["WORKS_CLIENT_QUOTES_ENABLED","WORKS_CLIENT_IDENTITY_DB_READY"]],
 ["src/app/api/works/client/quotes/[id]/acknowledge/route.ts",["WORKS_CLIENT_ACCEPTANCE_ENABLED","WORKS_CLIENT_IDENTITY_DB_READY"]],
 ["src/app/works/client/quotes/[id]/page.tsx",["WORKS_CLIENT_QUOTES_ENABLED","WORKS_CLIENT_IDENTITY_DB_READY"]],
 ["src/app/api/works/staff/projects/client-access/grant/route.ts",["WORKS_W4_CLIENT_GRANTS_ENABLED","WORKS_CLIENT_IDENTITY_DB_READY"]],
 ["src/app/api/works/projects/files/upload/route.ts",["WORKS_PRIVATE_UPLOADS_ENABLED","WORKS_PRIVATE_STORAGE_DB_READY"]],
 ["src/app/api/works/projects/files/[id]/route.ts",["WORKS_PRIVATE_DOWNLOADS_ENABLED","WORKS_PRIVATE_STORAGE_DB_READY"]],
 ["src/app/api/works/staff/files/approve/route.ts",["WORKS_PRIVATE_RIGHTS_APPROVAL_ENABLED","WORKS_PRIVATE_STORAGE_DB_READY"]],
 ["src/lib/works/finance-server.ts",["WORKS_CONTROLLED_FINANCE_ENABLED","WORKS_FINANCE_DB_READY"]],
 ["src/lib/works/completion-server.ts",["WORKS_CLIENT_HANDOVER_ENABLED","WORKS_COMPLETION_DB_READY"]],
 ["src/app/api/works/staff/finance/paystack-sandbox/verify/route.ts",["WORKS_PAYSTACK_SANDBOX_ENABLED","WORKS_FINANCE_DB_READY"]],

];
test("every unfinished Works route retains independent server-side gate",()=>{
 for(const [path,flags] of routes){
  const src=readFileSync(new URL(`../../${path}`,import.meta.url),"utf8");
  for(const flag of flags){
   assert.match(src,new RegExp(`process\\.env\\.${flag}\\s*!==\\s*["']true["']`),
     `${path} missing explicit default-OFF ${flag}`);
  }
 }
});
test("W6 review itself must not activate hosted operations",()=>{
 const source=readFileSync(new URL("../../docs/release/works-w6-readiness.json",import.meta.url),"utf8");
 const manifest=JSON.parse(source);
 assert.equal(manifest.status,"NO_GO");
 assert.equal(manifest.releaseCommit,null);
 assert.equal(manifest.reviewer,null);
});
