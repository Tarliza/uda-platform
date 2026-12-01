import test from "node:test";
import assert from "node:assert/strict";
import { WORKS_STAGES, validateWorksTransition as validate } from "./lifecycle.mjs";
const reason = "Reviewed proposal, roles, evidence and client commitments";
const valid = (from,to,actorRole,extra={}) => validate({from,to,actorRole,reason,...extra});
test("contract defines nine distinct stages",()=> {
 assert.equal(WORKS_STAGES.length,9);
 assert.equal(new Set(WORKS_STAGES).size,9);
});
test("unauthorized roles, jumps and auditless changes fail closed",()=>{
 assert.deepEqual(valid("enquiry","accepted","lead"),{ok:false,reason:"invalid_transition"});
 assert.equal(valid("enquiry","discovery","client").reason,"unauthorized_role");
 assert.equal(validate({from:"enquiry",to:"discovery",actorRole:"intake",reason:"short"}).reason,"audit_reason_required");
 assert.equal(validate(null).reason,"invalid_input");
 assert.equal(valid("closed","delivery","lead").reason,"invalid_transition");
});
test("intake can move to discovery, but not award itself authority",()=>{
 assert.equal(valid("enquiry","discovery","intake").ok,true);
 assert.equal(valid("discovery","feasibility","intake").reason,"unauthorized_role");
});
test("commercial acceptance requires explicit scope, terms and capacity",()=>{
 const base={scopeApproved:true,termsAccepted:true,capacityApproved:true};
 assert.equal(valid("proposal","accepted","lead").reason,"acceptance_gates_unmet");
 for(const key of Object.keys(base)) {
  assert.equal(valid("proposal","accepted","lead",{...base,[key]:false}).ok,false);
 }
 assert.equal(valid("proposal","accepted","lead",base).ok,true);
});
test("independent review and explicit client sign-off gate handover",()=>{
 assert.equal(valid("delivery","client_review","lead",{independentReviewPassed:true}).reason,"unauthorized_role");
 assert.equal(valid("delivery","client_review","reviewer").reason,"independent_review_required");
 assert.equal(valid("delivery","client_review","reviewer",{independentReviewPassed:true}).ok,true);
 assert.equal(valid("client_review","handover","lead").reason,"client_acceptance_required");
 assert.equal(valid("client_review","handover","lead",{clientAcceptanceRecorded:true}).ok,true);
 assert.equal(valid("handover","closed","lead").reason,"handover_acknowledgement_required");
 assert.equal(valid("handover","closed","lead",{handoverAcknowledged:true}).ok,true);
});
test("revision, cancellation and closure are bounded and auditable",()=>{
 assert.equal(valid("client_review","delivery","lead").ok,true);
 assert.equal(valid("proposal","discovery","lead").ok,true);
 assert.equal(valid("enquiry","closed","lead").ok,true);
 assert.equal(valid("enquiry","closed","intake").ok,false);
});
