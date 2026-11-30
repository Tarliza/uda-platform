/**
 * UDA Works W5 — advisory finance, handover and aftercare contracts.
 * No provider calls, live charges, invoices, refunds or binding legal acceptance.
 */
const text = (v, min, max) => typeof v === "string" && v.trim().length >= min && v.trim().length <= max;
const cents = v => Number.isSafeInteger(v) && v >= 0 && v <= 10_000_000_000;
export const FINANCIAL_STATES = Object.freeze([
  "draft", "approved_for_issue", "issued", "partially_paid",
  "paid", "refunded", "void", "disputed",
]);
const financeTransitions = Object.freeze({
  draft: ["approved_for_issue", "void"],
  approved_for_issue: ["issued", "void"],
  issued: ["partially_paid", "paid", "void", "disputed"],
  partially_paid: ["paid", "refunded", "disputed"],
  paid: ["refunded", "disputed"],
  refunded: [],
  void: [],
  disputed: ["paid", "refunded", "void"],
});
export function validateBillingDraft(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {ok:false,reason:"invalid_body"};
  const keys = new Set(["projectRef","proposalVersion","currency","description",
    "subtotalCents","taxCents","thirdPartyCents","dueDate","termsVersion"]);
  if (Object.keys(raw).some(k => !keys.has(k))) return {ok:false,reason:"unexpected_fields"};
  if (!text(raw.projectRef,5,64) || !Number.isSafeInteger(raw.proposalVersion) ||
    raw.proposalVersion < 1 || raw.currency !== "ZAR" ||
    !text(raw.description,20,1000) || !cents(raw.subtotalCents) ||
    !cents(raw.taxCents) || !cents(raw.thirdPartyCents) ||
    !text(raw.termsVersion,3,64) ||
    typeof raw.dueDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(raw.dueDate) ||
    Number.isNaN(Date.parse(raw.dueDate+"T00:00:00Z")))
    return {ok:false,reason:"invalid_invoice_draft"};
  const total = raw.subtotalCents + raw.taxCents + raw.thirdPartyCents;
  if (!Number.isSafeInteger(total) || total > 10_000_000_000)
    return {ok:false,reason:"invalid_total"};
  return {ok:true,reason:"unissued_draft_only",totalCents:total};
}
export function evaluateFinancialTransition(input) {
  if (!input || typeof input !== "object" || Array.isArray(input))
    return {ok:false,reason:"invalid_input"};
  const {from,to,actorRole,providerVerified,financeApproved,reason,
    paymentReference,refundApproval} = input;
  if (!FINANCIAL_STATES.includes(from) || !FINANCIAL_STATES.includes(to) ||
      !financeTransitions[from].includes(to))
    return {ok:false,reason:"invalid_transition"};
  if (!text(reason,12,500)) return {ok:false,reason:"audit_reason_required"};
  if (!["finance","operator"].includes(actorRole))
    return {ok:false,reason:"unauthorized_role"};
  if (to === "approved_for_issue" && (actorRole !== "finance" || financeApproved !== true))
    return {ok:false,reason:"financial_approval_required"};
  if (to === "issued" && (actorRole !== "finance" || financeApproved !== true))
    return {ok:false,reason:"invoice_authority_missing"};
  if (["partially_paid","paid","refunded","disputed"].includes(to) &&
      (providerVerified !== true || !text(paymentReference,8,160)))
    return {ok:false,reason:"verified_provider_evidence_required"};
  if (to === "refunded" && (actorRole !== "finance" || refundApproval !== true))
    return {ok:false,reason:"refund_approval_required"};
  return {ok:true,reason:"ready_for_trusted_reconciliation"};
}
export function evaluateHandover(input){
  if(!input||typeof input!=="object"||Array.isArray(input))
    return {ok:false,reason:"invalid_input"};
  const {milestonesApproved,clientAccepted,qaEvidence,ownershipDocumented,
    accessTransferred,backupVerified,supportPlanAcknowledged,actorRole}=input;
  if(actorRole!=="lead")return {ok:false,reason:"lead_required"};
  if(milestonesApproved!==true||clientAccepted!==true||
    !text(qaEvidence,12,500))return {ok:false,reason:"acceptance_or_qa_missing"};
  if(ownershipDocumented!==true||accessTransferred!==true||
    backupVerified!==true||supportPlanAcknowledged!==true)
    return {ok:false,reason:"handover_items_missing"};
  return {ok:true,reason:"ready_for_verified_handover"};
}
export function validateSupportTicket(raw){
  if(!raw||typeof raw!=="object"||Array.isArray(raw))return {ok:false,reason:"invalid_body"};
  const allowed=new Set(["projectRef","category","priority","summary","description"]);
  if(Object.keys(raw).some(k=>!allowed.has(k)))return {ok:false,reason:"unexpected_fields"};
  if(!text(raw.projectRef,5,64)||
    !["bug","maintenance","incident","question"].includes(raw.category)||
    !["normal","urgent"].includes(raw.priority)||
    !text(raw.summary,8,160)||!text(raw.description,20,2000))
    return {ok:false,reason:"invalid_ticket"};
  return {ok:true,reason:"ready_for_authenticated_review"};
}
