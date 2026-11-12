import { createBrowserClient } from "@supabase/ssr";

/** Creates a Supabase client only when application configuration is available. */
export function createSupabaseBrowserClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !publishableKey) {
    throw new Error("Supabase public configuration is missing. Configure the environment variables before enabling authenticated features.");
  }
  return createBrowserClient(url, publishableKey);
}
