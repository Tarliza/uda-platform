import Link from "next/link";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "UDA Works private enquiry contact",
  robots: { index: false, follow: false },
};
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

export default async function ContactDetail({ params }: {
  params: Promise<{ id: string }>;
}) {
  if (process.env.WORKS_STAFF_QUEUE_ENABLED !== "true" ||
      process.env.WORKS_W2_DB_READY !== "true") notFound();
  const { id } = await params;
  if (!uuid.test(id)) notFound();
  let supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>;
  try { supabase = await createSupabaseServerClient(); }
  catch { notFound(); }
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/sign-in");
  const { data: grant, error: grantError } = await supabase
    .from("works_staff_grants").select("role")
    .eq("user_id", user.id).eq("active", true)
    .eq("role", "intake").limit(1).maybeSingle();
  if (grantError || !grant) notFound();
  const { data: enquiry, error: enquiryError } = await supabase
    .from("works_enquiries")
    .select("id,service,goal,desired_pages,stage,created_at")
    .eq("id",id).maybeSingle();
  if (enquiryError || !enquiry) notFound();
  const { data: contact, error: contactError } = await supabase
    .from("works_enquiry_contacts")
    .select("contact_name,contact_email")
    .eq("enquiry_id", id).maybeSingle();
  if (contactError || !contact) notFound();
  return <div className="container content">
    <div className="eyebrow">UDA Works · Restricted contact record</div>
    <h1>Contact for enquiry</h1>
    <p>Visible to approved intake operators only. Use a supervised, approved response process and never share contact details with unassigned developers.</p>
    <dl>
      <dt>Service</dt><dd>{String(enquiry.service)}</dd>
      <dt>Stage</dt><dd>{String(enquiry.stage)}</dd>
      <dt>Contact name</dt><dd>{String(contact.contact_name)}</dd>
      <dt>Contact email</dt><dd>{String(contact.contact_email)}</dd>
    </dl>
    <p className="note">Do not forward contact records or paste this page into public issue trackers. Follow approved retention and consent procedures.</p>
    <p><Link href="/works/staff">Return to private enquiry queue</Link></p>
  </div>;
}
