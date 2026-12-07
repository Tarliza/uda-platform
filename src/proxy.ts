import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Keep Supabase SSR cookies synchronized on requests.
 * This is NOT an authorization guard. Protected server components must still
 * verify the user and its account status independently.
 */
export async function proxy(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  // Preserve public pages when the optional auth configuration is missing;
  // protected pages will fail closed in their own server-side checks.
  if (!url || !key) return NextResponse.next({ request });

  let response = NextResponse.next({ request });
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(items: { name: string; value: string; options?: CookieOptions }[]) {
        items.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        items.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
      },
    },
  });

  // getUser verifies with Auth and refreshes expired credentials when needed.
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return response;

  // This database check rejects inactive accounts and JWTs whose GoTrue session
  // was revoked, including old access tokens that remain cryptographically valid.
  const { data: currentSession, error: sessionError } = await supabase.rpc("uda_session_is_current");
  if (!sessionError && currentSession === true) return response;
  if (sessionError) {
    console.error("[UDA auth] session validation failed", { code: sessionError.code });
  }

  const { error: signOutError } = await supabase.auth.signOut({ scope: "global" });
  if (signOutError) {
    console.error("[UDA auth] revoked session sign-out failed", { code: signOutError.code });
  }

  const isSignInPage = request.nextUrl.pathname === "/sign-in"
    || request.nextUrl.pathname.startsWith("/sign-in/");
  if (!isSignInPage) {
    const redirectResponse = NextResponse.redirect(new URL("/sign-in", request.url));
    response.cookies.getAll().forEach((cookie) => redirectResponse.cookies.set(cookie));
    response = redirectResponse;
  }
  request.cookies.getAll()
    .filter(({ name }) => /^sb-.+-auth-token(?:\.\d+)?$/.test(name))
    .forEach(({ name }) => response.cookies.delete(name));
  return response;
}

export const config = {
  matcher: ["/member/:path*", "/staff/:path*", "/sign-in", "/sign-in/:path*", "/auth/:path*"],
};
