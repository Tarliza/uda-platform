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
  // Never use the session object alone to decide account-level authorization.
  await supabase.auth.getUser();
  return response;
}

export const config = {
  matcher: ["/member/:path*", "/sign-in", "/auth/:path*", "/works/staff/:path*", "/works/client/:path*", "/api/works/staff/:path*", "/api/works/client/:path*", "/api/works/projects/:path*"],
};
