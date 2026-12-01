"use client";

import Script from "next/script";
import { useEffect, useRef, useState, type FormEvent } from "react";

declare global {
  interface Window {
    turnstile?: {
      render: (element: HTMLElement, options: Record<string, unknown>) => string;
      reset: (widgetId: string) => void;
    };
  }
}

type Props = {
  privacyNoticeVersion: string;
  privacyNoticeUrl: string;
  challengeSiteKey: string;
};

export default function EnquiryForm({ privacyNoticeVersion, privacyNoticeUrl, challengeSiteKey }: Props) {
  const widgetContainer = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string | null>(null);
  const submissionId = useRef<string | null>(null);
  const [scriptReady, setScriptReady] = useState(false);
  const [challenge, setChallenge] = useState("");
  const [service, setService] = useState("business_site");
  const [goal, setGoal] = useState("");
  const [desiredPages, setDesiredPages] = useState("");
  const [preferredTimeframe, setPreferredTimeframe] = useState("");
  const [budgetBand, setBudgetBand] = useState("undecided");
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [privacyConsent, setPrivacyConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");

  useEffect(() => {
    if (!scriptReady || !widgetContainer.current || widgetId.current || !window.turnstile) return;
    widgetId.current = window.turnstile.render(widgetContainer.current, {
      sitekey: challengeSiteKey,
      action: "works_enquiry",
      callback: (token: string) => setChallenge(token),
      "expired-callback": () => setChallenge(""),
      "error-callback": () => { setChallenge(""); setStatus("The verification failed. Please try again."); },
    });
  }, [scriptReady, challengeSiteKey]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (!challenge || !privacyConsent || goal.trim().length < 20 || desiredPages.trim().length < 3) {
      setStatus("Complete the required fields, consent and verification before submitting.");
      return;
    }
    setBusy(true);
    setStatus("");
    if (!submissionId.current) submissionId.current = crypto.randomUUID();
    try {
      const response = await fetch("/api/works/enquiries", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "content-type": "application/json",
          "idempotency-key": submissionId.current,
          "x-works-challenge-token": challenge,
        },
        body: JSON.stringify({
          service, goal: goal.trim(), desiredPages: desiredPages.trim(),
          preferredTimeframe: preferredTimeframe.trim() || undefined,
          budgetBand, contactName: contactName.trim(), contactEmail: contactEmail.trim(),
          privacyNoticeVersion, privacyConsent,
        }),
      });
      if (!response.ok) {
        setStatus("We could not accept the enquiry. No confirmation was issued; please try later.");
        return;
      }
      const result: unknown = await response.json();
      const reference = result && typeof result === "object" && "reference" in result &&
        typeof result.reference === "string" ? result.reference : null;
      if (!reference) {
        setStatus("Confirmation could not be verified. Please contact the project administrator.");
        return;
      }
      setStatus(`Your enquiry was received. Reference: ${reference}. This does not confirm a quotation or booking.`);
      setGoal(""); setDesiredPages(""); setPreferredTimeframe("");
      setContactName(""); setContactEmail(""); setPrivacyConsent(false);
      submissionId.current = null;
    } catch {
      setStatus("The enquiry service could not be reached. No submission was confirmed.");
    } finally {
      setBusy(false);
      setChallenge("");
      if (widgetId.current && window.turnstile) window.turnstile.reset(widgetId.current);
    }
  }

  const changed = () => { submissionId.current = null; };

  return <section aria-label="UDA Works project enquiry form">
    <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
      strategy="afterInteractive" onLoad={() => setScriptReady(true)}/>
    <form onSubmit={submit} style={{display:"grid",gap:".9rem",maxWidth:"36rem"}}>
      <label htmlFor="works-kind">Kind of service</label>
      <select id="works-kind" value={service} onChange={e=>{changed();setService(e.target.value);}} required>
        <option value="business_site">Business information website</option>
        <option value="portfolio">Portfolio or organisation website</option>
        <option value="website_improvement">Improve an existing website</option>
        <option value="other">Other digital project (discovery)</option>
      </select>
      <label htmlFor="works-request-goal">Project goal (20–1200 characters)</label>
      <textarea id="works-request-goal" required minLength={20} maxLength={1200}
        rows={4} value={goal} onChange={e=>{changed();setGoal(e.target.value);}}/>
      <label htmlFor="works-request-pages">Pages or sections needed (3–700 characters)</label>
      <textarea id="works-request-pages" required minLength={3} maxLength={700}
        rows={3} value={desiredPages} onChange={e=>{changed();setDesiredPages(e.target.value);}}/>
      <label htmlFor="works-request-timeframe">Preferred timeframe (optional)</label>
      <input id="works-request-timeframe" maxLength={120} value={preferredTimeframe}
        onChange={e=>{changed();setPreferredTimeframe(e.target.value);}}/>
      <label htmlFor="works-request-budget">Budget range (optional)</label>
      <select id="works-request-budget" value={budgetBand} onChange={e=>{changed();setBudgetBand(e.target.value);}}>
        <option value="undecided">Not decided</option>
        <option value="under_5000">Below R5,000</option>
        <option value="5000_15000">R5,000–R15,000</option>
        <option value="above_15000">Above R15,000</option>
      </select>
      <label htmlFor="works-request-name">Contact name</label>
      <input id="works-request-name" autoComplete="name" required minLength={2}
        maxLength={100} value={contactName} onChange={e=>{changed();setContactName(e.target.value);}}/>
      <label htmlFor="works-request-email">Contact email</label>
      <input id="works-request-email" type="email" autoComplete="email" required
        maxLength={254} value={contactEmail} onChange={e=>{changed();setContactEmail(e.target.value);}}/>
      <label>
        <input type="checkbox" required checked={privacyConsent}
          onChange={e=>{changed();setPrivacyConsent(e.target.checked);}}/>
        {" "}I have read the <a href={privacyNoticeUrl} target="_blank" rel="noopener noreferrer">
          privacy notice</a> and consent to using this enquiry information for a project response.
      </label>
      <p className="note">Your enquiry will be reviewed by authorized staff. Do not include private records or credentials. The service cannot guarantee a quote or delivery slot.</p>
      <div ref={widgetContainer} aria-label="Anti-bot verification"/>
      <button type="submit" disabled={busy || !challenge || !privacyConsent}
        style={{minHeight:44}}>{busy ? "Submitting…" : "Submit enquiry"}</button>
      {status && <p role="status" aria-live="polite">{status}</p>}
    </form>
  </section>;
}
