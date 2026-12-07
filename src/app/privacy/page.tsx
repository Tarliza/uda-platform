import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy",
  description: "Privacy information for the UDA public website.",
};

export default function Privacy() {
  return (
    <div className="container content">
      <div className="eyebrow">Privacy</div>
      <h1>Your privacy on this website.</h1>
      <p>Unified Digital Alliance (UDA) provides public information and free learning materials without requiring an account.</p>
      <h2>Public reading and local worksheets</h2>
      <p>The public launch does not offer registration, client intake or applications. The UDA Works project brief and learning worksheets run locally in your browser; entries in those tools are not submitted to UDA. Your browser may retain local data or downloaded files.</p>
      <h2>Hosting and authentication</h2>
      <p>Hosting infrastructure may process technical information such as IP addresses, browser information and requested pages for delivery, security and troubleshooting. Restricted sign-in infrastructure exists separately from public reading and may process credentials and session cookies when used. Private services are not being opened by this release.</p>
      <h2>Children and young people</h2>
      <p>Do not include personal information about children in worksheets or project briefs. Planned private services remain subject to safeguarding controls.</p>
      <h2>Contact and changes</h2>
      <p>UDA will publish approved privacy contact details before opening public intake. This notice will be reviewed before additional data collection or private services are enabled.</p>
    </div>
  );
}
