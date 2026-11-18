import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = { title: { default: "Unified Digital Alliance", template: "%s | UDA" }, description: "Uniting Talent. Building Futures. Technology education, community collaboration and digital services.", applicationName: "Unified Digital Alliance", manifest: "/manifest.webmanifest" };
export const viewport: Viewport = { themeColor: "#10253D", width: "device-width", initialScale: 1 };
const links=[{label:"Home",href:"/"},{label:"About UDA",href:"/about"},{label:"UDA Learn",href:"/learn"},{label:"UDA Connect",href:"/connect"},{label:"UDA Works",href:"/works"},{label:"Get Involved",href:"/get-involved"}];
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en"><body><a className="skip-link" href="#main-content">Skip to main content</a><header className="site-header"><nav className="container nav" aria-label="Main navigation"><Link className="brand" href="/">UDA <span style={{color:"#2563EB"}}>●</span></Link><div className="links">{links.map(link=><Link key={link.href} href={link.href}>{link.label}</Link>)}</div></nav></header><main id="main-content" tabIndex={-1}>{children}</main><footer className="site-footer"><div className="container"><strong>Unified Digital Alliance</strong><p>Uniting Talent. Building Futures.</p><p>UDA is in development. Services, partnerships and programmes described here are planned and are not yet operational.</p></div></footer></body></html>}
