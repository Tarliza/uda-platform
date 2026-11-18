import type { Metadata } from "next";

export const metadata: Metadata = { title: "UDA Learn" };

export default function Learn() {
  return (
    <div className="container content">
      <div className="eyebrow">UDA Learn · Planned</div>
      <h1>Learn by building.</h1>
      <p>UDA Learn is designed around free, accessible technology education, practical projects and skills you can demonstrate.</p>
      <h2>Introductory pathways under consideration</h2>
      <div className="cards">
        <div className="card"><h3>Web Development</h3><p>Learn the foundations of building for the web.</p></div>
        <div className="card"><h3>Python Programming</h3><p>Develop programming fundamentals and problem-solving habits.</p></div>
        <div className="card"><h3>Data Analysis</h3><p>Explore how data can support understanding and decisions.</p></div>
      </div>
      <h2>Try a five-minute data exercise</h2>
      <p>A fictional coding club counted how many projects its members finished over three weeks. In order, the counts were 2, 5 and 3.</p>
      <ol>
        <li>Work out how many projects the club finished altogether.</li>
        <li>Which week had the most projects? How many more did the club finish that week than in week one?</li>
      </ol>
      <details>
        <summary>Check your reasoning</summary>
        <p>The club finished 10 projects altogether (2 + 5 + 3). Week two had the most, with 5 projects. Subtracting 2 from 5 gives a difference of 3 projects.</p>
      </details>
      <p className="note">These pathways are under consideration. Course enrollment, progress tracking and mentor support are not live yet.</p>
    </div>
  );
}
