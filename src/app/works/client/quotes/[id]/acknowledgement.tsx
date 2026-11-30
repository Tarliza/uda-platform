"use client";
import {useState} from "react";
type Props={proposalId:string;scopeDigest:string;termsVersion:string;termsUrl:string};
export default function ClientQuoteAcknowledgement({proposalId,scopeDigest,termsVersion,termsUrl}:Props){
 const [agreed,setAgreed]=useState(false);
 const [sending,setSending]=useState(false);
 const [result,setResult]=useState("");
 async function acknowledge(){
  if(!agreed||sending)return;
  setSending(true);setResult("");
  try{
   const response=await fetch(`/api/works/client/quotes/${proposalId}/acknowledge`,{
    method:"POST",credentials:"same-origin",
    headers:{"content-type":"application/json"},
    body:JSON.stringify({scopeDigest,termsVersion,agreed:true})
   });
   if(!response.ok){
    setResult("Your acknowledgement was not confirmed. No project has been approved.");
   }else{
    setResult("Your acknowledgement was recorded for independent review. This does not automatically start work or charge you.");
    setAgreed(false);
   }
  }catch{
   setResult("The service is unavailable. No acknowledgement was confirmed.");
  }finally{setSending(false);}
 }
 return <section aria-labelledby="works-client-accept-heading">
  <h2 id="works-client-accept-heading">Review the quotation terms</h2>
  <p>Read the <a href={termsUrl} target="_blank" rel="noopener noreferrer">
    approved commercial terms (version {termsVersion})</a> and review the quoted
    scope and amount above. Any different or expired version requires a new quote.</p>
  <label><input type="checkbox" checked={agreed}
    onChange={e=>setAgreed(e.target.checked)}/>
    {" "}I have reviewed this exact quote and its linked terms and agree to submit
    my acknowledgement for independent UDA review.</label>
  <p><button type="button" disabled={!agreed||sending} onClick={acknowledge}>
   {sending?"Submitting…":"Submit quotation acknowledgement"}</button></p>
  {result&&<p role="status" aria-live="polite">{result}</p>}
 </section>;
}
