"use server";
import {revalidatePath} from "next/cache";
import {createSupabaseServerClient} from "@/lib/supabase/server";
import {hasVerifiedAdultEligibility} from "@/lib/learning-eligibility";

export type RubricState={status:"idle"|"success"|"error";message:string};
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;

export async function submitProjectRubric(
 _previous:RubricState, formData:FormData
):Promise<RubricState>{
 if(process.env.UDA_COMPETENCY_REVIEW_PILOT!=="1" ||
    process.env.UDA_PROJECT_SUBMISSIONS_PILOT!=="1"){
  return {status:"error",message:"Rubric assessment is not enabled."};
 }
 const keys=[...formData.keys()].filter(k=>!k.startsWith("$ACTION_"));
 if(keys.length!==6||!["submissionId","correctness","explanation","testing","accessibility","observations"].every(k=>keys.includes(k))){
  return {status:"error",message:"Invalid rubric request."};
 }
 const submissionId=formData.get("submissionId"),observations=formData.get("observations");
 if(typeof submissionId!=="string"||!uuid.test(submissionId)||
    typeof observations!=="string"||observations.trim().length<40||observations.length>2000||
    /[\x00-\x1f\x7f]/.test(observations)){
  return {status:"error",message:"Explain your assessment in 40–2000 plain-text characters."};
 }
 const boolKeys=["correctness","explanation","testing","accessibility"] as const;
 if(boolKeys.some(k=>formData.get(k)!=="yes"&&formData.get(k)!=="no")){
  return {status:"error",message:"Every rubric criterion needs an assessment."};
 }
 try{
  const supabase=await createSupabaseServerClient();
  const {data:{user},error:authError}=await supabase.auth.getUser();
  if(authError||!user||user.is_anonymous){
   return {status:"error",message:"Please sign in as a verified assigned mentor."};
  }
  if(!await hasVerifiedAdultEligibility(supabase)){
   return {status:"error",message:"Rubric assessment is not enabled for this account."};
  }
  const {error}=await supabase.from("uda_project_rubric_assessments").insert({
    submission_id:submissionId,reviewer_id:user.id,
    correctness:formData.get("correctness")==="yes",
    explanation:formData.get("explanation")==="yes",
    testing:formData.get("testing")==="yes",
    accessibility:formData.get("accessibility")==="yes",
    observations:observations.trim(),
  });
  if(error) return {status:"error",message:"Rubric denied or already recorded for this attempt."};
  revalidatePath("/member");
  return {status:"success",message:"Rubric saved for separate staff verification. No certificate awarded."};
 }catch{return {status:"error",message:"Rubric assessment is unavailable."};}
}
