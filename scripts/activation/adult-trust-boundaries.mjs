/**
 * UDA offline synthetic capability boundary demonstration.
 * NOT authorization; never call this as an access gate in production.
 * Source assertions can be forged. Live checks must read current, trusted
 * account, scope, role, MFA and safety records on every protected request.
 */
const BASIC = new Set(["own_learning", "own_progress", "ordinary_adult_community"]);
const VERIFIED = new Set(["mentor_activity", "instructor_activity"]);
const PRIVILEGED = new Set(["school_cohort_admin", "works_confidential", "membership_review"]);
export function inspectSyntheticAdultCapability(input = {}) {
  const { capability, trustLevel, declaredAdult, accountActive, approvedScope,
    explicitRoleGrant, privilegedMfa, auditReady, restricted } = input ?? {};
  const problems=[];
  if (declaredAdult !== true) problems.push("claimed_adult_required");
  if (accountActive !== true || restricted !== false) problems.push("active_good_standing_required");
  if (typeof capability !== "string") problems.push("invalid_capability");
  if (BASIC.has(capability) && trustLevel !== "basic" && trustLevel !== "verified" && trustLevel !== "privileged")
    problems.push("invalid_trust_level");
  if (VERIFIED.has(capability) && trustLevel !== "verified" && trustLevel !== "privileged")
    problems.push("verified_capability_required");
  if (PRIVILEGED.has(capability)) {
    if (trustLevel !== "privileged") problems.push("privileged_level_required");
    if (explicitRoleGrant !== true) problems.push("explicit_current_grant_required");
    if (privilegedMfa !== true) problems.push("mfa_required");
    if (auditReady !== true) problems.push("audit_required");
  }
  if ((VERIFIED.has(capability) || PRIVILEGED.has(capability)) && approvedScope !== true)
    problems.push("capability_scope_required");
  if (!BASIC.has(capability) && !VERIFIED.has(capability) && !PRIVILEGED.has(capability))
    problems.push("capability_not_defined");
  // A successful fictional checklist must never authorize real access.
  return { wouldMeetSyntheticChecks: problems.length === 0, realAccessAuthorized: false, problems };
}
