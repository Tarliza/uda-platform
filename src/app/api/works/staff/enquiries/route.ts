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
export async function GET() {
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
    const { data, error: queryError } = await supabase
      .from("works_enquiries")
      .select("id,service,goal,desired_pages,stage,created_at")
      .order("created_at", { ascending: false })
      .limit(25);
    if (queryError) return error(503);
    return NextResponse.json({ enquiries: data ?? [] }, { headers });
  } catch {
    // Never leak internal configuration, records or errors.
    return error(503);
  }
}
