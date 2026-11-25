import type { Metadata } from "next";
import Link from "next/link";
import { beginnerGuides } from "./beginner-guides";
import { getCourse } from "./course-units";
import PathwayCard from "@/components/PathwayCard";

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
            <PathwayCard
              key={guide.slug}
              title={guide.title}
              introduction={guide.introduction}
              courseName={course?.name ?? guide.title}
              slug={guide.slug}
            />
          );
        })}
      </nav>
      <p className="note">These are real, free educational courses. Verified accounts, cloud-saved progress, mentor assessment and certificates are not yet available; reading a lesson does not award competency.</p>
    </div>
  );
}

