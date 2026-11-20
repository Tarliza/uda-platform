import test from "node:test";
import assert from "node:assert/strict";
import { inspectSyntheticAccountTransition as inspect } from "./account-transition-review.mjs";

const base = {
  action:"suspend",currentStatus:"active",
  actorUid:"synthetic-reviewer",targetUid:"synthetic-member",caseId:"synthetic-case",
  actorAuthenticated:true,actorActive:true,currentScopedGrant:true,
  grantRevocationChecked:true,auditWriteAvailable:true,decisionReviewRecorded:true,
  actionCapability:"suspend",caseEvidenceReviewed:true,
  currentStateRevalidated:true,caseRevisionMatched:true,decisionIdempotencyChecked:true,
};
test("complete synthetic suspension remains non-authoritative", () => {
  const r=inspect(base);
  assert.equal(r.readyForDesignReview,true);
  assert.equal(r.realTransitionAuthorized,false);
  assert.equal(r.suggestedNextStatus,null);
});
test("missing or forged action capability fails closed", () => {
  for (const capability of [undefined,null,"restrict","activate","SUSPEND"]) {
    const r=inspect({...base,actionCapability:capability});
    assert.ok(r.missing.includes("action_capability_missing"));
    assert.equal(r.realTransitionAuthorized,false);
  }
});
test("no self-decision, revoked permission or audit outage", () => {
  assert.ok(inspect({...base,actorUid:base.targetUid}).missing.includes("self_decision_denied"));
  assert.ok(inspect({...base,grantRevocationChecked:false}).missing.includes("revocation_not_checked"));
  assert.ok(inspect({...base,auditWriteAvailable:false}).missing.includes("audit_not_available"));
  assert.ok(inspect({...base,currentScopedGrant:false}).missing.includes("current_scoped_grant_missing"));
});
test("appeal never becomes automatic reinstatement", () => {
  const r=inspect({...base,action:"appeal",currentStatus:"suspended",actionCapability:"appeal",independentReviewComplete:true});
  assert.equal(r.readyForDesignReview,true);
  assert.equal(r.realTransitionAuthorized,false);
  assert.equal(r.suggestedNextStatus,null);
});
test("reinstatement demands fresh evidence and blocks minor cases", () => {
  const caseInput={...base,action:"reinstate",currentStatus:"suspended",actionCapability:"reinstate"};
  const r=inspect(caseInput);
  for(const s of ["fresh_eligibility_review_required","safeguarding_clearance_required","independent_reviewer_required","minor_reactivation_policy_unresolved"]) assert.ok(r.missing.includes(s));
  const adult=inspect({...caseInput,isMinor:false,freshEligibilityReview:true,safeguardingClearance:true,independentReviewComplete:true});
  assert.equal(adult.readyForDesignReview,true);
  assert.equal(adult.realTransitionAuthorized,false);
});
test("activation stays blocked even with synthetic flags", () => {
  const r=inspect({...base,action:"activate",currentStatus:"pending",actionCapability:"activate"});
  assert.ok(r.missing.includes("activation_policy_not_implemented"));
  assert.equal(r.readyForDesignReview,false);
});
test("reject invalid transitions, unknown status and malformed identities", () => {
  assert.ok(inspect({...base,currentStatus:"pending"}).missing.includes("invalid_review_transition"));
  assert.ok(inspect({...base,currentStatus:"admin"}).missing.includes("unknown_account_status"));
  for(const value of [""," bad","bad ",0,null,"\n", "x".repeat(129)]) {
    const r=inspect({...base,actorUid:value});
    assert.ok(r.missing.includes("actor_uid_required"));
    assert.equal(r.realTransitionAuthorized,false);
  }
});
test("all invalid inputs remain non-authoritative and immutable", () => {
  for(const input of [undefined,null,[],3,false,"hello",{}]){
    const r=inspect(input);
    assert.equal(r.realTransitionAuthorized,false);
    assert.equal(r.readyForDesignReview,false);
    assert.equal(r.suggestedNextStatus,null);
    assert.ok(Object.isFrozen(r));
    assert.ok(Object.isFrozen(r.missing));
  }
});

test("stale account state, changed case revision and duplicate decision checks all fail closed", () => {
  for (const [key, reason] of [
    ["currentStateRevalidated", "current_state_not_revalidated"],
    ["caseRevisionMatched", "stale_case_revision"],
    ["decisionIdempotencyChecked", "decision_idempotency_unverified"],
  ]) {
    for (const value of [false, undefined, "true", 1]) {
      const r = inspect({ ...base, [key]: value });
      assert.equal(r.readyForDesignReview, false);
      assert.equal(r.realTransitionAuthorized, false);
      assert.equal(r.suggestedNextStatus, null);
      assert.ok(r.missing.includes(reason), key);
    }
  }
});
