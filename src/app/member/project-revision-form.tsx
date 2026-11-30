"use client";

import {useActionState} from "react";
import {requestAssignedProjectRevision,type RevisionFeedbackState} from "./request-project-revision";

const initial:RevisionFeedbackState={status:"idle",message:""};

export default function ProjectRevisionForm({submissionId}:{submissionId:string}) {
  const [state,action,pending]=useActionState(requestAssignedProjectRevision,initial);
  return (
    <form action={action} style={{display:"grid",gap:".5rem",marginBlock:"1rem"}}>
      <input type="hidden" name="submissionId" value={submissionId}/>
      <label htmlFor={"uda-review-"+submissionId}>Constructive revision guidance</label>
      <textarea name="feedback" id={"uda-review-"+submissionId} required
        minLength={15} maxLength={2000} rows={4}
        placeholder="Explain what should be improved and how the learner can revise their work."
        style={{width:"100%",padding:".75rem"}}/>
      <button type="submit" disabled={pending} style={{minHeight:44,padding:".65rem 1rem"}}>
        {pending?"Saving…":"Request revisions"}
      </button>
      {state.message && <p role="status" aria-live="polite">{state.message}</p>}
    </form>
  );
}
