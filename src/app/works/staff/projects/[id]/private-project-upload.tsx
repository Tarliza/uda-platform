"use client";
import {useState,type FormEvent} from "react";
const MAX_FILE=5*1024*1024;
const accepted=new Set(["application/pdf","image/jpeg","image/png","text/plain"]);
export default function PrivateProjectUpload({projectId}:{projectId:string}){
 const [title,setTitle]=useState("");
 const [kind,setKind]=useState("preview");
 const [file,setFile]=useState<File|null>(null);
 const [pending,setPending]=useState(false);
 const [notice,setNotice]=useState("");
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();const form=event.currentTarget;setNotice("");
  if(!file||file.size===0||file.size>MAX_FILE||!accepted.has(file.type)||
    title.trim().length<5||title.trim().length>160){
   setNotice("Choose a PDF, PNG, JPEG or text file of at most 5 MB and a valid title.");
   return;
  }
  setPending(true);
  try{
   const response=await fetch("/api/works/projects/files/upload",{
    method:"POST",
    headers:{"Content-Type":file.type,
      "X-Works-Project-Id":projectId,
      "X-Works-File-Kind":kind,
      "X-Works-File-Title":encodeURIComponent(title.trim())},
    body:file,credentials:"same-origin",cache:"no-store"
   });
   if(!response.ok){
    setNotice("The upload was not confirmed. It is not available to download.");
   }else{
    setNotice("File received into quarantine. It remains hidden until an independent malware scan and lead approval are complete.");
    setFile(null);setTitle("");form.reset();
   }
  }catch{
   setNotice("Upload service unavailable. No file availability was confirmed.");
  }finally{setPending(false);}
 }
 return <form onSubmit={submit} aria-label="Private project file upload">
  <h2>Submit a private project file for security review</h2>
  <p>PDF, PNG, JPEG or plain text, maximum 5 MB. Files remain private and
    unavailable until independent scanning and rights approval.</p>
  <p><label>File title
   <input type="text" value={title} maxLength={160}
     onChange={e=>setTitle(e.target.value)} required/>
  </label></p>
  <p><label>File category
   <select value={kind} onChange={e=>setKind(e.target.value)}>
    <option value="preview">Project preview</option>
    <option value="qa">Quality evidence</option>
    <option value="handover">Handover materials</option>
    <option value="source">Source archive</option>
   </select>
  </label></p>
  <p><label>Private file
   <input type="file" accept=".pdf,.png,.jpg,.jpeg,.txt"
    onChange={e=>setFile(e.currentTarget.files?.[0]??null)} required/>
  </label></p>
  <p><button disabled={pending||!file} type="submit">
   {pending?"Submitting for review…":"Submit to private quarantine"}</button></p>
  {notice&&<p role="status" aria-live="polite">{notice}</p>}
 </form>;
}
