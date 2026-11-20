/**
 * UDA A3 offline minor-safeguarding preflight, for SYNTHETIC scenarios only.
 *
 * Outputs missing conditions for review, never account authorization. All
 * verification booleans here are mock inputs, NOT trustworthy security claims.
 * A future backend must independently verify guardianship, lawful basis, MFA,
 * current approver grants, request versions and audit in a secure transaction.
 * No personal information, guardian identifiers or documents are processed.
 */
export function inspectSyntheticMinorCase(input = {}) {
  if (input === null || typeof input !== "object" || Array.isArray(input)) input = {};
  const blocked = [];
  const flag = (condition, code) => { if (!condition) blocked.push(code); };
  const validUid = value => typeof value === "string" && value.trim() !== "" && value === value.trim();
  const same = (a, b) => validUid(a) && validUid(b) && a === b;

  flag(input.accountStatus === "pending", "account_must_be_pending");
  flag(input.guardianAuthorityVerified === true, "guardian_authority_unverified");
  flag(input.lawfulProcessingReviewed === true, "child_lawful_basis_unapproved");
  flag(input.consentOrExceptionValid === true, "consent_or_exception_not_established");
  flag(input.safeguardingClearance === true, "safeguarding_not_cleared");
  flag(input.privacyAndCommunicationsReady === true, "child_privacy_not_ready");
  flag(input.approverGrantsCurrent === true, "approver_grants_unverified");
  flag(input.mfaVerified === true, "privileged_mfa_unverified");
  flag(input.auditReady === true, "audit_not_ready");
  flag(input.independentReleaseApproved === true, "real_minor_release_not_authorized");

  flag(validUid(input.childUid), "missing_child_uid");
  flag(validUid(input.requestUid), "missing_request_uid");
  flag(validUid(input.firstApproverUid), "first_approval_missing");
  flag(validUid(input.secondApproverUid), "second_approval_missing");
  flag(input.firstApprovalAffirmative === true && input.secondApprovalAffirmative === true, "two_affirmative_decisions_required");
  flag(input.approvalsMatchRequest === true, "approvals_request_mismatch");
  flag(input.approvalsNotRevoked === true, "approval_revoked_or_stale");

  if (same(input.childUid, input.firstApproverUid) || same(input.childUid, input.secondApproverUid))
    blocked.push("child_self_approval_denied");
  if (same(input.firstApproverUid, input.secondApproverUid))
    blocked.push("approvers_must_be_distinct");

  // An applicant may not authorize themselves. A3-1 has not yet decided
  // how claimed guardians are identified, so do not infer legal authority.
  blocked.push("a3_policy_and_activation_backend_not_implemented");
  return Object.freeze({
    activationAuthorized: false,
    blocked: Object.freeze(blocked),
    readyForPolicyReview: blocked.length === 1 && blocked[0] === "a3_policy_and_activation_backend_not_implemented",
  });
}
