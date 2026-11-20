import { courses, getCourse } from "../../../../course-units";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return courses.flatMap(({ pathway, units }) => units.map(({ slug }) => ({ pathway, unit: slug })));
}

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char] ?? char);
const txt = (s: string) => escapeHtml(s);
const paragraph = (s: string) => "<p>" + txt(s) + "</p>";
const list = (items: string[]) => "<ol>" + items.map(s => "<li>" + txt(s) + "</li>").join("") + "</ol>";

export async function GET(_request: Request, { params }: { params: Promise<{ pathway: string; unit: string }> }) {
  const { pathway, unit: slug } = await params;
  const course = getCourse(pathway);
  const unit = course?.units.find(({ slug: candidate }) => candidate === slug);
  if (!course || !unit) return new Response(null, { status: 404 });

  const concepts = unit.concepts.map((concept) => [
    "<section>",
    "<h2>" + txt(concept.title) + "</h2>",
    ...concept.explanation.map(paragraph),
    "<h3>Worked example</h3><pre><code>" + txt(concept.example) + "</code></pre>",
    paragraph(concept.walkthrough),
    "<h3>Pause and try</h3>",
    paragraph(concept.question),
    "<details><summary>Show a possible answer</summary>",
    paragraph(concept.answer),
    "</details></section>",
  ].join("\n")).join("\n");

  const html = [
    "<!doctype html>",
    '<html lang="en"><head><meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    "<title>" + txt(unit.title) + " | UDA Learn offline</title>",
    '<meta name="color-scheme" content="light">',
    "<style>*,*::before,*::after{box-sizing:border-box}body{max-width:48rem;margin:auto;padding:1rem;font:1rem/1.7 system-ui,Arial,sans-serif;color:#10253d;background:white}h1,h2,h3{line-height:1.3}h2{margin-top:2rem}pre{white-space:pre-wrap;overflow-wrap:anywhere;padding:1rem;background:#f1f5f9;border-radius:.5rem}summary{display:list-item;min-height:44px;cursor:pointer;padding:.7rem 0;color:#173f8c}details{border:1px solid #dbe4ee;border-radius:.5rem;padding:.4rem 1rem;margin:1rem 0}li{margin:.5rem 0}</style>",
    "</head><body><main>",
    "<p>Unified Digital Alliance · UDA Learn · Saved offline course unit</p>",
    "<h1>" + txt(unit.title) + "</h1>",
    "<h2>Your goal</h2>", paragraph(unit.outcome),
    "<h2>Before you start</h2>", paragraph(unit.preparation),
    concepts,
    "<h2>" + txt(unit.project.title) + "</h2>",
    paragraph("Apply what you learned. Work on paper, in an editor or in a spreadsheet, depending on the unit."),
    list(unit.project.steps),
    "<h3>Check your work</h3>", paragraph(unit.project.review),
    paragraph("This saved lesson does not track progress, contact a server, store answers or award competency."),
    "</main></body></html>",
  ].join("\n");

  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Disposition": 'attachment; filename="uda-' + pathway + "-" + slug + "-offline.html"',
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
