"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCourse } from "@/app/learn/course-units";

export type ProgressSaveState = { status:"idle"|"success"|"error"; message:string };

/**
 * Server-only, user-scoped course completion: a learner records their OWN
 * progress, not a competency or mentor decision. Restricted to existing
 * active adult accounts until minor safeguards are approved.
 */
export async function saveOwnCourseProgress(
  _previous:ProgressSaveState,
  formData:FormData,
):Promise<ProgressSaveState> {
  const fields=Array.from(formData.keys()).filter(k=>!k.startsWith("$ACTION_"));
  if (fields.length!==4 || !["pathway","unit","status","expectedRevision"].every(k=>fields.includes(k))) {
    return {status:"error",message:"Invalid progress request."};
  }
  const pathway=formData.get("pathway");
  const unit=formData.get("unit");
  const status=formData.get("status");
  const expectedRevision=formData.get("expectedRevision");
  const course=typeof pathway==="string" ? getCourse(pathway) : undefined;
  if (!course || typeof unit!=="string" ||
    !["intro",...course.units.map(item=>item.slug)].includes(unit) ||
    (status!=="in_progress" && status!=="completed") ||
    typeof expectedRevision!=="string" ||
    (expectedRevision!=="new" && !/^(0|[1-9]\d{0,12})$/.test(expectedRevision))) {
    return {status:"error",message:"Choose a valid course unit and progress state."};
  }

  try {
    const supabase=await createSupabaseServerClient();
    const {data:{user},error:authError}=await supabase.auth.getUser();
    if (authError || !user || user.is_anonymous) {
      return {status:"error",message:"Sign in again to save progress."};
    }
    const {data:profile,error:profileError}=await supabase
      .from("member_profiles")
      .select("account_status,is_minor")
      .eq("user_id",user.id).maybeSingle();
    if(profileError || profile?.account_status!=="active" || profile.is_minor!==false) {
      return {status:"error",message:"Saved progress is not enabled for this account."};
    }

    if(expectedRevision==="new") {
      const {error}=await supabase.from("learner_unit_progress").insert({
        user_id:user.id,pathway_key:pathway,unit_key:unit,status,revision:0,
      });
      if(error) return {status:"error",message:"Progress changed or could not be saved. Refresh and try again."};
    } else {
      const n=Number(expectedRevision);
      const {data:updated,error}=await supabase.from("learner_unit_progress")
        .update({status,revision:n+1})
        .eq("user_id",user.id)
        .eq("pathway_key",pathway)
        .eq("unit_key",unit)
        .eq("revision",n)
        .select("revision").maybeSingle();
      if(error || updated?.revision!==n+1) {
        return {status:"error",message:"Progress changed or could not be saved. Refresh and try again."};
      }
    }
    revalidatePath("/member");
    return {status:"success",message:"Your own course progress was saved."};
  } catch {
    return {status:"error",message:"Saved progress is temporarily unavailable."};
  }
}
