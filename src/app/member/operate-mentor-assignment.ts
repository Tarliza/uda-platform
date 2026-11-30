"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type MentorDecisionState={status:"idle"|"success"|"error";message:string};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Protected pilot action. Database independently checks leadership_admin role. */
export async function operateMentorAssignment(
 _previous:MentorDecisionState,
 formData:FormData,
):Promise<MentorDecisionState> {
 if(process.env.UDA_MENTOR_OPERATOR_PILOT!=="1" ||
    process.env.UDA_PROJECT_SUBMISSIONS_PILOT!=="1") {
   return {status:"error",message:"Mentor operations are not enabled."};
 }
 const keys=[...formData.keys()].filter(key=>!key.startsWith("$ACTION_"));
 if(keys.length!==5 || !["submissionId","mentorId","operation","reason","approvalReference"].every(x=>keys.includes(x))) {
   return {status:"error",message:"Invalid mentor decision request."};
 }
 const submissionId=formData.get("submissionId");
 const mentorId=formData.get("mentorId");
 const operation=formData.get("operation");
 const reason=formData.get("reason");
 const approvalReference=formData.get("approvalReference");
 if(typeof submissionId!=="string" || !uuid.test(submissionId) ||
    typeof mentorId!=="string" || !uuid.test(mentorId) ||
    (operation!=="assigned" && operation!=="revoked") ||
    typeof approvalReference!=="string" ||
    !/^UDA-[A-Z0-9-]{6,74}$/.test(approvalReference) ||
    typeof reason!=="string" || reason.trim().length<20 || reason.trim().length>500 ||
    /[\x00-\x1f\x7f]/.test(reason)) {
   return {status:"error",message:"Enter valid IDs, an approval reference (UDA-...), an operation and a reason of 20–500 characters."};
 }
 try {
  const supabase=await createSupabaseServerClient();
  const {data:{user},error:authError}=await supabase.auth.getUser();
  if(!user || authError || user.is_anonymous) return {status:"error",message:"Unauthorized mentor operation."};
  const {data,error}=await supabase.rpc("operate_uda_mentor_assignment",{
   p_submission_id:submissionId,p_mentor_id:mentorId,p_action:operation,p_reason:reason.trim(),p_approval_reference:approvalReference,
  });
  if(error || data!==operation){
   return {status:"error",message:"Mentor decision denied. Verify staff role, vetted mentor and active assignment."};
  }
  revalidatePath("/member");
  return {status:"success",message:operation==="assigned"?"Mentor assignment recorded and audited.":"Mentor assignment revoked and audited."};
 } catch {
  return {status:"error",message:"Mentor operations are unavailable."};
 }
}
