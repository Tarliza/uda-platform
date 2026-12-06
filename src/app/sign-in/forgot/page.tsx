import type { Metadata } from "next";
import Link from "next/link";
import ForgotForm from "./forgot-form";

export const metadata: Metadata = { title: "Reset your password", robots: { index: false, follow: false } };

export default function ForgotPage() {
  return (
    <section className="container" style={{ paddingBlock: "4rem", maxWidth: 720 }}>
      <h1>Reset your password</h1>
      <ForgotForm />
      <p><Link href="/sign-in">Back to sign in</Link></p>
    </section>
  );
}
