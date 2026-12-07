"use client";

import {useActionState} from "react";
import {requestEvidenceRemoval,type EvidenceRemovalRequestState} from "./request-evidence-removal";

const initial:EvidenceRemovalRequestState={status:"idle",message:""};
export default function EvidenceRemovalRequestForm({submissionId}:{submissionId:string}){
 const [state,action,pending]=useActionState(requestEvidenceRemoval,initial);
 return (
  <form action={action} style={{display:"grid",gap:".6rem",marginBlock:"1rem"}}>
   <h5>Request evidence removal review</h5>
   <p>A request does not delete your file. UDA must review retention, appeals and legal holds before any removal.</p>
   <input name="submissionId" type="hidden" value={submissionId}/>
   <label htmlFor={"uda-removal-"+submissionId}>Reason for requesting removal</label>
   <textarea id={"uda-removal-"+submissionId} name="reason" rows={3} required
     minLength={20} maxLength={500}
     placeholder="Explain what you want reviewed and why."
     style={{width:"100%",padding:".7rem"}}/>
   <button type="submit" disabled={pending} style={{minHeight:44,padding:".6rem"}}>
    {pending?"Submitting…":"Request human review"}
   </button>
   {state.message&&<p role="status" aria-live="polite">{state.message}</p>}
  </form>
 );
}
