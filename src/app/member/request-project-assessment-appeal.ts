"use server";
import {revalidatePath} from "next/cache";
import {createSupabaseServerClient} from "@/lib/supabase/server";
import {hasVerifiedAdultEligibility} from "@/lib/learning-eligibility";

export type ProjectAppealState={status:"idle"|"success"|"error";message:string};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Intake only. Never modifies an assessment, qualification or certificate. */
export async function requestProjectAssessmentAppeal(
 _previous:ProjectAppealState, formData:FormData
):Promise<ProjectAppealState>{
 if(process.env.UDA_ASSESSMENT_APPEALS_PILOT!=="1" ||
    process.env.UDA_COMPETENCY_REVIEW_PILOT!=="1" ||
    process.env.UDA_PROJECT_SUBMISSIONS_PILOT!=="1"){
  return {status:"error",message:"Project appeals are not enabled."};
 }
 const keys=[...formData.keys()].filter(k=>!k.startsWith("$ACTION_"));
 if(keys.length!==2||!["assessmentId","reason"].every(k=>keys.includes(k))){
  return {status:"error",message:"Invalid appeal request."};
 }
 const id=formData.get("assessmentId"),reason=formData.get("reason");
 if(typeof id!=="string"||!uuid.test(id)||typeof reason!=="string"||
    reason.trim().length<40||reason.length>2000||/[\x00-\x1f\x7f]/.test(reason)){
  return {status:"error",message:"Provide a valid assessment and explain your appeal in 40–2000 characters."};
 }
 try{
  const supabase=await createSupabaseServerClient();
  const {data:{user},error:authError}=await supabase.auth.getUser();
  if(authError||!user||user.is_anonymous)return {status:"error",message:"Sign in to submit your appeal."};
  if(!await hasVerifiedAdultEligibility(supabase))return {status:"error",message:"Appeals are not enabled for this account."};
  const {error}=await supabase.from("uda_project_assessment_appeals").insert({
   assessment_id:id,owner_id:user.id,reason:reason.trim(),status:"awaiting_independent_review",
  });
  if(error)return {status:"error",message:"Appeal request denied or already submitted. No assessment was changed."};
  revalidatePath("/member");
  return {status:"success",message:"Appeal received for independent review. The original assessment remains unchanged."};
 }catch{return {status:"error",message:"Appeal request is temporarily unavailable."};}
}
