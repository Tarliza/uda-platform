/**
 * Learning progress command contract for a FUTURE trusted server.
 * Synthetic/adapter-injected only: there is deliberately no production adapter.
 *
 * A caller's JSON, JWT metadata or localStorage MUST NOT supply the actor or
 * authorization flags. The trusted backend must revalidate those from current
 * authenticated session and database state in the same transactional boundary.
 */
const PATHWAYS = Object.freeze({
  "web-development": Object.freeze(["start-from-zero","html-content","css-first-styles","javascript-first-interaction"]),
  "python-programming": Object.freeze(["start-from-zero","strings-and-input","conditions","functions"]),
  "data-analysis": Object.freeze(["start-from-zero","clean-tables","averages-and-comparisons","charts-and-reporting"]),
});
const progress = Object.freeze(["not_started","in_progress","completed"]);
const validKey = value => typeof value === "string" && /^[A-Za-z0-9_-]{16,128}$/.test(value);
const validRevision = value => Number.isSafeInteger(value) && value >= 0;
const frozenError = reason => Object.freeze({ok:false,reason,wrote:false});
const freezeResult = value => Object.freeze(value);

export function validProgressUnit(pathway, unit) {
  return Object.hasOwn(PATHWAYS,pathway) && PATHWAYS[pathway].includes(unit);
}

/**
 * @param {object} command - untrusted body fields; NO identity fields accepted
 * @param {object} context - trusted server-only current session and eligibility
 * @param {object} repository - trusted server-only transactional adapter; no implementation shipped
 */
export async function applySyntheticProgressCommand(command,context,repository) {
  if (!command || typeof command !== "object" || Array.isArray(command) ||
      !context || typeof context !== "object" ||
      !repository || typeof repository.commitProgress !== "function")
    return frozenError("invalid_or_unconfigured");
  const allowedKeys = ["pathway","unit","status","expectedRevision","idempotencyKey"];
  if (Object.keys(command).some(k => !allowedKeys.includes(k))) return frozenError("unsupported_or_identity_field");
  if (!validProgressUnit(command.pathway,command.unit)) return frozenError("unknown_course_unit");
  if (command.status !== "in_progress" && command.status !== "completed") return frozenError("invalid_status");
  if (!validRevision(command.expectedRevision)) return frozenError("invalid_revision");
  if (!validKey(command.idempotencyKey)) return frozenError("invalid_idempotency_key");

  // For ANY actual implementation, these cannot be derived from the submitted body.
  if (typeof context.authenticatedUserId !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(context.authenticatedUserId))
    return frozenError("verified_user_required");
  if (context.sessionVerifiedNow !== true || context.accountActiveNow !== true)
    return frozenError("account_or_session_not_active");
  if (context.ageAndSafeguardingClearedNow !== true) return frozenError("safeguarding_not_cleared");
  if (context.currentEntitlementVerifiedNow !== true) return frozenError("enrollment_or_scope_not_verified");
  if (context.currentAccountRevocationChecked !== true) return frozenError("revocation_not_checked");

  // The repository must atomically: verify account eligibility and ownership,
  // compare current revision, check replay key, commit exactly once, and audit.
  // Never accept a client-provided success flag as evidence of these facts.
  try {
    const result = await repository.commitProgress({
      learnerId:context.authenticatedUserId,
      pathway:command.pathway,
      unit:command.unit,
      status:command.status,
      expectedRevision:command.expectedRevision,
      idempotencyKey:command.idempotencyKey,
    });
    if (!result || result.committed !== true || result.checkedAtomically !== true ||
        result.auditedAtomically !== true ||
        !validRevision(result.newRevision) ||
        result.newRevision !== command.expectedRevision + 1)
      return frozenError("transaction_not_verified");
    return freezeResult({ok:true,wrote:true,revision:result.newRevision});
  } catch {
    return frozenError("transaction_failed");
  }
}

export function getProgressContractStatus() {
  return freezeResult({
    liveAdapterAvailable:false,
    accountOnboardingApproved:false,
    hostedLearningSchemaDeployed:false,
    anonymousMutationAllowed:false,
    learnerCanSelfAwardCompetency:false,
    supportedPathways:Object.keys(PATHWAYS),
    supportedUnits:Object.values(PATHWAYS).reduce((sum,units)=>sum+units.length,0),
  });
}
