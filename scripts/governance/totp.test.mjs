import assert from "node:assert/strict";
import test from "node:test";
import { base32Decode, jwtClaims, totp } from "./totp.mjs";

// RFC 6238 Appendix B: secret "12345678901234567890" (ASCII), SHA-1, 8 digits.
const RFC_SECRET_B32 = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
const vectors = [
  [59, "94287082"], [1111111109, "07081804"], [1111111111, "14050471"],
  [1234567890, "89005924"], [2000000000, "69279037"], [20000000000, "65353130"],
];

test("matches every RFC 6238 SHA-1 test vector", () => {
  for (const [t, expected] of vectors) {
    assert.equal(totp(RFC_SECRET_B32, { timeSeconds: t, digits: 8 }), expected, `t=${t}`);
  }
});
test("six digit codes are the low digits of the eight digit codes", () => {
  assert.equal(totp(RFC_SECRET_B32, { timeSeconds: 59 }), "287082");
});
test("base32 decoder is strict and padding tolerant", () => {
  assert.equal(base32Decode("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ").toString(), "12345678901234567890");
  assert.equal(base32Decode("MZXW6===").toString(), "foo");
  assert.throws(() => base32Decode("not*base32"));
});
test("codes change each 30 second window", () => {
  assert.notEqual(totp(RFC_SECRET_B32, { timeSeconds: 30 }), totp(RFC_SECRET_B32, { timeSeconds: 60 }));
  assert.equal(totp(RFC_SECRET_B32, { timeSeconds: 30 }), totp(RFC_SECRET_B32, { timeSeconds: 59 }));
});
test("jwtClaims reads an unsigned payload", () => {
  const body = Buffer.from(JSON.stringify({ aal: "aal2", amr: [{ method: "totp", timestamp: 1 }] })).toString("base64url");
  assert.deepEqual(jwtClaims(`x.${body}.y`).amr[0], { method: "totp", timestamp: 1 });
});
