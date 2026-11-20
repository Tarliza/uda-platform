import { beginnerGuides } from "../../../beginner-guides";
import { courses, getCourse } from "../../../course-units";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return courses.map(({ pathway }) => ({ pathway }));
}

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (char) =>
  ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" })[char] ?? char);
const text = (s: string) => escapeHtml(s);
const p = (s: string) => "<p>" + text(s) + "</p>";
const ordered = (items: string[]) => "<ol>" + items.map(s => "<li>" + text(s) + "</li>").join("") + "</ol>";
const bullet = (items: string[]) => "<ul>" + items.map(s => "<li>" + text(s) + "</li>").join("") + "</ul>";
const details = (summary: string, value: string) =>
  "<details><summary>" + text(summary) + "</summary>" + p(value) + "</details>";

export async function GET(_request: Request, {params}: {params: Promise<{pathway:string}>}) {
  const {pathway} = await params;
  const course = getCourse(pathway);
  const guide = beginnerGuides.find(item => item.slug === pathway);
  if (!course || !guide) return new Response(null, {status:404});

  const firstUnit = [
    '<section id="unit-1" aria-labelledby="heading-unit-1">',
    '<h2 id="heading-unit-1">Unit 1 — ' + text(guide.title) + '</h2>',
    p(guide.introduction), '<h3>Learning goals</h3>', bullet(guide.goals),
    '<h3>Before you begin</h3>', p(guide.preparation),
    ...guide.sections.flatMap(section => [
      "<section>", "<h3>" + text(section.heading) + "</h3>",
      ...section.paragraphs.map(p),
      ...(section.example ? ["<h4>Worked example</h4><pre><code>" + text(section.example) + "</code></pre>"] : []),
      ...(section.exampleExplanation ? [p(section.exampleExplanation)] : []),
      ...(section.commonMistake ? ["<h4>Common mistake</h4>",p(section.commonMistake)] : []),
      ...(section.tryIt ? ["<h4>Pause and try</h4>",p(section.tryIt)] : []),
      ...(section.answer ? [details("Show a possible answer",section.answer)] : []),
      "</section>",
    ]),
    "<h3>Check your understanding</h3>",
    ...guide.practice.map((item,i) =>
      "<h4>Question " + (i+1) + "</h4>" + p(item.question) +
      details("Show answer to question " + (i+1),item.answer)),
    "<h3>" + text(guide.project.title) + "</h3>",
    ordered(guide.project.steps),
    "<h4>How to check your project</h4>",p(guide.project.check),
    "</section>",
  ].join("\n");

  const laterUnits = course.units.map((unit,i)=>[
    '<section id="unit-' + (i+2) + '" aria-labelledby="heading-unit-' + (i+2) + '">',
    '<h2 id="heading-unit-' + (i+2) + '">' + text(unit.title) + '</h2>',
    '<h3>Your goal</h3>',p(unit.outcome),
    '<h3>Before you start</h3>',p(unit.preparation),
    ...unit.concepts.flatMap(concept => [
      "<section><h3>" + text(concept.title) + "</h3>",
      ...concept.explanation.map(p),
      "<h4>Worked example</h4><pre><code>" + text(concept.example) + "</code></pre>",
      p(concept.walkthrough),"<h4>Pause and try</h4>",p(concept.question),
      details("Show a possible answer",concept.answer),"</section>",
    ]),
    "<h3>" + text(unit.project.title) + "</h3>",
    ordered(unit.project.steps),"<h4>How to check your project</h4>",p(unit.project.review),
    "</section>",
  ].join("\n")).join("\n");

  const html = [
    "<!doctype html>",
    '<html lang="en"><head><meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    "<title>" + text(course.name) + " | UDA Learn offline</title>",
    '<meta name="color-scheme" content="light">',
    '<style>*,*::before,*::after{box-sizing:border-box}html{scroll-behavior:smooth}body{max-width:48rem;margin:auto;padding:1rem;font:1rem/1.7 system-ui,Arial,sans-serif;color:#10253d;background:#fff}h1,h2,h3,h4{line-height:1.35;overflow-wrap:anywhere}h2{margin-top:2rem;border-top:2px solid #cbd5e1;padding-top:1.5rem}section{margin:1.5rem 0}pre{white-space:pre-wrap;overflow-wrap:anywhere;padding:1rem;background:#f1f5f9;border-radius:.5rem}a{color:#1844a5}a:focus-visible,summary:focus-visible{outline:3px solid #1844a5;outline-offset:3px}summary{display:list-item;min-height:44px;cursor:pointer;padding:.7rem 0}details{border:1px solid #cbd5e1;border-radius:.5rem;padding:.3rem 1rem;margin:1rem 0}li{margin:.5rem 0}@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}}</style>',
    "</head><body><main>",
    "<p>Unified Digital Alliance · UDA Learn · Complete saved course</p>",
    "<h1>" + text(course.name) + "</h1>",p(course.introduction),
    p("This file contains the entire four-unit course and works without a network connection. It does not track your answers or certify skills."),
    '<nav aria-label="Course contents"><h2>Course contents</h2><ol>',
    '<li><a href="#unit-1">Unit 1 — ' + text(guide.title) + "</a></li>",
    ...course.units.map((unit,i)=>'<li><a href="#unit-' + (i+2) + '">' + text(unit.title) + "</a></li>"),
    "</ol></nav>",
    firstUnit,laterUnits,
    "<p>End of course. Keep your project files as evidence of your own work; no competency is awarded automatically.</p>",
    "</main></body></html>",
  ].join("\n");
  return new Response(html,{
    headers:{
      "Content-Type":"text/html; charset=utf-8",
      "Content-Disposition":`attachment; filename="uda-${pathway}-complete-course.html"`,
      "Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; object-src 'none'",
      "X-Content-Type-Options":"nosniff",
      "Cache-Control":"public, max-age=3600",
    },
  });
}
