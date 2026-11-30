"use client";

import {useActionState} from "react";
import {resubmitOwnProjectEvidence} from "./resubmit-project-evidence";
import type {SubmissionState} from "./submit-project-evidence";

const initial:SubmissionState={status:"idle",message:""};

export default function ProjectResubmissionForm({originalId}:{originalId:string}) {
  const [state,action,pending]=useActionState(resubmitOwnProjectEvidence,initial);
  return (
    <form action={action} style={{display:"grid",gap:".6rem",marginBlock:"1rem"}}>
      <h4>Revise and resubmit this project</h4>
      <p>Your assigned mentor requested changes. Explain what you improved. Only one second attempt is supported during this protected pilot.</p>
      <input type="hidden" name="originalId" value={originalId}/>
      <label htmlFor={"uda-revision-evidence-"+originalId}>Revised project evidence</label>
      <textarea id={"uda-revision-evidence-"+originalId} name="evidence"
        minLength={40} maxLength={4000} required rows={6}
        placeholder="Explain what you changed, add a short example and describe how you tested your revised project."
        style={{width:"100%",padding:".75rem"}}/>
      <button type="submit" disabled={pending} style={{minHeight:44,padding:".65rem 1rem"}}>
        {pending?"Saving…":"Submit revised evidence"}
      </button>
      {state.message&&<p role="status" aria-live="polite">{state.message}</p>}
    </form>
  );
}
