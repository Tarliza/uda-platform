import Link from "next/link";
import { notFound } from "next/navigation";
import { pathways } from "../pathways";

type Props = { params: Promise<{ pathway: string }> };
export const dynamicParams = false;

export function generateStaticParams() {
  return pathways.map(({ slug }) => ({ pathway: slug }));
}

async function getPathway(params: Props["params"]) {
  const { pathway } = await params;
  return pathways.find(item => item.slug === pathway) ?? notFound();
}

export async function generateMetadata({ params }: Props) {
  const { title } = await getPathway(params);
  return { title: title + " practice" };
}

export default async function PathwayPage({ params }: Props) {
  const item = await getPathway(params);
  return (
    <article className="container content learn">
      <Link href="/learn">All Learn pathways</Link>
      <h1>{item.title}</h1>
      <p><a className="practice-next" href={"/learn/" + item.slug + "/worksheet"} download>Download the {item.title} worksheet (.txt)</a><br />
      <a className="practice-next" href={"/learn/" + item.slug + "/offline"} download>Download the complete {item.title} offline lesson (.html)</a><br />
      Save either file and open it from your phone&apos;s files when offline. No account needed.</p>
      <nav aria-label="Pathway steps">
        <ol>
          <li><a href="#lesson">{item.lesson}</a></li>
          <li><Link href={"/learn#" + item.exercise}>Try the practice exercise</Link></li>
          <li><a href="#project">{item.project}</a></li>
        </ol>
      </nav>
      <h2 id="lesson" tabIndex={-1}>{item.lesson}</h2>
      <p>{item.explanation}</p>
      <pre><code>{item.example}</code></pre>
      <p>{item.walkthrough}</p>
      <h3>Try it yourself</h3>
      <p>{item.challenge}</p>
      <details><summary>Check your answer</summary><p>{item.answer}</p></details>
      <h2 id="project" tabIndex={-1}>{item.project}</h2>
      <ol>{item.steps.map(step => <li key={step}>{step}</li>)}</ol>
      <h3>Check your work</h3>
      <p>{item.evidence}</p>
      <Link className="practice-next" href="/learn">Explore another pathway</Link>
    </article>
  );
}
