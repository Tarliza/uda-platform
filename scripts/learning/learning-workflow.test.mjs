import test from "node:test";
import assert from "node:assert/strict";
import { inspectSyntheticLearningTransition as inspect, learningContract } from "./learning-workflow.mjs";

const base = {
  learnerId:"fake-learner", actorId:"fake-learner", actorKind:"learner",
  pathwayId:"web-development",projectId:"first-page",currentStatus:"not_started",
  expectedRevision:0,currentRevisionMatches:true,idempotencyKeyChecked:true,
  accountEligibleNow:true,safeguardingVerified:true,action:"start",
};
test("synthetic learner start is reviewable but never writes or awards competence", () => {
  const r = inspect(base);
  assert.equal(r.readyForDesignReview,true);
  assert.equal(r.suggestedStatus,"in_progress");
  assert.equal(r.actualMutationAuthorized,false);
  assert.equal(r.competencyAwarded,false);
});
test("learner cannot start someone else's work", () => {
  const r=inspect({...base,actorId:"other-user"});
  assert.ok(r.missing.includes("learner_ownership_mismatch"));
  assert.equal(r.suggestedStatus,null);
});
test("submission needs evidence, safety check and current revision", () => {
  const input={...base,action:"submit",currentStatus:"in_progress",evidenceRef:"fake-project-file",evidenceReviewedForSafety:true};
  assert.equal(inspect(input).readyForDesignReview,true);
  for(const [key,reason] of [["evidenceRef","evidence_reference_required"],["evidenceReviewedForSafety","evidence_safety_not_checked"],["currentRevisionMatches","stale_revision_or_concurrent_edit"]]) {
    const r=inspect({...input,[key]:undefined});
    assert.ok(r.missing.includes(reason));
    assert.equal(r.actualMutationAuthorized,false);
  }
});
test("mentor feedback needs scoped review and cannot approve own work", () => {
  const review={...base,action:"accept",currentStatus:"under_review",actorKind:"mentor",
    actorId:"fake-mentor",scopedAssignmentRevalidated:true,feedbackRef:"fake-feedback",reviewRecorded:true};
  assert.equal(inspect(review).readyForDesignReview,true);
  assert.ok(inspect({...review,actorId:base.learnerId}).missing.includes("self_review_denied"));
  assert.ok(inspect({...review,scopedAssignmentRevalidated:false}).missing.includes("scope_not_revalidated"));
  assert.ok(inspect({...review,currentStatus:"submitted"}).missing.includes("invalid_status_transition"));
});
test("competency is never an automatic byproduct of lesson, submission or mentor acceptance", () => {
  const input={...base,action:"record_competency",currentStatus:"accepted",actorKind:"verifier",
    actorId:"fake-independent",scopedAssignmentRevalidated:true,feedbackRef:"verified-feedback",reviewRecorded:true};
  const missing=inspect(input).missing;
  for(const s of ["independent_project_acceptance_required","collaboration_evidence_required","competency_criteria_not_approved"]) assert.ok(missing.includes(s));
  const candidate=inspect({...input,projectAcceptedByIndependentMentor:true,teamworkEvidenceVerified:true,criteriaVersionApproved:true});
  assert.equal(candidate.readyForDesignReview,true);
  assert.equal(candidate.actualMutationAuthorized,false);
  assert.equal(candidate.competencyAwarded,false);
});
test("rejected, malformed and race/replay inputs fail closed", () => {
  for(const v of [null,[],false,"",{},3]) {
    const r=inspect(v);
    assert.equal(r.actualMutationAuthorized,false);
    assert.equal(r.readyForDesignReview,false);
    assert.ok(Object.isFrozen(r));
  }
  for(const [key,reason] of [["idempotencyKeyChecked","duplicate_action_not_checked"],["accountEligibleNow","account_eligibility_not_verified"],["safeguardingVerified","safeguarding_not_verified"]]) {
    assert.ok(inspect({...base,[key]:false}).missing.includes(reason));
  }
  assert.ok(inspect({...base,expectedRevision:-1}).missing.includes("expected_revision_required"));
  assert.ok(inspect({...base,action:"award_without_review"}).missing.includes("unsupported_action"));
});
test("contract denies anonymous data exposure and self-approval", () => {
  assert.equal(learningContract.autoAdvanceToCompetent,false);
  assert.equal(learningContract.anonymousCanReadLearnerRecords,false);
  assert.equal(learningContract.mentorCanAccessUnassignedLearners,false);
  assert.equal(learningContract.learnerCanApproveOwnWork,false);
});
