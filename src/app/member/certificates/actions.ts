"use server";

import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { parseForm, safeMessage } from "@/lib/uda-rpc";

export async function raiseOwnCertificateDispute(form: FormData) {
  const parsed = parseForm(form, [
    { name: "certificate", arg: "p_certificate", kind: "uuid" },
    { name: "reason", arg: "p_reason", kind: "text", min: 20, max: 2000 },
  ]);
  if (!parsed.ok) redirect("/member/certificates?error=" + encodeURIComponent("Please describe the problem in at least 20 characters."));
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/sign-in");
  const { error } = await supabase.rpc("raise_uda_certificate_dispute", parsed.args);
  if (error) {
    console.error("[UDA member] certificate dispute failed", { code: error.code });
    redirect("/member/certificates?error=" + encodeURIComponent(safeMessage(error.message)));
  }
  redirect("/member/certificates?notice=" + encodeURIComponent("Your report was recorded. UDA will review it independently."));
}
