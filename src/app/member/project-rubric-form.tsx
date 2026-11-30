"use client";
import {useActionState} from "react";
import {submitProjectRubric,type RubricState} from "./submit-project-rubric";
const initial:RubricState={status:"idle",message:""};
const criteria=[
 {key:"correctness",label:"Does the project demonstrate working core functionality?"},
 {key:"explanation",label:"Does the learner explain their approach and choices?"},
 {key:"testing",label:"Is there evidence of repeatable practical testing?"},
 {key:"accessibility",label:"Did the learner address relevant usability and accessibility?"}
] as const;
export default function ProjectRubricForm({submissionId}:{submissionId:string}){
 const [state,action,pending]=useActionState(submitProjectRubric,initial);
 return <form action={action} style={{display:"grid",gap:".75rem",marginBlock:"1rem"}}>
  <h4>Practical evidence rubric</h4>
  <p>Record your observations for independent staff verification. This does not award competence or a certificate.</p>
  <input type="hidden" name="submissionId" value={submissionId}/>
  {criteria.map(({key,label})=><fieldset key={key} style={{padding:".65rem"}}>
   <legend>{label}</legend>
   <label><input type="radio" name={key} value="yes" required/> Yes</label>{" "}
   <label><input type="radio" name={key} value="no" required/> Not yet</label>
  </fieldset>)}
  <label htmlFor={"uda-rubric-"+submissionId}>Evidence observations</label>
  <textarea id={"uda-rubric-"+submissionId} name="observations" rows={5} minLength={40}
    maxLength={2000} required style={{padding:".65rem",width:"100%"}}
    placeholder="Describe the demonstrated behavior and remaining gaps. Refer to concrete project evidence."/>
  <button type="submit" disabled={pending} style={{minHeight:44,padding:".65rem"}}>
   {pending?"Recording…":"Save rubric for independent verification"}
  </button>
  {state.message&&<p role="status" aria-live="polite">{state.message}</p>}
 </form>;
}
