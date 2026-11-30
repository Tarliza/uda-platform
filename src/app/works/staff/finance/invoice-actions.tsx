"use client";
import {useState,type FormEvent} from "react";
import {useRouter} from "next/navigation";

export default function FinanceInvoiceActions({
 invoiceId,status,staffRole
}:{invoiceId:string;status:string;staffRole:string}){
 const [reason,setReason]=useState("");
 const [pending,setPending]=useState(false);
 const [message,setMessage]=useState("");
 const router=useRouter();
 const operation=status==="draft"&&staffRole==="reviewer"?"review":
   status==="approved_for_issue"&&staffRole==="lead"?"issue":null;
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  if(!operation||pending||reason.trim().length<12)return;
  setPending(true);setMessage("");
  try{
   const response=await fetch(`/api/works/staff/finance/${operation}`,{
    method:"POST",credentials:"same-origin",
    headers:{"content-type":"application/json"},
    body:JSON.stringify({invoiceId,reason:reason.trim()})
   });
   if(!response.ok)setMessage("The invoice was not approved or issued.");
   else{
    setMessage(operation==="review"?
      "Independent invoice review recorded. A project lead must separately approve issuance.":
      "Controlled invoice issuance state recorded. No payment was requested or collected.");
    setReason("");router.refresh();
   }
  }catch{setMessage("Financial service unavailable. No approval was confirmed.");}
  finally{setPending(false);}
 }
 if(!operation)return null;
 return <form onSubmit={submit}>
  <label>{operation==="review"?"Independent review reason":"Lead issuance approval reason"}
   <textarea value={reason} maxLength={500} rows={2}
    onChange={e=>setReason(e.target.value)} required/>
  </label>
  <p><button type="submit" disabled={pending||reason.trim().length<12}>
   {pending?"Processing…":operation==="review"?"Approve exact draft for issuance":"Record controlled issuance"}
  </button></p>
  {message&&<p role="status" aria-live="polite">{message}</p>}
 </form>;
}
