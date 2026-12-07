import assert from "node:assert/strict";
import {randomBytes} from "node:crypto";
import {execFileSync} from "node:child_process";
import test from "node:test";

assert.equal(process.env.UDA_DISPOSABLE_SUPABASE_AUTH,"1","Never run with hosted Supabase");
const origin=process.env.UDA_LOCAL_SUPABASE_URL||"http://127.0.0.1:54321";
const database=process.env.UDA_LOCAL_SUPABASE_DB_URL||"postgres://postgres:postgres@127.0.0.1:54322/postgres";
assert.match(origin,/^http:\/\/127\.0\.0\.1:\d+$/,"local loopback Supabase URL required");
assert.match(database,/^postgres:\/\/postgres:postgres@127\.0\.0\.1:\d+\/postgres$/,"local loopback database URL required");
const key=process.env.UDA_LOCAL_ANON_KEY;
const service=process.env.UDA_LOCAL_SERVICE_KEY;
assert.ok(key && key.length>20,"local stack anon key required");
assert.ok(service && service.length>20,"local stack service key required (disposable stack only)");
function sql(stmt) {
 return execFileSync("psql",["-X","-v","ON_ERROR_STOP=1",database,"-c",stmt],{encoding:"utf8"});
}
async function req(path,token,method="GET",body,prefer,requestKey=key) {
 let r;
 try {
  r=await fetch(origin+path,{
   method,redirect:"error",signal:AbortSignal.timeout(30000),
   headers:{apikey:requestKey,"Content-Type":"application/json",
    ...(token?{Authorization:"Bearer "+token}:{}),
    ...(prefer?{Prefer:prefer}:{})},
   body:body===undefined?undefined:JSON.stringify(body),
  });
 } catch(error) {
  if(error instanceof Error) error.message=method+" "+path+": "+error.message;
  throw error;
 }
 return {status:r.status,payload:await r.json().catch(()=>null)};
}
async function session(label) {
 const creds={email:label+"@example.test",password:randomBytes(20).toString("hex")};
 const created=await req("/auth/v1/admin/users",service,"POST",{...creds,email_confirm:true},undefined,service);
 assert.equal(created.status,200,"create disposable test user "+label);
 const signed=await req("/auth/v1/token?grant_type=password",undefined,"POST",creds);
 assert.equal(signed.status,200,"disposable Auth sign in");
 assert.match(signed.payload.access_token,/^[\w.-]+$/);
 return {...signed.payload,user:created.payload};
}
function provision(user,username,status,isMinor=false,verifiedAdult=status==="active"&&!isMinor) {
 // UUIDs are produced by local GoTrue, never accepted from HTTP user input.
 assert.match(user.id,/^[0-9a-f-]{36}$/i);
 assert.match(username,/^[a-z][a-z0-9_]{2,29}$/);
 assert.ok(["pending","active"].includes(status));
 sql("INSERT INTO public.member_profiles(user_id,username,account_status,is_minor) "+
  "VALUES ('"+user.id+"','"+username+"','"+status+"',"+isMinor+")");
 if(verifiedAdult){
  sql("INSERT INTO private.member_identity(user_id,date_of_birth,adult_verified_at,identity_verified_at) "+
   "VALUES ('"+user.id+"','1980-01-01',now(),now())");
 }
}
const table="/rest/v1/learner_unit_progress";
const row=(id,unit="intro",status="in_progress",revision=0)=>({
 user_id:id,pathway_key:"web-development",unit_key:unit,status,revision,
});
async function get(token) {
 return req(table+"?select=user_id,pathway_key,unit_key,status,revision",token);
}

test("real local GoTrue issued and refreshed sessions obey protected progress RLS",async()=>{
 const a=await session("progress-a");
 const b=await session("progress-b");
 const p=await session("progress-pending");
 const m=await session("progress-minor");
 const u=await session("progress-unverified");
 provision(a.user,"auth_alex","active");
 provision(b.user,"auth_bella","active");
 provision(p.user,"auth_pending","pending");
 provision(m.user,"auth_minor","active",true);
 provision(u.user,"auth_unverified","active",false,false);

 const who=await req("/auth/v1/user",a.access_token);
 assert.equal(who.status,200);
 assert.equal(who.payload.id,a.user.id);
 assert.deepEqual((await get(a.access_token)).payload,[]);

 const create=await req(table,a.access_token,"POST",row(a.user.id),"return=representation");
 assert.equal(create.status,201,JSON.stringify(create));
 assert.equal(create.payload.length,1);
 assert.equal(create.payload[0].unit_key,"intro");
 const aRead=await get(a.access_token);
 assert.equal(aRead.status,200);
 assert.equal(aRead.payload.length,1);
 assert.equal((await get(b.access_token)).payload.length,0);

 for(const blocked of [p,m,u]){
  assert.deepEqual((await get(blocked.access_token)).payload,[]);
  const denied=await req(table,blocked.access_token,"POST",row(blocked.user.id),"return=representation");
  assert.ok([401,403].includes(denied.status),JSON.stringify(denied));
 }
 const cross=await req(table,b.access_token,"POST",row(a.user.id,"html-content"),"return=representation");
 assert.ok([401,403].includes(cross.status),JSON.stringify(cross));

 const updated=await req(table+"?user_id=eq."+a.user.id+"&unit_key=eq.intro&revision=eq.0",
  a.access_token,"PATCH",{status:"completed",revision:1},"return=representation");
 assert.equal(updated.status,200,JSON.stringify(updated));
 assert.equal(updated.payload[0].revision,1);
 const stale=await req(table+"?user_id=eq."+a.user.id+"&unit_key=eq.intro&revision=eq.0",
  a.access_token,"PATCH",{status:"in_progress",revision:1},"return=representation");
 assert.equal(stale.status,200);
 assert.deepEqual(stale.payload,[]);

 const renewed=await req("/auth/v1/token?grant_type=refresh_token",undefined,"POST",{refresh_token:a.refresh_token});
 assert.equal(renewed.status,200,JSON.stringify(renewed));
 assert.equal((await get(renewed.payload.access_token)).payload[0].status,"completed");

 // Actual local Auth access JWT still sees current account restriction.
 sql("UPDATE public.member_profiles SET account_status='suspended' WHERE user_id='"+a.user.id+"'");
 assert.deepEqual((await get(renewed.payload.access_token)).payload,[]);
 const after=await req(table,renewed.payload.access_token,"POST",row(a.user.id,"html-content"));
 assert.ok([401,403].includes(after.status));

 const logout=await req("/auth/v1/logout",renewed.payload.access_token,"POST",{});
 assert.equal(logout.status,204);
 const refreshAfter=await req("/auth/v1/token?grant_type=refresh_token",undefined,
  "POST",{refresh_token:renewed.payload.refresh_token});
 assert.ok([400,401,403].includes(refreshAfter.status));

 assert.equal((await get(b.access_token)).status,200);
 assert.deepEqual((await get(b.access_token)).payload,[]);
});
