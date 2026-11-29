"use client";

import {useActionState} from "react";
import {uploadOwnProjectEvidenceFile,type ProjectFileState} from "./upload-project-file";

const initial:ProjectFileState={status:"idle",message:""};
export default function ProjectFileUploadForm({submissionId}:{submissionId:string}) {
  const [state,action,pending]=useActionState(uploadOwnProjectEvidenceFile,initial);
  return (
    <form action={action} encType="multipart/form-data"
      style={{display:"grid",gap:".6rem",marginBlock:"1rem"}}>
      <h4>Attach private text evidence</h4>
      <p>Protected pilot: one plain .txt attachment per project attempt, up to 64 KiB.
      Do not include passwords or personal details. Files are not public.</p>
      <input type="hidden" name="submissionId" value={submissionId}/>
      <label htmlFor={"uda-file-"+submissionId}>Text file</label>
      <input id={"uda-file-"+submissionId} name="file" type="file" accept=".txt,text/plain"
        required style={{minHeight:44}}/>
      <button type="submit" disabled={pending} style={{minHeight:44,padding:".6rem 1rem"}}>
        {pending?"Uploading…":"Upload private text file"}
      </button>
      {state.message&&<p role="status" aria-live="polite">{state.message}</p>}
    </form>
  );
}
