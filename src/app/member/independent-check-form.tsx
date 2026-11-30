"use client";
import {useActionState} from "react";
import {submitIndependentCompetencyCheck,type CompetencyCheckState} from "./submit-independent-check";
const initial:CompetencyCheckState={status:"idle",message:""};
export default function IndependentCheckForm({assessmentId,allCriteriaMet}:{assessmentId:string;allCriteriaMet:boolean}){
 const [state,action,pending]=useActionState(submitIndependentCompetencyCheck,initial);
 return <form action={action} style={{display:"grid",gap:".65rem",maxWidth:620,marginBlock:"1rem"}}>
  <h4>Independent project evidence check</h4>
  <p>Separate staff review of a mentor’s saved rubric. The decision is not a certificate or credential.</p>
  <input type="hidden" name="assessmentId" value={assessmentId}/>
  <label htmlFor={ "uda-check-decision-"+assessmentId }>Evidence decision</label>
  <select name="decision" id={ "uda-check-decision-"+assessmentId } required style={{minHeight:44,padding:".7rem"}}>
   <option value="further_work_required">Further work required</option>
   <option value="evidence_sufficient" disabled={!allCriteriaMet}>Evidence sufficient for pilot review</option>
  </select>
  {!allCriteriaMet && <p role="note">One or more practical rubric criteria are unmet. Only a further-work decision is available.</p>}
  <label htmlFor={ "uda-check-approval-"+assessmentId }>Existing independent approval reference</label>
  <input name="approvalReference" id={ "uda-check-approval-"+assessmentId } pattern="UDA-[A-Z0-9-]{6,74}"
    maxLength={78} required placeholder="UDA-VERIFICATION-000001"
    style={{minHeight:44,padding:".7rem"}}/>
  <label htmlFor={ "uda-check-reason-"+assessmentId }>Rationale tied to observed evidence</label>
  <textarea name="rationale" id={ "uda-check-reason-"+assessmentId } minLength={40} maxLength={2000}
    rows={5} required style={{padding:".7rem"}}/>
  <button type="submit" disabled={pending} style={{minHeight:44,padding:".7rem"}}>
   {pending?"Recording…":"Record independent evidence check"}
  </button>
  {state.message&&<p role="status" aria-live="polite">{state.message}</p>}
 </form>;
}
