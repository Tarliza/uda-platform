/**
 * UDA A7 — synthetic account transition review ONLY.
 *
 * Does not read sessions, roles or databases, or change account status.
 * In particular, a proposed review route is NEVER an authorization.
 * Policy-specific authorities and real enforcement remain unapproved.
 */
const STATUS = new Set(["pending", "active", "restricted", "suspended"]);
const ACTION = new Set(["activate", "restrict", "suspend", "reinstate", "appeal"]);
const OWN = Object.prototype.hasOwnProperty;

export function inspectSyntheticAccountTransition(input = {}) {
  if (input === null || typeof input !== "object" || Array.isArray(input)) input = {};
  const missing = [];
  const requireTrue = (field, reason) => {
    if (!OWN.call(input, field) || input[field] !== true) missing.push(reason);
  };
  const validId = value => typeof value === "string" &&
    value.length > 0 && value.length <= 128 &&
    value.trim() === value && !/[\u0000-\u001f\u007f]/.test(value);

  if (!ACTION.has(input.action)) missing.push("unknown_action");
  if (!STATUS.has(input.currentStatus)) missing.push("unknown_account_status");
  if (!validId(input.actorUid)) missing.push("actor_uid_required");
  if (!validId(input.targetUid)) missing.push("target_uid_required");
  if (!validId(input.caseId)) missing.push("case_id_required");
  if (validId(input.actorUid) && input.actorUid === input.targetUid) missing.push("self_decision_denied");

  requireTrue("actorAuthenticated", "actor_not_authenticated");
  requireTrue("actorActive", "actor_not_active");
  requireTrue("currentScopedGrant", "current_scoped_grant_missing");
  requireTrue("grantRevocationChecked", "revocation_not_checked");
  requireTrue("auditWriteAvailable", "audit_not_available");
  requireTrue("decisionReviewRecorded", "decision_review_missing");
  // A real implementation must re-read current DB state and serialize decisions
  // against the current case revision. Client-provided booleans prove nothing;
  // this only makes the required checks explicit for future trusted-server code.
  requireTrue("currentStateRevalidated", "current_state_not_revalidated");
  requireTrue("caseRevisionMatched", "stale_case_revision");
  requireTrue("decisionIdempotencyChecked", "decision_idempotency_unverified");

  // Explicit action capabilities are separate: possessing one does not imply others.
  if (ACTION.has(input.action)) {
    const capability = {
      activate: "activate",
      restrict: "restrict",
      suspend: "suspend",
      reinstate: "reinstate",
      appeal: "appeal",
    }[input.action];
    if (input.actionCapability !== capability) missing.push("action_capability_missing");
  }

  const expected = {
    activate: ["pending"],
    restrict: ["active"],
    suspend: ["active", "restricted"],
    reinstate: ["restricted", "suspended"],
    appeal: ["pending", "active", "restricted", "suspended"],
  };
  if (ACTION.has(input.action) && STATUS.has(input.currentStatus) &&
      !expected[input.action].includes(input.currentStatus)) {
    missing.push("invalid_review_transition");
  }
  if (input.action === "reinstate") {
    requireTrue("freshEligibilityReview", "fresh_eligibility_review_required");
    requireTrue("safeguardingClearance", "safeguarding_clearance_required");
    requireTrue("independentReviewComplete", "independent_reviewer_required");
    // A request involving a minor cannot go directly into active state.
    if (input.isMinor !== false) missing.push("minor_reactivation_policy_unresolved");
  }
  if (input.action === "activate") {
    // A1–A3 and real approval policy are not yet implemented.
    missing.push("activation_policy_not_implemented");
  }
  if (input.action === "appeal") {
    // An appeal is only a request for review, never a status update.
    requireTrue("independentReviewComplete", "independent_reviewer_required");
  }
  if (input.action === "restrict" || input.action === "suspend") {
    requireTrue("caseEvidenceReviewed", "case_evidence_review_required");
  }

  return Object.freeze({
    readyForDesignReview: missing.length === 0,
    realTransitionAuthorized: false,
    suggestedNextStatus: null,
    missing: Object.freeze(missing),
  });
}
