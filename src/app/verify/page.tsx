import type { Metadata } from "next";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { CERTIFICATE_CODE, PATHWAY_TITLES } from "@/lib/uda-rpc";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const metadata: Metadata = {
  title: "Verify a UDA certificate",
  description: "Check whether a UDA certificate code is valid.",
  robots: { index: false, follow: false },
};

const STATUS: Record<string, { label: string; detail: string }> = {
  active: { label: "Valid", detail: "This certificate was issued by UDA and is currently valid." },
  disputed: { label: "Under review", detail: "UDA is reviewing this certificate. Treat it as unconfirmed until the review ends." },
  revoked: { label: "Revoked", detail: "This certificate has been revoked and is no longer valid." },
};

export default async function VerifyPage({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const { code: raw } = await searchParams;
  const code = (raw ?? "").trim();
  const wellFormed = CERTIFICATE_CODE.test(code);
  let result: { status: string; pathway_key: string; issued_on: string } | null = null;
  let unavailable = false;

  if (wellFormed) {
    try {
      const supabase = await createSupabaseServerClient();
      const { data, error } = await supabase.rpc("verify_uda_certificate", { p_code: code });
      if (error) unavailable = true;
      else result = ((data ?? []) as { status: string; pathway_key: string; issued_on: string }[])[0] ?? null;
    } catch {
      unavailable = true;
    }
  }

  const info = result ? STATUS[result.status] : undefined;
  return (
    <section className="container" style={{ paddingBlock: "4rem", maxWidth: 720 }}>
      <h1>Verify a UDA certificate</h1>
      <p>Enter the certificate code printed on the certificate (it looks like UDA-C-0123456789ABCDEF). This check shows only the certificate status, pathway and issue date. It never shows personal information.</p>
      <form method="get" style={{ display: "grid", gap: ".8rem", maxWidth: 440 }}>
        <label htmlFor="uda-code">Certificate code</label>
        <input id="uda-code" name="code" defaultValue={code} maxLength={22} autoComplete="off" spellCheck={false}
          style={{ padding: ".8rem", border: "1px solid #94a3b8", borderRadius: 6 }} />
        <button type="submit" style={{ padding: ".85rem", background: "#10253D", color: "white", borderRadius: 6 }}>Check certificate</button>
      </form>
      {raw !== undefined && !wellFormed ? <p role="alert">That does not look like a UDA certificate code. Codes use capital letters and digits exactly as printed.</p> : null}
      {unavailable ? <p role="status">Verification is temporarily unavailable. Please try again later.</p> : null}
      {wellFormed && !unavailable ? (
        info && result ? (
          <div role="status" style={{ marginTop: "1.5rem" }}>
            <h2>{info.label}</h2>
            <p>{info.detail}</p>
            <dl>
              <dt>Pathway</dt><dd>{PATHWAY_TITLES[result.pathway_key] ?? result.pathway_key}</dd>
              <dt>Issued on</dt><dd>{result.issued_on}</dd>
            </dl>
          </div>
        ) : (
          <p role="status" style={{ marginTop: "1.5rem" }}>No certificate was found for that code, or verification is not currently available.</p>
        )
      ) : null}
      <p style={{ marginTop: "2rem" }}>UDA certificates record competency shown in assessed project work. They are not accredited qualifications.</p>
    </section>
  );
}
