"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type SubmissionState = { status: "idle" | "success" | "error"; message: string };
const projectForPathway: Record<string,string> = {
  "web-development": "first-web-page",
  "python-programming": "first-python-program",
  "data-analysis": "first-data-report",
};

/**
 * Adult-only, text evidence, first attempt only. Gated at the page AND action.
 * This does not upload a file, appoint a mentor, or certify competency.
 */
export async function submitOwnProjectEvidence(
  _previous: SubmissionState,
  formData: FormData,
): Promise<SubmissionState> {
  if (process.env.UDA_PROJECT_SUBMISSIONS_READONLY !== "1") {
    return { status: "error", message: "Project submissions are not enabled." };
  }
  const fields = [...formData.keys()].filter((key) => !key.startsWith("$ACTION_"));
  if (fields.length !== 2 || fields.some((key) => !["pathway", "evidence"].includes(key))) {
    return { status: "error", message: "Invalid submission request." };
  }
  const pathway = formData.get("pathway");
  const rawEvidence = formData.get("evidence");
  if (typeof pathway !== "string" || !(pathway in projectForPathway) ||
      typeof rawEvidence !== "string" || rawEvidence.length > 4000 ||
      rawEvidence.trim().length < 40 || /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(rawEvidence)) {
    return { status: "error", message: "Select a project and enter 40–4000 characters of plain-text evidence." };
  }
  const evidence = rawEvidence.trim();
  try {
    const supabase = await createSupabaseServerClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user || user.is_anonymous) {
      return { status: "error", message: "Sign in to submit your own project." };
    }
    const { data: profile, error: profileError } = await supabase.from("member_profiles")
      .select("account_status,is_minor").eq("user_id",user.id).maybeSingle();
    if (profileError || profile?.account_status !== "active" || profile.is_minor !== false) {
      return { status: "error", message: "Project submissions are not enabled for this account." };
    }
    const { error } = await supabase.from("learner_project_submissions").insert({
      learner_id: user.id,
      pathway_key: pathway,
      project_key: projectForPathway[pathway],
      evidence_text: evidence,
      attempt_number: 1,
      status: "submitted",
    });
    if (error) return { status:"error", message:"Could not save evidence. If you already submitted this project, you cannot submit it twice yet." };
    revalidatePath("/member");
    return { status:"success", message:"Your evidence was saved for future supervised review. This is not a competency award." };
  } catch {
    return { status:"error", message:"Project submission is temporarily unavailable." };
  }
}
