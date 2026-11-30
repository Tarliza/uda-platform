import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import TriageEnquiry from "./triage-enquiry";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "UDA Works staff queue",
  robots: { index: false, follow: false },
};

/**
 * No staff directory or queue is discoverable while W2 is disabled.
 * Do not use a client-side role claim or user-editable metadata.
 */
export default async function WorksStaffQueue({searchParams}: {searchParams: Promise<{stage?: string; page?: string}>}) {
  if (process.env.WORKS_STAFF_QUEUE_ENABLED !== "true" ||
      process.env.WORKS_W2_DB_READY !== "true") notFound();
  let supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>;
  try { supabase = await createSupabaseServerClient(); }
  catch { notFound(); }
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) redirect("/sign-in");
  const { data: grant, error: grantError } = await supabase.from("works_staff_grants")
    .select("role").eq("user_id", user.id).eq("active", true)
    .in("role", ["intake", "lead", "reviewer"]).limit(1).maybeSingle();
  if (grantError || !grant) notFound();
  const params = await searchParams;
  const stage = params.stage === "enquiry" || params.stage === "discovery" ? params.stage : null;
  const requestedPage = params.page ?? "0";
  const page = /^(0|[1-9][0-9]{0,2})$/.test(requestedPage) ? Math.min(Number(requestedPage), 100) : 0;
  let query = supabase.from("works_enquiries")
    .select("id,service,goal,desired_pages,stage,created_at");
  if (stage) query = query.eq("stage", stage);
  const { data: enquiries, error } = await query
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(page * 25, page * 25 + 24);
  if (error) notFound();
  return <div className="container content">
    <div className="eyebrow">UDA Works · Restricted operations</div>
    <h1>Private enquiry queue</h1>
    <p>Restricted overview for approved, currently authorized team members. No client contact details or attachments appear here. Intake operators may initiate a logged discovery review; other project changes are unavailable.</p>
    <nav aria-label="Enquiry status filters"><p>
      <Link href="/works/staff">All</Link>{" · "}
      <Link href="/works/staff?stage=enquiry">New enquiries</Link>{" · "}
      <Link href="/works/staff?stage=discovery">Discovery</Link>
    </p></nav>
    {enquiries?.length ? <ul>
      {enquiries.map(item=><li key={item.id}>
        <strong>{String(item.service)}</strong> · {String(item.stage)}
        <p>{String(item.goal)}</p>
        <p><small>Requested pages: {String(item.desired_pages)}</small></p>
        {grant.role === "intake" && <p><Link href={`/works/staff/enquiry/${item.id}`}>View restricted contact details</Link></p>}
        {grant.role === "intake" && item.stage === "enquiry" &&
          <TriageEnquiry enquiryId={String(item.id)}/>}
      </li>)}
    </ul> : <p>No enquiries to review.</p>}
    <nav aria-label="Enquiry pages"><p>
      {page > 0 && <Link href={`/works/staff?stage=${stage ?? ""}&page=${page - 1}`}>Previous page</Link>}
      {" Page "}{page + 1}{" "}
      {(enquiries?.length ?? 0) === 25 && page < 100 &&
        <Link href={`/works/staff?stage=${stage ?? ""}&page=${page + 1}`}>Next page</Link>}
    </p></nav>
    <p className="note">This queue does not accept client submissions, assign developers, issue quotations or initiate payments. Starting discovery requires a verified operator and an atomic audit record.</p>
  </div>;
}
