import Link from "next/link";
import { notFound } from "next/navigation";
import { beginnerGuides } from "../../beginner-guides";
import next from "next/dist/server/next";

type Props = { params: Promise<{ pathway: string }> };
export const dynamicParams = false;

export function generateStaticParams() {
  return beginnerGuides.map(({ slug }) => ({ pathway: slug }));
}

export async function generateMetadata({ params }: Props) {
  const { pathway } = await params;
  const guide = beginnerGuides.find((item) => item.slug === pathway);
  if (!guide) return {};
  return { title: guide.title + " | UDA Learn" };
}

export default async function BeginnerGuidePage({ params }: Props) {
  const { pathway } = await params;
  const guide = beginnerGuides.find((item) => item.slug === pathway);
  if (!guide) notFound();

  return (
    <article className="container content learn">
      <Link href="/learn">All UDA Learn pathways</Link>
      <p className="eyebrow">UDA Learn · Start from zero</p>
      <h1>{guide.title}</h1>
      <p>{guide.introduction}</p>
      <h2>What you will learn</h2>
      <ul>{guide.goals.map((goal) => <li key={goal}>{goal}</li>)}</ul>
      <h2>Before you start</h2>
      <p>{guide.preparation}</p>
      <nav aria-label="Lesson contents">
        <h2>Lesson contents</h2>
        <ol>{guide.sections.map((section, index) => (
          <li key={section.heading}><a href={`#section-${index + 1}`}>{section.heading}</a></li>
        ))}</ol>
      </nav>
      {guide.sections.map((section, index) => (
        <section key={section.heading} aria-labelledby={`section-${index + 1}`}>
          <h2 id={`section-${index + 1}`} tabIndex={-1}>{section.heading}</h2>
          {section.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
          {section.example && <><h3>Worked example</h3><pre><code>{section.example}</code></pre></>}
          {section.exampleExplanation && <p>{section.exampleExplanation}</p>}
          {section.commonMistake && <p className="note"><strong>Common mistake:</strong> {section.commonMistake}</p>}
          {section.tryIt && <><h3>Pause and try</h3><p>{section.tryIt}</p></>}
          {section.answer && <details><summary>Show a possible answer</summary><p>{section.answer}</p></details>}
        </section>
      ))}
      <section aria-labelledby="practice-heading">
        <h2 id="practice-heading">Check your understanding</h2>
        <p>Try each question before you open the answer. Getting something wrong is part of learning: go back to the worked example and try again.</p>
        {guide.practice.map(({ question, answer }, index) => (
          <div key={question}>
            <h3>Question {index + 1}</h3>
            <p>{question}</p>
            <details><summary>Show answer to question {index + 1}</summary><p>{answer}</p></details>
          </div>
        ))}
      </section>
      <section aria-labelledby="project-heading">
        <h2 id="project-heading">{guide.project.title}</h2>
        <p>Try the project yourself. You can work on paper or save your work in a file.</p>
        <ol>{guide.project.steps.map((step) => <li key={step}>{step}</li>)}</ol>
        <h3>How to check your project</h3>
        <p>{guide.project.check}</p>
      </section>
      <p className="note">These lessons are free practice material. They do not create an account, store answers, track progress or award a certificate.</p>
      <a className="practice-next" href={`/learn/${guide.slug}/worksheet`} download>Download this complete lesson (.txt) for offline reading</a>
      <p><Link className="practice-next" href={`/learn/${guide.slug}/course`}>View the full four-unit beginner course</Link></p>
    
    </article>
  );
}
