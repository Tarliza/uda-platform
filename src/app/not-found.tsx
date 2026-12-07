import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Page not found", robots: { index: false } };

export default function NotFound() {
  return (
    <div className="container content">
      <h1>We could not find that page.</h1>
      <p>The link may be out of date or mistyped. These pages are available:</p>
      <ul>
        <li><Link href="/">Home</Link></li>
        <li><Link href="/learn">UDA Learn (free courses)</Link></li>
        <li><Link href="/about">About UDA</Link></li>
        <li><Link href="/get-involved">Get Involved</Link></li>
      </ul>
    </div>
  );
}
