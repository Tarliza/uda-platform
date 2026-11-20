/**
 * UDA A6/A7 synthetic optimistic-concurrency and idempotency guard.
 *
 * This is a pure review model, not an authorization component.
 * It never accepts credentials, accesses a database, or changes state.
 * A future trusted database transaction must recheck all these conditions
 * using locks/compare-and-swap and write its audit record atomically.
 */
const own = Object.prototype.hasOwnProperty;
const isRevision = value => Number.isSafeInteger(value) && value >= 0;
const isKey = value => typeof value === "string" &&
  value.length >= 12 && value.length <= 128 &&
  /^[A-Za-z0-9_-]+$/.test(value);

export function inspectSyntheticDecisionCommit(input = {}) {
  if (input === null || typeof input !== "object" || Array.isArray(input)) input = {};

  const missing = [];
  if (!isRevision(input.expectedRevision)) missing.push("expected_revision_invalid");
  if (!isRevision(input.currentRevision)) missing.push("current_revision_invalid");
  if (isRevision(input.expectedRevision) && isRevision(input.currentRevision) &&
      input.expectedRevision !== input.currentRevision) missing.push("stale_account_revision");

  if (!isKey(input.idempotencyKey)) missing.push("idempotency_key_invalid");
  if (input.duplicateRequest === true) {
    // Even a duplicate of a previous accepted request must not apply twice;
    // the future server may return the committed outcome from trusted storage.
    missing.push("duplicate_request_must_not_reapply");
  } else if (!own.call(input, "duplicateRequest") || input.duplicateRequest !== false) {
    missing.push("deduplication_not_verified");
  }

  if (input.actorGrantStillValid !== true) missing.push("grant_not_revalidated");
  if (input.targetStateStillValid !== true) missing.push("target_state_not_revalidated");
  if (input.independentApprovalStillValid !== true) missing.push("approval_not_revalidated");
  if (input.auditInSameTransaction !== true) missing.push("audit_atomicity_not_proven");
  if (input.auditAppendAvailable !== true) missing.push("audit_sink_unavailable");
  if (input.policyGateApproved !== true) missing.push("policy_not_approved");

  return Object.freeze({
    readyForDesignReview: missing.length === 0,
    realCommitAuthorized: false,
    stateChanged: false,
    auditWritten: false,
    missing: Object.freeze(missing),
  });
}
