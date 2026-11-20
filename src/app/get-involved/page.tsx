import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Get Involved",
  description: "Discover UDA's free courses and the intended pathways for learners, mentors, coding clubs, institutions and businesses.",
};

export default function GetInvolved() {
  return (
    <div className="container content">
      <div className="eyebrow">Get Involved</div>
      <h1>Help shape a more accessible technology community.</h1>
      <p>UDA is being developed for learners, mentors, coding clubs, educational institutions, businesses and organisations. You can start learning with free courses today; the other participation pathways are not yet open for applications.</p>
      <h2>Start learning now</h2>
      <p>You do not need a university degree, a paid subscription or an account to read our beginner lessons. Choose a <Link href="/learn">free four-unit learning pathway</Link>, work through examples and save your practical project locally.</p>
      <h2>Future participation pathways</h2>
      <section aria-labelledby="future-learners">
        <h3 id="future-learners">Learners and new developers</h3>
        <p>Develop real-world competence, join supervised group projects and build evidence of your skills. No competency or employment opportunity is guaranteed simply by joining.</p>
      </section>
      <section aria-labelledby="future-mentors">
        <h3 id="future-mentors">Mentors and experienced developers</h3>
        <p>Contribute technical guidance, project reviews or workshops through a vetted, scoped assignment process. Private adult-to-minor mentoring is not permitted.</p>
      </section>
      <section aria-labelledby="future-clubs">
        <h3 id="future-clubs">Coding clubs and community organisers</h3>
        <p>Collaborate without losing your organisation&apos;s independence. Read the <Link href="/connect">UDA Connect community principles</Link>.</p>
      </section>
      <section aria-labelledby="future-institutions">
        <h3 id="future-institutions">Schools and educational institutions</h3>
        <p>Explore supervised learning, school outreach and suitable educational access once institutional verification and safeguarding processes are operational.</p>
      </section>
      <section aria-labelledby="future-businesses">
        <h3 id="future-businesses">Businesses and organisations</h3>
        <p>Learn about future UDA Works services and <Link href="/works">prepare a project brief</Link> for your own use. UDA Works is not yet accepting client projects.</p>
      </section>
      <p className="note">Membership registration, formal mentoring applications, affiliations and business project intake will open only when their operational, privacy and safeguarding controls are ready. No application or contact information is collected on this page.</p>
    </div>
  );
}
