import test from "node:test";
import assert from "node:assert/strict";
import {
  parseProvisioningArgs,
  candidateIsEligible,
} from "./provisioning-validation.mjs";

const uid = "47910b41-437e-42f6-952b-dbc4c8d2fa29";

test("valid manual test provisioning defaults to dry run", () => {
  assert.deepEqual(parseProvisioningArgs(["--uid",uid,"--username","uda_test_example"]), {
    uid, username:"uda_test_example", apply:false, production:false,
  });
});
test("explicit --apply is required to write", () => {
  assert.equal(parseProvisioningArgs(["--uid",uid,"--username","uda_test_example","--apply"]).apply,true);
});
test("production provisioning requires an explicit mode and remains pending-only", () => {
  assert.throws(() => parseProvisioningArgs(["--uid",uid,"--username","real_member"]));
});
test("production mode is explicit and cannot use a synthetic username", () => {
  assert.deepEqual(parseProvisioningArgs(["--uid",uid,"--username","real_member","--production"]), {
    uid, username:"real_member", apply:false, production:true,
  });
  assert.throws(() => parseProvisioningArgs([
    "--uid",uid,"--username","uda_test_example","--production",
  ]));
});
test("rejects non-test accounts, bad UIDs and extra arguments", () => {
  for (const args of [
    ["--uid",uid,"--username","real_person"],
    ["--uid","not-a-uuid","--username","uda_test_example"],
    ["--uid",uid,"--username","uda_test_a","--delete"],
    ["--uid",uid,"--username","uda_test_Uppercase"],
  ]) assert.throws(()=>parseProvisioningArgs(args));
});
test("requires a confirmed nonanonymous Auth identity", () => {
  const verified = {id:uid,email:"tester@example.test",email_confirmed_at:"2026-11-15T00:00:00Z",is_anonymous:false};
  assert.equal(candidateIsEligible(verified,uid),true);
  assert.equal(candidateIsEligible({...verified,id:"00000000-0000-4000-8000-000000000001"},uid),false);
  assert.equal(candidateIsEligible({...verified,email_confirmed_at:null},uid),false);
  assert.equal(candidateIsEligible({...verified,is_anonymous:true},uid),false);
  assert.equal(candidateIsEligible(null,uid),false);
});
