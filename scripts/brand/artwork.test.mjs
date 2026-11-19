import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import test from "node:test";

// Approved original artwork: reviewed hashes are documented in public/brand/README.md.
// Changes to either original must be explicitly reviewed and the checksum updated.
const approved = [
  ["uda-horizontal.png", "09cacde6cb466fff13868c265a7f06a48ce8c672d27773f9a868ca1db2dbb93f"],
  ["uda-badge.png", "0617bb7114a6c2e5b88398a78b0ad3251917b22db1abf0ecb820cd3e17cebf4d"],
];

for (const [file, expected] of approved) {
  test("approved UDA artwork remains byte-identical: " + file, async () => {
    const contents = await readFile(new URL("../../public/brand/originals/" + file, import.meta.url));
    assert.deepEqual([...contents.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10], "PNG signature");
    assert.equal(createHash("sha256").update(contents).digest("hex"), expected,
      "Approved source artwork changed; require explicit brand review before updating the checksum");
  });
}

for (const file of [
  "uda-240.webp", "uda-480.webp",
  "uda-icon-32.png", "uda-icon-192.png", "uda-icon-512.png",
]) {
  test("optimized web artwork remains available: " + file, async () => {
    const contents = await readFile(new URL("../../public/brand/" + file, import.meta.url));
    assert.ok(contents.byteLength > 100, "Expected a non-empty optimized asset");
  });
}
