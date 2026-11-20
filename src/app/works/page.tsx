import type { Metadata } from "next";
import ProjectBriefBuilder from "./project-brief-builder";

export const metadata: Metadata = { title: "UDA Works" };

export default function Works() {
  return (
    <div className="container content">
      <div className="eyebrow">UDA Works · Planned</div>
      <h1>Digital services with professional accountability.</h1>
      <p>UDA Works is intended to provide responsibly managed digital services, pairing qualified technical oversight with suitable opportunities for emerging developers.</p>
      <h2>Our intended approach</h2>
      <p>UDA plans to agree on a project&apos;s scope before accepting work, review progress at milestones and hand over the tools and documentation a client needs.</p>
      <p className="note">UDA Works is not yet accepting client projects. No service availability, project delivery or commercial registration is implied by this page.</p>
      <ProjectBriefBuilder />
    </div>
  );
}
