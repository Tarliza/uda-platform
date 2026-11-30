import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "UDA Works staff queue",
  robots: { index: false, follow: false },
};

/**
 * No staff directory or queue is discoverable while W2 is disabled.
 * Do not use a client-side role claim or user-editable metadata.
 */
export default async function WorksStaffQueue() {
  if (process.env.WORKS_STAFF_QUEUE_ENABLED !== "true") notFound();
  let supabase;
  try { supabase = await createSupabaseServerClient(); }
  catch { notFound(); }
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) redirect("/sign-in");
  const { data: grant, error: grantError } = await supabase.from("works_staff_grants")
    .select("role").eq("user_id", user.id).eq("active", true)
    .in("role", ["intake", "lead", "reviewer"]).limit(1).maybeSingle();
  if (grantError || !grant) notFound();
  const { data: enquiries, error } = await supabase.from("works_enquiries")
    .select("id,service,goal,desired_pages,stage,created_at")
    .order("created_at", { ascending: false }).limit(25);
  if (error) notFound();
  return <div className="container content">
    <div className="eyebrow">UDA Works · Restricted operations</div>
    <h1>Private enquiry queue</h1>
    <p>Read-only overview for approved, currently authorized team members. No client contact details or attachments appear here. All changes require an audited operator workflow.</p>
    {enquiries?.length ? <ul>
      {enquiries.map(item=><li key={item.id}>
        <strong>{String(item.service)}</strong> · {String(item.stage)}
        <p>{String(item.goal)}</p>
        <p><small>Requested pages: {String(item.desired_pages)}</small></p>
      </li>)}
    </ul> : <p>No enquiries to review.</p>}
    <p className="note">This queue does not accept or assign projects, issue quotations, change stages or initiate payments.</p>
  </div>;
}
