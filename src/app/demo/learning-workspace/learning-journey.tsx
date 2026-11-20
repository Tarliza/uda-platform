"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";

const DEMO_KEY = "uda.synthetic.learning.v1";
const CHANGE_EVENT = "uda-demo-progress-updated";
const subscribe = (notify: () => void) => {
  window.addEventListener(CHANGE_EVENT, notify);
  window.addEventListener("storage", notify);
  return () => {
    window.removeEventListener(CHANGE_EVENT, notify);
    window.removeEventListener("storage", notify);
  };
};
const getSnapshot = () => {
  try { return window.sessionStorage.getItem(DEMO_KEY); }
  catch { return null; }
};
const getServerSnapshot = () => null;
type Status = "not_started" | "in_progress" | "submitted" | "changes_requested" | "under_review" | "accepted";
type Decision = { status: Status; evidence: string; feedback: string; revision: number; audit: string[] };
type DemoState = { projects: Record<string, Decision> };
const projectKeys = ["web-development","python-programming","data-analysis"] as const;
const projects = {
  "web-development": { title:"Build your first community web page", unit:"HTML, CSS and JavaScript", evidence:"Describe the page you built and what you tested." },
  "python-programming": { title:"Build a Python project counter", unit:"Variables, loops and functions", evidence:"Describe your code and what inputs you tested." },
  "data-analysis": { title:"Create a simple three-week project report", unit:"Tables, averages and explanations", evidence:"Describe your findings and how you checked them." },
} as const;
type ProjectKey = keyof typeof projects;
type Audience = "learner" | "mentor";
const blank = (): Decision => ({
  status:"not_started", evidence:"", feedback:"", revision:0, audit:[],
});
const initial = (): DemoState => ({
  projects: {
    "web-development":blank(),
    "python-programming":blank(),
    "data-analysis":blank(),
  },
});
const allowedStatus: Status[] = ["not_started","in_progress","submitted","changes_requested","under_review","accepted"];

function parseState(value: string | null): DemoState {
  if (!value || value.length > 30000) return initial();
  try {
    const parsed: unknown = JSON.parse(value);
    if (!parsed || typeof parsed !== "object" || !("projects" in parsed)) return initial();
    const records = (parsed as DemoState).projects;
    if (!records || typeof records !== "object") return initial();
    const result = initial();
    for (const key of projectKeys) {
      const item = records[key];
      if (!item || !allowedStatus.includes(item.status) ||
          typeof item.evidence !== "string" || item.evidence.length > 1200 ||
          typeof item.feedback !== "string" || item.feedback.length > 1200 ||
          !Number.isSafeInteger(item.revision) || item.revision < 0 ||
          !Array.isArray(item.audit) || item.audit.length > 40 ||
          item.audit.some(entry => typeof entry !== "string" || entry.length > 200)) return initial();
      result.projects[key] = item;
    }
    return result;
  } catch {
    return initial();
  }
}
const readableStatus: Record<Status, string> = {
  not_started:"Not started", in_progress:"In progress",
  submitted:"Submitted for review", under_review:"Under mentor review",
  changes_requested:"Changes requested", accepted:"Project accepted (simulation)",
};

