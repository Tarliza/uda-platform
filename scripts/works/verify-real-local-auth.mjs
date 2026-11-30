#!/usr/bin/env node
/**
 * LOCAL SUPABASE ONLY. Uses real GoTrue/Auth sessions and REST RLS.
 * No hosted URL, no live identity, no shared secrets written to disk.
 * Must run against an isolated local stack with W2 schema applied.
 */
import {createClient} from "@supabase/supabase-js";
import {randomBytes} from "node:crypto";

const base=process.env.UDA_LOCAL_API_URL;
const anon=process.env.UDA_LOCAL_ANON_KEY;
const service=process.env.UDA_LOCAL_SERVICE_ROLE_KEY;
const localhost=(url)=>{
 try{
  const u=new URL(url);
  return u.protocol==="http:"&&
   (u.hostname==="127.0.0.1"||u.hostname==="localhost")&&
   u.username===""&&u.password===""&&u.pathname==="/"&&
   u.search===""&&u.hash==="";
 }catch{return false;}
};
if(!localhost(base)||!anon||!service){
 console.error("REFUSED: set valid localhost-only UDA_LOCAL_API_URL and LOCAL keys.");
 process.exit(2);
}
if(process.env.UDA_LOCAL_RLS_TEST_CONFIRM!=="synthetic-only"){
 console.error("REFUSED: UDA_LOCAL_RLS_TEST_CONFIRM=synthetic-only required.");
 process.exit(2);
}
const config={auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}};
const admin=createClient(base,service,config);
const publicClient=createClient(base,anon,config);
const users=[];
const grants=[];
const assert=(ok,message)=>{if(!ok)throw new Error("FAIL: "+message);};
const id=randomBytes(7).toString("hex");
const email=(name)=>`uda-local-${id}-${name}@example.invalid`;
const pwd=()=>randomBytes(24).toString("hex")+"Aa!9";
async function create(name){
 const password=pwd();
 const {data,error}=await admin.auth.admin.createUser({
  email:email(name),password,email_confirm:true,
  user_metadata:{test_only:true}
 });
 assert(!error&&data?.user,"create local Auth identity "+name+": "+error?.message);
 users.push(data.user.id);
 const session=createClient(base,anon,config);
 const result=await session.auth.signInWithPassword({
  email:email(name),password
 });
 assert(!result.error&&result.data.user?.id===data.user.id,
  "sign in local Auth identity "+name+": "+result.error?.message);
 return {id:data.user.id,session};
}
async function visibility(session,requestedId,allowPermissionDenied=false){
 const {data,error}=await session.from("works_staff_grants")
 .select("user_id,role,active").eq("user_id",requestedId);
 if(error&&allowPermissionDenied)return [];
 assert(!error,"staff RLS query "+error?.message);
 return data??[];
}
let success=false;
try{
 const {error:schemaError}=await admin.from("works_staff_grants")
  .select("user_id").limit(1);
 assert(!schemaError,
  "W2 schema missing; apply the review SQL to an ISOLATED local Supabase stack first: "+schemaError?.message);
 const {error:linkSchemaError}=await admin.from("works_client_identity_links")
  .select("client_id").limit(1);
 assert(!linkSchemaError,
  "Client identity review schema missing from local staging: "+linkSchemaError?.message);

 const a=await create("a");
 const b=await create("b");
 const anonymous=await visibility(publicClient,a.id,true);
 assert(anonymous.length===0,"anonymous should see no staff rows");
 const before=await visibility(b.session,a.id);
 assert(before.length===0,"other Auth identity cannot read any ungranted record");
 console.log("PASS: two real, email-confirmed local Auth identities sign in independently");

 const {error:grantError}=await admin.from("works_staff_grants").insert({
  user_id:a.id,role:"intake",active:true
 });
 assert(!grantError,"privileged synthetic test grant "+grantError?.message);
 grants.push(a.id);
 const visibleA=await visibility(a.session,a.id);
 const hiddenB=await visibility(b.session,a.id);
 assert(visibleA.length===1&&visibleA[0].user_id===a.id&&
   visibleA[0].active===true,"own active staff grant must be visible");
 assert(hiddenB.length===0,"cross-identity staff grant must be hidden");
 assert((await visibility(publicClient,a.id,true)).length===0,
   "anonymous staff grant must be hidden");
 console.log("PASS: authenticated user sees own grant, other account/anonymous cannot");

 const {error:selfPromotionError}=await a.session.from("works_staff_grants")
  .update({role:"lead"}).eq("user_id",a.id);
 assert(!selfPromotionError||selfPromotionError.code==="42501"||selfPromotionError.code==="PGRST301",
  "unexpected self-promotion response: "+selfPromotionError?.message);
 const {error:crossRoleError}=await b.session.from("works_staff_grants")
  .update({role:"lead"}).eq("user_id",a.id);
 assert(!crossRoleError||crossRoleError.code==="42501"||crossRoleError.code==="PGRST301",
  "unexpected cross-account role write response: "+crossRoleError?.message);
 const {data:unchanged,error:unchangedError}=await admin.from("works_staff_grants")
  .select("role,active").eq("user_id",a.id).single();
 assert(!unchangedError&&unchanged?.role==="intake"&&unchanged.active===true,
  "denied role writes must not change the privileged grant");
 console.log("PASS: self-promotion and cross-account staff role mutation denied");


 const {error:revokeError}=await admin.from("works_staff_grants")
 .update({active:false}).eq("user_id",a.id);
 assert(!revokeError,"revoke synthetic grant");
 assert((await visibility(a.session,a.id)).length===1,
 "revoked own row must remain visible to self for explicit status");
 const after=(await visibility(a.session,a.id))[0];
 assert(after.active===false,"revoked grant must be inactive immediately");
 console.log("PASS: currently signed-in session observes immediate live DB revocation");

 const {data:clientA,error:clientError}=await a.session.from("works_client_identity_links")
 .select("client_id").limit(1);
 // No SELECT grant is the stronger approved outcome; an empty RLS result
 // is also acceptable if that deployment exposes an invoker-only view.
 assert(!!clientError||(Array.isArray(clientA)&&clientA.length===0),
  "unprovisioned account must not see client identity links");
 console.log("PASS: unprovisioned real Auth session sees no private client identities");

 success=true;
}finally{
 // Avoid leaving test grants/accounts behind even if an assertion fails.
 for(const user of grants){
  const {error}=await admin.from("works_staff_grants").delete().eq("user_id",user);
  if(error)console.error("Cleanup grant failed; manual LOCAL cleanup needed:",error.message);
 }
 for(const user of users){
  const {error}=await admin.auth.admin.deleteUser(user);
  if(error)console.error("Cleanup local Auth identity failed; manual cleanup needed:",error.message);
 }
 console.log("Local Auth test cleanup attempted for",users.length,"test identities");
}
if(success)console.log("PASS: real local Auth/RLS isolation and revocation; no hosted environment touched");
