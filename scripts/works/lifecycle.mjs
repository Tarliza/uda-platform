/**
 * UDA Works — pure, offline project lifecycle contract.
 * This module DOES NOT store client data, approve real work, take payments,
 * confer permissions or enable any public intake.
 */
export const WORKS_STAGES = Object.freeze([
  "enquiry", "discovery", "feasibility", "proposal",
  "accepted", "delivery", "client_review", "handover", "closed",
]);
export const WORKS_ROLES = Object.freeze(["intake", "lead", "reviewer", "client"]);
const edges = Object.freeze({
  enquiry: ["discovery", "closed"],
  discovery: ["feasibility", "closed"],
  feasibility: ["proposal", "closed"],
  proposal: ["accepted", "discovery", "closed"],
  accepted: ["delivery", "closed"],
  delivery: ["client_review", "closed"],
  client_review: ["delivery", "handover"],
  handover: ["closed", "delivery"],
  closed: [],
});
const authority = Object.freeze({
  "enquiry:discovery": "intake", "enquiry:closed": "lead",
  "discovery:feasibility": "lead", "discovery:closed": "lead",
  "feasibility:proposal": "lead", "feasibility:closed": "lead",
  "proposal:accepted": "lead", "proposal:discovery": "lead", "proposal:closed": "lead",
  "accepted:delivery": "lead", "accepted:closed": "lead",
  "delivery:client_review": "reviewer", "delivery:closed": "lead",
  "client_review:delivery": "lead", "client_review:handover": "lead",
  "handover:closed": "lead", "handover:delivery": "lead",
});
export function validateWorksTransition(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return { ok: false, reason: "invalid_input" };
  const { from, to, actorRole, reason, scopeApproved, termsAccepted, capacityApproved,
    clientAcceptanceRecorded, independentReviewPassed, handoverAcknowledged } = input;
  if (!WORKS_STAGES.includes(from) || !WORKS_STAGES.includes(to)) return { ok: false, reason: "invalid_stage" };
  if (!edges[from].includes(to)) return { ok: false, reason: "invalid_transition" };
  if (!WORKS_ROLES.includes(actorRole) || authority[`${from}:${to}`] !== actorRole)
    return { ok: false, reason: "unauthorized_role" };
  if (typeof reason !== "string" || reason.trim().length < 12 || reason.trim().length > 500)
    return { ok: false, reason: "audit_reason_required" };
  if (to === "accepted" && (scopeApproved !== true || termsAccepted !== true || capacityApproved !== true))
    return { ok: false, reason: "acceptance_gates_unmet" };
  if (to === "client_review" && independentReviewPassed !== true)
    return { ok: false, reason: "independent_review_required" };
  if (to === "handover" && clientAcceptanceRecorded !== true)
    return { ok: false, reason: "client_acceptance_required" };
  if (from === "handover" && to === "closed" && handoverAcknowledged !== true)
    return { ok: false, reason: "handover_acknowledgement_required" };
  return { ok: true, reason: "valid_transition" };
}
