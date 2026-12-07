"use server";
import {revalidatePath} from "next/cache";
import {createSupabaseServerClient} from "@/lib/supabase/server";
import {hasVerifiedAdultEligibility} from "@/lib/learning-eligibility";

export type CompetencyCheckState={status:"idle"|"success"|"error";message:string};
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
export async function submitIndependentCompetencyCheck(
 _previous:CompetencyCheckState,formData:FormData
):Promise<CompetencyCheckState>{
 if(process.env.UDA_COMPETENCY_REVIEW_PILOT!=="1"||
    process.env.UDA_MENTOR_OPERATOR_PILOT!=="1"||
    process.env.UDA_PROJECT_SUBMISSIONS_PILOT!=="1"){
  return {status:"error",message:"Independent verification is disabled."};
 }
 const keys=[...formData.keys()].filter(k=>!k.startsWith("$ACTION_"));
 if(keys.length!==4||!["assessmentId","decision","rationale","approvalReference"].every(k=>keys.includes(k))){
  return {status:"error",message:"Invalid verification request."};
 }
 const id=formData.get("assessmentId");
 const decision=formData.get("decision");
 const rationale=formData.get("rationale");
 const ref=formData.get("approvalReference");
 if(typeof id!=="string"||!uuid.test(id)||
    (decision!=="evidence_sufficient"&&decision!=="further_work_required")||
    typeof rationale!=="string"||rationale.trim().length<40||rationale.length>2000||
    /[\x00-\x1f\x7f]/.test(rationale)||
    typeof ref!=="string"||!/^UDA-[A-Z0-9-]{6,74}$/.test(ref)){
  return {status:"error",message:"Use a valid assessment ID, decision, approval reference and 40–2000 characters of rationale."};
 }
 try{
  const supabase=await createSupabaseServerClient();
  const {data:{user},error:authError}=await supabase.auth.getUser();
  if(authError||!user||user.is_anonymous){
   return {status:"error",message:"Sign in as an approved independent operator."};
  }
  if(!await hasVerifiedAdultEligibility(supabase)){
   return {status:"error",message:"Independent verification is not enabled for this account."};
  }
  const {data,error}=await supabase.rpc("check_uda_project_competency",{
    p_assessment_id:id,p_decision:decision,p_rationale:rationale.trim(),p_approval_reference:ref,
  });
  if(error||data!==true){
   return {status:"error",message:"Verification denied. It may already exist or an independent authorized operator is required."};
  }
  revalidatePath("/member");
  return {status:"success",message:"Independent evidence decision recorded. No certificate or public credential issued."};
 }catch{
  return {status:"error",message:"Independent verification is unavailable."};
 }
}
