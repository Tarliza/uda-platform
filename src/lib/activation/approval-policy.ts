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
  if (input.targetStatus !== "pending") reasons.push("target_not_pending");
  if (!input.targetUserId || !input.requesterUserId || !input.firstApproverUserId)
    reasons.push("missing_identity");
  if (input.targetUserId === input.firstApproverUserId)
    reasons.push("self_approval_denied");
  if (input.risk === "minor_or_unverified")
    reasons.push("age_and_guardian_policy_unapproved");
  if (!input.eligibilityVerified)
    reasons.push("eligibility_not_verified");
  if (!input.actorAuthorityVerified)
    reasons.push("first_approver_not_authorized");
  if (!input.privilegedMfaVerified)
    reasons.push("mfa_not_verified");
  if (!input.auditReady)
    reasons.push("audit_not_ready");

  if (input.risk === "sensitive") {
    if (!input.secondApproverUserId)
      reasons.push("second_approval_required");
    if (input.secondApproverUserId === input.firstApproverUserId)
      reasons.push("approvers_must_differ");
    if (input.secondApproverUserId === input.targetUserId)
      reasons.push("second_approver_is_applicant");
    if (!input.independentAuthorityVerified)
      reasons.push("second_approver_not_authorized");
  }
  // Nothing in A1 authorizes real activation until A2–A8 have been settled
  // and a reviewed, authenticated, audited backend enforces them.
  reasons.push("activation_backend_not_approved");
  return { eligibleForFutureImplementation: false, reasons };
}
