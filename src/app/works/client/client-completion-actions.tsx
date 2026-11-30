"use client";
import {useState} from "react";
import {useRouter} from "next/navigation";
type QAFile={artifact_id:string;title:string;kind:string};
type Milestone={id:string;status:string;title:string};
export default function ClientCompletionActions({
 projectId,milestones,files,handoverStatus
}:{projectId:string;milestones:Milestone[];files:QAFile[];handoverStatus:string|null}){
 const [selected,setSelected]=useState<Record<string,string>>({});
 const [agreed,setAgreed]=useState<Record<string,boolean>>({});
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState("");
 const router=useRouter();
 const qa=files.filter(f=>f.kind==="qa");
 async function post(path:string,body:Record<string,unknown>){
  if(busy)return;
  setBusy(true);setMessage("");
  try{
   const response=await fetch(path,{
    method:"POST",credentials:"same-origin",cache:"no-store",
    headers:{"content-type":"application/json"},body:JSON.stringify(body)
   });
   if(!response.ok)setMessage("Your acceptance was not confirmed. No project status was changed.");
   else{
    setMessage("Your acknowledgement was recorded for independent lead review. No payment was initiated.");
    router.refresh();
   }
  }catch{setMessage("Service unavailable. Please try again after verifying the current project status.");}
  finally{setBusy(false);}
 }
 return <section aria-label="Verified client project acceptance">
  <h3>Client acceptance and handover</h3>
  <p>Review approved QA files and the exact deliverable before acknowledging any milestone.
   Acknowledgement is not payment or automatic project closure.</p>
  {milestones.filter(m=>m.status==="client_review").map(m=><div key={m.id}>
   <strong>{m.title}</strong>
   <p><label>Approved QA evidence
    <select value={selected[m.id]??""}
     onChange={e=>setSelected({...selected,[m.id]:e.target.value})}>
     <option value="">Select a reviewed QA file</option>
     {qa.map(a=><option key={a.artifact_id} value={a.artifact_id}>{a.title}</option>)}
    </select></label></p>
   <label><input type="checkbox" checked={!!agreed[m.id]}
    onChange={e=>setAgreed({...agreed,[m.id]:e.target.checked})}/>
    {" "}I have reviewed this milestone and the selected QA evidence.</label>
   <p><button type="button" disabled={busy||!agreed[m.id]||!selected[m.id]}
     onClick={()=>post("/api/works/client/milestones/signoff",{
      projectId,milestoneId:m.id,artifactId:selected[m.id],
      statement:"I have reviewed and accept this exact deliverable and its approved quality evidence"
     })}>Submit milestone sign-off</button></p>
  </div>)}
  {handoverStatus==="client_review"&&<div>
   <h3>Final handover acknowledgement</h3>
   <p>Review the approved handover file, ownership, backups and support arrangements.</p>
   <label><input type="checkbox" checked={!!agreed.handover}
    onChange={e=>setAgreed({...agreed,handover:e.target.checked})}/>
    {" "}I have reviewed the handover package and understand the support arrangements.</label>
   <p><button type="button" disabled={busy||!agreed.handover}
    onClick={()=>post("/api/works/client/handover/accept",{
      projectId,
      statement:"I reviewed and accept the delivered handover package, ownership, access, backups and support plan"
     })}>Acknowledge final handover</button></p>
  </div>}
  {message&&<p role="status" aria-live="polite">{message}</p>}
 </section>;
}
