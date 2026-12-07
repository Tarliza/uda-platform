import "server-only";
import { createClient } from "@supabase/supabase-js";

function isElevatedKey(key: string): boolean {
  if (key.startsWith("sb_secret_")) return true;
  const payload = key.split(".")[1];
  if (!payload) return false;
  try {
    const claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { role?: string };
    return claims.role === "service_role";
  } catch {
    return false;
  }
}

export function hasEvidenceRemovalAdminConfig(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.UDA_SUPABASE_ADMIN_KEY;
  const supportedUrl = Boolean(url && (
    /^https:\/\/[^/]+\.supabase\.co\/?$/.test(url) ||
    /^http:\/\/127\.0\.0\.1(?::\d+)?\/?$/.test(url)
  ));
  return supportedUrl && Boolean(key && isElevatedKey(key));
}

export function createEvidenceRemovalAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.UDA_SUPABASE_ADMIN_KEY;
  if (!url || !key || !hasEvidenceRemovalAdminConfig()) {
    throw new Error("An elevated server-only Supabase key and supported URL are required.");
  }
  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
}
