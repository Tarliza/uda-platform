"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type ProjectFileState = { status:"idle"|"success"|"error"; message:string };
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const bucket="uda-project-evidence-private";
const unavailable:ProjectFileState={status:"error",message:"Private file uploads are not enabled for this account."};

/** Separate DISABLED-BY-DEFAULT text file pilot; never uses a service-role key. */
export async function uploadOwnProjectEvidenceFile(
  _previous:ProjectFileState,
  formData:FormData,
):Promise<ProjectFileState> {
  if(process.env.UDA_PRIVATE_STORAGE_PILOT!=="1" ||
     process.env.UDA_PROJECT_SUBMISSIONS_PILOT!=="1") return unavailable;
  const keys=[...formData.keys()].filter(k=>!k.startsWith("$ACTION_"));
  if(keys.length!==2 || !["submissionId","file"].every(k=>keys.includes(k))) {
    return {status:"error",message:"Invalid file request."};
  }
  const submissionId=formData.get("submissionId");
  const file=formData.get("file");
  if(typeof submissionId!=="string" || !uuid.test(submissionId) ||
    !(file instanceof File) || file.size<10 || file.size>65536 ||
    file.type!=="text/plain" || !/^[a-zA-Z0-9_-]{1,64}\.txt$/.test(file.name)) {
    return {status:"error",message:"Upload a plain .txt file (10 bytes to 64 KiB) with a simple filename."};
  }
  try {
    const text=new TextDecoder("utf-8",{fatal:true}).decode(await file.arrayBuffer());
    if(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\u202a-\u202e\u2066-\u2069]/.test(text)) {
      return {status:"error",message:"The file contains unsupported control or direction characters."};
    }
    // High-confidence accidental credential patterns only. Not a malware or
    // comprehensive DLP scanner; production requires independent moderation.
    if(/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/i.test(text) ||
       /\bAKIA[0-9A-Z]{16}\b/.test(text)) {
      return {status:"error",message:"Remove private keys and credentials from project evidence."};
    }
    const supabase=await createSupabaseServerClient();
    const {data:{user},error:authError}=await supabase.auth.getUser();
    if(authError || !user || user.is_anonymous) return unavailable;
    const {data:profile,error:profileError}=await supabase.from("member_profiles")
      .select("account_status,is_minor").eq("user_id",user.id).maybeSingle();
    if(profileError || profile?.account_status!=="active" || profile.is_minor!==false) return unavailable;
    const {data:submission,error:subError}=await supabase.from("learner_project_submissions")
      .select("id").eq("id",submissionId).eq("learner_id",user.id).maybeSingle();
    if(subError || !submission) return unavailable;
    // Reserve one immutable object path through a database UNIQUE constraint.
    // Retrying the same submission reuses the same reservation rather than
    // allocating another file. The browser never chooses an object key.
    const {data:path,error:reserveError}=await supabase
      .rpc("reserve_uda_project_file",{p_submission_id:submissionId});
    if(reserveError || typeof path!=="string") {
      return {status:"error",message:"Could not reserve your private attachment."};
    }
    const {error}=await supabase.storage.from(bucket)
      .upload(path,new Blob([text],{type:"text/plain"}),{contentType:"text/plain",upsert:false,cacheControl:"0"});
    if(error) return {status:"error",message:"File upload failed or an attachment already exists. Original files cannot be overwritten."};
    const {data:confirmed,error:confirmError}=await supabase
      .rpc("confirm_uda_project_file",{p_submission_id:submissionId});
    if(confirmError || confirmed!==true) {
      return {status:"error",message:"The file was stored but its audit record needs verification. Do not upload again."};
    }
    revalidatePath("/member");
    return {status:"success",message:"Private text evidence uploaded. It does not grant competency or mentor approval."};
  } catch {
    return {status:"error",message:"Private file uploads are temporarily unavailable."};
  }
}
