import {createSupabaseServerClient} from "@/lib/supabase/server";
import MentorOperatorForm from "./mentor-operator-form";
import IndependentReviewQueue from "./independent-review-queue";
import IndependentAppealQueue from "./independent-appeal-queue";

/** Deny by default; neither role grants nor submissions are exposed here. */
export default async function MentorOperatorPanel() {
 if(process.env.UDA_MENTOR_OPERATOR_PILOT!=="1" ||
    process.env.UDA_PROJECT_SUBMISSIONS_PILOT!=="1") return null;
 const supabase=await createSupabaseServerClient();
 const {data:{user},error:authError}=await supabase.auth.getUser();
 if(authError || !user || user.is_anonymous) return null;
 const {data:authorized,error}=await supabase.rpc("current_uda_mentor_operator");
 if(error || authorized!==true) return null;
 return (
  <section aria-label="Restricted UDA mentor operations" style={{marginTop:"2rem"}}>
   <MentorOperatorForm/>
   {process.env.UDA_COMPETENCY_REVIEW_PILOT==="1" ? <IndependentReviewQueue/> : null}
   {process.env.UDA_ASSESSMENT_APPEALS_PILOT==="1" ? <IndependentAppealQueue/> : null}
  </section>
 );
}
