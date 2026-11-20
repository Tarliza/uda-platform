"use client";

import Link from "next/link";

export default function MemberError({ reset }: { reset: () => void }) {
  return (
    <section className="container content">
      <h1>Member workspace unavailable</h1>
      <p>We could not check your access. You can try again or continue with a public exercise.</p>
      <button className="button" type="button" onClick={reset}>Try again</button>
      <p><Link href="/learn">Visit UDA Learn</Link></p>
    </section>
  );
}
