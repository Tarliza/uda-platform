import test from "node:test";
import assert from "node:assert/strict";
import { inspectSyntheticAdultCapability as check } from "./adult-trust-boundaries.mjs";
const base={declaredAdult:true,accountActive:true,restricted:false,trustLevel:"basic"};
test("basic trust is limited to own learning and ordinary community",()=>{
  assert.equal(check({...base,capability:"own_learning"}).wouldMeetSyntheticChecks,true);
  assert.equal(check({...base,capability:"own_progress"}).realAccessAuthorized,false);
  assert.equal(check({...base,capability:"ordinary_adult_community"}).wouldMeetSyntheticChecks,true);
});
test("basic trust never includes mentoring or school and Works privileges",()=>{
  for(const capability of ["mentor_activity","school_cohort_admin","works_confidential","membership_review"])
    assert.equal(check({...base,capability}).wouldMeetSyntheticChecks,false);
});
test("verified capability is scoped and cannot access privileged operations",()=>{
  assert.equal(check({...base,trustLevel:"verified",capability:"mentor_activity",approvedScope:true}).wouldMeetSyntheticChecks,true);
  assert.equal(check({...base,trustLevel:"verified",capability:"school_cohort_admin",approvedScope:true}).wouldMeetSyntheticChecks,false);
});
test("privileged status without current grant MFA and audit is insufficient",()=>{
  const item={...base,trustLevel:"privileged",capability:"works_confidential",approvedScope:true};
  for(const key of ["explicitRoleGrant","privilegedMfa","auditReady"]) {
    assert.equal(check({...item,explicitRoleGrant:true,privilegedMfa:true,auditReady:true,[key]:false}).wouldMeetSyntheticChecks,false);
  }
  const complete=check({...item,explicitRoleGrant:true,privilegedMfa:true,auditReady:true});
  assert.equal(complete.wouldMeetSyntheticChecks,true);
  assert.equal(complete.realAccessAuthorized,false);
});
test("unknown, minor or restricted claims fail closed",()=>{
  assert.equal(check({...base,declaredAdult:false,capability:"own_learning"}).wouldMeetSyntheticChecks,false);
  assert.equal(check({...base,restricted:true,capability:"own_learning"}).wouldMeetSyntheticChecks,false);
  assert.equal(check({...base,capability:"access_all_members"}).wouldMeetSyntheticChecks,false);
  assert.equal(check({...base,accountActive:false,capability:"own_learning"}).wouldMeetSyntheticChecks,false);
});

test("own learning requires explicit adult, active and unrestricted signals", () => {
  for (const field of ["declaredAdult", "accountActive", "restricted"]) {
    for (const value of [undefined, null, "false", 1]) {
      const result = check({ ...base, capability: "own_learning", [field]: value });
      assert.equal(result.wouldMeetSyntheticChecks, false, field);
      assert.equal(result.realAccessAuthorized, false);
    }
  }
  assert.equal(check(null).wouldMeetSyntheticChecks, false);
});
