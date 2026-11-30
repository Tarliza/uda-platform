"use client";
import {useState} from "react";
import {useRouter} from "next/navigation";
type Artifact={id:string;title:string;kind:string};
type Milestone={id:string;status:string;title:string};
export default function StaffCompletionActions({
 projectId,stage,role,milestones,handoverStatus,artifacts
}:{projectId:string;stage:string;role:string;milestones:Milestone[];
 handoverStatus:string|null;artifacts:Artifact[]}){
 const [reason,setReason]=useState("");
 const [qaReference,setQaReference]=useState("");
 const [handoverArtifact,setHandoverArtifact]=useState("");
 const [pending,setPending]=useState(false);
 const [message,setMessage]=useState("");
 const router=useRouter();
 const handoverFiles=artifacts.filter(f=>f.kind==="handover");
 async function submit(path:string,data:Record<string,unknown>){
  if(pending||reason.trim().length<12)return;
  setPending(true);setMessage("");
  try{
   const response=await fetch(path,{
    method:"POST",credentials:"same-origin",cache:"no-store",
    headers:{"content-type":"application/json"},
    body:JSON.stringify({projectId,reason:reason.trim(),...data})
   });
   if(!response.ok)setMessage("The requested transition was denied or could not be verified.");
   else{
    setMessage("Action recorded for this authorized project; no payment was processed.");
    setReason("");router.refresh();
   }
  }catch{setMessage("Completion service unavailable. No action was confirmed.");}
  finally{setPending(false);}
 }
 const allApproved=milestones.length>0&&milestones.every(m=>m.status==="approved");
 const tasks:Array<{key:string;label:string;url:string;payload:Record<string,unknown>}>= [];
 if(role==="lead"&&stage==="planning")tasks.push({
  key:"start",label:"Start verified delivery",
  url:"/api/works/staff/projects/start",payload:{}
 });
 if(role==="lead")for(const m of milestones.filter(m=>m.status==="client_review"))
  tasks.push({key:m.id,label:"Finalize signed milestone: "+m.title,
   url:"/api/works/staff/milestones/finalize",payload:{milestoneId:m.id}});
 if(role==="reviewer"&&handoverStatus==="qa_ready")tasks.push({
  key:"review",label:"Independently review handover",
  url:"/api/works/staff/handover/review",payload:{}
 });
 if(role==="lead"&&handoverStatus==="accepted")tasks.push({
  key:"close",label:"Finalize accepted project handover",
  url:"/api/works/staff/handover/complete",payload:{}
 });
 return <section aria-label="Verified staff completion">
  <h2>Controlled delivery and handover</h2>
  <p>Every transition is rechecked against current project grants and the
   accepted scope. Client signatures and reviewer approvals are separate.</p>
  <p><label>Reason for this action
   <textarea value={reason} rows={2} minLength={12} maxLength={500}
    onChange={e=>setReason(e.target.value)}/></label></p>
  {role==="lead"&&handoverStatus==="draft"&&allApproved&&<div>
   <p><label>Verified handover file
    <select value={handoverArtifact} onChange={e=>setHandoverArtifact(e.target.value)}>
     <option value="">Choose approved handover evidence</option>
     {handoverFiles.map(a=><option key={a.id} value={a.id}>{a.title}</option>)}
    </select></label></p>
   <p><label>Quality, backup and transfer verification reference
    <textarea minLength={12} maxLength={500} value={qaReference}
     onChange={e=>setQaReference(e.target.value)}/></label></p>
   <button type="button" disabled={pending||reason.trim().length<12||
     qaReference.trim().length<12||!handoverArtifact}
    onClick={()=>submit("/api/works/staff/handover/prepare",{
     artifactId:handoverArtifact,qaReference
    })}>Prepare independently reviewed handover</button>
  </div>}
  {tasks.map(t=><p key={t.key}><button type="button"
   disabled={pending||reason.trim().length<12}
   onClick={()=>submit(t.url,t.payload)}>
   {pending?"Processing…":t.label}</button></p>)}
  {message&&<p role="status" aria-live="polite">{message}</p>}
 </section>;
}
