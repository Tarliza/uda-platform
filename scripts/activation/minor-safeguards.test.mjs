import assert from "node:assert/strict";
import test from "node:test";
import { inspectSyntheticMinorCase } from "./minor-safeguards.mjs";

const base = {
  childUid: "synthetic-child", requestUid: "synthetic-request",
  firstApproverUid: "synthetic-reviewer-1", secondApproverUid: "synthetic-reviewer-2",
  firstApprovalAffirmative: true, secondApprovalAffirmative: true,
  approvalsMatchRequest: true, approvalsNotRevoked: true,
  accountStatus: "pending", guardianAuthorityVerified: true,
  lawfulProcessingReviewed: true, consentOrExceptionValid: true,
  safeguardingClearance: true, privacyAndCommunicationsReady: true,
  approverGrantsCurrent: true, mfaVerified: true, auditReady: true,
  independentReleaseApproved: true,
};
const check = (updates = {}) => inspectSyntheticMinorCase({ ...base, ...updates });
test("even all claimed synthetic gates pass never authorizes minor activation", () => {
  assert.equal(check().activationAuthorized, false);
  assert.deepEqual(check().blocked, ["a3_policy_and_activation_backend_not_implemented"]);
  assert.equal(check().readyForPolicyReview, true);
});
test("no self-approval and two unique approvers mandatory", () => {
  assert.ok(check({ firstApproverUid: base.childUid }).blocked.includes("child_self_approval_denied"));
  assert.ok(check({ secondApproverUid: base.childUid }).blocked.includes("child_self_approval_denied"));
  assert.ok(check({ secondApproverUid: base.firstApproverUid }).blocked.includes("approvers_must_be_distinct"));
  assert.ok(check({ secondApproverUid: "" }).blocked.includes("second_approval_missing"));
});
test("both decisions must be affirmative, current, and about one request", () => {
  assert.ok(check({ secondApprovalAffirmative: false }).blocked.includes("two_affirmative_decisions_required"));
  assert.ok(check({ approvalsMatchRequest: false }).blocked.includes("approvals_request_mismatch"));
  assert.ok(check({ approvalsNotRevoked: false }).blocked.includes("approval_revoked_or_stale"));
});
test("missing legal authority consent and safeguarding block the request", () => {
  for (const [key, reason] of [
    ["guardianAuthorityVerified", "guardian_authority_unverified"],
    ["lawfulProcessingReviewed", "child_lawful_basis_unapproved"],
    ["consentOrExceptionValid", "consent_or_exception_not_established"],
    ["safeguardingClearance", "safeguarding_not_cleared"],
    ["privacyAndCommunicationsReady", "child_privacy_not_ready"],
  ]) assert.ok(check({ [key]: false }).blocked.includes(reason), key);
});
test("missing security authority audit and explicit release approval block", () => {
  for (const [key, reason] of [
    ["approverGrantsCurrent", "approver_grants_unverified"],
    ["mfaVerified", "privileged_mfa_unverified"],
    ["auditReady", "audit_not_ready"],
    ["independentReleaseApproved", "real_minor_release_not_authorized"],
  ]) assert.ok(check({ [key]: false }).blocked.includes(reason), key);
  assert.ok(check({ accountStatus: "suspended" }).blocked.includes("account_must_be_pending"));
});
test("default is deny and no private evidence appears in result", () => {
  const result = inspectSyntheticMinorCase();
  assert.equal(result.activationAuthorized, false);
  assert.equal(result.readyForPolicyReview, false);
  assert.ok(result.blocked.length > 8);
  assert.deepEqual(Object.keys(result).sort(), ["activationAuthorized","blocked","readyForPolicyReview"]);
  assert.ok(!JSON.stringify(check()).includes(base.childUid));
});

test("malformed scenarios and blank identifiers cannot appear policy-ready", () => {
  for (const input of [null, false, "fake", [], 17, undefined]) {
    const result = inspectSyntheticMinorCase(input);
    assert.equal(result.activationAuthorized, false);
    assert.equal(result.readyForPolicyReview, false);
  }
  for (const key of ["childUid", "requestUid", "firstApproverUid", "secondApproverUid"]) {
    for (const value of ["", " ", "  fake-id", "fake-id  ", null, 10]) {
      const result = check({ [key]: value });
      assert.equal(result.readyForPolicyReview, false, key + " invalid");
    }
  }
});
