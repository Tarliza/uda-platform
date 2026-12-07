"use server";

import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { parseForm, safeMessage, type FieldSpec } from "@/lib/uda-rpc";

// Every privileged rule is enforced by the database (staff role, TOTP freshness <= 15 minutes,
// two-person single-use approvals, audit). These actions only validate input and call the RPC.
async function run(rpcName: string, form: FormData, spec: readonly FieldSpec[], success: string): Promise<never> {
  const parsed = parseForm(form, spec);
  if (!parsed.ok) redirect("/staff?error=" + encodeURIComponent("Check the details you entered and try again."));
  let supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>;
  try {
    supabase = await createSupabaseServerClient();
  } catch {
    redirect("/sign-in");
  }
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/sign-in");
  const { error } = await supabase.rpc(rpcName, parsed.args);
  if (error) {
    // Log only the diagnostic code. Never log tokens, rationales or identity fields.
    console.error("[UDA staff] rpc failed", { rpc: rpcName, code: error.code });
    redirect("/staff?error=" + encodeURIComponent(safeMessage(error.message)));
  }
  redirect("/staff?notice=" + encodeURIComponent(success));
}

const uuid = (name: string, arg: string): FieldSpec => ({ name, arg, kind: "uuid" });
const text = (name: string, arg: string, min: number, max: number): FieldSpec => ({ name, arg, kind: "text", min, max });

export async function requestApproval(form: FormData) {
  return run("request_uda_approval", form, [
    { name: "action", arg: "p_action", kind: "enum", values: [
      "staff_appointment", "staff_revocation", "adult_verification", "account_reactivation",
      "feature_flag_change", "certificate_issuance", "certificate_revocation", "appeal_decision",
      "mfa_recovery", "identity_recording", "evidence_removal_disposition"] },
    text("target", "p_target", 1, 100),
  ], "Approval requested. A different staff member must now approve it.");
}
export async function approveApproval(form: FormData) {
  return run("approve_uda_approval", form, [uuid("id", "p_id")], "Approval granted.");
}
export async function setFeatureFlag(form: FormData) {
  return run("set_uda_feature_flag", form, [
    { name: "flag", arg: "p_flag", kind: "enum", values: [
      "learner_sign_in", "cloud_progress", "project_submissions", "assessments", "appeals",
      "certificates", "certificate_verification", "minor_private_access", "public_registration",
      "trusted_identity_recording", "evidence_removal_disposition"] },
    { name: "enabled", arg: "p_enabled", kind: "boolean" }, uuid("approval", "p_approval"),
  ], "Feature flag updated.");
}

export async function recordMemberIdentity(form: FormData): Promise<never> {
  const parsed = parseForm(form, [
    uuid("target", "p_target"),
    text("legalName", "p_legal_name", 1, 160),
    text("dateOfBirth", "p_date_of_birth", 10, 10),
    uuid("approval", "p_approval"),
  ]);
  const dob = parsed.ok ? parsed.args.p_date_of_birth : null;
  const parsedDob = typeof dob === "string" ? new Date(`${dob}T00:00:00.000Z`) : null;
  if (!parsed.ok || !parsedDob || Number.isNaN(parsedDob.getTime()) ||
      parsedDob.toISOString().slice(0, 10) !== dob) {
    redirect("/staff?error=" + encodeURIComponent("Check the identity details and try again."));
  }
  if (process.env.UDA_TRUSTED_IDENTITY_RECORDING_PILOT !== "1") {
    redirect("/staff?error=" + encodeURIComponent("Trusted identity recording is not enabled."));
  }
  let supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>;
  try {
    supabase = await createSupabaseServerClient();
  } catch {
    redirect("/sign-in");
  }
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user || user.is_anonymous) redirect("/sign-in");
  const { error } = await supabase.rpc("record_uda_member_identity", parsed.args);
  if (error) {
    console.error("[UDA staff] rpc failed", { rpc: "record_uda_member_identity", code: error.code });
    redirect("/staff?error=" + encodeURIComponent(safeMessage(error.message)));
  }
  redirect("/staff?notice=" + encodeURIComponent("Identity details recorded privately; the account remains pending."));
}

export async function verifyAdult(form: FormData) {
  return run("verify_uda_member_adult", form, [uuid("target", "p_target"), uuid("approval", "p_approval")], "Adult verification recorded.");
}
export async function setAccountStatus(form: FormData) {
  return run("set_uda_account_status", form, [
    uuid("target", "p_target"),
    { name: "status", arg: "p_status", kind: "enum", values: ["active", "restricted", "suspended"] },
    text("reason", "p_reason", 20, 500),
    { name: "approval", arg: "p_approval", kind: "text", min: 36, max: 36, optional: true },
  ], "Account status updated.");
}
export async function completeMfaRecovery(form: FormData) {
  return run("complete_uda_mfa_recovery", form, [
    uuid("target", "p_target"), uuid("approval", "p_approval"),
  ], "MFA recovery recorded in the administrative audit history.");
}
export async function appointStaff(form: FormData) {
  return run("appoint_uda_staff_role", form, [
    uuid("target", "p_target"),
    { name: "role", arg: "p_role", kind: "enum", values: ["verified_mentor", "safeguarding_officer", "security_investigator", "leadership_admin"] },
    uuid("approval", "p_approval"),
  ], "Staff role appointed.");
}
export async function revokeStaff(form: FormData) {
  return run("revoke_uda_staff_role", form, [
    uuid("target", "p_target"),
    { name: "role", arg: "p_role", kind: "enum", values: ["verified_mentor", "safeguarding_officer", "security_investigator", "leadership_admin"] },
    uuid("approval", "p_approval"),
  ], "Staff role revoked.");
}
export async function decideAppeal(form: FormData) {
  return run("decide_uda_project_appeal", form, [
    uuid("appeal", "p_appeal_id"),
    { name: "outcome", arg: "p_outcome", kind: "enum", values: ["upheld_reassessment", "dismissed"] },
    text("rationale", "p_rationale", 40, 2000), uuid("approval", "p_approval"),
  ], "Appeal decision recorded with its rationale.");
}
export async function issueCertificate(form: FormData) {
  return run("issue_uda_certificate", form, [uuid("assessment", "p_assessment_id"), uuid("approval", "p_approval")], "Certificate issued.");
}
export async function revokeCertificate(form: FormData) {
  return run("revoke_uda_certificate", form, [uuid("certificate", "p_certificate"), text("reason", "p_reason", 20, 1000), uuid("approval", "p_approval")], "Certificate revoked.");
}
export async function resolveCertificateDispute(form: FormData) {
  return run("resolve_uda_certificate_dispute", form, [
    uuid("dispute", "p_dispute"),
    { name: "outcome", arg: "p_outcome", kind: "enum", values: ["revoked", "dismissed"] },
    text("rationale", "p_rationale", 20, 2000), uuid("approval", "p_approval"),
  ], "Dispute resolved.");
}
export async function raiseCertificateDisputeAsStaff(form: FormData) {
  return run("raise_uda_certificate_dispute", form, [uuid("certificate", "p_certificate"), text("reason", "p_reason", 20, 2000)], "Dispute opened.");
}
