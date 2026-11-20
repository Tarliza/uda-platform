"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { isValidMemberUsername } from "@/lib/member/username.mjs";

export type UsernameActionState = {
  status: "idle" | "success" | "error";
  message: string;
};

/**
 * Change only the verified current member's own username.
 * No client-submitted user ID, account state, or privileged claims are used.
 * The existing database policy is the final authorization boundary.
 */
export async function updateOwnUsername(
  _previous: UsernameActionState,
  formData: FormData,
): Promise<UsernameActionState> {
  // Next.js/React may add $ACTION_ metadata fields to a server form action.
  const fields = Array.from(formData.keys()).filter(key => !key.startsWith("$ACTION_"));
  if (fields.length !== 1 || fields[0] !== "username") {
    return { status: "error", message: "Invalid profile update request." };
  }
  const candidate = formData.get("username");
  if (!isValidMemberUsername(candidate)) {
    return {
      status: "error",
      message: "Use 3–30 lowercase letters, numbers or underscores, beginning with a letter.",
    };
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user || user.is_anonymous) {
      return { status: "error", message: "Your session is no longer valid. Please sign in again." };
    }

    // Fail closed when the current profile cannot be retrieved or has ceased
    // to be active since the member workspace was rendered.
    const { data: profile, error: profileError } = await supabase
      .from("member_profiles")
      .select("account_status")
      .eq("user_id", user.id)
      .maybeSingle();
    if (profileError || profile?.account_status !== "active") {
      return { status: "error", message: "Profile changes are not currently available for this account." };
    }

    // RLS and column grants restrict updates to the verified user's own
    // username, and only while account_status is still active.
    const { data: changed, error: updateError } = await supabase
      .from("member_profiles")
      .update({ username: candidate })
      .eq("user_id", user.id)
      .eq("account_status", "active")
      .select("username")
      .maybeSingle();

    if (updateError || changed?.username !== candidate) {
      return {
        status: "error",
        message: "Username could not be updated. It may already be in use, or your account access may have changed.",
      };
    }
    revalidatePath("/member");
    return { status: "success", message: "Your username has been updated." };
  } catch {
    return { status: "error", message: "Profile updates are temporarily unavailable." };
  }
}
