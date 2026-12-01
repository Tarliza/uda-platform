"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function TriageEnquiry({ enquiryId }: { enquiryId: string }) {
  const router = useRouter();
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function submit() {
    if (reason.trim().length < 12 || busy) return;
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/works/staff/enquiries/triage", {
        method: "POST",
        headers: { "content-type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ enquiryId, reason: reason.trim() }),
      });
      if (!response.ok) {
        setMessage("This action could not be completed. Refresh the queue or contact an administrator.");
      } else {
        setReason("");
        setMessage("Marked for discovery review.");
        router.refresh();
      }
    } catch {
      setMessage("The queue is unavailable. No changes were confirmed.");
    } finally {
      setBusy(false);
    }
  }
  return <div style={{display:"grid",gap:".4rem",maxWidth:"28rem"}}>
    <label htmlFor={`triage-${enquiryId}`}>Reason for starting discovery (minimum 12 characters)</label>
    <textarea id={`triage-${enquiryId}`} rows={2} maxLength={500}
      value={reason} onChange={event => setReason(event.target.value)}/>
    <button type="button" disabled={busy || reason.trim().length < 12}
      onClick={submit} style={{minHeight:44}}>
      {busy ? "Saving…" : "Mark for discovery"}
    </button>
    {message && <p role="status">{message}</p>}
  </div>;
}
