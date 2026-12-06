import {createSupabaseServerClient} from "@/lib/supabase/server";

/** Read-only queue: an appeal is NOT authority to alter a decision. */
export default async function IndependentAppealQueue(){
 if(process.env.UDA_ASSESSMENT_APPEALS_PILOT!=="1"||
    process.env.UDA_COMPETENCY_REVIEW_PILOT!=="1")return null;
 const supabase=await createSupabaseServerClient();
 const {data,error}=await supabase.from("uda_project_assessment_appeals")
  .select("id,assessment_id,reason,status,created_at")
  .order("created_at",{ascending:true}).limit(25);
 if(error)return <p role="status">Appeal intake records are temporarily unavailable.</p>;
 return <section aria-labelledby="uda-appeal-queue-heading" style={{marginTop:"2rem"}}>
  <h3 id="uda-appeal-queue-heading">Independent assessment appeals</h3>
  <p>Read-only intake. These requests do not replace an assessment, approve a project or authorize a certificate. Staff must follow an independently approved conflict and appeals procedure.</p>
  {data?.length?<ul>{data.map(item=><li key={item.id} style={{marginBlock:".8rem"}}>
   <p><strong>Assessment:</strong> {item.assessment_id}</p>
   <p><strong>Status:</strong> Awaiting independent review</p>
   <p><strong>Learner appeal reason:</strong> {item.reason}</p>
  </li>)}</ul>:<p>No assessment appeals currently awaiting review.</p>}
 </section>;
}
