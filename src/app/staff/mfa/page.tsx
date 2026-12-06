import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import MfaForm from "./mfa-form";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Staff verification", robots: { index: false, follow: false } };

export default async function StaffMfaPage() {
  let supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>;
  try {
    supabase = await createSupabaseServerClient();
  } catch {
    redirect("/sign-in");
  }
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user || user.is_anonymous) redirect("/sign-in");
  return (
    <section className="container" style={{ paddingBlock: "4rem", maxWidth: 720 }}>
      <h1>Staff two-factor verification</h1>
      <MfaForm />
    </section>
  );
}
