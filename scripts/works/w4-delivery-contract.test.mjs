import test from "node:test";
import assert from "node:assert/strict";
import {evaluateTeamAssignment as assign,validateMilestoneTransition as move} from "./w4-delivery-contract.mjs";

const candidate=()=>({id:"member_001",active:true,eligible:true,conflictDeclared:false,
 verifiedSkills:["web","accessibility"],isMinor:false});
const supervisor=()=>({id:"mentor_001",active:true,verified:true,canSupervise:true});
const request=()=>({projectStage:"delivery",candidate:candidate(),supervisor:supervisor(),
 skillsRequired:["web"],conflictReviewed:true,independentApproval:true,
 reason:"Candidate has verified fit, fair review and qualified oversight"});
test("valid, qualified supervised assignment is advisory only",()=>{
 assert.equal(assign(request()).ok,true);
});
test("project acceptance, qualifications, conflict and supervisor checks fail closed",()=>{
 const base=request();
 for(const bad of [
   {projectStage:"proposal"}, {candidate:{...base.candidate,active:false}},
   {candidate:{...base.candidate,conflictDeclared:true}},
   {candidate:{...base.candidate,verifiedSkills:["javascript"]}},
   {candidate:{...base.candidate,id:"mentor_001"}},
   {supervisor:{...base.supervisor,canSupervise:false}},
   {conflictReviewed:false},{independentApproval:false},{reason:"too short"}
 ]) assert.equal(assign({...base,...bad}).ok,false);
});
test("minor contributors require explicit educator supervision",()=>{
 const base=request();
 assert.equal(assign({...base,candidate:{...base.candidate,isMinor:true}}).ok,false);
 assert.equal(assign({...base,candidate:{...base.candidate,isMinor:true},
   educatorSupervisionApproved:true}).ok,true);
});
const transition=()=>({from:"in_progress",to:"internal_review",
 actorRole:"contributor",reason:"Development completed for independent assessment"});
test("milestones reject skipping required independent QA",()=>{
 assert.equal(move(transition()).ok,true);
 assert.equal(move({...transition(),to:"client_review"}).ok,false);
 assert.equal(move({from:"internal_review",to:"client_review",actorRole:"reviewer",
   reason:"Independent review completed",reviewEvidence:"Evidence link and checks confirmed"}).ok,true);
});
test("final sign-off must be client-confirmed, lead-recorded and unblocked",()=>{
 const base={from:"client_review",to:"approved",actorRole:"lead",
   reason:"Recorded client signoff for exact delivered milestone",clientSignoff:true};
 assert.equal(move(base).ok,true);
 assert.equal(move({...base,clientSignoff:false}).ok,false);
 assert.equal(move({...base,hasUnresolvedBlocker:true}).ok,false);
 assert.equal(move({...base,actorRole:"contributor"}).ok,false);
 assert.equal(move({...base,to:"planned"}).ok,false);
});
test("blocked work cannot silently resume without authorized action",()=>{
 const base={from:"blocked",to:"in_progress",actorRole:"lead",
   reason:"Risk owner approved mitigation and release",hasUnresolvedBlocker:false};
 assert.equal(move(base).ok,true);
 assert.equal(move({...base,hasUnresolvedBlocker:true}).ok,false);
 assert.equal(move({...base,actorRole:"client"}).ok,false);
});
