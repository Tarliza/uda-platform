import assert from "node:assert/strict";
import test from "node:test";
import { evaluateActivationPolicy } from "../../src/lib/activation/approval-policy.ts";

const base = {
  targetUserId:"applicant", targetStatus:"pending", risk:"routine_adult",
  requesterUserId:"requester", firstApproverUserId:"admin",
  actorAuthorityVerified:true, independentAuthorityVerified:false,
  eligibilityVerified:true, privilegedMfaVerified:true, auditReady:true,
};
const reasons = (changes) => evaluateActivationPolicy({...base,...changes}).reasons;
test("never authorizes live activation until A2-A8 are implemented",()=>{
  assert.equal(evaluateActivationPolicy(base).eligibleForFutureImplementation,false);
  assert.deepEqual(reasons({}),["activation_backend_not_approved"]);
});
test("rejects own-account approval",()=>{
  assert.ok(reasons({firstApproverUserId:"applicant"}).includes("self_approval_denied"));
});
test("second independent approval is mandatory for sensitive applications",()=>{
  assert.ok(reasons({risk:"sensitive"}).includes("second_approval_required"));
  assert.ok(reasons({risk:"sensitive",secondApproverUserId:"admin",independentAuthorityVerified:true}).includes("approvers_must_differ"));
  assert.ok(reasons({risk:"sensitive",secondApproverUserId:"applicant",independentAuthorityVerified:true}).includes("second_approver_is_applicant"));
  assert.deepEqual(reasons({risk:"sensitive",secondApproverUserId:"reviewer",independentAuthorityVerified:true}),["activation_backend_not_approved"]);
});
test("minor or unverified age cannot advance",()=>{
  assert.ok(reasons({risk:"minor_or_unverified"}).includes("age_and_guardian_policy_unapproved"));
});
test("fails closed without authority MFA eligibility audit or pending status",()=>{
  const checks = [
    [{actorAuthorityVerified:false},"first_approver_not_authorized"],
    [{privilegedMfaVerified:false},"mfa_not_verified"],
    [{eligibilityVerified:false},"eligibility_not_verified"],
    [{auditReady:false},"audit_not_ready"],
    [{targetStatus:"suspended"},"target_not_pending"],
  ];
  for(const [change,expected] of checks) assert.ok(reasons(change).includes(expected));
});

test("malformed policy inputs fail closed without crashing", () => {
  for (const input of [null, undefined, false, 8, "approval", []]) {
    const result = evaluateActivationPolicy(input);
    assert.equal(result.eligibleForFutureImplementation, false);
    assert.ok(result.reasons.includes("invalid_policy_input"));
    assert.ok(result.reasons.includes("activation_backend_not_approved"));
  }
});

test("risk category and identity references must be explicit, never blank", () => {
  for (const risk of [undefined, null, "unknown", ""] ) {
    assert.ok(reasons({risk}).includes("invalid_risk"));
  }
  for (const field of ["targetUserId", "requesterUserId", "firstApproverUserId"]) {
    for (const value of [undefined, null, "", " ", "bad ", " bad"]) {
      assert.ok(reasons({[field]:value}).includes("missing_identity"), field);
    }
  }
  assert.ok(reasons({risk:"sensitive",secondApproverUserId:"  "}).includes("second_approval_required"));
});

test("privileged authority evidence requires strict boolean true", () => {
  for (const field of ["eligibilityVerified", "actorAuthorityVerified", "privilegedMfaVerified", "auditReady"]) {
    for (const value of [undefined, null, 1, "true", [], {}]) {
      assert.notDeepEqual(reasons({[field]:value}), ["activation_backend_not_approved"], field);
      assert.equal(evaluateActivationPolicy({...base,[field]:value}).eligibleForFutureImplementation,false);
    }
  }
  for (const value of [undefined, null, 1, "true"]) {
    assert.ok(reasons({risk:"sensitive",secondApproverUserId:"reviewer",
      independentAuthorityVerified:value}).includes("second_approver_not_authorized"));
  }
});
