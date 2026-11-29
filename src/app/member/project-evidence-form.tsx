"use client";

import { useActionState } from "react";
import { submitOwnProjectEvidence, type SubmissionState } from "./submit-project-evidence";

const initial: SubmissionState = { status: "idle", message: "" };

export default function ProjectEvidenceForm() {
  const [state, action, pending] = useActionState(submitOwnProjectEvidence, initial);
  return (
    <form action={action} style={{ display: "grid", gap: ".75rem", marginBlock: "1.5rem" }}>
      <h3>Submit your first practical project</h3>
      <p>Text evidence only during this protected development pilot. Explain what you built and include a short code or analysis excerpt. Do not include passwords, private details or personal information. File uploads and resubmissions are not enabled yet.</p>
      <label htmlFor="uda-project-pathway">Learning pathway</label>
      <select id="uda-project-pathway" name="pathway" required style={{ minHeight: 44, padding: ".6rem" }}>
        <option value="web-development">Web Development — First Web Page</option>
        <option value="python-programming">Python Programming — First Python Program</option>
        <option value="data-analysis">Data Analysis — First Data Report</option>
      </select>
      <label htmlFor="uda-project-evidence">Your project explanation and evidence</label>
      <textarea id="uda-project-evidence" name="evidence" required minLength={40} maxLength={4000}
        rows={7} placeholder="Describe your project, how it works, what you tested, and paste a short, non-sensitive example."
        style={{ width: "100%", padding: ".75rem" }} />
      <button type="submit" disabled={pending} style={{ minHeight: 44, padding: ".65rem 1rem" }}>
        {pending ? "Saving…" : "Submit project evidence"}
      </button>
      {state.message && <p role="status" aria-live="polite">{state.message}</p>}
    </form>
  );
}
