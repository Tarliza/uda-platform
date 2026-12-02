"use client";

import Link from "next/link";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="container content" role="alert">
      <h1>Something went wrong.</h1>
      <p>The page could not be shown. Try again, or return to the home page.</p>
      <p><button type="button" onClick={reset} className="button" style={{ border: 0, cursor: "pointer" }}>Try again</button></p>
      <p><Link href="/">Go to the home page</Link></p>
    </div>
  );
}
