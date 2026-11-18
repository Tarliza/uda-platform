import assert from "node:assert/strict";
import test from "node:test";
import { inspectActivationReleaseReadiness, REQUIRED_RELEASE_GATES } from "./readiness-checklist.mjs";

test("missing approvals default to all release gates blocked", () => {
  const report = inspectActivationReleaseReadiness();
  assert.equal(report.activationAuthorized, false);
  assert.equal(report.readyForReview, false);
  assert.deepEqual(report.blocked.map(x=>x.id), REQUIRED_RELEASE_GATES.map(x=>x.id));
});
test("A1 and A2 direction alone do not clear verification or safeguarding", () => {
  const report = inspectActivationReleaseReadiness([]);
  for (const id of ["A2-E0","A3","A4","A5","A6","A7","A8"])
    assert.ok(report.blocked.some(x=>x.id===id));
});
test("A4 dual-audience design alone does not clear the minor activation gate", () => {
  const report = inspectActivationReleaseReadiness([]);
  assert.ok(report.blocked.some(x => x.id === "A4"));
  assert.ok(report.blocked.some(x => x.id === "A3"));
  assert.equal(report.activationAuthorized, false);
});
test("partial gates produce an actionable review queue", () => {
  const report = inspectActivationReleaseReadiness(["A3","A4"]);
  assert.equal(report.blocked.some(x=>x.id==="A3"), false);
  assert.equal(report.blocked.some(x=>x.id==="A4"), false);
  assert.equal(report.readyForReview, false);
});
test("even synthetic completion cannot authorize an actual activation", () => {
  const all = REQUIRED_RELEASE_GATES.map(x=>x.id);
  const report = inspectActivationReleaseReadiness(all);
  assert.equal(report.readyForReview, true);
  assert.equal(report.activationAuthorized, false);
  assert.deepEqual(report.blocked, []);
});
test("invalid and unrecognized inputs cannot clear release gates", () => {
  assert.equal(inspectActivationReleaseReadiness("all").readyForReview, false);
  assert.equal(inspectActivationReleaseReadiness(["fake-gate"]).blocked.length, REQUIRED_RELEASE_GATES.length);
});
