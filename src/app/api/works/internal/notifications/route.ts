import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store, max-age=0" };
const reply = (status: number) => NextResponse.json(
  { status: status === 200 ? "delivered" : "unavailable" }, { status, headers });
const secretEquals = (supplied: string, expected: string) => {
  const a = Buffer.from(supplied), b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a,b);
};

/**
 * Default-off internal worker for minimal staff-only notifications.
 * Never send enquiry PII. Never run as a public GET or unauthenticated call.
 * This route has NO scheduled trigger and sends nothing until explicitly enabled.
 */
export async function POST(request: NextRequest) {
  if (process.env.WORKS_OUTBOX_PROCESSOR_ENABLED !== "true" ||
      process.env.WORKS_W2_DB_READY !== "true") return reply(503);
  const secret = process.env.WORKS_OUTBOX_WORKER_SECRET;
  const from = process.env.WORKS_NOTIFICATION_FROM;
  const to = process.env.WORKS_NOTIFICATION_TO;
  const resendKey = process.env.RESEND_API_KEY;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret || secret.length < 32 || !from || !to || !resendKey ||
      !supabaseUrl || !serviceKey) return reply(503);
  const supplied = request.headers.get("authorization") ?? "";
  if (!secretEquals(supplied, `Bearer ${secret}`)) return reply(403);

  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await admin.rpc("works_claim_notification");
  if (error) return reply(503);
  const task = Array.isArray(data) ? data[0] : data;
  if (!task) return NextResponse.json({ status: "no_pending_notifications" },
    { status: 200, headers });
  if (typeof task.outbox_id !== "number" || typeof task.claim_token !== "string")
    return reply(503);

  let delivered = false;
  try {
    const result = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        authorization: `Bearer ${resendKey}`,
        "content-type": "application/json",
        "idempotency-key": `uda-works-enquiry-alert-${task.outbox_id}`,
      },
      body: JSON.stringify({
        from, to: [to],
        subject: "New UDA Works enquiry awaiting review",
        text: "A new enquiry has arrived in the restricted UDA Works staff queue. Please sign in to the approved staff workspace. No client information is included in this message.",
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(7000),
    });
    delivered = result.ok;
  } catch {
    delivered = false;
  }
  const { data: completed, error: completionError } = await admin.rpc("works_finish_notification", {
    p_id: task.outbox_id,
    p_token: task.claim_token,
    p_delivered: delivered,
  });
  if (completionError || completed !== true || !delivered) return reply(503);
  return reply(200);
}
