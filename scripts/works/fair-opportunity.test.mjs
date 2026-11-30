import test from "node:test";
import assert from "node:assert/strict";
import { rankWorksCandidates as rank } from "./fair-opportunity.mjs";
const base=(id,extra={})=>({
 id, verified:true, active:true, conflictDeclared:false, supervisorApproved:true,
 paidOpportunities:0, skills:["web","accessibility"], ...extra,
});
test("fit and fewer past paid opportunities determine recommendation order",()=>{
 const r=rank([base("member_2",{paidOpportunities:3}),base("member_3",{paidOpportunities:1}),base("member_1",{paidOpportunities:1})],["web"]);
 assert.deepEqual(r.eligible.map(x=>x.id),["member_1","member_3","member_2"]);
});
test("conflicted and unverified applicants cannot appear as eligible",()=>{
 const r=rank([base("trusted_1"),base("conflict_2",{conflictDeclared:true}),base("notfound_3",{verified:false}),base("inactive_4",{active:false}),base("unsupervised_5",{supervisorApproved:false})],["web"]);
 assert.deepEqual(r.eligible.map(x=>x.id),["trusted_1"]);
 assert.equal(r.excluded.length,4);
});
test("skills baseline and missing conflict declarations fail closed",()=>{
 const r=rank([base("insufficient",{skills:["web"]}),base("undeclared",{conflictDeclared:null}),base("valid_1")],["web","accessibility"]);
 assert.deepEqual(r.eligible.map(x=>x.id),["valid_1"]);
});
test("bad counters, duplicates and missing requirements fail closed",()=>{
 assert.equal(rank([base("one")],[]).error,"invalid_input");
 const r=rank([base("first"),base("first"),base("bad_2",{paidOpportunities:-1}),base("bad_3",{paidOpportunities:1.5})],["web"]);
 assert.equal(r.eligible.length,1);
 assert.equal(r.excluded.length,3);
});
