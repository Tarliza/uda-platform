import test from "node:test";
import assert from "node:assert/strict";
import { inspectSyntheticDecisionCommit as inspect } from "./decision-race-guard.mjs";

const base = {
  expectedRevision:4,currentRevision:4,idempotencyKey:"synthetic_case_001",
  duplicateRequest:false,actorGrantStillValid:true,targetStateStillValid:true,
  independentApprovalStillValid:true,auditInSameTransaction:true,
  auditAppendAvailable:true,policyGateApproved:true,
};
test("even valid synthetic transaction flags cannot authorize a real commit", () => {
  const r=inspect(base);
  assert.equal(r.readyForDesignReview,true);
  assert.equal(r.realCommitAuthorized,false);
  assert.equal(r.stateChanged,false);
  assert.equal(r.auditWritten,false);
});
test("stale or concurrently updated account state fails closed", () => {
  const r=inspect({...base,currentRevision:5});
  assert.ok(r.missing.includes("stale_account_revision"));
  assert.equal(r.realCommitAuthorized,false);
});
test("duplicate or unchecked request cannot apply a second time", () => {
  for(const value of [true,undefined,null,"false"]) {
    const r=inspect({...base,duplicateRequest:value});
    assert.equal(r.readyForDesignReview,false);
    assert.equal(r.realCommitAuthorized,false);
  }
});
test("unverified actor grant, approval and target state fail closed", () => {
  for(const field of ["actorGrantStillValid","targetStateStillValid","independentApprovalStillValid"]) {
    const r=inspect({...base,[field]:false});
    assert.equal(r.readyForDesignReview,false,field);
    assert.equal(r.stateChanged,false);
  }
});
test("audit and policy failures never partially apply a change", () => {
  for(const field of ["auditInSameTransaction","auditAppendAvailable","policyGateApproved"]) {
    const r=inspect({...base,[field]:false});
    assert.equal(r.readyForDesignReview,false,field);
    assert.equal(r.stateChanged,false);
    assert.equal(r.auditWritten,false);
  }
});
test("malformed versions and case keys are denied", () => {
  for(const value of [undefined,null,-1,1.5,NaN,Infinity,"4",Number.MAX_SAFE_INTEGER+1]) {
    assert.ok(inspect({...base,expectedRevision:value}).missing.includes("expected_revision_invalid"));
  }
  for(const value of [undefined,null,"short","spaces are invalid","../unsafe",1]) {
    assert.ok(inspect({...base,idempotencyKey:value}).missing.includes("idempotency_key_invalid"));
  }
});
test("untrusted inputs produce frozen non-authoritative decisions", () => {
  for(const value of [null,undefined,[],true,1,"hello",{}]){
    const r=inspect(value);
    assert.equal(r.readyForDesignReview,false);
    assert.equal(r.realCommitAuthorized,false);
    assert.ok(Object.isFrozen(r));
    assert.ok(Object.isFrozen(r.missing));
  }
});
