import Link from "next/link";
import type { Metadata } from "next";
import ProjectBriefBuilder from "./project-brief-builder";
import WebsiteEnquiryKit from "./website-enquiry-kit";

export const metadata: Metadata = {
  title: "UDA Works",
  description: "Explore UDA Works and prepare private, downloadable website discovery notes or a broader digital project brief.",
};

export default function Works() {
  return (
    <div className="container content">
      <div className="eyebrow">UDA Works · Planned</div>
      <h1>Digital services with professional accountability.</h1>
      <p>UDA Works is intended to provide responsibly managed digital services, pairing qualified technical oversight with suitable opportunities for emerging developers.</p>
      <h2>Our intended approach</h2>
      <ol>
        <li>Discuss a project goal, expected results and practical constraints with the UDA team.</li>
        <li>Agree on responsibilities, scope and milestones before accepting any work.</li>
        <li>Use suitably qualified technical supervision, with appropriate confidentiality and client-data protection.</li>
        <li>Review deliverables at agreed milestones and provide a documented handover.</li>
      </ol>
      <p>Selection and paid-project opportunities for eligible developers are intended to follow transparent criteria and fair opportunity distribution; UDA is not operating an open freelance marketplace.</p>
      <p className="note">UDA Works is not yet accepting client projects. No quote, delivery slot, commercial registration or service availability is promised by this page.</p>
      <WebsiteEnquiryKit />
      <ProjectBriefBuilder />
      <p><Link href="/get-involved">See the other ways people may participate in UDA</Link>.</p>
    </div>
  );
}
