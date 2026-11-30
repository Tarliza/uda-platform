"use client";
import {useActionState} from "react";
import {submitIndependentCompetencyCheck,type CompetencyCheckState} from "./submit-independent-check";
const initial:CompetencyCheckState={status:"idle",message:""};
export default function IndependentCheckForm(){
 const [state,action,pending]=useActionState(submitIndependentCompetencyCheck,initial);
 return <form action={action} style={{display:"grid",gap:".65rem",maxWidth:620,marginBlock:"1rem"}}>
  <h4>Independent project evidence check</h4>
  <p>Separate staff review of a mentor's saved rubric. The decision is not a certificate or credential.</p>
  <label htmlFor="uda-assessment-id">Rubric assessment ID</label>
  <input name="assessmentId" id="uda-assessment-id" required
    pattern="[0-9a-fA-F-]{36}" placeholder="Exact assessment UUID"
    style={{minHeight:44,padding:".7rem"}}/>
  <label htmlFor="uda-check-decision">Evidence decision</label>
  <select name="decision" id="uda-check-decision" required style={{minHeight:44,padding:".7rem"}}>
   <option value="further_work_required">Further work required</option>
   <option value="evidence_sufficient">Evidence sufficient for pilot review</option>
  </select>
  <label htmlFor="uda-check-approval">Existing independent approval reference</label>
  <input name="approvalReference" id="uda-check-approval" pattern="UDA-[A-Z0-9-]{6,74}"
    maxLength={78} required placeholder="UDA-VERIFICATION-000001"
    style={{minHeight:44,padding:".7rem"}}/>
  <label htmlFor="uda-check-reason">Rationale tied to observed evidence</label>
  <textarea name="rationale" id="uda-check-reason" minLength={40} maxLength={2000}
    rows={5} required style={{padding:".7rem"}}/>
  <button type="submit" disabled={pending} style={{minHeight:44,padding:".7rem"}}>
   {pending?"Recording…":"Record independent evidence check"}
  </button>
  {state.message&&<p role="status" aria-live="polite">{state.message}</p>}
 </form>;
}
