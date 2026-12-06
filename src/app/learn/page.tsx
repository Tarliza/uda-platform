import type { Metadata } from "next";
import Link from "next/link";
import { beginnerGuides } from "./beginner-guides";
import { getCourse } from "./course-units";

export const metadata: Metadata = {
  title: "UDA Learn",
  description: "Start learning web development, Python programming or data analysis with free practical four-unit courses from Unified Digital Alliance.",
};

export default function Learn() {
  return (
    <div className="container content learn">
      <div className="eyebrow">UDA Learn · Free foundational courses</div>
      <h1>Learn by building.</h1>
      <p>Start from zero, even if you have never written code or studied data before. Every pathway includes four complete learning units with explanations, worked examples, questions and practical projects.</p>
      <h2>Choose your learning pathway</h2>
      <p>All three courses are free to read without an account. Learn on your phone or computer, follow the units in order, and download the available course materials for offline reading.</p>
      <nav aria-label="Learning pathways" className="cards">
        {beginnerGuides.map((guide) => {
          const course = getCourse(guide.slug);
          return (
            <article className="card" key={guide.slug}>
              <h3>{guide.title}</h3>
              <p><strong>Full course:</strong> {course?.name ?? guide.title}</p>
              <p>{guide.introduction}</p>
              <p><strong>Four units:</strong> first steps, then three practical follow-up units with a project in each.</p>
              <p><Link href={`/learn/${guide.slug}/course`}>Explore the full four-unit course</Link></p>
              <p><Link href={`/learn/${guide.slug}/guide`}>Start the full beginner lesson</Link></p>
            </article>
          );
        })}
      </nav>
      <section aria-labelledby="uda-member-progress-entry">
        <h2 id="uda-member-progress-entry">Already an authorized UDA testing member?</h2>
        <p><Link href="/member">Open your member workspace</Link> to manage personal learning progress. Account-based progress is restricted to approved adult test members; public sign-up and participation by minors are not enabled. All courses remain free without signing in.</p>
      </section>
      <p className="note">These are real, free educational courses. Account-based progress is undergoing controlled acceptance testing and is not generally available. Mentor assessment and verified certificates are not yet available; reading a lesson does not award competency. In short, verified accounts, cloud-saved progress, mentor assessment and certificates are not yet available to the public.</p>
    </div>
  );
}
