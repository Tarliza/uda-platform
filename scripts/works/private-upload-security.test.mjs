import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=path=>readFileSync(new URL("../../"+path,import.meta.url),"utf8");

test("private file entry points require independent default-off switches",()=>{
 for(const [path,flags] of [
  ["src/app/api/works/projects/files/upload/route.ts",
   ["WORKS_PRIVATE_UPLOADS_ENABLED","WORKS_PRIVATE_STORAGE_DB_READY"]],
  ["src/app/api/works/projects/files/[id]/route.ts",
   ["WORKS_PRIVATE_DOWNLOADS_ENABLED","WORKS_PRIVATE_STORAGE_DB_READY"]],
  ["src/app/api/works/staff/files/approve/route.ts",
   ["WORKS_PRIVATE_RIGHTS_APPROVAL_ENABLED","WORKS_PRIVATE_STORAGE_DB_READY"]],
 ]) {
  const src=read(path);
  for(const flag of flags)assert.ok(src.includes('process.env.'+flag+'!=="true"'),path+": "+flag);
 }
});
test("independent scanner cannot silently report clean when unavailable",()=>{
 const src=read("scripts/works/scan-private-artifact.mjs");
 assert.match(src,/WORKS_PRIVATE_SCANNER_APPROVED==="true"/);
 assert.match(src,/scanner\.error\|\|scanner\.status!==0/);
 assert.match(src,/!\[0,1\]\.includes\(scan\.status\)/);
 assert.match(src,/db\.rpc\("works_record_scanner_verdict"/);
 assert.ok(!src.includes('const verdict="clean"'));
});
test("storage review keeps bucket nonpublic and forbids direct client key access",()=>{
 const sql=read("docs/sql/works_private_storage_supabase_review.sql");
 assert.match(sql,/public=false/);
 assert.match(sql,/security definer/);
 assert.match(sql,/for insert to authenticated/);
 assert.match(sql,/for select to authenticated/);
 assert.doesNotMatch(sql,/for (update|delete) to authenticated/i);
});
test("client file download reauthorizes per request and cannot make public URLs",()=>{
 const src=read("src/app/api/works/projects/files/[id]/route.ts");
 assert.match(src,/auth\.getUser\(\)/);
 assert.match(src,/works_list_client_artifacts/);
 assert.match(src,/storage\.from\(WORKS_BUCKET\)/);
 assert.doesNotMatch(src,/createSignedUrl/);
 assert.match(src,/private, no-store/);
});
