import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store, max-age=0" };
function error(status: number) {
  return NextResponse.json({ error: status === 503 ? "Staff queue unavailable" :
    status === 401 ? "Authentication required" : "Not authorized" }, { status, headers });
}

/**
 * Private W2 queue prototype. Disabled by default.
 * Authenticated access is necessary but not sufficient: staff grant is checked
 * on the server and RLS must independently authorize each returned row.
 */
export async function GET(request: Request) {
  if (process.env.WORKS_STAFF_QUEUE_ENABLED !== "true" ||\n      process.env.WORKS_W2_DB_READY !== "true") return error(503);
  try {
    const supabase = await createSupabaseServerClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return error(401);
    const { data: grant, error: grantError } = await supabase
      .from("works_staff_grants")
      .select("role")
      .eq("user_id", user.id)
      .eq("active", true)
      .in("role", ["intake", "lead", "reviewer"])
      .limit(1)
      .maybeSingle();
    if (grantError || !grant) return error(403);
    const { searchParams } = new URL(request.url);\n    const stage = searchParams.get("stage");\n    if (stage && !["enquiry", "discovery"].includes(stage)) return error(403);\n    const pageRaw = searchParams.get("page") ?? "0";\n    if (!/^(0|[1-9][0-9]{0,2})$/.test(pageRaw)) return error(403);\n    const page = Number(pageRaw);\n    if (page > 100) return error(403);\n    let query = supabase.from("works_enquiries")\n      .select("id,service,goal,desired_pages,stage,created_at");\n    if (stage) query = query.eq("stage", stage);\n    const { data, error: queryError } = await query\n      .order("created_at", { ascending: false })\n      .order("id", { ascending: false })\n      .range(page * 25, page * 25 + 24);
    if (queryError) return error(503);
    return NextResponse.json({ enquiries: data ?? [], page, hasMore: (data?.length ?? 0) === 25 }, { headers });
  } catch {
    // Never leak internal configuration, records or errors.
    return error(503);
  }
}
