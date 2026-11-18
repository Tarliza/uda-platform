import test from "node:test";
import assert from "node:assert/strict";
import {
  parseProvisioningArgs,
  candidateIsEligible,
} from "./provisioning-validation.mjs";

const uid = "47910b41-437e-42f6-952b-dbc4c8d2fa29";

test("valid manual test provisioning defaults to dry run", () => {
  assert.deepEqual(parseProvisioningArgs(["--uid",uid,"--username","uda_test_example"]), {
    uid, username:"uda_test_example", apply:false,
  });
});
test("explicit --apply is required to write", () => {
  assert.equal(parseProvisioningArgs(["--uid",uid,"--username","uda_test_example","--apply"]).apply,true);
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
  assert.equal(candidateIsEligible(verified),true);
  assert.equal(candidateIsEligible({...verified,email_confirmed_at:null}),false);
  assert.equal(candidateIsEligible({...verified,is_anonymous:true}),false);
  assert.equal(candidateIsEligible(null),false);
});
