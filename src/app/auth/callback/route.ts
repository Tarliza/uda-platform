import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

// Only these internal destinations may follow a successful email-link exchange (no open redirect).
const ALLOWED_NEXT = new Set(["/auth/update-password"]);

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const requested = searchParams.get("next") ?? "";
  const next = ALLOWED_NEXT.has(requested) ? requested : "/sign-in";
  const fail = NextResponse.redirect(`${origin}/sign-in?link=invalid`);
  if (!code || code.length > 512) return fail;
  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) return fail;
  } catch {
    return fail;
  }
  const response = NextResponse.redirect(`${origin}${next}`);
  response.headers.set("Cache-Control", "no-store");
  return response;
}
