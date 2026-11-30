import "server-only";
import { createHmac } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import type { EnquiryDraft } from "./enquiry-validation";

type IntakeConfig = {
  supabaseUrl: string;
  serviceKey: string;
  fingerprintSecret: string;
  turnstileSecret: string;
  expectedHostname: string;
};

export function readIntakeConfig(): IntakeConfig | null {
  if (process.env.WORKS_INTAKE_ENABLED !== "true" ||
      process.env.WORKS_W2_DB_READY !== "true") return null;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const fingerprintSecret = process.env.WORKS_INTAKE_HMAC_SECRET;
  const turnstileSecret = process.env.WORKS_TURNSTILE_SECRET_KEY;
  const expectedHostname = process.env.WORKS_TURNSTILE_EXPECTED_HOSTNAME;
  if (!supabaseUrl || !serviceKey || !fingerprintSecret ||
      fingerprintSecret.length < 32 || !turnstileSecret || !expectedHostname) return null;
  return { supabaseUrl, serviceKey, fingerprintSecret, turnstileSecret, expectedHostname };
}

const hmac = (secret: string, value: string) =>
  createHmac("sha256", secret).update(value, "utf8").digest("hex");

/** A bounded, verified challenge is required even before attempting persistence. */
export async function verifyTurnstile(token: string, config: IntakeConfig): Promise<boolean> {
  if (token.length < 10 || token.length > 2048) return false;
  try {
    const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ secret: config.turnstileSecret, response: token }),
      cache: "no-store",
      signal: AbortSignal.timeout(4500),
    });
    if (!response.ok) return false;
    const result: unknown = await response.json();
    if (!result || typeof result !== "object") return false;
    const verified = result as { success?: boolean; hostname?: string; action?: string };
    return verified.success === true &&
      verified.hostname === config.expectedHostname &&
      verified.action === "works_enquiry";
  } catch { return false; }
}

export async function persistVerifiedEnquiry(args: {
  config: IntakeConfig;
  enquiry: EnquiryDraft;
  idempotencyKey: string;
}): Promise<{ ok: true; reference: string } | { ok: false; code: "limit" | "unavailable" }> {
  const { config, enquiry, idempotencyKey } = args;
  // HMAC means the rate-limit key never contains a raw email address.
  const emailFingerprint = hmac(config.fingerprintSecret, enquiry.contactEmail.trim().toLowerCase());
  const canonical = JSON.stringify({
    service: enquiry.service, goal: enquiry.goal.trim(),
    desiredPages: enquiry.desiredPages.trim(),
    preferredTimeframe: enquiry.preferredTimeframe?.trim() || null,
    budgetBand: enquiry.budgetBand || null,
    contactName: enquiry.contactName.trim(),
    contactEmail: enquiry.contactEmail.trim().toLowerCase(),
    privacyNoticeVersion: enquiry.privacyNoticeVersion,
  });
  const digest = hmac(config.fingerprintSecret, canonical);
  const admin = createClient(config.supabaseUrl, config.serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await admin.rpc("works_accept_enquiry", {
    p_idempotency_key: idempotencyKey,
    p_fingerprint: emailFingerprint,
    p_digest: digest,
    p_service: enquiry.service,
    p_goal: enquiry.goal.trim(),
    p_pages: enquiry.desiredPages.trim(),
    p_timeframe: enquiry.preferredTimeframe?.trim() || null,
    p_budget: enquiry.budgetBand || null,
    p_contact_name: enquiry.contactName.trim(),
    p_contact_email: enquiry.contactEmail.trim().toLowerCase(),
    p_notice: enquiry.privacyNoticeVersion,
  });
  if (error || !data) return { ok: false, code: "unavailable" };
  const result = Array.isArray(data) ? data[0] : data;
  if (result?.outcome === "rate_limited") return { ok: false, code: "limit" };
  if (result?.outcome !== "accepted" || typeof result?.enquiry_id !== "string")
    return { ok: false, code: "unavailable" };
  return { ok: true, reference: result.enquiry_id };
}
