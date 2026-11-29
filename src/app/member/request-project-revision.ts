"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type RevisionFeedbackState = {status:"idle"|"success"|"error";message:string};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Scoped, revision-request feedback only. Neither accepts work nor records
 * competency. Assignment authority remains trusted and external to this action.
 */
export async function requestAssignedProjectRevision(
  _previous: RevisionFeedbackState,
  formData: FormData,
): Promise<RevisionFeedbackState> {
  if (process.env.UDA_PROJECT_SUBMISSIONS_READONLY!=="1") {
    return {status:"error",message:"Mentor feedback is not enabled."};
  }
  const keys=[...formData.keys()].filter(k=>!k.startsWith("$ACTION_"));
  if(keys.length!==2 || keys.some(k=>!["submissionId","feedback"].includes(k))) {
    return {status:"error",message:"Invalid feedback request."};
  }
  const submissionId=formData.get("submissionId");
  const feedback=formData.get("feedback");
  if(typeof submissionId!=="string" || !uuid.test(submissionId) ||
      typeof feedback!=="string" || feedback.trim().length<15 ||
      feedback.length>2000 || /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(feedback)) {
    return {status:"error",message:"Please provide 15–2000 characters of constructive feedback."};
  }
  try {
    const supabase=await createSupabaseServerClient();
    const {data:{user},error:authError}=await supabase.auth.getUser();
    if(authError || !user || user.is_anonymous) return {status:"error",message:"Sign in as an assigned reviewer."};
    const {data:profile,error:profileError}=await supabase.from("member_profiles")
      .select("account_status,is_minor").eq("user_id",user.id).maybeSingle();
    if(profileError || profile?.account_status!=="active" || profile.is_minor!==false) {
      return {status:"error",message:"Review access is not enabled for this account."};
    }
    const {data:assignment,error:assignmentError}=await supabase
      .from("project_review_assignments").select("submission_id")
      .eq("submission_id",submissionId).eq("mentor_id",user.id).is("revoked_at",null).maybeSingle();
    if(assignmentError || !assignment) return {status:"error",message:"The project is not assigned to you."};
    const {data:submission,error:submissionError}=await supabase.from("learner_project_submissions")
      .select("learner_id").eq("id",submissionId).maybeSingle();
    if(submissionError || !submission || submission.learner_id===user.id) {
      return {status:"error",message:"Independent reviewer access is required."};
    }
    const {error}=await supabase.from("project_review_feedback").insert({
      submission_id:submissionId,reviewer_id:user.id,
      outcome:"changes_requested",feedback_text:feedback.trim(),
    });
    if(error) return {status:"error",message:"Feedback could not be saved. It may already exist or your assignment changed."};
    revalidatePath("/member");
    return {status:"success",message:"Revision guidance saved. This is not an acceptance or competency decision."};
  } catch {
    return {status:"error",message:"Review feedback is temporarily unavailable."};
  }
}
