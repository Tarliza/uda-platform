import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import UpdateForm from "./update-form";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Choose a new password", robots: { index: false, follow: false } };

export default async function UpdatePasswordPage() {
  // Only reachable with a session created by the emailed one-time link.
  let supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>;
  try {
    supabase = await createSupabaseServerClient();
  } catch {
    redirect("/sign-in?link=invalid");
  }
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user || user.is_anonymous) redirect("/sign-in?link=invalid");
  return (
    <section className="container" style={{ paddingBlock: "4rem", maxWidth: 720 }}>
      <h1>Choose a new password</h1>
      <UpdateForm />
    </section>
  );
}
