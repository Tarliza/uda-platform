import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { signOut } from "./actions";

export const metadata: Metadata = {
  title: "Member workspace (development)",
  robots: { index: false, follow: false },
};

export default async function MemberPage() {
  const supabase = await createSupabaseServerClient();
  // Verified by Supabase Auth rather than trusting an unverified cookie payload.
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user || user.is_anonymous) redirect("/sign-in");

  // The existing RLS policy permits only this user's row.
  const { data: profile, error: profileError } = await supabase
    .from("member_profiles")
    .select("username,account_status")
    .eq("user_id", user.id)
    .maybeSingle();

  // Fail closed for missing profile, unexpected queries or pending/suspended.
  const allowed = !profileError && profile?.account_status === "active";

  return (
    <section className="container" style={{ paddingBlock: "4rem", maxWidth: 720 }}>
      <h1>UDA member workspace</h1>
      {allowed ? (
        <p>Signed in as {profile.username}. The member workspace is in development.</p>
      ) : (
        <div role="status">
          <h2>Account access is not enabled</h2>
          <p>
            This account cannot access member features. Profile provisioning and
            account verification must be completed through a trusted UDA process.
          </p>
        </div>
      )}
      <form action={signOut} style={{ marginTop: "2rem" }}>
        <button type="submit">Sign out</button>
      </form>
    </section>
  );
}
