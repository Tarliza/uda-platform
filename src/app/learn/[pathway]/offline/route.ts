import { beginnerGuides } from "../../beginner-guides";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return beginnerGuides.map(({ slug }) => ({ pathway: slug }));
}

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char] ?? char);

const renderText = (value: string) => escapeHtml(value);
const renderParagraphs = (items: string[]) => items.map((p) => "<p>" + renderText(p) + "</p>").join("\n");
const renderList = (items: string[], tag: "ul" | "ol") =>
  "<" + tag + ">" + items.map((item) => "<li>" + renderText(item) + "</li>").join("\n") + "</" + tag + ">";

export async function GET(_request: Request, { params }: { params: Promise<{ pathway: string }> }) {
  const { pathway } = await params;
  const guide = beginnerGuides.find(({ slug }) => slug === pathway);
  if (!guide) return new Response(null, { status: 404 });

  const sections = guide.sections.map((section) => [
    "<section><h2>" + renderText(section.heading) + "</h2>",
    renderParagraphs(section.paragraphs),
    section.example ? "<h3>Worked example</h3><pre><code>" + renderText(section.example) + "</code></pre>" : "",
    section.exampleExplanation ? "<p>" + renderText(section.exampleExplanation) + "</p>" : "",
    section.commonMistake ? "<p><strong>Common mistake:</strong> " + renderText(section.commonMistake) + "</p>" : "",
    section.tryIt ? "<h3>Pause and try</h3><p>" + renderText(section.tryIt) + "</p>" : "",
    section.answer ? "<details><summary>Show a possible answer</summary><p>" + renderText(section.answer) + "</p></details>" : "",
    "</section>",
  ].join("\n")).join("\n");

  const questions = guide.practice.map(({ question, answer }, index) =>
    "<section><h3>Question " + (index + 1) + "</h3><p>" + renderText(question) +
    "</p><details><summary>Show answer to question " + (index + 1) +
    "</summary><p>" + renderText(answer) + "</p></details></section>"
  ).join("\n");

  const html = [
    "<!doctype html>",
    '<html lang="en"><head><meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    "<title>UDA Learn — " + renderText(guide.title) + " (offline)</title>",
    '<meta name="color-scheme" content="light">',
    '<style>body{font:1rem/1.7 system-ui,Arial,sans-serif;max-width:48rem;margin:auto;padding:1rem;color:#10253d;background:#fff}h1,h2,h3{line-height:1.25}h2{margin-top:2rem}pre{background:#f1f5f9;padding:1rem;white-space:pre-wrap;overflow-wrap:anywhere;border-radius:.5rem}summary{cursor:pointer;min-height:44px;padding:.7rem 0;color:#173f8c}details{border:1px solid #dbe4ee;padding:.5rem 1rem;border-radius:.5rem;margin:.75rem 0}li{margin:.4rem 0}*{box-sizing:border-box}</style>',
    "</head><body><main>",
    "<p>Unified Digital Alliance · UDA Learn · Saved offline beginner lesson</p>",
    "<h1>" + renderText(guide.title) + "</h1>",
    "<p>" + renderText(guide.introduction) + "</p>",
    "<h2>What you will learn</h2>", renderList(guide.goals, "ul"),
    "<h2>Before you start</h2><p>" + renderText(guide.preparation) + "</p>",
    sections,
    "<h2>Check your understanding</h2><p>Try each question before opening the answer.</p>",
    questions,
    "<h2>" + renderText(guide.project.title) + "</h2>",
    "<p>Try the project yourself. You can work on paper or save your work in a file.</p>",
    renderList(guide.project.steps, "ol"),
    "<h3>How to check your project</h3><p>" + renderText(guide.project.check) + "</p>",
    "<p>This offline document stores no answers, progress or personal information. Keep your work on paper or in your own files.</p>",
    "</main></body></html>",
  ].join("\n");

  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Disposition": 'attachment; filename="uda-' + guide.slug + '-offline.html"',
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
