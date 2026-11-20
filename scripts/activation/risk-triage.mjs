/**
 * UDA A2: synthetic-only risk-routing sketch.
 * Flags must be supplied by a future separately reviewed trusted server.
 * Not an identity verifier, an eligibility determination, or activation logic.
 */
export function triageSyntheticApplication(input = {}) {
  // Invalid caller input is an unknown application, not a reason to crash.
  if (input === null || typeof input !== "object" || Array.isArray(input)) input = {};
  const signals = [];
  if (input.claimedAgeCategory !== "self_reported_adult_unverified") {
    return Object.freeze({ queue: "pending_age_or_minor_policy", signals: Object.freeze(["age_not_established"]), activationAuthorized: false });
  }
  // A missing or ambiguous signal is NOT the same as a verified no-risk result.
  // Inputs are synthetic; a future trusted server must supply explicit booleans.
  const flags = [
    ["accountLinkageConflict", "account_linkage_conflict"],
    ["conflictingEvidence", "conflicting_evidence"],
    ["priorRestriction", "prior_restriction"],
    ["requestedPrivilegedAccess", "privileged_access_requested"],
    ["safeguardingFlag", "safeguarding_flag"],
  ];
  for (const [key, code] of flags) {
    if (input[key] === true) signals.push(code);
    else if (input[key] !== false) signals.push("unresolved_" + code);
  }
  if (input.reviewPolicyReady !== true) signals.push("escalation_policy_not_approved");
  return Object.freeze({
    queue: signals.length ? "restricted_manual_review_proposal" : "routine_self_declaration_proposal",
    signals: Object.freeze(signals),
    // Risk triage cannot prove age, grant permissions, or authorize activation.
    activationAuthorized: false,
  });
}