export default function SyntheticLearningJourney() {
  const raw = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const state = parseState(raw);
  const ready = true;
  const [audience,setAudience] = useState<Audience>("learner");
  const [selected,setSelected] = useState<ProjectKey>("web-development");
  const [draft,setDraft] = useState("");
  const [comment,setComment] = useState("");
  const [notice,setNotice] = useState("");

  const update = (action: (previous: Decision) => Decision, label: string) => {
    if (!ready) return;
    const next: DemoState = { projects:{...state.projects, [selected]:action(state.projects[selected])} };
    try {
      window.sessionStorage.setItem(DEMO_KEY,JSON.stringify(next));
      window.dispatchEvent(new Event(CHANGE_EVENT));
    } catch {
      setNotice("This browser could not save the practice state. No update was stored.");
      return;
    }
    setNotice(label);
  };
  const change = (status: Status, evidence?:string, feedback?:string) => {
    update(previous => ({
      status, evidence:evidence ?? previous.evidence, feedback:feedback ?? previous.feedback,
      revision: previous.revision + 1,
      audit:[...previous.audit, "Revision " + (previous.revision+1) + ": " + readableStatus[status]].slice(-40),
    }), "Practice state updated. Nothing has been sent to UDA.");
  };
  const item = state.projects[selected];
  const canSubmit = (item.status === "in_progress" || item.status === "changes_requested") && draft.trim().length >= 20;
  const canReview = item.status === "submitted" || item.status === "under_review";

  return (
    <main className="container content" style={{maxWidth:850,paddingBlock:"2.5rem"}}>
      <p className="eyebrow">UDA Learn · Interactive journey prototype</p>
      <h1>Try the complete learning journey</h1>
      <p>This is a <strong>fictional demonstration</strong> of learner projects and supervised mentor review. It has no real accounts, credentials, backend writes, public profile, grade, certificate or verified competency.</p>
      <p className="note">Your practice inputs stay in this browser tab&apos;s session storage. Use fictional project descriptions only. Closing the tab normally clears them. Nothing is uploaded or shared.</p>

      <h2>Choose which view to explore</h2>
      <div role="group" aria-label="Demo role" style={{display:"flex",gap:12,flexWrap:"wrap"}}>
        <button type="button" aria-pressed={audience==="learner"} onClick={()=>{setAudience("learner");setNotice("");}} style={{padding:12,minHeight:44}}>Learner view</button>
        <button type="button" aria-pressed={audience==="mentor"} onClick={()=>{setAudience("mentor");setNotice("");}} style={{padding:12,minHeight:44}}>Mentor review view (fictional)</button>
      </div>
      <h2>Choose a project</h2>
      <div style={{display:"grid",gap:12}}>
        {projectKeys.map(key=><label key={key} style={{display:"flex",alignItems:"center",gap:12}}>
          <input type="radio" name="demo-project" value={key} checked={selected===key}
            onChange={()=>{setSelected(key);setDraft("");setComment("");setNotice("");}} />
          {projects[key].title}
        </label>)}
      </div>

      <section aria-labelledby="selected-project-heading" style={{marginTop:"1.75rem"}}>
        <h2 id="selected-project-heading">{projects[selected].title}</h2>
        <p>Learning area: {projects[selected].unit}. For real course content, <Link href={`/learn/${selected}/course`}>open this UDA Learn pathway</Link>.</p>
        <p><strong>Practice project status:</strong> <span role="status">{readableStatus[item.status]}</span></p>
        <p>Revision: {item.revision}</p>

        {audience==="learner" ? (
          <>
            {item.status==="not_started" && <button type="button" disabled={!ready} onClick={()=>change("in_progress")}>Start practice project</button>}
            {(item.status==="in_progress" || item.status==="changes_requested") && (
              <div style={{display:"grid",gap:12,maxWidth:650}}>
                {item.status==="changes_requested" && <p><strong>Mentor feedback:</strong> {item.feedback}</p>}
                <label htmlFor="demo-evidence">{projects[selected].evidence}</label>
                <textarea id="demo-evidence" rows={5} maxLength={1200} value={draft} onChange={e=>setDraft(e.target.value)}
                  style={{width:"100%",padding:12}} aria-describedby="demo-evidence-hint" />
                <p id="demo-evidence-hint">Enter at least 20 characters of fictional evidence ({draft.trim().length}/1200).</p>
                <button type="button" disabled={!canSubmit||!ready} onClick={()=>{change("submitted",draft.trim());setDraft("");}}>Submit practice project for fictional review</button>
              </div>
            )}
            {(item.status==="submitted" || item.status==="under_review") &&
              <p>Your practice project is awaiting fictional mentor feedback. Switch to the mentor review view to test the next step.</p>}
            {item.status==="accepted" &&
              <p>This project has been marked accepted <strong>in the simulation only</strong>. This is not an award of competency or a certificate.</p>}
          </>
        ) : (
          <>
            <p className="note">This demo mentor view is not a real permission grant. Real mentors must be vetted and assigned to individual learners, and minors cannot receive unsupervised private messages.</p>
            {item.status==="submitted" &&
              <button type="button" disabled={!ready} onClick={()=>change("under_review")}>Begin fictional review</button>}
            {canReview && <div style={{display:"grid",gap:12,maxWidth:650}}>
              <h3>Submitted project description</h3>
              <p style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{item.evidence}</p>
              <label htmlFor="demo-feedback">Practice feedback (at least 10 characters)</label>
              <textarea id="demo-feedback" value={comment} onChange={e=>setComment(e.target.value)}
                rows={4} maxLength={1200} style={{width:"100%",padding:12}} />
              <div style={{display:"flex",gap:12,flexWrap:"wrap"}}>
                <button type="button" disabled={!ready || comment.trim().length<10}
                  onClick={()=>{change("changes_requested",undefined,comment.trim());setComment("");}}>Request changes</button>
                <button type="button" disabled={!ready || comment.trim().length<10}
                  onClick={()=>{change("accepted",undefined,comment.trim());setComment("");}}>Accept practice project</button>
              </div>
            </div>}
            {!canReview && <p>No project awaits review in this simulated mentor view.</p>}
          </>
        )}
        {item.audit.length>0 && <details><summary>View fictional activity history</summary>
          <ol>{item.audit.map((event,i)=><li key={i}>{event}</li>)}</ol>
        </details>}
      </section>
      {notice && <p role="status">{notice}</p>}
      <div style={{marginTop:"2rem"}}>
        <button type="button" disabled={!ready} onClick={()=>{
          setDraft("");setComment("");setNotice("All fictional demonstration data reset.");
          try {
            window.sessionStorage.removeItem(DEMO_KEY);
            window.dispatchEvent(new Event(CHANGE_EVENT));
          } catch {}
        }}>Reset all practice projects</button>
      </div>
      <p className="note">Not for real learners or submissions. This prototype does not establish identity, assign mentors, verify safety decisions or save to Supabase.</p>
    </main>
  );
}
