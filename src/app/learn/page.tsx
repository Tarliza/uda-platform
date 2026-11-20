import type { Metadata } from "next";
import Link from "next/link";
import { beginnerGuides } from "./beginner-guides";

export const metadata: Metadata = { title: "UDA Learn" };

export default function Learn() {
  return (
    <div className="container content learn">
      <div className="eyebrow">UDA Learn · Beginner lessons</div>
      <h1>Learn by building.</h1>
      <p>Start from zero, even if you have never written code or studied data before. Choose one pathway and follow the lesson in order: simple explanations, worked examples, practice questions and a final project.</p>
      <h2>Choose your first learning pathway</h2>
      <p>These free introductory lessons do not require an account. You can work through them at your own pace using a phone or computer.</p>
      <nav aria-label="Learning pathways" className="cards">
        {beginnerGuides.map((guide) => (
          <article className="card" key={guide.slug}>
            <h3>{guide.title}</h3>
            <p>{guide.introduction}</p>
            <Link href={`/learn/${guide.slug}/guide`}>Start the full beginner lesson</Link>
          </article>
        ))}
      </nav>
      <p className="note">UDA Learn is in development. Registration, tracked progress, mentorship and certificates are not available yet.</p>
    </div>
  );
}
