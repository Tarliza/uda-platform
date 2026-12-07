#!/usr/bin/env node
/**
 * Manual, administrator-operated setup for pre-existing Auth users.
 * Defaults to synthetic-only. --production permits a real pending profile
 * after explicit account and UID verification; it never activates accounts,
 * grants roles, or records identity/age information.
 *
 * Requires a server-only elevated key supplied through the operator's local
 * environment; do not use in Next.js, Vercel Preview, or a public API route.
 */
import { createClient } from "@supabase/supabase-js";
import {
  candidateIsEligible,
  parseProvisioningArgs,
} from "./lib/provisioning-validation.mjs";

async function main() {
  const { uid, username, apply, production } = parseProvisioningArgs(process.argv.slice(2));
  const url = process.env.UDA_SUPABASE_URL;
  const key = process.env.UDA_SUPABASE_ADMIN_KEY;

  if (!url || !key || !/^https:\/\/[^/]+\.supabase\.co\/?$/.test(url)) {
    throw new Error("Missing/invalid UDA_SUPABASE_URL or UDA_SUPABASE_ADMIN_KEY.");
  }
  if (key.startsWith("sb_publishable_")) {
    throw new Error("An elevated server-only key is required; publishable keys are not allowed.");
  }

  const client = createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });

  const { data: authData, error: userError } = await client.auth.admin.getUserById(uid);
  if (userError) {
    throw new Error(`Auth lookup failed (code: ${userError.status ?? "unknown"}).`);
  }
  if (!candidateIsEligible(authData?.user, uid)) {
    throw new Error("User must be an existing, non-anonymous, email-confirmed Auth account.");
  }

  const { data: existing, error: readError } = await client
    .from("member_profiles")
    .select("user_id,username,account_status")
    .eq("user_id", uid)
    .maybeSingle();
  if (readError) {
    throw new Error(`Profile lookup failed (code: ${readError.code ?? "unknown"}).`);
  }
  if (existing) {
    // Stop rather than silently overwrite a previously approved or
    // misassociated profile. The 2026 synthetic test uncovered UID swaps.
    throw new Error("Profile already exists for this Auth UID. Nothing was changed.");
  }

  const { data: usernameTaken, error: usernameError } = await client
    .from("member_profiles")
    .select("user_id")
    .eq("username", username)
    .maybeSingle();
  if (usernameError) {
    throw new Error(`Username lookup failed (code: ${usernameError.code ?? "unknown"}).`);
  }
  if (usernameTaken) {
    throw new Error("Username is already assigned. Nothing was changed.");
  }

  if (!apply) {
    console.log("Dry run OK: confirmed Auth user and available test username.");
    console.log("No changes made. Re-run with --apply only after verifying the Auth UID mapping.");
    return;
  }

  const { data: created, error: insertError } = await client
    .from("member_profiles")
    .insert({
      user_id: uid,
      username,
      account_status: "pending",
      is_minor: true,
    })
    .select("username,account_status,is_minor")
    .single();
  if (insertError) {
    throw new Error(`Profile creation failed (code: ${insertError.code ?? "unknown"}).`);
  }
  if (created.account_status !== "pending" || created.is_minor !== true) {
    throw new Error("Unexpected result; stop and inspect the database manually.");
  }
  console.log(`Created pending ${production ? "member" : "synthetic"} profile: ${created.username}.`);
  console.log("No account activation, role grant, identity verification, or age verification was performed.");
}

main().catch((error) => {
  // Do not print tokens, user email, input UID or Supabase error response bodies.
  console.error("UDA test provisioning stopped:", error instanceof Error ? error.message : "Unknown error");
  process.exitCode = 1;
});
