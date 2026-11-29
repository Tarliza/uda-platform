"use client";

import {useActionState} from "react";
import {operateMentorAssignment,type MentorDecisionState} from "./operate-mentor-assignment";

const initial:MentorDecisionState={status:"idle",message:""};
export default function MentorOperatorForm(){
 const [state,action,pending]=useActionState(operateMentorAssignment,initial);
 return (
  <form action={action} style={{display:"grid",gap:".7rem",marginBlock:"1rem",maxWidth:620}}>
   <h3>Trusted mentor review operations</h3>
   <p>Protected staff pilot. Only assign previously vetted, verified adult mentors.
   Decisions are recorded for audit. Never approve your own work or use real accounts in tests.</p>
   <label htmlFor="uda-admin-submission">Exact project submission ID</label>
   <input id="uda-admin-submission" name="submissionId" required
    autoComplete="off" pattern="[0-9a-fA-F-]{36}" placeholder="Submission UUID"
    style={{padding:".7rem",minHeight:44}}/>
   <label htmlFor="uda-admin-mentor">Verified mentor account ID</label>
   <input id="uda-admin-mentor" name="mentorId" required
    autoComplete="off" pattern="[0-9a-fA-F-]{36}" placeholder="Mentor UUID"
    style={{padding:".7rem",minHeight:44}}/>
   <label htmlFor="uda-admin-operation">Decision</label>
   <select id="uda-admin-operation" name="operation" required style={{padding:".7rem",minHeight:44}}>
    <option value="assigned">Assign vetted reviewer</option>
    <option value="revoked">Revoke reviewer access</option>
   </select>
   <label htmlFor="uda-admin-reason">Approval reference and reason</label>
   <textarea id="uda-admin-reason" name="reason" minLength={20} maxLength={500}
    required rows={4} style={{padding:".7rem"}}
    placeholder="Record the independently verified approval, vetting decision and conflict check."/>
   <button type="submit" disabled={pending} style={{padding:".7rem",minHeight:44}}>
    {pending?"Recording…":"Record audited mentor decision"}
   </button>
   {state.message&&<p role="status" aria-live="polite">{state.message}</p>}
  </form>
 );
}
