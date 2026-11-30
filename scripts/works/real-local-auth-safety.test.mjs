import test from "node:test";
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {readFileSync} from "node:fs";
const path=fileURLToPath(new URL("./verify-real-local-auth.mjs",import.meta.url));
const env={
 ...process.env,UDA_LOCAL_ANON_KEY:"synthetic-test-key",
 UDA_LOCAL_SERVICE_ROLE_KEY:"synthetic-test-secret",
 UDA_LOCAL_RLS_TEST_CONFIRM:"synthetic-only"
};
test("real Auth tester refuses hosted Supabase even with apparently valid keys",()=>{
 for(const url of [
  "https://hgemgzzywqzbydqhpjct.supabase.co",
  "https://127.0.0.1:54321",
  "http://127.0.0.2:54321",
  "http://some-host:54321",
  "http://admin:pass@localhost:54321",
  "http://localhost:54321/api",
  "http://localhost:54321/?target=remote"
 ]){
  const result=spawnSync(process.execPath,[path],{
   env:{...env,UDA_LOCAL_API_URL:url},encoding:"utf8",timeout:8000
  });
  assert.equal(result.status,2,url);
  assert.match(result.stderr,/REFUSED/,url);
 }
});
test("local runner requires explicit synthetic-only confirmation",()=>{
 const result=spawnSync(process.execPath,[path],{
  env:{...env,UDA_LOCAL_API_URL:"http://127.0.0.1:54321",
   UDA_LOCAL_RLS_TEST_CONFIRM:"not-approved"},
  encoding:"utf8",timeout:8000
 });
 assert.equal(result.status,2);
 assert.match(result.stderr,/REFUSED/);
});
test("local runner always attempts cleanup after privileged fixtures",()=>{
 const src=readFileSync(path,"utf8");
 assert.match(src,/finally\s*\{/);
 assert.match(src,/works_staff_grants"\)\.delete\(\)/);
 assert.match(src,/admin\.auth\.admin\.deleteUser\(user\)/);
});
