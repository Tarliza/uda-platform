import { PDFDocument, StandardFonts, rgb, type PDFFont } from "pdf-lib";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { hasVerifiedAdultEligibility } from "@/lib/learning-eligibility";
import { CERTIFICATE_CODE, PATHWAY_TITLES, type OwnCertificate } from "@/lib/uda-rpc";
import { siteUrl } from "@/lib/site";

export const dynamic = "force-dynamic";

/** Replace any character the standard PDF font cannot encode, so odd names never crash the download. */
function encodable(font: PDFFont, input: string): string {
  return Array.from(input).map((ch) => {
    try { font.encodeText(ch); return ch; } catch { return "?"; }
  }).join("");
}

export async function GET(_request: Request, context: { params: Promise<{ code: string }> }) {
  const { code } = await context.params;
  const deny = (status: number, message: string) =>
    new Response(message, { status, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
  if (!CERTIFICATE_CODE.test(code)) return deny(404, "Not found");

  let supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>;
  try {
    supabase = await createSupabaseServerClient();
  } catch {
    return deny(503, "Temporarily unavailable");
  }
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || user.is_anonymous) return deny(401, "Sign in required");
  if (!await hasVerifiedAdultEligibility(supabase)) return deny(404, "Not found");

  // Returns a row only for the signed-in, active, adult holder of this exact certificate.
  const { data, error } = await supabase.rpc("get_own_uda_certificate", { p_code: code });
  const cert = (data as OwnCertificate[] | null)?.[0];
  if (error || !cert) return deny(404, "Not found");
  if (cert.status !== "active") return deny(409, "A download is available only while a certificate is valid.");

  const pdf = await PDFDocument.create();
  pdf.setTitle(`UDA certificate ${cert.certificate_code}`);
  pdf.setAuthor("Unified Digital Alliance");
  pdf.setCreationDate(new Date(cert.issued_at));
  const page = pdf.addPage([842, 595]); // A4 landscape
  const serif = await pdf.embedFont(StandardFonts.TimesRoman);
  const bold = await pdf.embedFont(StandardFonts.TimesRomanBold);
  const sans = await pdf.embedFont(StandardFonts.Helvetica);
  const ink = rgb(0.063, 0.145, 0.239);
  const center = (text: string, y: number, size: number, font: PDFFont) => {
    const safe = encodable(font, text);
    page.drawText(safe, { x: (842 - font.widthOfTextAtSize(safe, size)) / 2, y, size, font, color: ink });
  };

  page.drawRectangle({ x: 24, y: 24, width: 794, height: 547, borderColor: ink, borderWidth: 3 });
  center("UNIFIED DIGITAL ALLIANCE", 500, 14, sans);
  center("Certificate of Verified Project Competency", 455, 30, bold);
  center("This certifies that", 405, 15, serif);
  center(cert.holder_name ?? cert.username, 360, 34, bold);
  center("has demonstrated competency in", 320, 15, serif);
  center(PATHWAY_TITLES[cert.pathway_key] ?? cert.pathway_key, 280, 26, bold);
  center("through project work assessed against the UDA rubric and independently verified.", 245, 13, serif);
  center(`Issued ${new Date(cert.issued_at).toISOString().slice(0, 10)}   |   Certificate code ${cert.certificate_code}`, 190, 12, sans);
  center(`Verify this certificate at ${siteUrl()}/verify`, 168, 11, sans);
  center("A UDA certificate records competency shown in assessed project work. It is not an accredited qualification.", 70, 10, sans);

  const bytes = await pdf.save();
  return new Response(new Uint8Array(bytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="UDA-certificate-${cert.certificate_code}.pdf"`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
