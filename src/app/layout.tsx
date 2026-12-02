import type { Metadata, Viewport } from "next";
import Image from "next/image";
import Link from "next/link";
import { siteUrl } from "@/lib/site";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  openGraph: {
    type: "website",
    siteName: "Unified Digital Alliance",
    title: "Unified Digital Alliance",
    description: "Uniting Talent. Building Futures. Technology education, community collaboration and digital services.",
    images: [{ url: "/brand/uda-icon-512.png", width: 512, height: 512, alt: "Unified Digital Alliance" }],
  },
  twitter: { card: "summary", title: "Unified Digital Alliance" },
  title: { default: "Unified Digital Alliance", template: "%s | UDA" },
  description: "Uniting Talent. Building Futures. Technology education, community collaboration and digital services.",
  applicationName: "Unified Digital Alliance",
  manifest: "/manifest.webmanifest",
  icons: { icon: { url: "/brand/uda-icon-32.png", sizes: "32x32", type: "image/png" } },
};
export const viewport: Viewport = { themeColor: "#10253D", width: "device-width", initialScale: 1 };

const links = [
  ["Home", "/"], ["About UDA", "/about"], ["UDA Learn", "/learn"],
  ["UDA Connect", "/connect"], ["UDA Works", "/works"], ["Get Involved", "/get-involved"],
];

function Brand() {
  return (
    <Link href="/" className="brand" aria-label="Unified Digital Alliance home">
      <picture>
        <source srcSet="/brand/uda-240.webp 1x, /brand/uda-480.webp 2x" type="image/webp" />
        <Image unoptimized src="/brand/uda-240.webp" width={240} height={80} alt="Unified Digital Alliance" />
      </picture>
    </Link>
  );
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <a className="skip-link" href="#main-content">Skip to main content</a>
        <header className="site-header">
          <nav className="container nav" aria-label="Main navigation">
            <Brand />
            <div className="links">{links.map(([label, href]) => <Link key={href} href={href}>{label}</Link>)}</div>
          </nav>
        </header>
        <main id="main-content" tabIndex={-1}>{children}</main>
        <footer className="site-footer">
          <div className="container">
            <Brand />
            <p>Uniting Talent. Building Futures.</p>
            <p><Link href="/privacy" style={{ color: "white", textDecoration: "underline", textUnderlineOffset: ".2em" }}>Privacy</Link></p>
            <p>UDA is in development. Services, partnerships and programmes described here are planned and are not yet operational.</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
