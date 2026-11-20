/**
 * UDA A1 governance guardrails, for future privileged activation services.
 * Pure validation only; this module DOES NOT update a database, authenticate
 * approvers, verify identity, or grant membership. Never treat client-supplied
 * flags as evidence of real authorization.
 *
 * A2-A8 remain unresolved, so real activation always fails closed.
 */
export type ActivationRisk = "routine_adult" | "sensitive" | "minor_or_unverified";

export type ApprovalPolicyInput = {
  targetUserId: string;
  targetStatus: "pending" | "active" | "restricted" | "suspended";
  risk: ActivationRisk;
  requesterUserId: string;
  firstApproverUserId: string;
  secondApproverUserId?: string;
  /** Must come from trusted, verified server-side sources, not request bodies. */
  actorAuthorityVerified: boolean;
  independentAuthorityVerified: boolean;
  eligibilityVerified: boolean;
  privilegedMfaVerified: boolean;
  auditReady: boolean;
};

/** Gate the policy design only. Never use as a standalone authorization check. */
export function evaluateActivationPolicy(input: ApprovalPolicyInput): {
  eligibleForFutureImplementation: boolean;
  reasons: string[];
} {
  const reasons: string[] = [];
  // Runtime callers can still provide malformed input despite the TS contract.
  // Fail closed instead of throwing or accepting ambiguous policy inputs.
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { eligibleForFutureImplementation: false,
      reasons: ["invalid_policy_input", "activation_backend_not_approved"] };
  }
  const validId = (value: unknown): value is string =>
    typeof value === "string" && value.length > 0 && value.trim() === value;
  if (input.targetStatus !== "pending") reasons.push("target_not_pending");
  if (!validId(input.targetUserId) || !validId(input.requesterUserId) ||
      !validId(input.firstApproverUserId)) reasons.push("missing_identity");
  if (!["routine_adult", "sensitive", "minor_or_unverified"].includes(input.risk))
    reasons.push("invalid_risk");
  if (validId(input.targetUserId) && input.targetUserId === input.firstApproverUserId)
    reasons.push("self_approval_denied");
  if (input.risk === "minor_or_unverified")
    reasons.push("age_and_guardian_policy_unapproved");
  if (input.eligibilityVerified !== true)
    reasons.push("eligibility_not_verified");
  if (input.actorAuthorityVerified !== true)
    reasons.push("first_approver_not_authorized");
  if (input.privilegedMfaVerified !== true)
    reasons.push("mfa_not_verified");
  if (input.auditReady !== true)
    reasons.push("audit_not_ready");

  if (input.risk === "sensitive") {
    if (!validId(input.secondApproverUserId))
      reasons.push("second_approval_required");
    if (validId(input.secondApproverUserId) &&
        input.secondApproverUserId === input.firstApproverUserId)
      reasons.push("approvers_must_differ");
    if (validId(input.secondApproverUserId) &&
        input.secondApproverUserId === input.targetUserId)
      reasons.push("second_approver_is_applicant");
    if (input.independentAuthorityVerified !== true)
      reasons.push("second_approver_not_authorized");
  }
  // Nothing in A1 authorizes real activation until A2–A8 have been settled
  // and a reviewed, authenticated, audited backend enforces them.
  reasons.push("activation_backend_not_approved");
  return { eligibleForFutureImplementation: false, reasons };
}
