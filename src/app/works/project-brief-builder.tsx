"use client";

import { useState } from "react";

/**
 * Public pre-enquiry worksheet only. The browser does not send, store, or
 * auto-save any form content, and the feature is not a client intake service.
 */
const categories = [
  "Website or web application",
  "Data analysis or reporting",
  "Automation or software tool",
  "Other digital project",
] as const;

export default function ProjectBriefBuilder() {
  const [category, setCategory] = useState<string>(categories[0]);
  const [goal, setGoal] = useState("");
  const [deliverables, setDeliverables] = useState("");
  const [timeframe, setTimeframe] = useState("");
  const [budget, setBudget] = useState("");
  const [attempted, setAttempted] = useState(false);
  const validGoal = goal.trim().length >= 20 && goal.trim().length <= 1500;
  const validDeliverables = deliverables.trim().length >= 10 && deliverables.trim().length <= 1500;
  const canDownload = validGoal && validDeliverables;
  const onDownload = () => {
    setAttempted(true);
    if (!canDownload) return;
    const text = [
      "UDA Works — draft project brief",
      "This is a personal planning document, NOT a submitted enquiry.",
      "",
      "Project type: " + category,
      "Project goal:",
      goal.trim(),
      "",
      "What I would like delivered:",
      deliverables.trim(),
      "",
      "Preferred timeframe: " + (timeframe.trim() || "To be discussed"),
      "Budget or constraints (optional): " + (budget.trim() || "To be discussed"),
      "",
      "Prepared locally in my browser. Nothing was sent to UDA.",
      "Do not put passwords, private identity data or confidential files in this brief.",
      "",
    ].join("\n");
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
    try {
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "uda-works-project-brief.txt";
      anchor.style.display = "none";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
    } finally {
      // Delay cleanup to permit the browser to finish starting the download.
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  };

  return (
    <section aria-labelledby="works-brief-heading">
      <h2 id="works-brief-heading">Prepare your project idea</h2>
      <p>
        This optional worksheet helps you organise an idea. You can download
        it as a text file for your own records. UDA is not accepting projects
        through this form, and no information is submitted or saved online.
      </p>
      <p className="note">Avoid entering names, passwords, ID numbers, private client information or confidential material.</p>
      <div style={{ display: "grid", gap: "1rem", maxWidth: "42rem" }}>
        <div>
          <label htmlFor="works-project-type">What kind of project is it?</label>
          <select id="works-project-type" value={category} onChange={(e) => setCategory(e.target.value)}
            style={{ display: "block", width: "100%", padding: "0.7rem", marginTop: ".3rem" }}>
            {categories.map(value => <option key={value} value={value}>{value}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="works-goal">What problem would this project solve? (20–1500 characters)</label>
          <textarea id="works-goal" rows={5} maxLength={1500} value={goal}
            aria-invalid={attempted && !validGoal}
            aria-describedby="works-goal-hint"
            onChange={(e) => setGoal(e.target.value)}
            style={{ display: "block", width: "100%", padding: "0.7rem", marginTop: ".3rem" }} />
          <p id="works-goal-hint">Describe the goal in plain language. {goal.length}/1500 characters.</p>
        </div>
        <div>
          <label htmlFor="works-deliverables">What would a successful result look like? (10–1500 characters)</label>
          <textarea id="works-deliverables" rows={5} maxLength={1500} value={deliverables}
            aria-invalid={attempted && !validDeliverables}
            aria-describedby="works-deliverables-hint"
            onChange={(e) => setDeliverables(e.target.value)}
            style={{ display: "block", width: "100%", padding: "0.7rem", marginTop: ".3rem" }} />
          <p id="works-deliverables-hint">List the main things you expect to receive. {deliverables.length}/1500 characters.</p>
        </div>
        <div>
          <label htmlFor="works-timeframe">Preferred timeframe (optional)</label>
          <input id="works-timeframe" type="text" maxLength={120} value={timeframe}
            onChange={(e) => setTimeframe(e.target.value)}
            style={{ display: "block", width: "100%", padding: "0.7rem", marginTop: ".3rem" }} />
        </div>
        <div>
          <label htmlFor="works-budget">Budget or practical constraints (optional)</label>
          <input id="works-budget" type="text" maxLength={200} value={budget}
            onChange={(e) => setBudget(e.target.value)}
            style={{ display: "block", width: "100%", padding: "0.7rem", marginTop: ".3rem" }} />
        </div>
        {attempted && !canDownload &&
          <p role="alert">Please add at least 20 characters for the goal and 10 for the expected result before downloading.</p>}
        <div>
          <button type="button" onClick={onDownload}
            style={{ padding: ".75rem 1.1rem", minHeight: 44, cursor: "pointer" }}>
            Download my project brief (.txt)
          </button>
        </div>
      </div>
      <p className="note">
        Nothing is sent to UDA. The brief is not a quote, booking or application.
        Clear this page or close the tab when finished; do not use a shared device for confidential planning.
      </p>
    </section>
  );
}
