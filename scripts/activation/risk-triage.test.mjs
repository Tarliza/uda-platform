import test from "node:test";
import assert from "node:assert/strict";
import { triageSyntheticApplication } from "./risk-triage.mjs";
const noRiskSignals = {
  accountLinkageConflict: false, conflictingEvidence: false,
  priorRestriction: false, requestedPrivilegedAccess: false,
  safeguardingFlag: false,
};

test("defaults to pending when age is missing or minor", () => {
  assert.equal(triageSyntheticApplication().queue, "pending_age_or_minor_policy");
  assert.equal(triageSyntheticApplication({ claimedAgeCategory: "adult_screen_not_passed" }).activationAuthorized, false);
});
test("routine self-declaration is only a queue suggestion, never approval", () => {
  assert.deepEqual(triageSyntheticApplication({ claimedAgeCategory: "self_reported_adult_unverified", reviewPolicyReady: true, ...noRiskSignals }), {
    queue: "routine_self_declaration_proposal", signals: [], activationAuthorized: false
  });
});
test("without an approved review policy, route to restricted review", () => {
  const r = triageSyntheticApplication({ claimedAgeCategory: "self_reported_adult_unverified" });
  assert.equal(r.queue, "restricted_manual_review_proposal");
  assert.ok(r.signals.includes("escalation_policy_not_approved"));
});
test("conflicts, restrictions, safeguarding and privileged access trigger review", () => {
  const checks = ["accountLinkageConflict", "conflictingEvidence", "priorRestriction", "requestedPrivilegedAccess", "safeguardingFlag"];
  for (const key of checks) {
    const r=triageSyntheticApplication({ claimedAgeCategory:"self_reported_adult_unverified", reviewPolicyReady: true, ...noRiskSignals, [key]: true });
    assert.equal(r.queue, "restricted_manual_review_proposal", key);
    assert.equal(r.activationAuthorized, false);
  }
});
test("returned record contains no identity data", () => {
  const result=triageSyntheticApplication({claimedAgeCategory:"self_reported_adult_unverified",reviewPolicyReady:true, name:"synthetic",dob:"2000-01-01",identityNumber:"fake"});
  assert.equal(result.activationAuthorized,false);
  assert.deepEqual(Object.keys(result).sort(),["activationAuthorized","queue","signals"]);
  assert.equal(JSON.stringify(result).includes("2000-01-01"),false);
});

test("invalid application shapes fail closed without exceptions", () => {
  for (const input of [null, false, "adult", 17, [], ["claimedAgeCategory"], undefined]) {
    const result = triageSyntheticApplication(input);
    assert.equal(result.queue, "pending_age_or_minor_policy");
    assert.equal(result.activationAuthorized, false);
  }
});
test("missing or ambiguous risk signals never route to the routine queue", () => {
  for (const key of Object.keys(noRiskSignals)) {
    for (const value of [undefined, null, "false", 0, 1]) {
      const candidate = triageSyntheticApplication({
        claimedAgeCategory: "self_reported_adult_unverified",
        reviewPolicyReady: true, ...noRiskSignals, [key]: value,
      });
      assert.equal(candidate.queue, "restricted_manual_review_proposal", key);
      assert.equal(candidate.activationAuthorized, false);
      assert.ok(candidate.signals.some(signal => signal.startsWith("unresolved_")), key);
    }
  }
});
