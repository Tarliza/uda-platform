"use server";

import {revalidatePath} from "next/cache";
import {createSupabaseServerClient} from "@/lib/supabase/server";
import {hasVerifiedAdultEligibility} from "@/lib/learning-eligibility";

export type EvidenceRemovalRequestState={status:"idle"|"success"|"error";message:string};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
/**
 * Non-destructive request ONLY. No Storage DELETE operations or service keys.
 * RLS enforces current owner, active adult, and confirmed attachment.
 */
export async function requestEvidenceRemoval(
  _previous:EvidenceRemovalRequestState,
  formData:FormData,
):Promise<EvidenceRemovalRequestState> {
  if(process.env.UDA_EVIDENCE_REMOVAL_REQUEST_PILOT!=="1" ||
     process.env.UDA_PRIVATE_STORAGE_PILOT!=="1" ||
     process.env.UDA_PROJECT_SUBMISSIONS_PILOT!=="1"){
    return {status:"error",message:"Evidence-removal requests are unavailable."};
  }
  const keys=[...formData.keys()].filter(k=>!k.startsWith("$ACTION_"));
  if(keys.length!==2 || !["submissionId","reason"].every(k=>keys.includes(k))) {
    return {status:"error",message:"Invalid evidence request."};
  }
  const id=formData.get("submissionId"),reason=formData.get("reason");
  if(typeof id!=="string" || !uuid.test(id) ||
     typeof reason!=="string" || reason.trim().length<20 ||
     reason.trim().length>500 || /[\x00-\x1f\x7f]/.test(reason)) {
    return {status:"error",message:"Provide a valid submission and reason of 20–500 characters."};
  }
  try{
    const supabase=await createSupabaseServerClient();
    const {data:{user},error:authError}=await supabase.auth.getUser();
    if(authError || !user || user.is_anonymous){
      return {status:"error",message:"Please sign in to request review."};
    }
    if(!await hasVerifiedAdultEligibility(supabase)){
      return {status:"error",message:"Evidence-removal requests are unavailable for this account."};
    }
    const {error}=await supabase.from("uda_project_evidence_deletion_requests").insert({
      submission_id:id,owner_id:user.id,reason:reason.trim(),status:"pending_review",
    });
    if(error) return {status:"error",message:"Request denied or already received. No files were removed."};
    revalidatePath("/member");
    return {status:"success",message:"Request received for human review. Your evidence has not been deleted."};
  }catch{
    return {status:"error",message:"The review request could not be recorded."};
  }
}
