/**
 * UDA A5/A6 planning preflight for SYNTHETIC privileged actions.
 *
 * This is deliberately not a production authorizer: inputs are untrusted
 * booleans and cannot prove Supabase AAL, assigned roles or audit integrity.
 * No network, DB, secrets, personal data or state changes.
 */
export function inspectSyntheticPrivilegedAction(input = {}) {
  const missing = [];
  const check = (ok, reason) => { if (!ok) missing.push(reason); };
  check(input.actorAuthenticated === true, "authenticated_actor_required");
  check(input.actorActive === true, "active_actor_required");
  check(input.currentScopedGrant === true, "current_scoped_grant_required");
  check(input.revocationChecked === true, "revocation_check_required");
  check(input.sessionAal === "aal2", "fresh_aal2_required");
  check(input.factorVerified === true, "verified_mfa_factor_required");
  check(input.auditAppendReady === true, "audit_sink_unavailable");
  check(input.auditRecordValidated === true, "audit_record_not_validated");
  check(input.targetPending === true, "target_not_pending");
  if (input.actorUid && input.targetUid && input.actorUid === input.targetUid)
    missing.push("self_approval_denied");
  if (input.action === "minor_activation") {
    check(input.secondApproverUid && input.firstApproverUid &&
      input.firstApproverUid !== input.secondApproverUid, "second_independent_approver_required");
    check(input.secondApprovalCurrent === true, "second_approval_unverified");
    check(input.guardianAndSafeguardingVerified === true, "child_safeguards_unverified");
    check(input.minorReleaseAuthorized === true, "minor_release_not_authorized");
  }
  if (!["routine_adult_activation", "sensitive_adult_activation", "minor_activation", "role_grant"].includes(input.action))
    missing.push("unknown_action");
  // Deliberately never grant access. Even an empty missing set is a review-only
  // synthetic scenario; a future backend must enforce real authenticated checks.
  return Object.freeze({ readyForDesignReview: missing.length === 0, realActionAuthorized: false, missing: Object.freeze(missing) });
}
