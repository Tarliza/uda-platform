import Link from "next/link";

export default function Home() {
  return (
    <>
      <section className="hero">
        <div className="container">
          <div className="eyebrow">Unified Digital Alliance · In development</div>
          <h1>Uniting Talent.<br />Building Futures.</h1>
          <p>An inclusive technology education and community initiative where people can learn digital skills, collaborate on practical projects and grow toward meaningful opportunities.</p>
          <Link className="button" href="/learn">Start learning for free</Link>
          <p><Link href="/about" style={{color:"#fff",textDecoration:"underline"}}>Discover the UDA mission</Link></p>
        </div>
      </section>
      <section className="section">
        <div className="container">
          <h2>One alliance. Three connected areas.</h2>
          <div className="cards">
            <article className="card">
              <h3>UDA Learn</h3>
              <p>Free beginner courses in web development, Python and data analysis. Each course has four practical units with projects and downloadable materials.</p>
              <Link href="/learn">Explore free courses</Link>
            </article>
            <article className="card">
              <h3>UDA Connect</h3>
              <p>Our planned collaboration network for learners, mentors and independent coding communities. Explore the participation and safeguarding principles.</p>
              <Link href="/connect">Explore community principles</Link>
            </article>
            <article className="card">
              <h3>UDA Works</h3>
              <p>Planned professionally managed digital services. Prepare a downloadable project brief without submitting private information.</p>
              <Link href="/works">Prepare a project brief</Link>
            </article>
          </div>
        </div>
      </section>
      <section className="section muted">
        <div className="container">
          <h2>Technology opportunities should be accessible.</h2>
          <p>UDA is being developed with accessibility, practical innovation, responsible collaboration and learner empowerment at its core.</p>
          <p><Link href="/get-involved">Learn how to participate in UDA</Link></p>
        </div>
      </section>
    </>
  );
}
