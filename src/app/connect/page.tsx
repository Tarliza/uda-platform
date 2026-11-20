import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "UDA Connect",
  description: "UDA Connect's community principles for inclusive, moderated collaboration among learners, mentors and independent coding clubs.",
};

export default function Connect() {
  return (
    <div className="container content">
      <div className="eyebrow">UDA Connect · Community network in development</div>
      <h1>Independent communities. Shared opportunities.</h1>
      <p>UDA Connect aims to help learners, experienced developers, coding clubs and technology communities collaborate without losing their identity or independence.</p>
      <h2>Our community principles</h2>
      <ul>
        <li><strong>Open to beginners:</strong> ask questions, share what you are building and help others learn.</li>
        <li><strong>Independent communities:</strong> clubs retain their identities; participation does not transfer ownership of a club to UDA.</li>
        <li><strong>Mentorship with boundaries:</strong> participants should understand each mentor&apos;s role and where to ask for help.</li>
        <li><strong>Practical collaboration:</strong> demonstrate skills through projects, supportive reviews and public educational events.</li>
        <li><strong>Respect and accessibility:</strong> avoid harassment, discrimination, spam and gatekeeping.</li>
      </ul>
      <h2>Safeguarding young learners</h2>
      <p>UDA&apos;s intended participation model does not permit private adult-to-minor mentoring conversations. Young learners must receive support through supervised and moderated channels, with age-appropriate privacy protections. Member profiles and private contact information are not publicly available here.</p>
      <h2>What can you do today?</h2>
      <p>Explore the freely available <Link href="/learn">UDA Learn beginner courses</Link>, practise your projects, and read <Link href="/get-involved">how learners, mentors and communities may eventually take part</Link>.</p>
      <p className="note">Community registration, discussion forums, mentor access, events and club affiliation are not yet operating. This page is a public statement of intended participation standards, not an enrolment or moderation service.</p>
    </div>
  );
}
