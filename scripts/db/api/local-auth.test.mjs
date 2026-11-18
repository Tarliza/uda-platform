import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { execFileSync } from "node:child_process";
import test from "node:test";

const origin = "http://127.0.0.1:54321";
const database = "postgres://postgres:postgres@127.0.0.1:54322/postgres";
const apiKey = process.env.UDA_LOCAL_ANON_KEY;

function request(path, body, accessToken) {
  return fetch(origin + path, {
    method: body === undefined ? "GET" : "POST",
    redirect: "error",
    headers: {
      apikey: apiKey, "Content-Type": "application/json",
      ...(accessToken ? { Authorization: "Bearer " + accessToken } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function syntheticSession(label) {
  const credentials = {
    email: label + "@example.test",
    password: randomBytes(24).toString("hex"),
  };
  const created = await request("/auth/v1/signup", credentials);
  assert.equal(created.status, 200, "create local Auth fixture");
  const login = await request("/auth/v1/token?grant_type=password", credentials);
  assert.equal(login.status, 200, "sign in local Auth fixture");
  return login.json();
}

async function profiles(token) {
  const response = await request("/rest/v1/member_profiles?select=user_id,account_status", undefined, token);
  assert.equal(response.status, 200, "read profiles through local gateway");
  return response.json();
}

test("issued and refreshed sessions observe pending-profile isolation, logout revokes refresh", async () => {
  assert.ok(apiKey, "local CLI anonymous key required");
  const first = await syntheticSession("uda-first");
  const second = await syntheticSession("uda-second");
  assert.deepEqual(await profiles(first.access_token), []);
  for (const [index, session] of [first, second].entries()) {
    const id = session.user.id;
    assert.match(id, /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i);
    execFileSync("psql", ["-X", "-v", "ON_ERROR_STOP=1", database, "-c",
      "INSERT INTO public.member_profiles(user_id, username) VALUES ('" + id + "', 'fixture_" + index + "')"]);
  }
  const expected = session => [{ user_id: session.user.id, account_status: "pending" }];
  assert.deepEqual(await profiles(first.access_token), expected(first));
  assert.deepEqual(await profiles(second.access_token), expected(second));

  const refresh = token => request("/auth/v1/token?grant_type=refresh_token", { refresh_token: token });
  const response = await refresh(first.refresh_token);
  assert.equal(response.status, 200);
  const renewed = await response.json();
  assert.deepEqual(await profiles(renewed.access_token), expected(first));
  const logout = await request("/auth/v1/logout", {}, renewed.access_token);
  assert.equal(logout.status, 204);
  const revoked = await refresh(renewed.refresh_token);
  assert.ok([400, 401, 403].includes(revoked.status), "signed-out refresh token must be rejected");
  assert.deepEqual(await profiles(second.access_token), expected(second));
});
