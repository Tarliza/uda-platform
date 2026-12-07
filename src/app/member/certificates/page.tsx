import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { hasVerifiedAdultEligibility } from "@/lib/learning-eligibility";
import { PATHWAY_TITLES } from "@/lib/uda-rpc";
import { raiseOwnCertificateDispute } from "./actions";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const metadata: Metadata = { title: "My certificates", robots: { index: false, follow: false } };

const LABEL: Record<string, string> = { active: "Valid", disputed: "Under review", revoked: "Revoked" };

export default async function MyCertificates({ searchParams }: { searchParams: Promise<{ notice?: string; error?: string }> }) {
  const { notice, error } = await searchParams;
  let supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>;
  try {
    supabase = await createSupabaseServerClient();
  } catch {
    redirect("/sign-in");
  }
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user || user.is_anonymous) redirect("/sign-in");
  if (!await hasVerifiedAdultEligibility(supabase)) redirect("/member");

  // Row level security returns only this adult learner's own certificates.
  const { data, error: listError } = await supabase
    .from("uda_certificates")
    .select("id,certificate_code,pathway_key,status,issued_at")
    .order("issued_at", { ascending: false });

  return (
    <section className="container" style={{ paddingBlock: "3rem", maxWidth: 720 }}>
      <h1>My certificates</h1>
      <p>A UDA certificate is awarded only after your project work is assessed against the published rubric and independently verified. Completing lessons alone does not earn one. UDA certificates are not accredited qualifications.</p>
      {notice ? <p role="status"><strong>{notice}</strong></p> : null}
      {error ? <p role="alert"><strong>{error}</strong></p> : null}
      {listError ? <p role="alert">Certificates could not be loaded. Please try again later.</p> : null}
      {!listError && (data ?? []).length === 0 ? <p role="status">You have no certificates yet.</p> : null}
      {(data ?? []).map((c) => (
        <article key={c.id} style={{ border: "1px solid #94a3b8", borderRadius: 8, padding: "1rem", marginBlock: "1rem" }}>
          <h2>{PATHWAY_TITLES[c.pathway_key] ?? c.pathway_key}</h2>
          <p>Status: <strong>{LABEL[c.status] ?? c.status}</strong> · Issued {new Date(c.issued_at).toISOString().slice(0, 10)}</p>
          <p>Code: <code>{c.certificate_code}</code></p>
          {c.status === "active" ? <p><a href={`/member/certificates/${c.certificate_code}/pdf`}>Download certificate (PDF)</a></p> : <p>A download is available only while a certificate is valid.</p>}
          {c.status !== "revoked" ? (
            <details><summary>Report a problem with this certificate</summary>
              <form action={raiseOwnCertificateDispute} style={{ display: "grid", gap: ".6rem", maxWidth: 480 }}>
                <input type="hidden" name="certificate" value={c.id} />
                <label htmlFor={`reason-${c.id}`}>What is wrong? (20 to 2000 characters)</label>
                <textarea id={`reason-${c.id}`} name="reason" required rows={3} style={{ padding: ".6rem", border: "1px solid #94a3b8", borderRadius: 6 }} />
                <button type="submit" style={{ padding: ".7rem", background: "#10253D", color: "white", borderRadius: 6 }}>Send report</button>
              </form>
            </details>
          ) : null}
        </article>
      ))}
      <p><Link href="/member">Back to your workspace</Link></p>
    </section>
  );
}
