import test from "node:test";
import assert from "node:assert/strict";
import {validateProposalDraft as validate,evaluateProposalAcceptance as acceptance} from "./proposal-validation.mjs";
const sample=()=>({
 title:"Business information website",summary:"Build a small responsive site for a fictional community organisation.",
 deliverables:["Mobile-friendly homepage","Services and contact information"],
 exclusions:["E-commerce and payment processing"],
 dependencies:["Client supplies approved copy and image licences"],
 milestones:[{sequence:1,label:"First accessible preview",acceptanceCriteria:"Client reviews layout, content and navigation"}],
 revisionsIncluded:2,supportDays:14,priceCents:650000,thirdPartyCostsCents:0,
 currency:"ZAR",validUntil:"2027-01-31",termsVersion:"terms-draft-v1",privacyVersion:"privacy-draft-v1",
});
test("valid complete scope is admitted only as a draft",()=>{
 const result=validate(sample());
 assert.equal(result.ok,true);
 assert.equal(result.value.priceCents,650000);
});
test("incomplete scope and unauthorized fields fail closed",()=>{
 for(const patch of [
  {exclusions:[]},{dependencies:[]},{deliverables:["x"]},
  {milestones:[{sequence:2,label:"Wrong ordering",acceptanceCriteria:"Client approves detailed pages"}]},
  {actorRole:"lead"},{accepted:true},{clientId:"invented"},
 ]) {
  assert.equal(validate({...sample(),...patch}).ok,false);
 }
});
test("invalid commercial amounts and expiry fail closed",()=>{
 for(const patch of [
  {priceCents:-1},{priceCents:1.25},{thirdPartyCostsCents:Infinity},
  {currency:"USD"},{revisionsIncluded:25},{supportDays:366},
  {validUntil:"not-a-date"},
 ]) assert.equal(validate({...sample(),...patch}).ok,false);
});
const issued=()=>({status:"issued",version:1,scopeDigest:"a".repeat(64),validUntil:"2027-01-31"});
const evidence=()=>({proposal:issued(),now:"2027-01-01T10:00:00Z",
 clientConsent:true,clientIdentityVerified:true,
 clientApprovalEvidence:"Client reviewed proposal version and approved its scope",
 leadApproved:true,capacityApproved:true});
test("human identity and both operator gates are required",()=>{
 assert.equal(acceptance(evidence()).ok,true);
 for(const patch of [
  {clientConsent:false},{clientIdentityVerified:false},
  {clientApprovalEvidence:""},{leadApproved:false},{capacityApproved:false},
 ]) assert.equal(acceptance({...evidence(),...patch}).ok,false);
});
test("expired, draft or changed-version proposals cannot be approved",()=>{
 for(const patch of [
  {now:"2027-02-01T00:00:00Z"},
  {proposal:{...issued(),status:"draft"}},
  {proposal:{...issued(),version:0}},
  {proposal:{...issued(),scopeDigest:"short"}},
 ]) assert.equal(acceptance({...evidence(),...patch}).ok,false);
});
