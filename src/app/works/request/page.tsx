import type { Metadata } from "next";
import { notFound } from "next/navigation";
import EnquiryForm from "./enquiry-form";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Request a UDA Works project",
  robots: { index: false, follow: false },
};

/** Completely hidden until every independent public-intake gate is approved. */
export default function WorksRequest() {
  if (process.env.WORKS_INTAKE_ENABLED !== "true" ||
      process.env.WORKS_W2_DB_READY !== "true") notFound();
  const version = process.env.WORKS_APPROVED_PRIVACY_NOTICE_VERSION;
  const privacyUrl = process.env.WORKS_APPROVED_PRIVACY_NOTICE_URL;
  const siteKey = process.env.NEXT_PUBLIC_WORKS_TURNSTILE_SITE_KEY;
  if (!version || !privacyUrl || !siteKey) notFound();
  let parsed: URL;
  try { parsed = new URL(privacyUrl); }
  catch { notFound(); }
  if (parsed.protocol !== "https:") notFound();

  return <div className="container content">
    <div className="eyebrow">UDA Works · Project discovery</div>
    <h1>Request a project review</h1>
    <p>Describe the business need and desired pages so the UDA Works team can decide whether a project fits its capabilities. This is an enquiry, not a booking, quote or delivery commitment.</p>
    <p className="note">Do not submit identity numbers, credentials, financial card details, personal health records, confidential documents or information about children.</p>
    <EnquiryForm privacyNoticeVersion={version} privacyNoticeUrl={parsed.href} challengeSiteKey={siteKey}/>
  </div>;
}
