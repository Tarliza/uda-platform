import { beginnerGuides } from "../../beginner-guides";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return beginnerGuides.map(({ slug }) => ({ pathway: slug }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ pathway: string }> }) {
  const { pathway } = await params;
  const guide = beginnerGuides.find(({ slug }) => slug === pathway);
  if (!guide) return new Response(null, { status: 404 });

  const parts = [
    "UDA Learn | " + guide.title,
    guide.introduction,
    "What you will learn\n" + guide.goals.map((goal, index) => `${index + 1}. ${goal}`).join("\n"),
    "Before you start\n" + guide.preparation,
    ...guide.sections.map((section) => [
      section.heading,
      ...section.paragraphs,
      section.example ? "Worked example\n" + section.example : "",
      section.exampleExplanation ?? "",
      section.commonMistake ? "Common mistake\n" + section.commonMistake : "",
      section.tryIt ? "Pause and try\n" + section.tryIt : "",
      section.answer ? "Possible answer\n" + section.answer : "",
    ].filter(Boolean).join("\n\n")),
    "Check your understanding\n" + guide.practice.map(({ question, answer }, index) => `${index + 1}. ${question}\nAnswer: ${answer}`).join("\n\n"),
    guide.project.title + "\n" + guide.project.steps.map((step, index) => `${index + 1}. ${step}`).join("\n"),
    "How to check your project\n" + guide.project.check,
  ];
  const worksheet = parts.join("\n\n") + "\n";

  return new Response(worksheet, { headers: {
    "Content-Type": "text/plain; charset=utf-8",
    "Content-Disposition": 'attachment; filename="uda-' + guide.slug + '.txt"',
    "X-Content-Type-Options": "nosniff",
  } });
}
