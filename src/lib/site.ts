/** Canonical public URL; never use localhost in published metadata. */
export function siteUrl(): string {
  const fallback = "https://uda-platform-eight.vercel.app";
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim() || fallback;
  try {
    const url = new URL(raw);
    if (url.protocol === "https:" && !url.username && !url.password && url.pathname === "/" && !url.search && !url.hash && url.hostname !== "localhost") return url.origin;
  } catch { /* Use the verified public domain. */ }
  return fallback;
}
