import type { createSupabaseServerClient } from "@/lib/supabase/server";

type ServerSupabaseClient = Awaited<ReturnType<typeof createSupabaseServerClient>>;

export async function hasVerifiedAdultEligibility(
  supabase: ServerSupabaseClient,
): Promise<boolean> {
  const { data, error } = await supabase.rpc("uda_current_user_is_verified_adult");
  if (error) {
    console.error("[UDA eligibility] verified-adult check failed", { code: error.code });
    return false;
  }
  return data === true;
}
