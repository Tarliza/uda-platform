import assert from "node:assert/strict";
import test from "node:test";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

// Compile the TypeScript helper with the project's own TypeScript, then test the real code.
const dir = mkdtempSync(join(tmpdir(), "uda-rpc-"));
execFileSync(process.execPath, [join(process.cwd(), "node_modules", "typescript", "bin", "tsc"), "src/lib/uda-rpc.ts", "--outDir", dir, "--module", "esnext", "--target", "es2022", "--moduleResolution", "bundler", "--skipLibCheck"], { stdio: "pipe" });
writeFileSync(join(dir, "package.json"), '{"type":"module"}');
const { UUID, CERTIFICATE_CODE, safeMessage, parseForm } = await import(pathToFileURL(join(dir, "uda-rpc.js")));
void readFileSync;

const form = (o) => { const f = new FormData(); for (const [k, v] of Object.entries(o)) f.set(k, v); return f; };
const spec = [
  { name: "id", arg: "p_id", kind: "uuid" },
  { name: "outcome", arg: "p_outcome", kind: "enum", values: ["upheld_reassessment", "dismissed"] },
  { name: "why", arg: "p_rationale", kind: "text", min: 40, max: 2000 },
];
const good = { id: "00000000-0000-4000-8000-000000000001", outcome: "dismissed", why: "x".repeat(45) };

test("accepts a well formed form and normalizes it", () => {
  const r = parseForm(form({ ...good, id: good.id.toUpperCase() }), spec);
  assert.equal(r.ok, true);
  assert.equal(r.args.p_id, good.id);
});
test("rejects malformed uuids, unknown enums, short, long and control-character text", () => {
  for (const bad of [
    { ...good, id: "1; drop table x" }, { ...good, id: "not-a-uuid" }, { ...good, outcome: "overturned" },
    { ...good, why: "short" }, { ...good, why: "y".repeat(2001) }, { ...good, why: "a".repeat(45) + "\u0000" },
    { ...good, why: "a".repeat(45) + "\n" + "b" },
  ]) assert.equal(parseForm(form(bad), spec).ok, false, JSON.stringify(bad).slice(0, 60));
});
test("missing fields and non-string values are rejected", () => {
  assert.equal(parseForm(new FormData(), spec).ok, false);
  const f = form(good); f.set("id", new Blob(["x"]), "x.txt");
  assert.equal(parseForm(f, spec).ok, false);
});
test("optional text becomes null", () => {
  const r = parseForm(form({}), [{ name: "a", arg: "p_a", kind: "text", min: 1, max: 5, optional: true }]);
  assert.deepEqual(r, { ok: true, args: { p_a: null } });
});
test("certificate code is exact and case sensitive", () => {
  assert.ok(CERTIFICATE_CODE.test("UDA-C-0123456789ABCDEF"));
  for (const bad of ["uda-c-0123456789abcdef", "UDA-C-0123456789ABCDE", "UDA-C-0123456789ABCDEFG", "UDA-C-0123456789ABCDEG", " UDA-C-0123456789ABCDEF"])
    assert.equal(CERTIFICATE_CODE.test(bad), false, bad);
  assert.ok(UUID.test("00000000-0000-4000-8000-000000000001"));
});
test("database text is never echoed to users", () => {
  const leak = "ERROR: relation private.uda_trusted_approvals violates constraint secret_detail_123";
  assert.equal(safeMessage(leak), "That action could not be completed.");
  assert.match(safeMessage("Recent TOTP verification required"), /15 minutes/);
  assert.match(safeMessage("All retention, appeal, safeguarding and legal-hold checks are required"), /evidence-removal checks/);
  assert.match(safeMessage("An unresolved appeal prevents evidence removal"), /evidence-removal checks/);
  assert.doesNotMatch(safeMessage("Not authorized to decide appeals; role leadership_admin missing"), /leadership_admin/);
  assert.equal(safeMessage(undefined), "That action could not be completed.");
});
