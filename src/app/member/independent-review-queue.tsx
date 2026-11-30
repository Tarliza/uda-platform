import {createSupabaseServerClient} from "@/lib/supabase/server";
import IndependentCheckForm from "./independent-check-form";

/** Render only currently authorized, independent, unverified evidence. */
export default async function IndependentReviewQueue(){
 if(process.env.UDA_COMPETENCY_REVIEW_PILOT!=="1")return null;
 const supabase=await createSupabaseServerClient();
 const {data:rubrics,error}=await supabase.from("uda_project_rubric_assessments")
   .select("id,submission_id,correctness,explanation,testing,accessibility,observations")
   .order("created_at",{ascending:true}).limit(25);
 if(error)return <p role="status">Independent review evidence is temporarily unavailable.</p>;
 if(!rubrics?.length)return <p>No project rubrics are awaiting independent review.</p>;
 const ids=rubrics.map(item=>item.id);
 const {data:decisions,error:decisionError}=await supabase.from("uda_project_independent_checks")
   .select("assessment_id").in("assessment_id",ids);
 if(decisionError)return <p role="status">Unable to verify review queue status.</p>;
 const checked=new Set((decisions??[]).map(d=>d.assessment_id));
 const pending=rubrics.filter(item=>!checked.has(item.id));
 const {data:submissions,error:submissionError}=pending.length
   ?await supabase.from("learner_project_submissions")
     .select("id,pathway_key,project_key,attempt_number,evidence_text")
     .in("id",pending.map(item=>item.submission_id))
   :{data:[],error:null};
 if(submissionError)return <p role="status">Project evidence is temporarily unavailable.</p>;
 const available=new Map((submissions??[]).map(item=>[item.id,item]));
 return <section aria-labelledby="uda-independent-review-heading" style={{marginTop:"2rem"}}>
  <h3 id="uda-independent-review-heading">Independent project verification queue</h3>
  <p>Inspect each project’s evidence and recorded rubric before making a separate decision. No certificates are issued by this pilot.</p>
  {pending.length===0?<p>All accessible rubrics have an independent check.</p>:
  <ul>{pending.map(item=>{
   const submission=available.get(item.submission_id);
   if(!submission)return null;
   return <li key={item.id} style={{marginBlock:"1.5rem"}}>
    <h4>{submission.project_key.replaceAll("-"," ")} — attempt {submission.attempt_number}</h4>
    <p>{submission.pathway_key.replaceAll("-"," ")}</p>
    <p><strong>Project evidence:</strong></p>
    <pre style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{submission.evidence_text}</pre>
    <p><strong>Mentor observations:</strong> {item.observations}</p>
    <p>Working functionality: {item.correctness?"Yes":"Not yet"}; Explanation: {item.explanation?"Yes":"Not yet"}; Testing: {item.testing?"Yes":"Not yet"}; Accessibility: {item.accessibility?"Yes":"Not yet"}</p>
    <IndependentCheckForm assessmentId={item.id} allCriteriaMet={item.correctness && item.explanation && item.testing && item.accessibility}/>
   </li>;
  })}</ul>}
 </section>;
}
