import Link from "next/link";
import DeviceCourseCheckpoints from "../../device-course-checkpoints";
import { notFound } from "next/navigation";
import { getCourse, courses } from "../../course-units";

type Props = { params: Promise<{ pathway: string }> };
export const dynamicParams = false;

export function generateStaticParams() {
  return courses.map(({ pathway }) => ({ pathway }));
}

export async function generateMetadata({ params }: Props) {
  const { pathway } = await params;
  const course = getCourse(pathway);
  return { title: course ? course.name + " course | UDA Learn" : "UDA Learn" };
}

export default async function CourseOverview({ params }: Props) {
  const { pathway } = await params;
  const course = getCourse(pathway);
  if (!course) notFound();

  return (
    <article className="container content learn">
      <Link href="/learn">All UDA Learn pathways</Link>
      <p className="eyebrow">UDA Learn · Foundation course</p>
      <h1>{course.name}</h1>
      <p>{course.introduction}</p>
      <p>Start at Unit 1. Every unit is free and can be completed at your own pace without registering. Units 2–4 build on what you practise first.</p>
      <ol>
        <li>
          <h2>Unit 1 — Start from zero</h2>
          <p>A detailed beginner lesson with examples, practice questions, and a small first project.</p>
          <Link className="practice-next" href={`/learn/${pathway}/guide`}>Open Unit 1</Link>
        </li>
        {course.units.map((unit) => (
          <li key={unit.slug}>
            <h2>{unit.title}</h2>
            <p>{unit.outcome}</p>
            <Link className="practice-next" href={`/learn/${pathway}/course/${unit.slug}`}>Open this unit</Link>
          </li>
        ))}
      </ol>
      <p><a className="practice-next" href={`/learn/${pathway}/course/offline`} download>Download the entire four-unit course (.html) for offline reading</a></p>
      <p>One self-contained file with all lessons, worked examples, practice answers and projects. Open it on your phone or computer without a connection.</p>
      <DeviceCourseCheckpoints pathway={pathway} unitSlugs={course.units.map(unit => unit.slug)} />
      <section aria-labelledby="uda-cloud-progress-heading">
        <h2 id="uda-cloud-progress-heading">Account-based learning progress</h2>
        <p>Existing authorized adult UDA testing members can <Link href="/member">open their member workspace</Link> to save their own course progress with their account. This is separate from the optional device-only checklist above. Public registration and general learner accounts are not open yet.</p>
      </section>
      <p className="note">This is public introductory course content. Enrollment, saving progress, mentor assessment and certificates are not available yet. Completing a unit does not automatically prove competency.</p>
    </article>
  );
}
