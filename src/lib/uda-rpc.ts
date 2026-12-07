/** Shared validation and safe messaging for privileged RPC calls. Server-side use. */
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const CERTIFICATE_CODE = /^UDA-C-[0-9A-F]{16}$/;

export const PATHWAY_TITLES: Record<string, string> = {
  "web-development": "Web Development",
  "python-programming": "Python Programming",
  "data-analysis": "Data Analysis",
};

const KNOWN: ReadonlyArray<readonly [RegExp, string]> = [
  [/Recent TOTP verification required/i, "Your two-factor verification is older than 15 minutes. Verify again, then repeat the action."],
  [/two-person approval|approval is required|Approval is unavailable/i, "A valid, unused, unexpired approval from a second staff member is required for this action."],
  [/Not authorized|Sign in required|not permitted/i, "You are not authorized to perform this action."],
  [/not enabled|is disabled|Private access for minors/i, "This feature is not enabled."],
  [/independent|Independent|different/i, "This action must be performed by someone independent of the original work and decisions."],
  [/already exists|already decided|already has/i, "That record already exists or has already been decided."],
  [/unresolved appeal|retention|safeguarding|legal hold|private Storage object/i, "The required evidence-removal checks are incomplete or the request is not eligible."],
  [/does not currently qualify|eligib/i, "The documented competency evidence does not currently qualify for this action."],
  [/Invalid|required|rationale|reason/i, "Check the details you entered and try again."],
];

/** Returns a message safe to show to a user. Raw database text is never returned. */
export function safeMessage(raw: string | undefined | null): string {
  const text = raw ?? "";
  for (const [pattern, message] of KNOWN) if (pattern.test(text)) return message;
  return "That action could not be completed.";
}

export type FieldSpec =
  | { name: string; arg: string; kind: "uuid" }
  | { name: string; arg: string; kind: "text"; min: number; max: number; optional?: boolean }
  | { name: string; arg: string; kind: "enum"; values: readonly string[] }
  | { name: string; arg: string; kind: "boolean" };

/** Validates form fields against a strict spec and returns RPC arguments, or an error. */
export function parseForm(form: FormData, spec: readonly FieldSpec[]):
  { ok: true; args: Record<string, string | boolean | null> } | { ok: false } {
  const args: Record<string, string | boolean | null> = {};
  for (const field of spec) {
    const raw = form.get(field.name);
    const value = typeof raw === "string" ? raw.trim() : "";
    if (field.kind === "uuid") {
      if (!UUID.test(value)) return { ok: false };
      args[field.arg] = value.toLowerCase();
    } else if (field.kind === "enum") {
      if (!field.values.includes(value)) return { ok: false };
      args[field.arg] = value;
    } else if (field.kind === "boolean") {
      if (value !== "true" && value !== "false") return { ok: false };
      args[field.arg] = value === "true";
    } else {
      if (!value && field.optional) { args[field.arg] = null; continue; }
      if (value.length < field.min || value.length > field.max || /[\u0000-\u001f\u007f]/u.test(value)) return { ok: false };
      args[field.arg] = value;
    }
  }
  return { ok: true, args };
}

/** Row shapes returned by the staff-dashboard RPCs (see docs/sql/*_review_20261202.sql). */
export type ApprovalRow = { id: string; action_key: string; target_id: string; requested_by: string; requested_at: string; expires_at: string; approved: boolean };
export type AccountRow = { user_id: string; username: string; account_status: string; is_minor: boolean; legal_name: string | null; adult_verified: boolean };
export type FlagRow = { flag_key: string; enabled: boolean; updated_at: string };
export type AuditRow = { id: number; actor_id: string; action: string; target_type: string; target_id: string; details: unknown; recorded_at: string };
export type CertificateRow = { id: string; certificate_code: string; username: string; pathway_key: string; status: string; issued_at: string; open_dispute: string | null };
export type CandidateRow = { assessment_id: string; username: string; pathway_key: string };
export type EvidenceRemovalRequestRow = {
  request_id: string;
  submission_id: string;
  owner_id: string;
  reason: string;
  status: "pending_review" | "approved";
  requested_at: string;
};
export type OwnCertificate = { certificate_code: string; pathway_key: string; issued_at: string; status: string; holder_name: string | null; username: string };
