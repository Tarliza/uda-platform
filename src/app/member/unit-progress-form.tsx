"use client";

import { useActionState } from "react";
import { saveOwnCourseProgress, type ProgressSaveState } from "./save-course-progress";

const initial:ProgressSaveState={status:"idle",message:""};

export default function UnitProgressForm({
  pathway, unit, current, revision,
}:{
  pathway:string;
  unit:string;
  current:"not_started"|"in_progress"|"completed";
  revision:number|null;
}) {
  const [state,action,pending]=useActionState(saveOwnCourseProgress,initial);
  return (
    <form action={action} style={{display:"flex",gap:".75rem",flexWrap:"wrap",alignItems:"center",marginTop:".4rem"}}>
      <input type="hidden" name="pathway" value={pathway}/>
      <input type="hidden" name="unit" value={unit}/>
      <input type="hidden" name="expectedRevision" value={revision===null?"new":String(revision)}/>
      <span>Saved: {current==="not_started"?"Not started":current==="in_progress"?"In progress":"Completed (self-recorded)"}</span>
      <button type="submit" name="status" value="in_progress" disabled={pending||current==="in_progress"}
        style={{padding:".5rem .75rem",minHeight:44}}>Mark in progress</button>
      <button type="submit" name="status" value="completed" disabled={pending||current==="completed"}
        style={{padding:".5rem .75rem",minHeight:44}}>Mark completed</button>
      {state.message && <span role="status" aria-live="polite">{state.message}</span>}
    </form>
  );
}
