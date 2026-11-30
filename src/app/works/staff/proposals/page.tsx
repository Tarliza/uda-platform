import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import ProposalWorksheet from "./proposal-worksheet";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "UDA Works private proposals",
  robots: { index: false, follow: false },
};
export default async function WorksProposals({searchParams}:{
  searchParams: Promise<{page?:string}>
}) {
  // W3 launch is independent of W2 and must be explicitly authorized.
  if (process.env.WORKS_W3_PROPOSALS_ENABLED !== "true" ||
      process.env.WORKS_W3_DB_READY !== "true" ||
      process.env.WORKS_STAFF_QUEUE_ENABLED !== "true") notFound();
  let supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>;
  try { supabase = await createSupabaseServerClient(); }
  catch { notFound(); }
  const {data:{user},error:authError} = await supabase.auth.getUser();
  if (authError || !user) redirect("/sign-in");
  const {data:grant,error:grantError} = await supabase.from("works_staff_grants")
    .select("role").eq("user_id",user.id).eq("active",true)
    .eq("role","lead").limit(1).maybeSingle();
  if (grantError || !grant) notFound();
  const params=await searchParams;
  const pageRaw=params.page??"0";
  const page=/^(0|[1-9][0-9]{0,2})$/.test(pageRaw)?Math.min(Number(pageRaw),100):0;
  const {data:proposals,error} = await supabase.from("works_proposals")
    .select("id,enquiry_id,version,status,scope_digest,title,summary,currency,price_cents,third_party_cents,valid_until")
    .order("created_at",{ascending:false}).order("id",{ascending:false})
    .range(page*20,page*20+19);
  if(error) notFound();
  return <div className="container content">
    <div className="eyebrow">UDA Works · Lead-only workspace</div>
    <h1>Private proposal review</h1>
    <p>Versioned quotation drafts and issue status. This area is restricted to active project leads. Client agreement and financial commitments are not created here.</p>
    {proposals?.length?<ul>
      {proposals.map(p=><li key={p.id}>
        <h2>{String(p.title)} — version {Number(p.version)}</h2>
        <p>{String(p.summary)}</p>
        <p>Status: <strong>{String(p.status)}</strong></p>
        <p>Scope reference: <code>{String(p.scope_digest).slice(0,16)}…</code></p>
        <p>Proposed price (not an invoice): <strong>R{(Number(p.price_cents)/100).toFixed(2)}</strong></p>
        <p>Third-party costs: R{(Number(p.third_party_cents)/100).toFixed(2)} · Valid until: {String(p.valid_until)}</p>
      </li>)}
    </ul>:<p>No proposals available for review.</p>}
    <nav aria-label="Proposal pages">
      {page>0&&<Link href={`/works/staff/proposals?page=${page-1}`}>Previous page</Link>}
      <span> Page {page+1} </span>
      {(proposals?.length??0)===20&&page<100&&<Link href={`/works/staff/proposals?page=${page+1}`}>Next page</Link>}
    </nav>
    <ProposalWorksheet/>
    <p className="note">Creating, issuing, accepting, modifying or paying for proposals in the database is disabled until verified client identity, written acceptance and operations approval are implemented.</p>
  </div>;
}
