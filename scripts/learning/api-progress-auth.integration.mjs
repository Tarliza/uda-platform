import assert from "node:assert/strict";
import {createHmac} from "node:crypto";
import {execFileSync} from "node:child_process";
import test from "node:test";

assert.equal(process.env.UDA_DISPOSABLE_PROGRESS_API, "1", "Never run against hosted API");
const secret = process.env.UDA_CI_JWT_SECRET;
assert.ok(secret?.length >= 32, "Requires ephemeral signing secret");
const origin = "http://127.0.0.1:35431/learner_unit_progress";
const ids = [
 "00000000-0000-4000-8000-000000000001",
 "00000000-0000-4000-8000-000000000002",
 "00000000-0000-4000-8000-000000000003",
 "00000000-0000-4000-8000-000000000004",
 "00000000-0000-4000-8000-000000000005",
];
function jwt(sub, expiryOffset=120) {
 const b64=value=>Buffer.from(JSON.stringify(value)).toString("base64url");
 const prefix=b64({alg:"HS256",typ:"JWT"})+"."+b64({sub,role:"authenticated",exp:Math.floor(Date.now()/1000)+expiryOffset});
 return prefix+"."+createHmac("sha256",secret).update(prefix).digest("base64url");
}
async function query({sub,method="GET",path="",body,exp=120,rawToken}={}) {
 const res=await fetch(origin+path,{
  method,redirect:"error",signal:AbortSignal.timeout(8000),
  headers:{
   "Content-Type":"application/json",
   Prefer:"return=representation",
   ...(sub || rawToken ? {Authorization:"Bearer "+(rawToken??jwt(sub,exp))}:{}),
  },
  body:body===undefined?undefined:JSON.stringify(body),
 });
 const payload=await res.json().catch(()=>null);
 return {status:res.status,payload};
}
const own = (id, unit="intro", status="in_progress", revision=0) => ({
 user_id:id,pathway_key:"web-development",unit_key:unit,status,revision,
});
function admin(sql) {
 // SQL is fixed internal fixture strings only; never derive from client inputs.
 return execFileSync("psql",["-X","-v","ON_ERROR_STOP=1",
  "-h","127.0.0.1","-U","postgres","-d","uda_ci_only","-c",sql],{encoding:"utf8"});
}

test("signed JWT PostgREST: own insert/read, other user isolation, optimistic writes, revocation",async()=>{
 const alex=ids[0],bella=ids[1],pending=ids[2],minor=ids[3];
 const none=await query({sub:alex});
 assert.equal(none.status,200);
 assert.deepEqual(none.payload,[]);

 const newProgress=await query({sub:alex,method:"POST",body:own(alex)});
 assert.equal(newProgress.status,201,JSON.stringify(newProgress.payload));
 assert.deepEqual(newProgress.payload.map(x=>({unit:x.unit_key,status:x.status,rev:x.revision})),
  [{unit:"intro",status:"in_progress",rev:0}]);

 const bRead=await query({sub:bella});
 assert.equal(bRead.status,200);
 assert.deepEqual(bRead.payload,[]);
 const bTargeted=await query({sub:bella,path:"?user_id=eq."+alex});
 assert.deepEqual(bTargeted.payload,[]);
 const bWrite=await query({sub:bella,method:"PATCH",path:"?user_id=eq."+alex,
  body:{status:"completed",revision:1}});
 assert.equal(bWrite.status,200);
 assert.deepEqual(bWrite.payload,[]);
 const bInsert=await query({sub:bella,method:"POST",body:own(alex,"html-content")});
 assert.ok([401,403].includes(bInsert.status),JSON.stringify(bInsert));

 for(const sub of [pending,minor,ids[4]]){
  const read=await query({sub});
  assert.equal(read.status,200);
  assert.deepEqual(read.payload,[]);
  const insert=await query({sub,method:"POST",body:own(sub)});
  assert.ok([401,403].includes(insert.status),"pending, minor or unverified insert rejected: "+JSON.stringify(insert));
 }
 const noProfile=await query({sub:"00000000-0000-4000-8000-000000000099"});
 assert.deepEqual(noProfile.payload,[]);

 const completed=await query({sub:alex,method:"PATCH",
  path:"?user_id=eq."+alex+"&unit_key=eq.intro&revision=eq.0",
  body:{status:"completed",revision:1}});
 assert.equal(completed.status,200,JSON.stringify(completed.payload));
 assert.equal(completed.payload.length,1);
 assert.equal(completed.payload[0].revision,1);
 const stale=await query({sub:alex,method:"PATCH",
  path:"?user_id=eq."+alex+"&unit_key=eq.intro&revision=eq.0",
  body:{status:"in_progress",revision:1}});
 assert.equal(stale.status,200);
 assert.deepEqual(stale.payload,[]);

 const badJump=await query({sub:alex,method:"PATCH",
  path:"?user_id=eq."+alex+"&unit_key=eq.intro&revision=eq.1",
  body:{status:"in_progress",revision:99}});
 assert.equal(badJump.status,400,JSON.stringify(badJump.payload));

 const illegalOwner=await query({sub:alex,method:"PATCH",path:"?unit_key=eq.intro",
  body:{user_id:bella}});
 assert.ok([400,401,403].includes(illegalOwner.status),JSON.stringify(illegalOwner));
 const badUnit=await query({sub:alex,method:"POST",body:own(alex,"not-a-real-unit")});
 assert.equal(badUnit.status,400);
 const again=await query({sub:alex,method:"POST",body:own(alex)});
 assert.equal(again.status,409,"Unique key prevents duplicate insert");

 const sessionBefore=await query({sub:alex});
 assert.equal(sessionBefore.payload[0].status,"completed");
 admin("UPDATE public.member_profiles SET account_status='suspended' WHERE user_id='"+alex+"'");
 const after=await query({sub:alex});
 assert.equal(after.status,200);
 assert.deepEqual(after.payload,[],"existing JWT loses access after suspension");
 const afterWrite=await query({sub:alex,method:"PATCH",path:"?user_id=eq."+alex,
  body:{status:"in_progress",revision:2}});
 assert.equal(afterWrite.status,200);
 assert.deepEqual(afterWrite.payload,[]);
 const afterInsert=await query({sub:alex,method:"POST",body:own(alex,"html-content")});
 assert.ok([401,403].includes(afterInsert.status),"revoked writer denied");
 // Leave a real row belonging to a different ACTIVE member to prove
 // anonymous reads don't simply succeed because the database is empty.
 const bNew=await query({sub:bella,method:"POST",body:own(bella,"intro")});
 assert.equal(bNew.status,201,JSON.stringify(bNew));
});

test("anonymous access reveals no active learner records and cannot write",async()=>{
 // RLS can present an empty collection rather than an HTTP error.
 const result=await query({});
 assert.ok([200,401,403].includes(result.status),JSON.stringify(result));
 if(result.status===200) assert.deepEqual(result.payload,[]);
 const write=await query({method:"POST",body:own(ids[1],"html-content")});
 assert.ok([401,403].includes(write.status),JSON.stringify(write));
});
test("expired and malformed JWTs are rejected",async()=>{
 for(const args of [{sub:ids[1],exp:-3600},{rawToken:"not.a.jwt"}]){
  const result=await query(args);
  assert.ok([401,403].includes(result.status),JSON.stringify(result));
 }
});
