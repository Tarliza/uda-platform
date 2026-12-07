"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { SubmissionState } from "./submit-project-evidence";

const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Only the second, feedback-gated attempt is available in this draft pilot. */
export async function resubmitOwnProjectEvidence(
  _previous:SubmissionState,
  formData:FormData,
):Promise<SubmissionState> {
  if(process.env.UDA_PROJECT_SUBMISSIONS_PILOT!=="1"){
    return {status:"error",message:"Project resubmissions are not enabled."};
  }
  const keys=[...formData.keys()].filter(k=>!k.startsWith("$ACTION_"));
  if(keys.length!==2 || !["originalId","evidence"].every(k=>keys.includes(k))) {
    return {status:"error",message:"Invalid resubmission request."};
  }
  const originalId=formData.get("originalId");
  const raw=formData.get("evidence");
  if(typeof originalId!=="string" || !uuid.test(originalId) ||
     typeof raw!=="string" || raw.length>4000 ||
     raw.trim().length<40 ||
     /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(raw)){
    return {status:"error",message:"Provide 40–4000 characters of revised plain-text evidence."};
  }
  try {
    const supabase=await createSupabaseServerClient();
    const {data:{user},error:authError}=await supabase.auth.getUser();
    if(authError || !user || user.is_anonymous){
      return {status:"error",message:"Sign in to resubmit your project."};
    }
    const {data:profile,error:profileError}=await supabase.from("member_profiles")
      .select("account_status,is_minor").eq("user_id",user.id).maybeSingle();
    if(profileError || profile?.account_status!=="active" || profile.is_minor!==false){
      return {status:"error",message:"Resubmissions are not enabled for this account."};
    }
    const {data:original,error:originalError}=await supabase
      .from("learner_project_submissions")
      .select("id,pathway_key,project_key,attempt_number")
      .eq("id",originalId).eq("learner_id",user.id).maybeSingle();
    if(originalError || !original || original.attempt_number!==1) {
      return {status:"error",message:"Original project is unavailable."};
    }
    const {data:feedback,error:feedbackError}=await supabase
      .from("project_review_feedback").select("id")
      .eq("submission_id",originalId).eq("outcome","changes_requested").limit(1);
    if(feedbackError || !feedback?.length) {
      return {status:"error",message:"A mentor must request revisions before you resubmit."};
    }
    const {error}=await supabase.from("learner_project_submissions").insert({
      learner_id:user.id,
      pathway_key:original.pathway_key,
      project_key:original.project_key,
      evidence_text:raw.trim(),
      attempt_number:2,
      status:"submitted",
    });
    if(error) {
      return {status:"error",message:"Could not resubmit. You may already have a second attempt or the feedback permissions changed."};
    }
    revalidatePath("/member");
    return {status:"success",message:"Your revised evidence was saved as attempt 2. It is not a competency award."};
  } catch {
    return {status:"error",message:"Resubmission is temporarily unavailable."};
  }
}
