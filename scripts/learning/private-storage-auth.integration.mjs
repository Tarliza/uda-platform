import assert from "node:assert/strict";
import {randomBytes,randomUUID} from "node:crypto";
import {execFileSync} from "node:child_process";
import {createClient} from "@supabase/supabase-js";

assert.equal(process.env.UDA_DISPOSABLE_PROJECT_STORAGE,"1","Disposable-only guard required");
const url=process.env.UDA_LOCAL_SUPABASE_URL??"http://127.0.0.1:54321";
const key=process.env.UDA_LOCAL_ANON_KEY;
assert.ok(key?.length>20,"Missing disposable local anon key");
const bucket="uda-project-evidence-private";
const db=process.env.UDA_LOCAL_SUPABASE_DATABASE_URL??"postgres://postgres:postgres@127.0.0.1:54322/postgres";
const sql=(statement)=>{
 const container=process.env.UDA_LOCAL_PSQL_CONTAINER;
 const args=container
  ?["exec",container,"psql","-X","-v","ON_ERROR_STOP=1","-U","postgres","-d","postgres","-c",statement]
  :["-X","-v","ON_ERROR_STOP=1",db,"-c",statement];
 return execFileSync(container?"docker":"psql",args,{encoding:"utf8"});
};
async function account(label,status="active",minor=false,verifiedAdult=status==="active"&&!minor){
 const client=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
 const email=label+"@example.test", password=randomBytes(20).toString("hex");
 const {data:signup,error:signupError}=await client.auth.signUp({email,password});
 assert.ifError(signupError);
 assert.ok(signup.user?.id);
 const {data:login,error:loginError}=await client.auth.signInWithPassword({email,password});
 assert.ifError(loginError);
 assert.ok(login.session?.access_token);
 sql("INSERT INTO public.member_profiles(user_id,username,account_status,is_minor) VALUES ('"+
   login.user.id+"','"+label+"','"+status+"',"+minor+")");
 if(verifiedAdult){
  sql("INSERT INTO private.member_identity(user_id,date_of_birth,adult_verified_at,identity_verified_at) VALUES ('"+
   login.user.id+"','1980-01-01',now(),now())");
 }
 return {client,id:login.user.id,token:login.session.access_token};
}
const content="UDA test project notes: This is a plain-text file with examples and no secrets.\n";
function path(id){return id+"/"+randomUUID()+".txt";}
async function upload(actor,key,options={}){
 return actor.client.storage.from(bucket).upload(key,new Blob([content],{type:"text/plain"}),
  {contentType:"text/plain",upsert:false,...options});
}
async function download(actor,key){
 return actor.client.storage.from(bucket).download(key);
}
function denied(result,detail){
 assert.ok(result.error,detail+": unexpected success");
}
const learner=await account("storage_learner");
const stranger=await account("storage_stranger");
const mentor=await account("storage_mentor");
const otherMentor=await account("storage_othermentor");
const pending=await account("storage_pending","pending");
const minor=await account("storage_minor","active",true);
const unverified=await account("storage_unverified","active",false,false);
const submission=randomUUID();
sql("INSERT INTO public.learner_project_submissions(id,learner_id,pathway_key,project_key,evidence_text,attempt_number) "+
 "VALUES ('"+submission+"','"+learner.id+"','web-development','first-web-page',"+
 "'My first project includes a heading and button with accessibility tests across small screens.',1)");
denied(await upload(learner,path(submission)),"unreserved owner upload");
const blockedReservation=await stranger.client.rpc("reserve_uda_project_file",{p_submission_id:submission});
denied(blockedReservation,"unrelated adult cannot reserve project slot");
const {data:object,error:reserveError}=await learner.client.rpc(
 "reserve_uda_project_file",{p_submission_id:submission});
assert.ifError(reserveError);
assert.ok(object?.startsWith(submission+"/"),"slot creates path inside exact submission");
const secondReservation=await learner.client.rpc("reserve_uda_project_file",{p_submission_id:submission});
assert.ifError(secondReservation.error);
assert.equal(secondReservation.data,object,"reservation is idempotent and unique");
denied(await upload(learner,path(submission)),"second owner path bypasses atomic slot");
denied(await upload(stranger,object),"nonowner forged object path");
denied(await upload(pending,path(submission)),"pending account upload");
denied(await upload(minor,path(submission)),"minor account upload");
denied(await upload(unverified,path(submission)),"unverified adult upload");
denied(await unverified.client.rpc("reserve_uda_project_file",{p_submission_id:submission}),
 "unverified adult file reservation");
denied(await upload(learner,"../"+randomUUID()+".txt"),"path traversal");
denied(await upload(learner,submission+"/"+randomUUID()+".html"),"HTML extension");
denied(await learner.client.storage.from(bucket).upload(path(submission),
  new Blob(["A".repeat(70000)],{type:"text/plain"}),
  {contentType:"text/plain",upsert:false}),"oversized object");
denied(await learner.client.storage.from(bucket).upload(path(submission),
  new Blob(["<html>unsafe payload</html>"],{type:"text/html"}),
  {contentType:"text/html",upsert:false}),"disallowed MIME");
const ok=await upload(learner,object);
assert.ifError(ok.error);
const confirmation=await learner.client.rpc("confirm_uda_project_file",{p_submission_id:submission});
assert.ifError(confirmation.error);
assert.equal(confirmation.data,true,"trusted DB confirms stored file");
const {data:slotRows,error:slotReadError}=await learner.client.from("uda_project_file_slots")
 .select("object_key,confirmed_at").eq("submission_id",submission);
