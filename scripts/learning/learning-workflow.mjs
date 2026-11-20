/**
 * UDA Learn — offline-only learning workflow contract (NOT a live authorization API).
 *
 * Progress, submissions, mentor responses and competency decisions must eventually
 * be persisted by an authenticated, RLS-protected server with safeguarding checks.
 * No real account IDs, files, database writes or credentials are processed here.
 *
 * The proposal NEVER permits a trusted mutation; it only describes which
 * transitions a future server must check after revalidating current DB state.
 */
const statuses = Object.freeze(["not_started", "in_progress", "submitted", "changes_requested", "under_review", "accepted"]);
const outcomes = Object.freeze(["not_assessed", "needs_revision", "competent"]);
const actions = Object.freeze(["start", "submit", "request_revision", "begin_review", "accept", "resubmit", "record_competency"]);
const transitions = Object.freeze({
  start: { from: ["not_started"], to: "in_progress", actor: "learner" },
  submit: { from: ["in_progress"], to: "submitted", actor: "learner" },
  request_revision: { from: ["submitted", "under_review"], to: "changes_requested", actor: "mentor" },
  begin_review: { from: ["submitted"], to: "under_review", actor: "mentor" },
  accept: { from: ["under_review"], to: "accepted", actor: "mentor" },
  resubmit: { from: ["changes_requested"], to: "submitted", actor: "learner" },
  record_competency: { from: ["accepted"], to: "accepted", actor: "verifier" },
});

const goodKey = (s) => typeof s === "string" && s.length >= 1 && s.length <= 128 &&
  s.trim() === s && !/[\u0000-\u001f\u007f]/.test(s);
const has = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);

export function inspectSyntheticLearningTransition(input = {}) {
  if (input === null || typeof input !== "object" || Array.isArray(input)) input = {};
  const missing = [];
  if (!actions.includes(input.action)) missing.push("unsupported_action");
  if (!statuses.includes(input.currentStatus)) missing.push("invalid_current_status");
  if (!goodKey(input.learnerId)) missing.push("learner_id_required");
  if (!goodKey(input.pathwayId)) missing.push("pathway_id_required");
  if (!goodKey(input.projectId)) missing.push("project_id_required");
  if (!goodKey(input.actorId)) missing.push("actor_id_required");
  if (typeof input.expectedRevision !== "number" || !Number.isSafeInteger(input.expectedRevision) ||
      input.expectedRevision < 0) missing.push("expected_revision_required");

  const rule = transitions[input.action];
  if (rule) {
    if (!rule.from.includes(input.currentStatus)) missing.push("invalid_status_transition");
    if (input.actorKind !== rule.actor) missing.push("wrong_actor_kind");
    // This is a synthetic identity match only; future backend MUST independently verify
    // auth session, age/supervision, active scoped grant, ownership and revocation state.
    if (rule.actor === "learner" && input.actorId !== input.learnerId) missing.push("learner_ownership_mismatch");
    if (rule.actor !== "learner" && input.actorId === input.learnerId) missing.push("self_review_denied");
    if (rule.actor !== "learner" && input.scopedAssignmentRevalidated !== true) missing.push("scope_not_revalidated");
  }
  if (input.currentRevisionMatches !== true) missing.push("stale_revision_or_concurrent_edit");
  if (input.idempotencyKeyChecked !== true) missing.push("duplicate_action_not_checked");
  if (input.accountEligibleNow !== true) missing.push("account_eligibility_not_verified");
  if (input.safeguardingVerified !== true) missing.push("safeguarding_not_verified");

  if (["submit", "resubmit"].includes(input.action)) {
    if (!goodKey(input.evidenceRef)) missing.push("evidence_reference_required");
    if (input.evidenceReviewedForSafety !== true) missing.push("evidence_safety_not_checked");
  }
  if (["request_revision", "accept", "record_competency"].includes(input.action)) {
    if (!goodKey(input.feedbackRef)) missing.push("feedback_reference_required");
    if (input.reviewRecorded !== true) missing.push("review_not_recorded");
  }
  if (input.action === "record_competency") {
    if (input.projectAcceptedByIndependentMentor !== true) missing.push("independent_project_acceptance_required");
    if (input.teamworkEvidenceVerified !== true) missing.push("collaboration_evidence_required");
    if (input.criteriaVersionApproved !== true) missing.push("competency_criteria_not_approved");
  }

  // Never grant a real capability or transition using client-supplied flags.
  return Object.freeze({
    readyForDesignReview: missing.length === 0,
    actualMutationAuthorized: false,
    competencyAwarded: false,
    suggestedStatus: rule && missing.length === 0 ? rule.to : null,
    missing: Object.freeze(missing),
  });
}

export const learningContract = Object.freeze({
  statuses,
  outcomes,
  actions,
  // No implicit skill pass from reading a lesson, answering a quiz or
  // uploading a file. Teamwork/project evidence and independent verification
  // are required before claiming verified competence.
  autoAdvanceToCompetent: false,
  anonymousCanReadLearnerRecords: false,
  mentorCanAccessUnassignedLearners: false,
  learnerCanApproveOwnWork: false,
});
