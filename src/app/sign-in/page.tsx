import type { Metadata } from "next";
import SignInForm from "./sign-in-form";

export const metadata: Metadata = {
  title: "Member sign-in (development)",
  robots: { index: false, follow: false },
};

export default function SignInPage() {
  return (
    <section className="container" style={{ paddingBlock: "4rem", maxWidth: 620 }}>
      <h1>UDA member sign-in</h1>
      <p>
        Authentication is in controlled development. Public registration is
        closed; this screen is only for accounts provisioned for testing.
      </p>
      <SignInForm />
    </section>
  );
}