assert.ifError(slotReadError);
assert.equal(slotRows?.length,1);
assert.equal(slotRows[0].object_key,object);
assert.ok(slotRows[0].confirmed_at,"confirmed audit timestamp saved");
// Request-only privacy workflow. No account can directly delete the object.
const requestPayload={
 submission_id:submission,owner_id:learner.id,
 reason:"Please review removal of this private test attachment after a retention and appeal check."
};
const forged=await stranger.client.from("uda_project_evidence_deletion_requests")
 .insert({...requestPayload,owner_id:stranger.id});
denied(forged,"stranger requests deletion of another learner's confirmed file");
const wrongSubmission=await learner.client.from("uda_project_evidence_deletion_requests")
 .insert({...requestPayload,submission_id:randomUUID()});
denied(wrongSubmission,"Owner cannot use one confirmed attachment to target another submission");

const ownRequest=await learner.client.from("uda_project_evidence_deletion_requests")
 .insert(requestPayload).select("status").single();
assert.ifError(ownRequest.error);
assert.equal(ownRequest.data.status,"pending_review");
const duplicates=await learner.client.from("uda_project_evidence_deletion_requests")
 .insert(requestPayload);
denied(duplicates,"duplicate evidence-removal request");
const outsiderRead=await stranger.client.from("uda_project_evidence_deletion_requests")
 .select("id").eq("submission_id",submission);
assert.ifError(outsiderRead.error);
assert.equal(outsiderRead.data.length,0,"Other members cannot see removal requests");
denied(await learner.client.from("uda_project_evidence_deletion_requests")
 .update({status:"approved"}).eq("submission_id",submission),
 "Owners cannot approve their own removal requests");
// Some Storage versions return an empty successful delete response when RLS
// simply makes the target object invisible to DELETE. Verify the actual
// retained object, not just the HTTP result code.
await learner.client.storage.from(bucket).remove([object]);
const retainedAfterDelete=await download(learner,object);
assert.ifError(retainedAfterDelete.error);
assert.equal(await retainedAfterDelete.data.text(),content,
 "Removal request or unprivileged delete must not erase the retained object");

const auditRows=sql("SELECT event_kind FROM private.uda_project_file_events WHERE submission_id='"+
 submission+"' ORDER BY id").trim();
assert.ok(auditRows.includes("reserved") && auditRows.includes("confirmed") &&
 auditRows.indexOf("reserved")<auditRows.indexOf("confirmed"),
 "Expected ordered transactional reservation and confirmation events");
const repeatConfirm=await learner.client.rpc("confirm_uda_project_file",{p_submission_id:submission});
assert.ifError(repeatConfirm.error);
assert.equal(repeatConfirm.data,true);
const countAudit=sql("SELECT count(*) FROM private.uda_project_file_events WHERE submission_id='"+
 submission+"'").trim();
assert.ok(countAudit.split("\n").some(line=>line.trim()==="2"),
 "Retry must not append a second confirmation event");
const crossAudit=await stranger.client.from("uda_project_file_slots")
 .select("object_key").eq("submission_id",submission);
assert.ifError(crossAudit.error);
assert.deepEqual(crossAudit.data,[],"Other members cannot read reserved object metadata");
denied(await upload(learner,object),"immutable object replacement");
denied(await upload(learner,path(submission)),"second file path cannot bypass unique reservation");
const ownerRead=await download(learner,object);
assert.ifError(ownerRead.error);
assert.equal(await ownerRead.data.text(),content);
denied(await download(stranger,object),"stranger read");
denied(await download(pending,object),"pending read");
denied(await download(minor,object),"minor read");
denied(await download(unverified,object),"unverified adult read");
denied(await download(mentor,object),"unassigned mentor read");
denied(await stranger.client.storage.from(bucket).createSignedUrl(object,3600),
  "unassigned member must never mint signed download links");

sql("INSERT INTO private.role_assignments(user_id,role_key,scope_type) VALUES ('"+
 mentor.id+"','verified_mentor','global')");
sql("INSERT INTO private.role_assignments(user_id,role_key,scope_type) VALUES ('"+
 otherMentor.id+"','verified_mentor','global')");
denied(await download(mentor,object),"verified but unassigned reviewer read");
sql("INSERT INTO public.project_review_assignments(submission_id,mentor_id) VALUES ('"+
 submission+"','"+mentor.id+"')");
const reviewerRead=await download(mentor,object);
assert.ifError(reviewerRead.error);
assert.equal(await reviewerRead.data.text(),content);
denied(await download(otherMentor,object),"other verified mentor read");
sql("UPDATE private.role_assignments SET revoked_at=now() WHERE user_id='"+mentor.id+
 "' AND role_key='verified_mentor'");
denied(await download(mentor,object),"mentor role revoked but JWT still active");

// Different verified mentor: assignment revocation independently denies access.
sql("INSERT INTO public.project_review_assignments(submission_id,mentor_id) VALUES ('"+
 submission+"','"+otherMentor.id+"')");
assert.ifError((await download(otherMentor,object)).error);
sql("UPDATE public.project_review_assignments SET revoked_at=now() WHERE submission_id='"+
 submission+"' AND mentor_id='"+otherMentor.id+"'");
denied(await download(otherMentor,object),"mentor assignment revoked");
const {data:list,error:listError}=await learner.client.storage.from(bucket).list(submission);
assert.ifError(listError);
assert.equal(list?.filter(x=>x.name===object.split("/")[1]).length,1,
  "Owner must see only their uploaded evidence");
const {data:crossList,error:crossListError}=await stranger.client.storage.from(bucket).list(submission);
assert.ifError(crossListError);
assert.equal(crossList?.length??0,0,"Other learners must not list evidence");
console.log("PASS disposable private evidence: owner upload, verified assignment download, two revocation paths, cross-account isolation, immutable filenames");
