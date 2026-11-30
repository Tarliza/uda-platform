import Link from "next/link";
import type { Metadata } from "next";
import ProjectBriefBuilder from "./project-brief-builder";
import WebsiteEnquiryKit from "./website-enquiry-kit";

export const metadata: Metadata = {
  title: "UDA Works",
  description: "Explore proposed website and digital service categories, understand how supervised projects would work, and prepare a private downloadable website discovery brief.",
};

const services = [
  { name: "Business information websites", details: "A mobile-friendly public site for services, business information, opening hours and contact details. Exact pages and content depend on discovery.", note: "Proposed first service" },
  { name: "Portfolios and organisation websites", details: "A place to present experience, work samples, events, programmes or a community organisation. Appropriate content rights and accessibility review are essential.", note: "Proposed first service" },
  { name: "Website improvements and maintenance", details: "Review an existing website for usability, mobile experience, performance and manageable content updates. Access and ownership must be verified first.", note: "Subject to capability review" },
  { name: "Online stores, bookings and custom applications", details: "Complex integrations may involve payments, personal information and ongoing security responsibilities. These need a separate feasibility, privacy and cost assessment.", note: "Discovery only — not offered yet" },
] as const;

export default function Works() {
  return (
    <div className="container content">
      <div className="eyebrow">UDA Works · Service preparation</div>
      <h1>Digital services with professional accountability.</h1>
      <p>UDA Works is being developed to offer responsibly managed digital projects. We intend to combine experienced technical oversight with fair, supervised opportunities for emerging developers.</p>
      <p className="note">UDA Works is not yet accepting client projects. The service categories below are proposals, not an offer, quotation, booking, or promised delivery date. No client contact details are collected here.</p>

      <section aria-labelledby="works-services-heading">
        <h2 id="works-services-heading">Digital services under consideration</h2>
        <p>Websites are our intended first focus. Every project will require a needs assessment before we confirm whether the work can be accepted.</p>
        <div className="cards" style={{gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,15rem),1fr))"}}>
          {services.map(service => (
            <article className="card" key={service.name}>
              <h3>{service.name}</h3>
              <p>{service.details}</p>
              <p><strong>{service.note}</strong></p>
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="works-process-heading">
        <h2 id="works-process-heading">How a future project would work</h2>
        <ol>
          <li><strong>Discovery:</strong> understand the business, intended audience, pages, features, content ownership, budget and timing.</li>
          <li><strong>Feasibility:</strong> confirm technical requirements, qualified supervision, availability and appropriate privacy safeguards.</li>
          <li><strong>Written scope and quotation:</strong> clarify deliverables, exclusions, client responsibilities, milestones, revisions and third-party costs.</li>
          <li><strong>Approved delivery:</strong> begin only after written acceptance, then test mobile usability, accessibility, security and quality.</li>
          <li><strong>Handover and aftercare:</strong> provide agreed site assets, ownership details, maintenance arrangements and support documentation.</li>
        </ol>
        <p>UDA intends to consider verified skills, fairness across previous paid opportunities, supervision and conflicts of interest when selecting contributors. It is not a public freelance marketplace.</p>
      </section>

      <section aria-labelledby="works-planning-heading">
        <h2 id="works-planning-heading">What to prepare before requesting a website</h2>
        <p>Think about your website&apos;s purpose, the audience, the pages you need, the text and imagery you own, and whether you already have a domain or hosting. Costs depend on the agreed scope, not a fixed published price.</p>
        <p>Clients should retain control of their domain and accounts. Never share passwords, identity documents, payment-card information or confidential records through these worksheets.</p>
      </section>

      <WebsiteEnquiryKit />
      <ProjectBriefBuilder />
      <p><Link href="/get-involved">Explore other planned ways to participate in UDA</Link>.</p>
    </div>
  );
}
