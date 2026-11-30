import test from "node:test";
import assert from "node:assert/strict";
import {validateBillingDraft as billing,evaluateFinancialTransition as finance,
  evaluateHandover as handover,validateSupportTicket as ticket} from "./w5-finance-handover-contract.mjs";
const draft=()=>({projectRef:"UDA-W5-SYNTH",proposalVersion:1,currency:"ZAR",
 description:"A synthetic information website for a fictional client.",
 subtotalCents:500000,taxCents:0,thirdPartyCents:25000,
 dueDate:"2027-01-15",termsVersion:"draft-terms-v1"});
test("draft invoice calculates integer-cent totals without issuing anything",()=>{
 assert.deepEqual(billing(draft()),{ok:true,reason:"unissued_draft_only",totalCents:525000});
});
test("financial proposal rejects injection, negative totals and unapproved tax assumptions",()=>{
 for(const patch of [{status:"paid"},{customerId:"spoof"},{currency:"USD"},
  {taxCents:-1},{subtotalCents:1.5},{subtotalCents:10_000_000_001},
  {dueDate:"tomorrow"},{proposalVersion:0}])
  assert.equal(billing({...draft(),...patch}).ok,false);
});
const approved=()=>({from:"draft",to:"approved_for_issue",actorRole:"finance",
 reason:"Authorized commercial owner reviewed legal invoice obligations",
 financeApproved:true});
test("invoice issuance requires finance approval, and arbitrary jumps fail",()=>{
 assert.equal(finance(approved()).ok,true);
 assert.equal(finance({...approved(),financeApproved:false}).ok,false);
 assert.equal(finance({...approved(),actorRole:"client"}).ok,false);
 assert.equal(finance({...approved(),to:"paid"}).ok,false);
});
test("payment and refund status require provider evidence and refund authority",()=>{
 const paid={from:"issued",to:"paid",actorRole:"finance",
  reason:"Provider payment event reconciled with exact invoice",providerVerified:true,
  paymentReference:"synthetic-provider-event-1"};
 assert.equal(finance(paid).ok,true);
 assert.equal(finance({...paid,providerVerified:false}).ok,false);
 assert.equal(finance({...paid,paymentReference:""}).ok,false);
 const refund={...paid,from:"paid",to:"refunded",refundApproval:true};
 assert.equal(finance(refund).ok,true);
 assert.equal(finance({...refund,refundApproval:false}).ok,false);
});
const completion=()=>({actorRole:"lead",milestonesApproved:true,clientAccepted:true,
 qaEvidence:"Mobile, keyboard, security and backup checks recorded",
 ownershipDocumented:true,accessTransferred:true,backupVerified:true,
 supportPlanAcknowledged:true});
test("handover requires client signoff, QA, assets, backup and support",()=>{
 assert.equal(handover(completion()).ok,true);
 for(const key of ["milestonesApproved","clientAccepted","ownershipDocumented",
  "accessTransferred","backupVerified","supportPlanAcknowledged"])
  assert.equal(handover({...completion(),[key]:false}).ok,false);
 assert.equal(handover({...completion(),actorRole:"contributor"}).ok,false);
});
test("support tickets reject forged status, missing context and unbounded fields",()=>{
 const v={projectRef:"UDA-W5-SYNTH",category:"bug",priority:"normal",
 summary:"Responsive navigation issue",description:"A fictional mobile menu fails in portrait mode."};
 assert.equal(ticket(v).ok,true);
 assert.equal(ticket({...v,status:"resolved"}).ok,false);
 assert.equal(ticket({...v,priority:"critical"}).ok,false);
 assert.equal(ticket({...v,description:"short"}).ok,false);
});
