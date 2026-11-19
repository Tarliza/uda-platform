import { pathways } from "../../pathways";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return pathways.map(({ slug }) => ({ pathway: slug }));
}

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[char] ?? char);

export async function GET(_request: Request, { params }: { params: Promise<{ pathway: string }> }) {
  const { pathway } = await params;
  const item = pathways.find(({ slug }) => slug === pathway);
  if (!item) return new Response(null, { status: 404 });

  const text = (value: string) => escapeHtml(value);
  const steps = item.steps.map((step) => "<li>" + text(step) + "</li>").join("\n");
  const html = [
    "<!doctype html>",
    '<html lang="en"><head><meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width,initial-scale=1">',
    "<title>UDA Learn — " + text(item.title) + " (offline)</title>",
    '<meta name="color-scheme" content="light">',
    "<style>body{font:1rem/1.65 system-ui,Arial,sans-serif;max-width:46rem;margin:auto;padding:1.2rem;color:#10253d;background:#fff}h1,h2,h3{line-height:1.25}a,summary{color:#173f8c}pre{background:#f1f5f9;padding:1rem;white-space:pre-wrap;overflow-wrap:anywhere;border-radius:.5rem}summary{cursor:pointer;min-height:44px;padding:.6rem 0}details{border:1px solid #dbe4ee;padding:.5rem 1rem;border-radius:.5rem}*{box-sizing:border-box}</style>",
    "</head><body><main>",
    "<p>Unified Digital Alliance · UDA Learn · Saved offline lesson</p>",
    "<h1>" + text(item.title) + "</h1>",
    "<h2>" + text(item.lesson) + "</h2>",
    "<p>" + text(item.explanation) + "</p>",
    "<pre><code>" + text(item.example) + "</code></pre>",
    "<p>" + text(item.walkthrough) + "</p>",
    "<h3>Try it yourself</h3><p>" + text(item.challenge) + "</p>",
    "<details><summary>Check your answer</summary><p>" + text(item.answer) + "</p></details>",
    "<h2>" + text(item.project) + "</h2><ol>" + steps + "</ol>",
    "<h3>Check your work</h3><p>" + text(item.evidence) + "</p>",
    "<p>This offline document stores no answers, progress or personal information. Keep your work on paper or in your own files.</p>",
    "</main></body></html>",
  ].join("\n");

  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Disposition": 'attachment; filename="uda-' + item.slug + '-offline.html"',
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
