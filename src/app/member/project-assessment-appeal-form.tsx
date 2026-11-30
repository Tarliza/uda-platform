"use client";
import {useActionState} from "react";
import {requestProjectAssessmentAppeal,type ProjectAppealState} from "./request-project-assessment-appeal";
const initial:ProjectAppealState={status:"idle",message:""};

export default function ProjectAssessmentAppealForm({assessmentId}:{assessmentId:string}){
 const [state,action,pending]=useActionState(requestProjectAssessmentAppeal,initial);
 return <form action={action} style={{display:"grid",gap:".6rem",marginBlock:"1rem"}}>
  <h4>Request an independent assessment appeal</h4>
  <p>Explain the evidence you believe was overlooked. This request cannot change your assessment or issue a certificate automatically.</p>
  <input type="hidden" name="assessmentId" value={assessmentId}/>
  <label htmlFor={"uda-appeal-reason-"+assessmentId}>Your reason for requesting another review</label>
  <textarea id={"uda-appeal-reason-"+assessmentId} name="reason" minLength={40}
   maxLength={2000} rows={5} required style={{width:"100%",padding:".7rem"}}
   placeholder="Identify the project evidence and rubric criterion you want reviewed."/>
  <button type="submit" disabled={pending} style={{minHeight:44,padding:".7rem"}}>
   {pending?"Submitting appeal…":"Request independent appeal"}
  </button>
  {state.message&&<p role="status" aria-live="polite">{state.message}</p>}
 </form>;
}
