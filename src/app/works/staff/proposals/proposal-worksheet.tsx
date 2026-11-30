"use client";

import {useState} from "react";

/**
 * Offline-only quotation worksheet. It never submits, stores or signs a quote.
 * A downloaded draft is NOT a contract, invoice, client approval or live offer.
 */
export default function ProposalWorksheet() {
  const [title,setTitle] = useState("");
  const [summary,setSummary] = useState("");
  const [deliverables,setDeliverables] = useState("");
  const [exclusions,setExclusions] = useState("");
  const [dependencies,setDependencies] = useState("");
  const [milestones,setMilestones] = useState("");
  const [price,setPrice] = useState("");
  const [thirdParty,setThirdParty] = useState("");
  const [revisions,setRevisions] = useState("2");
  const [support,setSupport] = useState("14");
  const [validUntil,setValidUntil] = useState("");
  const [attempted,setAttempted] = useState(false);
  const isMoney = (s:string) => /^\d{1,8}(\.\d{1,2})?$/.test(s) && Number.isFinite(Number(s));
  const valid = title.trim().length >= 5 && summary.trim().length >= 30 &&
    deliverables.trim().length >= 8 && exclusions.trim().length >= 8 &&
    dependencies.trim().length >= 8 && milestones.trim().length >= 12 &&
    isMoney(price) && isMoney(thirdParty) &&
    /^(0|[1-9]\d*)$/.test(revisions) && Number(revisions) <= 20 &&
    /^(0|[1-9]\d*)$/.test(support) && Number(support) <= 365 &&
    /^\d{4}-\d{2}-\d{2}$/.test(validUntil);
  const download = () => {
    setAttempted(true);
    if(!valid)return;
    const body = [
      "UDA Works — PROPOSAL WORKSHEET (UNISSUED DRAFT)",
      "This file is NOT a binding quote, invoice, contract or accepted project.",
      "Prepared locally; no answers were sent or stored by UDA.",
      "",
      "Title: "+title.trim(),
      "Summary: "+summary.trim(),
      "Deliverables: "+deliverables.trim(),
      "Explicit exclusions: "+exclusions.trim(),
      "Client dependencies: "+dependencies.trim(),
      "Ordered milestones and acceptance tests: "+milestones.trim(),
      "Included revision rounds: "+revisions,
      "Proposed support days: "+support,
      "Proposed price, excluding separately disclosed costs: R"+Number(price).toFixed(2),
      "Third-party costs (estimate): R"+Number(thirdParty).toFixed(2),
      "Currency: ZAR",
      "Proposed validity through: "+validUntil,
      "",
      "Before issuing: verify legal seller, terms version, pricing authority,",
      "client identity, client content rights, actual lead capacity and approved scope.",
      "Changes require a new issued version and verified written acceptance.",
      "Never add passwords, personal IDs or confidential client information.",
    ].join("\n");
    const url=URL.createObjectURL(new Blob([body],{type:"text/plain;charset=utf-8"}));
    const anchor=document.createElement("a");
    anchor.href=url;
    anchor.download="uda-works-unissued-proposal-draft.txt";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  const style={display:"block" as const,width:"100%",padding:".65rem",marginTop:".25rem"};
  return <section aria-labelledby="works-w3-draft-heading">
    <h2 id="works-w3-draft-heading">Prepare an unissued proposal</h2>
    <p>Use this local-only worksheet to clarify scope and estimate costs. It cannot issue a quote, obtain client consent, create payment obligations or update the client database.</p>
    <div style={{display:"grid",gap:"1rem",maxWidth:"40rem"}}>
      <label>Proposal title
        <input style={style} maxLength={120} value={title} onChange={e=>setTitle(e.target.value)}/>
      </label>
      <label>Project summary (minimum 30 characters)
        <textarea style={style} rows={3} maxLength={1200} value={summary} onChange={e=>setSummary(e.target.value)}/>
      </label>
      <label>Deliverables
        <textarea style={style} rows={3} maxLength={2000} value={deliverables} onChange={e=>setDeliverables(e.target.value)}/>
      </label>
      <label>Explicit exclusions
        <textarea style={style} rows={3} maxLength={2000} value={exclusions} onChange={e=>setExclusions(e.target.value)}/>
      </label>
      <label>Client dependencies (content, approvals, hosting)
        <textarea style={style} rows={3} maxLength={2000} value={dependencies} onChange={e=>setDependencies(e.target.value)}/>
      </label>
      <label>Milestones and client acceptance criteria
        <textarea style={style} rows={3} maxLength={2500} value={milestones} onChange={e=>setMilestones(e.target.value)}/>
      </label>
      <label>Price in rand (ZAR)
        <input style={style} inputMode="decimal" value={price} onChange={e=>setPrice(e.target.value)} placeholder="6500.00"/>
      </label>
      <label>Separate third-party costs in rand
        <input style={style} inputMode="decimal" value={thirdParty} onChange={e=>setThirdParty(e.target.value)} placeholder="0.00"/>
      </label>
      <label>Included revision rounds
        <input style={style} inputMode="numeric" value={revisions} onChange={e=>setRevisions(e.target.value)}/>
      </label>
      <label>Proposed support period (days)
        <input style={style} inputMode="numeric" value={support} onChange={e=>setSupport(e.target.value)}/>
      </label>
      <label>Proposed expiry date
        <input style={style} type="date" value={validUntil} onChange={e=>setValidUntil(e.target.value)}/>
      </label>
      {attempted&&!valid&&<p role="alert">Complete every section with a valid scope, price, milestones and expiry date.</p>}
      <button type="button" style={{minHeight:44}} onClick={download}>Download unissued proposal draft (.txt)</button>
    </div>
    <p className="note">This draft is prepared on your device. A real quotation requires an independently authorized version, written commercial terms and verifiable client approval.</p>
  </section>;
}
