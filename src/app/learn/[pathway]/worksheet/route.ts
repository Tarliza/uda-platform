import { pathways } from "../../pathways";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return pathways.map(({ slug }) => ({ pathway: slug }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ pathway: string }> }) {
  const { pathway } = await params;
  const item = pathways.find(({ slug }) => slug === pathway);
  if (!item) return new Response(null, { status: 404 });

  const worksheet = [
    "UDA Learn | " + item.title,
    item.lesson, item.explanation, item.example, item.walkthrough,
    "Try it yourself\n" + item.challenge,
    item.project + "\n" + item.steps.map((step, i) => (i + 1) + ". " + step).join("\n"),
    "Check your work\n" + item.evidence,
    "Practice answer\n" + item.answer,
  ].join("\n\n") + "\n";

  return new Response(worksheet, { headers: {
    "Content-Type": "text/plain; charset=utf-8",
    "Content-Disposition": 'attachment; filename="uda-' + item.slug + '.txt"',
    "X-Content-Type-Options": "nosniff",
  } });
}
