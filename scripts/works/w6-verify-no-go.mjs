import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
import {summarizeReleaseDecision,W6_REQUIRED_GATES} from "./w6-release-gates.mjs";

const manifest=JSON.parse(readFileSync(new URL("../../docs/release/works-w6-readiness.json",import.meta.url),"utf8"));
assert.equal(manifest.schemaVersion,1);
assert.equal(manifest.product,"Unified Digital Alliance — UDA Works");
assert.equal(manifest.stage,"W6");
assert.equal(manifest.status,"NO_GO","Do not claim GO from an unapproved manifest");
assert.equal(manifest.releaseCommit,null,"A fake or unspecified production SHA must never be set");
assert.equal(manifest.reviewer,null);
assert.deepEqual(manifest.evidence,{});
assert.ok(Array.isArray(manifest.blockingReasons)&&manifest.blockingReasons.length>=5);
const status=summarizeReleaseDecision({
  headSha:manifest.releaseCommit,
  reviewedAt:manifest.reviewedAt,
  reviewer:manifest.reviewer,
  evidence:manifest.evidence,
});
assert.equal(status.status,"NO_GO");
assert.deepEqual(status.blockingGates,[...W6_REQUIRED_GATES]);
console.log(JSON.stringify({
  product:manifest.product,
  decision:status.status,
  passingReleaseGates:status.passed,
  requiredReleaseGates:status.required,
  blocking:status.blockingGates,
  productionActionsAllowed:false,
},null,2));
