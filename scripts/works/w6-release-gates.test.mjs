import test from "node:test";
import assert from "node:assert/strict";
import {W6_REQUIRED_GATES,evaluateWorksRelease as evaluate,summarizeReleaseDecision as summarize}
 from "./w6-release-gates.mjs";
const headSha="a".repeat(40);
const at="2026-11-30T11:00:00.000Z";
const reviewer={id:"release-reviewer",independent:true,authorized:true};
const evidence=()=>Object.fromEntries(W6_REQUIRED_GATES.map(g=>[g,{
 passed:true,url:"https://github.com/Tarliza/uda-platform/actions/runs/46408515227",
 commit:headSha,checkedAt:"2026-11-30T10:00:00Z",
}]));
const input=()=>({headSha,reviewedAt:at,reviewer,evidence:evidence()});
test("no evidence defaults to NO-GO and enumerates every gate",()=>{
 const s=summarize({});
 assert.equal(s.status,"NO_GO");
 assert.equal(s.required,W6_REQUIRED_GATES.length);
 assert.equal(s.passed,0);
 assert.deepEqual(s.blockingGates,[...W6_REQUIRED_GATES]);
});
test("every gate needs a passing immutable commit-bound record",()=>{
 const initial=input();
 for(const gate of W6_REQUIRED_GATES){
  const altered={...initial,evidence:{...initial.evidence,[gate]:{...initial.evidence[gate],passed:false}}};
  const result=evaluate(altered);
  assert.equal(result.ready,false);
  assert.deepEqual(result.missing,[gate]);
 }
});
test("stale commit, missing URL, unverifiable timestamp and future evidence are rejected",()=>{
 const baseline=input();
 for(const broken of [
  {commit:"b".repeat(40)}, {url:"file:///tmp/approval"},
  {url:"http://internal.example.invalid"}, {checkedAt:"not-a-date"},
  {checkedAt:"2026-12-01T00:00:00Z"},
 ]) {
  const result=evaluate({...baseline,evidence:{...baseline.evidence,
   signedFounderReleaseApproval:{...baseline.evidence.signedFounderReleaseApproval,...broken}}});
  assert.equal(result.ready,false);
  assert.ok(result.missing.includes("signedFounderReleaseApproval"));
 }
 assert.equal(evaluate({...baseline,headSha:"unverified"}).ready,false);
});
test("unauthorized or non-independent reviewers cannot approve",()=>{
 const baseline=input();
 for(const alternative of [
  {...reviewer,authorized:false}, {...reviewer,independent:false},
  {id:"",independent:true,authorized:true},
 ]) assert.equal(evaluate({...baseline,reviewer:alternative}).ready,false);
});
test("complete synthetic evidence is only REVIEWABLE, never auto-deploy",()=>{
 const s=summarize(input());
 assert.equal(s.status,"REVIEWABLE_FOR_HUMAN_APPROVAL");
 assert.equal(s.blockingGates.length,0);
 assert.match(s.note,/separate authorized change/);
});
