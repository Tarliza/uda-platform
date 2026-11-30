/**
 * Server-side W2 input contract. No personal details are logged or persisted here.
 * Never accept privileged role, owner ID, status, assignment or approval fields
 * from an anonymous enquiry.
 */
export type EnquiryDraft = {
  service: "business_site" | "portfolio" | "website_improvement" | "other";
  goal: string;
  desiredPages: string;
  preferredTimeframe?: string;
  budgetBand?: "undecided" | "under_5000" | "5000_15000" | "above_15000";
  contactName: string;
  contactEmail: string;
  privacyNoticeVersion: string;
  privacyConsent: true;
};
const services = new Set(["business_site", "portfolio", "website_improvement", "other"]);
const budgetBands = new Set(["undecided", "under_5000", "5000_15000", "above_15000"]);
const keys = new Set(["service", "goal", "desiredPages", "preferredTimeframe", "budgetBand",
  "contactName", "contactEmail", "privacyNoticeVersion", "privacyConsent"]);
const isText = (v: unknown, min: number, max: number) =>
  typeof v === "string" && v.trim().length >= min && v.trim().length <= max;
export function validateEnquiryDraft(raw: unknown, approvedNoticeVersion?: string): {ok: true; value: EnquiryDraft} | {ok: false; code: string} {
  if (!raw || Array.isArray(raw) || typeof raw !== "object")
    return {ok: false, code: "invalid_body"};
  const body = raw as Record<string, unknown>;
  if (Object.keys(body).some(key => !keys.has(key))) return {ok: false, code: "unexpected_fields"};
  if (!services.has(body.service as string) || !isText(body.goal, 20, 1200) ||
    !isText(body.desiredPages, 3, 700) || !isText(body.contactName, 2, 100) ||
    !isText(body.contactEmail, 6, 254) ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(body.contactEmail ?? "")))
    return {ok: false, code: "invalid_fields"};
  if (body.preferredTimeframe !== undefined && !isText(body.preferredTimeframe, 1, 120))
    return {ok: false, code: "invalid_timeframe"};
  if (body.budgetBand !== undefined && !budgetBands.has(body.budgetBand as string))
    return {ok: false, code: "invalid_budget_band"};
  if (!approvedNoticeVersion || !isText(approvedNoticeVersion, 3, 64) ||\n    body.privacyConsent !== true || body.privacyNoticeVersion !== approvedNoticeVersion)
    return {ok: false, code: "privacy_gate_unapproved"};
  return {ok: true, value: body as EnquiryDraft};
}
