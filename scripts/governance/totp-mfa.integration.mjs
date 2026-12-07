// Real local GoTrue + PostgREST test of the TOTP/MFA governance controls.
// Disposable local Supabase only. Never run against hosted Supabase.
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { execFileSync } from "node:child_process";
import test from "node:test";
import { jwtClaims, totp } from "./totp.mjs";

assert.equal(process.env.UDA_DISPOSABLE_SUPABASE_AUTH, "1", "Never run with hosted Supabase");
const origin = process.env.UDA_LOCAL_SUPABASE_URL || "http://127.0.0.1:54321";
const database = process.env.UDA_LOCAL_SUPABASE_DB_URL || "postgres://postgres:postgres@127.0.0.1:54322/postgres";
assert.match(origin, /^http:\/\/127\.0\.0\.1:\d+$/, "local loopback Supabase URL required");
assert.match(database, /^postgres:\/\/postgres:postgres@127\.0\.0\.1:\d+\/postgres$/, "local loopback database URL required");
const anon = process.env.UDA_LOCAL_ANON_KEY;
const service = process.env.UDA_LOCAL_SERVICE_KEY;
assert.ok(anon && anon.length > 20, "local anon key required");
assert.ok(service && service.length > 20, "local service key required (disposable stack only)");

function sql(stmt) {
  return execFileSync("psql", ["-X", "-At", "-v", "ON_ERROR_STOP=1", database, "-c", stmt], { encoding: "utf8" }).trim();
}
async function req(path, { token, method = "GET", body, key = anon } = {}) {
  const r = await fetch(origin + path, {
    method, redirect: "error", signal: AbortSignal.timeout(15000),
    headers: { apikey: key, "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: r.status, payload: await r.json().catch(() => null) };
}
const rpc = (name, args, token) => req("/rest/v1/rpc/" + name, { token, method: "POST", body: args });
async function signUpAndIn(label) {
  const creds = { email: label + "@example.test", password: randomBytes(20).toString("hex") };
  const created = await req("/auth/v1/admin/users", {
    token: service, key: service, method: "POST",
    body: { ...creds, email_confirm: true },
  });
  assert.equal(created.status, 200, "create disposable test user " + label);
  const s = await req("/auth/v1/token?grant_type=password", { method: "POST", body: creds });
  assert.equal(s.status, 200, "sign in " + label);
  return { creds, user: created.payload, ...s.payload };
}
async function enrollAndVerify(session) {
  const enrolled = await req("/auth/v1/factors", { token: session.access_token, method: "POST", body: { factor_type: "totp", friendly_name: "ci-" + randomBytes(3).toString("hex") } });
  assert.equal(enrolled.status, 200, "TOTP enrollment must work on the disposable stack: " + JSON.stringify(enrolled.payload));
  const { id, totp: { secret } } = enrolled.payload;
  const challenge = await req(`/auth/v1/factors/${id}/challenge`, { token: session.access_token, method: "POST", body: {} });
  assert.equal(challenge.status, 200, "TOTP challenge");
  const verified = await req(`/auth/v1/factors/${id}/verify`, { token: session.access_token, method: "POST", body: { challenge_id: challenge.payload.id, code: totp(secret) } });
  assert.equal(verified.status, 200, "TOTP verification: " + JSON.stringify(verified.payload));
  return { factorId: id, secret, session: verified.payload };
}
function makeStaff(user, username, legal) {
  assert.match(user.id, /^[0-9a-f-]{36}$/i);
  sql(`INSERT INTO public.member_profiles(user_id,username,is_minor,account_status) VALUES ('${user.id}','${username}',false,'active');
       INSERT INTO private.member_identity(user_id,legal_name,date_of_birth,adult_verified_at,identity_verified_at) VALUES ('${user.id}','${legal}','1980-01-01',now(),now());
       INSERT INTO private.role_assignments(user_id,role_key,scope_type) VALUES ('${user.id}','leadership_admin','global');`);
}

test("real GoTrue TOTP sessions drive two-person governance end to end", async () => {
  const a = await signUpAndIn("gov-admin-a");
  const b = await signUpAndIn("gov-admin-b");
  makeStaff(a.user, "ci_admin_a", "Synthetic CI Admin A");
  makeStaff(b.user, "ci_admin_b", "Synthetic CI Admin B");

  // 1. A password-only (aal1) session cannot perform privileged operations.
  const denied = await rpc("request_uda_approval", { p_action: "feature_flag_change", p_target: "cloud_progress:true" }, a.access_token);
  assert.ok(denied.status >= 400, "aal1 must be rejected");
  assert.match(JSON.stringify(denied.payload), /Recent TOTP verification required/);

  // 2. Real TOTP enrollment + verification yields the claim shape the database relies on.
  const aMfa = await enrollAndVerify(a);
  const claims = jwtClaims(aMfa.session.access_token);
  assert.equal(claims.aal, "aal2", "verified TOTP must upgrade the session to aal2");
  assert.ok(Array.isArray(claims.amr), "amr must be an array");
  const totpEntry = claims.amr.find((e) => e && e.method === "totp");
  assert.ok(totpEntry, "amr must contain a totp entry: " + JSON.stringify(claims.amr));
  assert.equal(typeof totpEntry.timestamp, "number", "totp amr entry must carry a numeric timestamp");
  assert.ok(Math.abs(Date.now() / 1000 - totpEntry.timestamp) < 120, "totp timestamp must be current");

  // 3. Refreshing the session must NOT renew MFA freshness.
  const refreshed = await req("/auth/v1/token?grant_type=refresh_token", { method: "POST", body: { refresh_token: aMfa.session.refresh_token } });
  assert.equal(refreshed.status, 200);
  const refreshedTotp = jwtClaims(refreshed.payload.access_token).amr.find((e) => e.method === "totp");
  assert.equal(refreshedTotp.timestamp, totpEntry.timestamp, "refresh must keep the ORIGINAL totp timestamp");

  // 4. Full two-person approval with two real aal2 sessions.
  const bMfa = await enrollAndVerify(b);
  const request = await rpc("request_uda_approval", { p_action: "feature_flag_change", p_target: "cloud_progress:true" }, refreshed.payload.access_token);
  assert.equal(request.status, 200, JSON.stringify(request.payload));
  const approvalId = request.payload;
  const selfApprove = await rpc("approve_uda_approval", { p_id: approvalId }, refreshed.payload.access_token);
  assert.ok(selfApprove.status >= 400, "requester cannot approve own request");
  assert.equal((await rpc("approve_uda_approval", { p_id: approvalId }, bMfa.session.access_token)).status, 200);
  const flip = await rpc("set_uda_feature_flag", { p_flag: "cloud_progress", p_enabled: true, p_approval: approvalId }, refreshed.payload.access_token);
  assert.equal(flip.status, 200, JSON.stringify(flip.payload));
  assert.equal(sql("SELECT enabled FROM private.uda_feature_flags WHERE flag_key='cloud_progress'"), "t");

  // 5. Replay protection through the real API.
  const replay = await rpc("set_uda_feature_flag", { p_flag: "cloud_progress", p_enabled: true, p_approval: approvalId }, refreshed.payload.access_token);
  assert.ok(replay.status >= 400, "approval cannot be replayed");

  // 6. Forbidden flags cannot be enabled even with two real aal2 staff.
  const reg = await rpc("request_uda_approval", { p_action: "feature_flag_change", p_target: "public_registration:true" }, refreshed.payload.access_token);
  assert.equal((await rpc("approve_uda_approval", { p_id: reg.payload }, bMfa.session.access_token)).status, 200);
  const regFlip = await rpc("set_uda_feature_flag", { p_flag: "public_registration", p_enabled: true, p_approval: reg.payload }, refreshed.payload.access_token);
  assert.ok(regFlip.status >= 400);
  assert.equal(sql("SELECT enabled FROM private.uda_feature_flags WHERE flag_key='public_registration'"), "f");

  // 7. Audit trail is attributable.
  assert.ok(Number(sql(`SELECT count(*) FROM private.uda_admin_audit WHERE actor_id='${a.user.id}' AND action='feature_flag.changed'`)) >= 1);
});

test("MFA recovery revokes sessions and removes privileged access", async () => {
  const a = await signUpAndIn("gov-recovery-admin-a");
  const b = await signUpAndIn("gov-recovery-admin-b");
  const c = await signUpAndIn("gov-admin-c");
  makeStaff(a.user, "ci_recovery_admin_a", "Synthetic Recovery Admin A");
  makeStaff(b.user, "ci_recovery_admin_b", "Synthetic Recovery Admin B");
  makeStaff(c.user, "ci_admin_c", "Synthetic CI Admin C");
  const aMfa = await enrollAndVerify(a);
  const bMfa = await enrollAndVerify(b);
  const mfa = await enrollAndVerify(c);
  const secondSession = await req("/auth/v1/token?grant_type=password", {
    method: "POST", body: c.creds,
  });
  assert.equal(secondSession.status, 200, "second device session");
  const ok = await rpc("request_uda_approval", { p_action: "feature_flag_change", p_target: "appeals:true" }, mfa.session.access_token);
  assert.equal(ok.status, 200, "baseline privileged access with fresh TOTP");

  // Suspension ends every GoTrue session. Reactivation must not revive the old JWT.
  const suspended = await rpc("set_uda_account_status", {
    p_target: c.user.id, p_status: "suspended",
    p_reason: "Synthetic suspension test for session invalidation",
  }, aMfa.session.access_token);
  assert.equal(suspended.status, 200, JSON.stringify(suspended.payload));
  assert.deepEqual((await rpc("uda_session_is_current", {}, mfa.session.access_token)).payload, false);
  assert.deepEqual((await rpc("uda_session_is_current", {}, secondSession.payload.access_token)).payload, false);
  const oldRefresh = await req("/auth/v1/token?grant_type=refresh_token", {
    method: "POST", body: { refresh_token: mfa.session.refresh_token },
  });
  assert.ok(oldRefresh.status >= 400, "suspension must revoke refresh tokens");
  const secondRefresh = await req("/auth/v1/token?grant_type=refresh_token", {
    method: "POST", body: { refresh_token: secondSession.payload.refresh_token },
  });
  assert.ok(secondRefresh.status >= 400, "suspension must revoke every device refresh token");

  const reactivate = await rpc("request_uda_approval", {
    p_action: "account_reactivation", p_target: c.user.id,
  }, aMfa.session.access_token);
  assert.equal(reactivate.status, 200);
  assert.equal((await rpc("approve_uda_approval", { p_id: reactivate.payload }, bMfa.session.access_token)).status, 200);
  const reactivated = await rpc("set_uda_account_status", {
    p_target: c.user.id, p_status: "active",
    p_reason: "Synthetic reactivation after session invalidation",
    p_approval: reactivate.payload,
  }, aMfa.session.access_token);
  assert.equal(reactivated.status, 200, JSON.stringify(reactivated.payload));
  assert.deepEqual((await rpc("uda_session_is_current", {}, mfa.session.access_token)).payload, false);
  const stalePrivileged = await rpc("request_uda_approval", {
    p_action: "feature_flag_change", p_target: "appeals:true",
  }, mfa.session.access_token);
  assert.ok(stalePrivileged.status >= 400, "the revoked session must stay unauthorized after reactivation");

  const recoveryApproval = await rpc("request_uda_approval", {
    p_action: "mfa_recovery", p_target: c.user.id,
  }, aMfa.session.access_token);
  assert.equal(recoveryApproval.status, 200);
  assert.equal((await rpc("approve_uda_approval", { p_id: recoveryApproval.payload }, bMfa.session.access_token)).status, 200);

  // Recovery follows independent human identity verification. Remove the factor,
  // globally sign out the new password-only session, then record completion.
  const recoveryLogin = await req("/auth/v1/token?grant_type=password", {
    method: "POST", body: c.creds,
  });
  assert.equal(recoveryLogin.status, 200);
  assert.equal(jwtClaims(recoveryLogin.payload.access_token).aal, "aal1");
  const removed = await req(`/auth/v1/admin/users/${c.user.id}/factors/${mfa.factorId}`, { method: "DELETE", key: service, token: service });
  assert.ok([200, 204].includes(removed.status), "admin factor removal: " + removed.status);
  const revoked = await req(`/auth/v1/logout?scope=global`, { method: "POST", token: recoveryLogin.payload.access_token });
  assert.ok([200, 204].includes(revoked.status), "global sign out: " + revoked.status);

  const stale = await req("/auth/v1/user", { token: recoveryLogin.payload.access_token });
  assert.ok(stale.status >= 400, "revoked session must stop working");
  const refresh = await req("/auth/v1/token?grant_type=refresh_token", { method: "POST", body: { refresh_token: recoveryLogin.payload.refresh_token } });
  assert.ok(refresh.status >= 400, "revoked refresh token must stop working");
  const recorded = await rpc("complete_uda_mfa_recovery", {
    p_target: c.user.id, p_approval: recoveryApproval.payload,
  }, aMfa.session.access_token);
  assert.equal(recorded.status, 200, JSON.stringify(recorded.payload));
  const audit = sql(`SELECT actor_id::text || '|' || target_id || '|' ||
      (details->>'performed_by') || '|' || (details->>'approved_by') || '|' ||
      (recorded_at IS NOT NULL)::text
    FROM private.uda_admin_audit
    WHERE action='mfa.recovery_completed' AND target_id='${c.user.id}'
    ORDER BY id DESC LIMIT 1`);
  assert.equal(audit, `${a.user.id}|${c.user.id}|${a.user.id}|${b.user.id}|true`);

  // A new password session is aal1 again and cannot perform privileged actions.
  const again = await req("/auth/v1/token?grant_type=password", { method: "POST", body: c.creds });
  assert.equal(again.status, 200);
  assert.equal(jwtClaims(again.payload.access_token).aal, "aal1");
  const blocked = await rpc("request_uda_approval", { p_action: "feature_flag_change", p_target: "appeals:true" }, again.payload.access_token);
  assert.ok(blocked.status >= 400, "no privileged access without re-enrolled TOTP");
});
