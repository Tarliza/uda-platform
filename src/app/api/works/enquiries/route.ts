import { NextResponse, type NextRequest } from "next/server";
import { validateEnquiryDraft } from "@/lib/works/enquiry-validation";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store, max-age=0" };
const closed = () => NextResponse.json(
  { error: "UDA Works client intake is not open." },
  { status: 503, headers: { ...headers, "Retry-After": "86400" } },
);

/**
 * REVIEW-ONLY W2 route: hard closed to public writes.
 * Enabling a future public POST requires privacy approval, a durable rate limiter,
 * spam defense, accountable response owner, RLS isolation, and delivery auditing.
 * A front-end flag cannot safely override these requirements.
 */
export async function POST(request: NextRequest) {
  // The explicit gate is intentionally impossible in this review candidate.
  // It must be replaced only after independent approval of the full intake flow.
  if (process.env.WORKS_INTAKE_ENABLED !== "true") return closed();
  const approvedVersion = process.env.WORKS_APPROVED_PRIVACY_NOTICE_VERSION;
  if (!approvedVersion || !process.env.WORKS_RATE_LIMIT_BACKEND_READY) return closed();
  // Read only a bounded body. Never log it. Reject oversized submissions.
  const raw = await request.text();
  if (raw.length > 6000) return NextResponse.json(
    { error: "Invalid enquiry." }, { status: 413, headers },
  );
  let candidate: unknown;
  try { candidate = JSON.parse(raw); }
  catch { return NextResponse.json({ error: "Invalid enquiry." }, { status: 400, headers }); }
  const parsed = validateEnquiryDraft(candidate, approvedVersion);
  if (!parsed.ok) return NextResponse.json(
    { error: "Invalid enquiry.", code: parsed.code }, { status: 400, headers },
  );
  // NO storage, mail, administrative key, or approval pipeline is connected.
  // Never return success until atomic rate-limited persistence is implemented.
  return closed();
}
