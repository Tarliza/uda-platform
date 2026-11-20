import Link from "next/link";
import DeviceCourseCheckpoints from "../../../device-course-checkpoints";
import { notFound } from "next/navigation";
import { courses, getCourse } from "../../../course-units";

type Props = { params: Promise<{ pathway: string; unit: string }> };
export const dynamicParams = false;

export function generateStaticParams() {
  return courses.flatMap(({ pathway, units }) => units.map(({ slug }) => ({ pathway, unit: slug })));
}

export async function generateMetadata({ params }: Props) {
  const { pathway, unit } = await params;
  const lesson = getCourse(pathway)?.units.find(({ slug }) => slug === unit);
  return { title: lesson ? lesson.title + " | UDA Learn" : "UDA Learn" };
}

export default async function CourseUnit({ params }: Props) {
  const { pathway, unit: slug } = await params;
  const course = getCourse(pathway);
  const index = course?.units.findIndex((u) => u.slug === slug) ?? -1;
  if (!course || index < 0) notFound();
  const unit = course.units[index];
  const next = course.units[index + 1];

  return (
    <article className="container content learn">
      <Link href={`/learn/${pathway}/course`}>Course overview</Link>
      <p className="eyebrow">{course.name} · Beginner foundations</p>
      <h1>{unit.title}</h1>
      <h2>Your goal</h2>
      <p>{unit.outcome}</p>
      <h2>Before you start</h2>
      <p>{unit.preparation}</p>
      <nav aria-label="Unit contents">
        <h2>In this unit</h2>
        <ol>{unit.concepts.map((concept, i) => (
          <li key={concept.title}><a href={`#concept-${i + 1}`}>{concept.title}</a></li>
        ))}</ol>
      </nav>
      {unit.concepts.map((concept, i) => (
        <section key={concept.title} aria-labelledby={`concept-${i + 1}`}>
          <h2 id={`concept-${i + 1}`} tabIndex={-1}>{concept.title}</h2>
          {concept.explanation.map((p) => <p key={p}>{p}</p>)}
          <h3>Worked example</h3>
          <pre><code>{concept.example}</code></pre>
          <p>{concept.walkthrough}</p>
          <h3>Pause and try</h3>
          <p>{concept.question}</p>
          <details>
            <summary>Show a possible answer</summary>
            <p>{concept.answer}</p>
          </details>
        </section>
      ))}
      <section aria-labelledby="unit-project">
        <h2 id="unit-project">{unit.project.title}</h2>
        <p>Apply what you have learned. Work in a text editor, on paper or in a spreadsheet, depending on the unit.</p>
        <ol>{unit.project.steps.map(step => <li key={step}>{step}</li>)}</ol>
        <h3>Check your work</h3>
        <p>{unit.project.review}</p>
      </section>
      <p><a className="practice-next" href={`/learn/${pathway}/course/${slug}/offline`} download>Download this complete unit (.html) for offline reading</a></p>
      <DeviceCourseCheckpoints pathway={pathway} unitSlugs={course.units.map(unit => unit.slug)} currentUnit={slug} />
      <p className="note">This public course has no account tracking or automatic skill awards. Keep a copy of your project to show later as evidence.</p>
      {next ? <Link className="practice-next" href={`/learn/${pathway}/course/${next.slug}`}>Next unit: {next.title}</Link> :
        <Link className="practice-next" href={`/learn/${pathway}/course`}>Review the course units</Link>}
    </article>
  );
}
