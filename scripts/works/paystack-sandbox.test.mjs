import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHmac} from "node:crypto";
import ts from "typescript";
const source=readFileSync(new URL("../../src/lib/works/paystack-sandbox.ts",import.meta.url),"utf8");
const js=ts.transpileModule(source,{compilerOptions:{
 target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext
}}).outputText;
const {verifyPaystackSignature,parseVerifiedPaystackTransaction,makePaymentReference}=
 await import("data:text/javascript;base64,"+Buffer.from(js).toString("base64"));

test("signed test event valid; tampered body and malformed signature denied",()=>{
 const secret="sk_test_synthetic_do_not_use";
 const body=Buffer.from(JSON.stringify({event:"charge.success",data:{amount:15000}}));
 const sig=createHmac("sha512",secret).update(body).digest("hex");
 assert.equal(verifyPaystackSignature(body,sig,secret),true);
 assert.equal(verifyPaystackSignature(Buffer.from(body.toString()+" "),sig,secret),false);
 assert.equal(verifyPaystackSignature(body,"invalid",secret),false);
 assert.equal(verifyPaystackSignature(body,sig,""),false);
 assert.equal(verifyPaystackSignature(body,null,secret),false);
});
const expected={reference:"uda_sbx_123",amount:15000,currency:"ZAR"};
const response={status:true,data:{
 domain:"test",status:"success",reference:"uda_sbx_123",amount:15000,
 currency:"ZAR",id:123456
}};
test("only verified successful Paystack test transactions with exact invoice amount pass",()=>{
 assert.deepEqual(parseVerifiedPaystackTransaction(response,expected),{
 reference:"uda_sbx_123",amount:15000,currency:"ZAR",providerId:"123456"
 });
 for(const wrong of [
  {domain:"live"},{status:"pending"},{reference:"other"},
  {amount:14999},{currency:"NGN"},{id:"unknown"},{amount:"15000"}
 ]){
  assert.equal(parseVerifiedPaystackTransaction(
    {status:true,data:{...response.data,...wrong}},expected),null);
 }
 assert.equal(parseVerifiedPaystackTransaction({status:false,data:response.data},expected),null);
 assert.equal(parseVerifiedPaystackTransaction(null,expected),null);
});
test("payment reference is derived only from canonical invoice UUID",()=>{
 assert.equal(makePaymentReference("00000000-0000-4000-8000-000000000001"),
  "uda_sbx_00000000000040008000000000000001");
 assert.throws(()=>makePaymentReference("../../fake"));
});
