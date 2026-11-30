"use client";

import {useState} from "react";

/**
 * Local-only discovery worksheet for website enquiries received outside UDA.
 * No network requests, analytics, storage, clipboard access or backend writes.
 * Download is explicit and users are warned not to include sensitive records.
 */
const siteTypes=["Business website","Portfolio","Event or organisation website","Online store (discovery only)","Other"] as const;
const features=["Contact form","Gallery or portfolio","Booking enquiries","Blog or updates","Payments or checkout","Multi-language","Other"];
const format=(value:string)=>value.trim()||"To be confirmed with the client";
export default function WebsiteEnquiryKit(){
 const [type,setType]=useState<string>(siteTypes[0]);
 const [purpose,setPurpose]=useState("");
 const [audience,setAudience]=useState("");
 const [pages,setPages]=useState("");
 const [contentOwner,setContentOwner]=useState("");
 const [domain,setDomain]=useState("Not yet confirmed");
 const [deadline,setDeadline]=useState("");
 const [budget,setBudget]=useState("");
 const [items,setItems]=useState<string[]>([]);
 const [tried,setTried]=useState(false);
 const valid=purpose.trim().length>=20&&pages.trim().length>=3;
 const toggle=(value:string)=>setItems(current=>current.includes(value)?current.filter(x=>x!==value):[...current,value]);
 const download=()=>{
  setTried(true);
  if(!valid)return;
  const brief=[
   "UDA Works — website enquiry discovery notes",
   "INTERNAL DRAFT ONLY — not a quote, booking, contract or submitted enquiry.",
   "",
   "Website type: "+type,
   "Project goal: "+purpose.trim(),
   "Target audience: "+format(audience),
   "Planned pages / sections: "+pages.trim(),
   "Requested functionality: "+(items.join(", ")||"To be confirmed"),
   "Who will supply text, images, logos and permission to use them? "+format(contentOwner),
   "Domain / hosting situation: "+domain,
   "Preferred launch date: "+format(deadline),
   "Budget or scope constraints: "+format(budget),
   "",
   "DISCOVERY CHECKLIST — confirm before promising delivery:",
   "[ ] Client approves a written list of pages, features and exclusions",
   "[ ] Ownership of content, branding and image licences is confirmed",
   "[ ] Domain, hosting, renewal and ongoing support responsibilities agreed",
   "[ ] Any forms, accounts or payments have a privacy/security plan",
   "[ ] Accessibility, responsive mobile layout and performance expectations agreed",
   "[ ] Written milestones, revisions, review dates and payment terms agreed",
   "[ ] Named client reviewer and final handover/acceptance criteria identified",
   "[ ] Qualified delivery supervision confirmed before commitment",
   "",
   "Prepared locally in the browser. Nothing was sent to UDA.",
   "Do not place passwords, ID numbers, credentials, personal client records or",
   "confidential content in this worksheet. Verify consent before sharing.",
  ].join("\n");
  const url=URL.createObjectURL(new Blob([brief],{type:"text/plain;charset=utf-8"}));
  const anchor=document.createElement("a");
  anchor.href=url;
  anchor.download="uda-works-website-discovery.txt";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(()=>URL.revokeObjectURL(url),1000);
 };
 const style={display:"block" as const,width:"100%",padding:".7rem",marginTop:".35rem"};
 return <section aria-labelledby="website-enquiry-heading">
  <h2 id="website-enquiry-heading">Website discovery worksheet</h2>
  <p>Already discussing a website with someone? Use this free, browser-only worksheet to identify the scope before agreeing to a price or deadline. It downloads to your device; UDA does not receive, save or track the answers.</p>
  <p className="note">Avoid personal or confidential details. Do not enter passwords, identity numbers, payment information or private client records.</p>
  <div style={{display:"grid",gap:"1rem",maxWidth:"42rem"}}>
   <div><label htmlFor="works-website-type">Kind of website</label>
    <select id="works-website-type" style={style} value={type} onChange={e=>setType(e.target.value)}>
     {siteTypes.map(v=><option key={v}>{v}</option>)}
    </select></div>
   <div><label htmlFor="works-website-purpose">What does the website need to achieve? (at least 20 characters)</label>
    <textarea id="works-website-purpose" rows={3} maxLength={1000} style={style}
     value={purpose} onChange={e=>setPurpose(e.target.value)}
     aria-invalid={tried&&purpose.trim().length<20}/></div>
   <div><label htmlFor="works-website-audience">Who should use the website? (optional)</label>
    <input id="works-website-audience" maxLength={200} style={style} value={audience} onChange={e=>setAudience(e.target.value)}/></div>
   <div><label htmlFor="works-website-pages">Pages or sections needed (at least 3 characters)</label>
    <textarea id="works-website-pages" rows={3} maxLength={1000} style={style}
     placeholder="Example: Home, Services, About, Contact"
     aria-invalid={tried&&pages.trim().length<3}
     value={pages} onChange={e=>setPages(e.target.value)}/></div>
   <fieldset style={{padding:".75rem"}}><legend>Features requested (choose any)</legend>
    <div style={{display:"grid",gap:".5rem"}}>
     {features.map(feature=><label key={feature}>
      <input type="checkbox" checked={items.includes(feature)} onChange={()=>toggle(feature)}/> {feature}
     </label>)}
    </div>
   </fieldset>
   <div><label htmlFor="works-website-assets">Who will provide and approve words, images and branding?</label>
    <input id="works-website-assets" style={style} maxLength={250} value={contentOwner} onChange={e=>setContentOwner(e.target.value)}/></div>
   <div><label htmlFor="works-website-domain">Domain and hosting situation</label>
    <select id="works-website-domain" value={domain} style={style} onChange={e=>setDomain(e.target.value)}>
     <option>Not yet confirmed</option><option>Client already owns a domain</option>
     <option>Client needs a domain and hosting</option><option>Existing website needs improvement</option>
    </select></div>
   <div><label htmlFor="works-website-deadline">Preferred launch date (optional)</label>
    <input id="works-website-deadline" style={style} maxLength={120} value={deadline} onChange={e=>setDeadline(e.target.value)}/></div>
   <div><label htmlFor="works-website-budget">Budget or limits, if known (optional)</label>
    <input id="works-website-budget" style={style} maxLength={200} value={budget} onChange={e=>setBudget(e.target.value)}/></div>
   {tried&&!valid&&<p role="alert">Add a clear project goal and at least one planned page before downloading.</p>}
   <button type="button" onClick={download} style={{padding:".8rem",minHeight:44,cursor:"pointer"}}>
    Download website discovery notes (.txt)
   </button>
  </div>
  <p className="note">The downloaded notes help with a manual discussion. No request is submitted and no service, price, booking or delivery date is promised. Review privacy, commercial terms and project supervision before accepting work.</p>
 </section>;
}
