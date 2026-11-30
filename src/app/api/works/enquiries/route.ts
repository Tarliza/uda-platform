import { NextResponse, type NextRequest } from "next/server";
import { validateEnquiryDraft } from "@/lib/works/enquiry-validation";
import { persistVerifiedEnquiry, readIntakeConfig, verifyTurnstile } from "@/lib/works/server-intake";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store, max-age=0" };
const closed = () => NextResponse.json(
  { error: "UDA Works client intake is not open." },
  { status: 503, headers: { ...headers, "Retry-After": "86400" } },
);
const rejected = (status: number) => NextResponse.json(
  { error: "Enquiry could not be accepted." }, { status, headers },
);
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Do not trust Content-Length alone; reject streamed oversized bodies too. */
async function readBoundedJSON(request: NextRequest, limit: number): Promise<unknown> {
  if (Number(request.headers.get("content-length")) > limit) throw new Error("oversize");
  if (!request.body) throw new Error("missing_body");
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const next = await reader.read();
      if (next.done) break;
      size += next.value.byteLength;
      if (size > limit) { await reader.cancel(); throw new Error("oversize"); }
      chunks.push(next.value);
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
}

/**
 * A public endpoint is NOT authorization to collect real enquiries.
 * All operator-approved runtime gates must be present. In the repository
 * and normal preview environments WORKS_INTAKE_ENABLED is absent/off.
 */
export async function POST(request: NextRequest) {
  const config = readIntakeConfig();
  const noticeVersion = process.env.WORKS_APPROVED_PRIVACY_NOTICE_VERSION;
  const trustedOrigin = process.env.WORKS_INTAKE_TRUSTED_ORIGIN;
  if (!config || !noticeVersion || !trustedOrigin) return closed();
  if (request.headers.get("origin") !== trustedOrigin) return rejected(403);
  if (!request.headers.get("content-type")?.startsWith("application/json")) return rejected(415);
  const key = request.headers.get("idempotency-key") ?? "";
  if (!uuid.test(key)) return rejected(400);
  const challengeToken = request.headers.get("x-works-challenge-token") ?? "";
  let raw: unknown;
  try { raw = await readBoundedJSON(request, 6000); }
  catch { return rejected(400); }
  const parsed = validateEnquiryDraft(raw, noticeVersion);
  if (!parsed.ok) return rejected(400);
  if (!await verifyTurnstile(challengeToken, config)) return rejected(403);
  try {
    const outcome = await persistVerifiedEnquiry({ config, enquiry: parsed.value, idempotencyKey: key });
    if (!outcome.ok) return outcome.code === "limit" ? rejected(429) : closed();
    return NextResponse.json({ reference: outcome.reference, status: "received" },
      { status: 202, headers });
  } catch {
    // Do not log client content, configuration or database details.
    return closed();
  }
}
