import test from "node:test";
import assert from "node:assert/strict";
import { inspectSyntheticPrivilegedAction as check } from "./privileged-preflight.mjs";
const base={
  action:"routine_adult_activation",actorAuthenticated:true,actorActive:true,
  currentScopedGrant:true,revocationChecked:true,sessionAal:"aal2",
  factorVerified:true,auditAppendReady:true,auditRecordValidated:true,
  targetPending:true,actorUid:"synthetic-admin",targetUid:"synthetic-applicant",
};
test("full synthetic routine scenario cannot authorize a real action",()=>{
  const r=check(base);assert.equal(r.readyForDesignReview,true);
  assert.equal(r.realActionAuthorized,false);
});
test("AAL1, missing factor and missing grant fail closed",()=>{
  assert.ok(check({...base,sessionAal:"aal1"}).missing.includes("fresh_aal2_required"));
  assert.ok(check({...base,factorVerified:false}).missing.includes("verified_mfa_factor_required"));
  assert.ok(check({...base,currentScopedGrant:false}).missing.includes("current_scoped_grant_required"));
});
test("audit failure, revoked assignment and self approval block",()=>{
  assert.ok(check({...base,auditAppendReady:false}).missing.includes("audit_sink_unavailable"));
  assert.ok(check({...base,revocationChecked:false}).missing.includes("revocation_check_required"));
  assert.ok(check({...base,actorUid:base.targetUid}).missing.includes("self_approval_denied"));
});
test("minor activation needs two distinct approvers and all other safeguards",()=>{
  const r=check({...base,action:"minor_activation",firstApproverUid:"synthetic-admin",secondApproverUid:"synthetic-admin"});
  assert.ok(r.missing.includes("second_independent_approver_required"));
  assert.ok(r.missing.includes("child_safeguards_unverified"));
  assert.ok(r.missing.includes("minor_release_not_authorized"));
});
test("sensitive adult cases require two independent current approvals",()=>{
  const r=check({...base,action:"sensitive_adult_activation",firstApproverUid:"synthetic-admin",secondApproverUid:"synthetic-admin"});
  assert.ok(r.missing.includes("second_independent_approver_required"));
  assert.ok(r.missing.includes("second_approval_unverified"));
});
test("role assignment requires eligibility but is not a pending-account activation",()=>{
  const r=check({...base,action:"role_grant",targetPending:false,targetEligibleForRole:true});
  assert.equal(r.readyForDesignReview,true);
  assert.equal(r.realActionAuthorized,false);
});
test("invalid input or action never grants privileges",()=>{
  assert.equal(check({}).realActionAuthorized,false);
  assert.ok(check({...base,action:"unknown"}).missing.includes("unknown_action"));
  assert.equal(check({...base,targetPending:false}).readyForDesignReview,false);
});

test("malformed inputs and missing actor or target identifiers fail closed", () => {
  for (const input of [null, false, "fake", [], 17, undefined]) {
    const result = check(input);
    assert.equal(result.readyForDesignReview, false);
    assert.equal(result.realActionAuthorized, false);
  }
  for (const [key, reason] of [
    ["actorUid", "actor_uid_required"],
    ["targetUid", "target_uid_required"],
  ]) {
    for (const value of ["", " ", "  fake", "fake  ", null, 8]) {
      const result = check({ ...base, [key]: value });
      assert.equal(result.readyForDesignReview, false);
      assert.ok(result.missing.includes(reason), key);
      assert.equal(result.realActionAuthorized, false);
    }
  }
});

test("independent approver identifiers must be explicit, nonblank strings",()=>{
  for (const action of ["sensitive_adult_activation", "minor_activation"]) {
    const complete={...base,action,firstApproverUid:"synthetic-admin",
      secondApproverUid:"synthetic-second",secondApprovalCurrent:true,
      guardianAndSafeguardingVerified:true,minorReleaseAuthorized:true};
    for (const key of ["firstApproverUid", "secondApproverUid"]) {
      for (const value of [undefined,null,""," ","  bogus","bogus  ",0,true]) {
        const result=check({...complete,[key]:value});
        assert.ok(result.missing.includes("second_independent_approver_required"),key+" invalid");
        assert.equal(result.readyForDesignReview,false);
        assert.equal(result.realActionAuthorized,false);
      }
    }
  }
});
