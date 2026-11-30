"use client";
import {useState,type FormEvent} from "react";
import {useRouter} from "next/navigation";

export default function FinanceInvoiceDraft(){
 const [projectId,setProjectId]=useState("");
 const [reference,setReference]=useState("");
 const [description,setDescription]=useState("");
 const [taxCents,setTaxCents]=useState("0");
 const [dueOn,setDueOn]=useState("");
 const [reason,setReason]=useState("");
 const [pending,setPending]=useState(false);
 const [message,setMessage]=useState("");
 const router=useRouter();
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();setMessage("");
  const tax=Number(taxCents);
  if(!Number.isSafeInteger(tax)||tax<0||tax>10000000000){
   setMessage("Enter an explicitly approved nonnegative tax amount in cents.");
   return;
  }
  setPending(true);
  try{
   const response=await fetch("/api/works/staff/finance/draft",{
    method:"POST",credentials:"same-origin",
    headers:{"content-type":"application/json"},
    body:JSON.stringify({projectId,reference,description,taxCents:tax,dueOn,
      reason})
   });
   if(!response.ok)setMessage("Draft was not created. Verify authority and commercial policy.");
   else{
    setMessage("Unissued draft created for independent reviewer approval; no client payment was requested.");
    router.refresh();
   }
  }catch{setMessage("Service unavailable. No invoice draft was confirmed.");}
  finally{setPending(false);}
 }
 return <form onSubmit={submit} aria-label="Controlled invoice draft">
  <h2>Prepare an unissued invoice draft</h2>
  <p>Only for an accepted project with an approved seller, tax policy and terms.
   Pricing and third-party costs are taken directly from the accepted quotation.</p>
  <p><label>Approved project UUID
   <input required value={projectId} onChange={e=>setProjectId(e.target.value)}/></label></p>
  <p><label>Invoice reference (A-Z, 0-9, hyphens)
   <input required pattern="[A-Z0-9-]{5,60}" value={reference}
    onChange={e=>setReference(e.target.value)}/></label></p>
  <p><label>Scope description
   <textarea required minLength={20} maxLength={1000} value={description}
    onChange={e=>setDescription(e.target.value)}/></label></p>
  <p><label>Explicitly approved tax amount (ZAR cents)
   <input type="number" min={0} max={10000000000} step={1} required
    value={taxCents} onChange={e=>setTaxCents(e.target.value)}/></label></p>
  <p><label>Due date
   <input type="date" required value={dueOn} onChange={e=>setDueOn(e.target.value)}/></label></p>
  <p><label>Business justification
   <textarea required minLength={12} maxLength={500} value={reason}
    onChange={e=>setReason(e.target.value)}/></label></p>
  <button type="submit" disabled={pending}>
   {pending?"Preparing draft…":"Create draft for independent review"}
  </button>
  {message&&<p role="status" aria-live="polite">{message}</p>}
 </form>;
}
