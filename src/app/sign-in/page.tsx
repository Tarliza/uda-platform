import type { Metadata } from "next";
import SignInForm from "./sign-in-form";

export const metadata: Metadata = {
  title: "Member sign-in (development)",
  robots: { index: false, follow: false },
};

// Notices are read on the server so the form is always rendered, even without JavaScript.
export default async function SignInPage({ searchParams }: { searchParams: Promise<{ reset?: string; link?: string }> }) {
  const { reset, link } = await searchParams;
  const notice = reset === "done" ? "reset-done" : link === "invalid" ? "link-invalid" : null;
  return (
    <section className="container" style={{ paddingBlock: "4rem", maxWidth: 620 }}>
      <h1>UDA member sign-in</h1>
      <p>
        Authentication is in controlled development. Public registration is
        closed; this screen is only for accounts provisioned for testing.
      </p>
      <SignInForm notice={notice} />
    </section>
  );
}
