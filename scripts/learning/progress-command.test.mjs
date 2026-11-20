import test from "node:test";
import assert from "node:assert/strict";
import {applySyntheticProgressCommand as apply,validProgressUnit,getProgressContractStatus} from "./progress-command.mjs";

const learner="00000000-0000-4000-8000-000000000001";
const context={
  authenticatedUserId:learner,sessionVerifiedNow:true,accountActiveNow:true,
  ageAndSafeguardingClearedNow:true,currentEntitlementVerifiedNow:true,
  currentAccountRevocationChecked:true
};
const command={pathway:"web-development",unit:"start-from-zero",status:"in_progress",
  expectedRevision:0,idempotencyKey:"synthetic-request-00001"};

function repo() {
  let count=0,revision=0;
  const seen=new Set();
  return {
    get commits(){return count;},
    async commitProgress(input){
      if(input.learnerId!==learner||input.expectedRevision!==revision||seen.has(input.idempotencyKey))
        return {committed:false,checkedAtomically:true,auditedAtomically:true};
      seen.add(input.idempotencyKey);
      count++;revision++;
      return {committed:true,checkedAtomically:true,auditedAtomically:true,newRevision:revision};
    }
  };
}

test("accepts a fully verified synthetic progress command once",async()=>{
  const store=repo();
  const result=await apply(command,context,store);
  assert.deepEqual(result,{ok:true,wrote:true,revision:1});
  assert.equal(store.commits,1);
  assert.ok(Object.isFrozen(result));
});
test("same idempotency key never commits twice; stale revision fails closed",async()=>{
  const store=repo();
  assert.equal((await apply(command,context,store)).ok,true);
  assert.equal((await apply(command,context,store)).ok,false);
  assert.equal((await apply({...command,idempotencyKey:"synthetic-request-00002"},context,store)).ok,false);
  assert.equal(store.commits,1);
});
test("untrusted body cannot choose learner, reviewer, role, or eligibility",async()=>{
  const store=repo();
  for(const extra of [{learnerId:learner},{accountActiveNow:true},{actorKind:"mentor"},{status:"competent"},{unknown:true}]){
    const result=await apply({...command,...extra},context,store);
    assert.equal(result.ok,false);
    assert.equal(result.wrote,false);
  }
  assert.equal(store.commits,0);
});
test("inactive, unverified, revoked or uncleared sessions never reach DB",async()=>{
  for(const key of ["sessionVerifiedNow","accountActiveNow","ageAndSafeguardingClearedNow","currentEntitlementVerifiedNow","currentAccountRevocationChecked"]){
    const store=repo();
    const result=await apply(command,{...context,[key]:false},store);
    assert.equal(result.ok,false);
    assert.equal(store.commits,0,key);
  }
});
test("rejects malformed paths, revisions, and replay keys without writes",async()=>{
  const store=repo();
  for(const bad of [
    {pathway:"not-a-pathway"},{unit:"../../auth"},{unit:"made-up"},
    {status:"accepted"},{status:"not_started"},
    {expectedRevision:-1},{expectedRevision:"0"},
    {idempotencyKey:"x"},{idempotencyKey:"../../../../../"},
  ]){
    assert.equal((await apply({...command,...bad},context,store)).ok,false);
  }
  assert.equal(store.commits,0);
  for(const unit of ["start-from-zero","html-content","css-first-styles","javascript-first-interaction"])
    assert.ok(validProgressUnit("web-development",unit));
  assert.equal(validProgressUnit("__proto__","start-from-zero"),false);
});
test("adapter failure and incomplete transaction/audit proofs deny success",async()=>{
  for(const fake of [
    {commitProgress:async()=>({committed:true,newRevision:1})},
    {commitProgress:async()=>({committed:true,checkedAtomically:true,auditedAtomically:false,newRevision:1})},
    {commitProgress:async()=>({committed:true,checkedAtomically:true,auditedAtomically:true,newRevision:999})},
    {commitProgress:async()=>{throw new Error("simulated failure")}}
  ]){
    const r=await apply(command,context,fake);
    assert.equal(r.ok,false);
    assert.equal(r.wrote,false);
  }
});
test("unsupported adapters and invalid command formats fail closed",async()=>{
  for (const invalid of [null,undefined,[],3,false,"string",{}]){
    const r=await apply(invalid,context,repo());
    assert.equal(r.ok,false);
  }
  assert.equal((await apply(command,context,null)).ok,false);
});
test("no production persistence or certification is implied",()=>{
  const r=getProgressContractStatus();
  assert.equal(r.liveAdapterAvailable,false);
  assert.equal(r.hostedLearningSchemaDeployed,false);
  assert.equal(r.accountOnboardingApproved,false);
  assert.equal(r.anonymousMutationAllowed,false);
  assert.equal(r.learnerCanSelfAwardCompetency,false);
  assert.equal(r.supportedUnits,12);
});
