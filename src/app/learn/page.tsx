import type { Metadata } from "next";

import Link from "next/link";

export const metadata: Metadata = { title: "UDA Learn" };

export default function Learn() {
  return (
    <div className="container content learn">
      <div className="eyebrow">UDA Learn · Planned</div>
      <h1>Learn by building.</h1>
      <p>UDA Learn is designed around free, accessible technology education, practical projects and skills you can demonstrate.</p>
      <h2>Introductory pathways under consideration</h2>
      <p>Try a short exercise from any pathway. You can work through each one on paper or on your phone.</p>
      <p>In supported browsers, lessons you open online can be kept for offline reading. Download a text worksheet for more reliable offline practice.</p>
      <nav aria-label="Practice exercises" className="cards">
        <div className="card"><h3>Web Development</h3><p>Learn the foundations of building for the web.</p><a href="#web">Organise a web page</a><br /><Link href="/learn/web-development">Web Development lesson and project</Link></div>
        <div className="card"><h3>Python Programming</h3><p>Develop programming fundamentals and problem-solving habits.</p><a href="#python">Trace a Python loop</a><br /><Link href="/learn/python-programming">Python Programming lesson and project</Link></div>
        <div className="card"><h3>Data Analysis</h3><p>Explore how data can support understanding and decisions.</p><a href="#data">Compare project counts</a><br /><Link href="/learn/data-analysis">Data Analysis lesson and project</Link></div>
      </nav>

      <h2 id="web" tabIndex={-1}>Organise a web page</h2>
      <p>A coding club wants a page titled “Club day” with two sections, “Workshops” and “Getting there”. Sketch the three headings in reading order.</p>
      <ol>
        <li>Label each heading with an HTML heading tag. Which one identifies the whole page?</li>
        <li>Add a “Bus routes” subsection inside “Getting there”. Which heading level fits?</li>
      </ol>
      <details><summary>Check the heading structure</summary>
        <p>Use <code>h1</code> for “Club day”. Both main sections use <code>h2</code>. Inside “Getting there”, use <code>h3</code> for “Bus routes”. This gives readers who navigate by headings the same outline.</p>
      </details>
      <Link className="practice-next" href="/learn/web-development#project">Continue to the Web Development project</Link>

      <h2 id="python" tabIndex={-1}>Trace a Python loop</h2>
      <p>Read this program one line at a time. Write the value of <code>total</code> after each pass through the loop, then predict what the last line prints.</p>
      <pre><code>{`total = 0
for projects in [2, 5, 3]:
    total += projects
print(total)`}</code></pre>
      <details><summary>Check the running total</summary>
        <p>The total starts at 0. The loop adds 2, then 5, then 3, giving running totals of 2, 7 and 10. The final line sits outside the loop, so it prints 10 once.</p>
      </details>
      <Link className="practice-next" href="/learn/python-programming#project">Continue to the Python Programming project</Link>

      <h2 id="data" tabIndex={-1}>Try a five-minute data exercise</h2>
      <p>A fictional coding club counted how many projects its members finished over three weeks. In order, the counts were 2, 5 and 3.</p>
      <ol>
        <li>Work out how many projects the club finished altogether.</li>
        <li>Which week had the most projects? How many more did the club finish that week than in week one?</li>
      </ol>
      <details><summary>Check your reasoning</summary>
        <p>The club finished 10 projects altogether (2 + 5 + 3). Week two had the most, with 5 projects. Subtracting 2 from 5 gives a difference of 3 projects.</p>
      </details>
      <Link className="practice-next" href="/learn/data-analysis#project">Continue to the Data Analysis project</Link>
      <p className="note">These pathways are under consideration. Course enrollment, progress tracking and mentor support are not live yet.</p>
    </div>
  );
}
