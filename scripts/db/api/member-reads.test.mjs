// Fixed loopback endpoint on the disposable runner. No hosted client configuration.
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import test from "node:test";

const signingKey = process.env.UDA_CI_JWT_SECRET;
assert.ok(signingKey?.length >= 32, "Start the disposable API with an ephemeral signing key");
const endpoint = "http://127.0.0.1:35431/member_profiles?select=username,account_status";

function fixtureToken(subject) {
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const header = encode({ alg: "HS256", typ: "JWT" });
  const claims = encode({ sub: subject, role: "authenticated", exp: Math.floor(Date.now() / 1000) + 120 });
  const payload = header + "." + claims;
  return payload + "." + createHmac("sha256", signingKey).update(payload).digest("base64url");
}

for (const [subject, username] of [
  ["11111111-1111-4111-8111-111111111111", "test_alex"],
  ["22222222-2222-4222-8222-222222222222", "test_jordan"],
  ["33333333-3333-4333-8333-333333333333", null],
]) {
  test("authenticated profile read for " + (username ?? "unprovisioned identity"), async () => {
    const response = await fetch(endpoint, {
      headers: { Authorization: "Bearer " + fixtureToken(subject) },
      redirect: "error", signal: AbortSignal.timeout(5000),
    });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), username ? [{ username, account_status: "pending" }] : []);
  });
}

test("anonymous profile read is denied", async () => {
  const response = await fetch(endpoint, { redirect: "error", signal: AbortSignal.timeout(5000) });
  assert.equal(response.status, 401);
  assert.equal((await response.json()).code, "42501");
});

test("member workspace projection returns the current pending profile", async () => {
  const subject = "11111111-1111-4111-8111-111111111111";
  const url = new URL(endpoint);
  url.searchParams.set("user_id", "eq." + subject);
  const response = await fetch(url, {
    headers: { Authorization: "Bearer " + fixtureToken(subject), Accept: "application/vnd.pgrst.object+json" },
    redirect: "error", signal: AbortSignal.timeout(5000),
  });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { username: "test_alex", account_status: "pending" });
});
