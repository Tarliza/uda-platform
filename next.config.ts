import type { NextConfig } from "next";

/**
 * Baseline browser protections for real public pages and member endpoints.
 * Do not set an indiscriminate script-src CSP here: Next.js app hydration,
 * Supabase Auth and offline attachment routes need separately reviewed rules.
 */
const browserSafetyHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  { key: "X-Permitted-Cross-Domain-Policies", value: "none" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
];

const noStoreHeaders = [
  { key: "Cache-Control", value: "private, no-store, max-age=0" },
  { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async headers() {
    return [
      { source: "/:path*", headers: browserSafetyHeaders },
      { source: "/member/:path*", headers: noStoreHeaders },
      { source: "/staff/:path*", headers: noStoreHeaders },
      { source: "/sign-in/:path*", headers: noStoreHeaders },
      { source: "/verify", headers: noStoreHeaders },
      { source: "/auth/:path*", headers: noStoreHeaders },
    ];
  },
};

export default nextConfig;
