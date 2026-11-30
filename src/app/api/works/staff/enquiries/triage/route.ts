import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store, max-age=0" };
const deny = (status: number) => NextResponse.json(
  { error: "This enquiry action is not available." }, { status, headers });
const isUUID = (id: unknown): id is string =>
  typeof id === "string" && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id);

export async function POST(request: NextRequest) {
  if (process.env.WORKS_STAFF_QUEUE_ENABLED !== "true" ||
    process.env.WORKS_W2_DB_READY !== "true") return deny(503);
  const trustedOrigin = process.env.WORKS_STAFF_TRUSTED_ORIGIN;
  if (!trustedOrigin || request.headers.get("origin") !== trustedOrigin) return deny(403);
  if (!request.headers.get("content-type")?.startsWith("application/json") ||
    Number(request.headers.get("content-length")) > 1000) return deny(400);
  let payload: unknown;
  try {
    const raw = await request.text();
    if (raw.length > 1000) return deny(400);
    payload = JSON.parse(raw);
  } catch { return deny(400); }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return deny(400);
  const item = payload as Record<string, unknown>;
  if (Object.keys(item).some(k => !["enquiryId", "reason"].includes(k)) ||
      !isUUID(item.enquiryId) || typeof item.reason !== "string" ||
      item.reason.trim().length < 12 || item.reason.trim().length > 500) return deny(400);
  try {
    const supabase = await createSupabaseServerClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return deny(401);
    const { data: grant, error: grantError } = await supabase.from("works_staff_grants")
      .select("role").eq("user_id", user.id).eq("role", "intake")
      .eq("active", true).limit(1).maybeSingle();
    if (grantError || !grant) return deny(403);
    // Database function performs a fresh grant check plus atomic audit append.
    const { data: updated, error } = await supabase.rpc("works_review_enquiry", {
      p_id: item.enquiryId, p_reason: item.reason.trim(),
    });
    if (error || updated !== true) return deny(409);
    return NextResponse.json({ status: "discovery" }, { status: 200, headers });
  } catch { return deny(503); }
}
