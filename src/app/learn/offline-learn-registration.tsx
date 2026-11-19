"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/** A narrow public Learn worker; no member, session or private API caching. */
export default function OfflineLearnRegistration() {
  const pathname = usePathname();
  useEffect(() => {
    if (!pathname || !("serviceWorker" in navigator)) return;
    let cancelled = false;
    (async () => {
      try {
        const registration = await navigator.serviceWorker.register("/learn-sw.js", {
          scope: "/learn", updateViaCache: "none",
        });
        await navigator.serviceWorker.ready;
        if (cancelled) return;
        const css = Array.from(document.querySelectorAll<HTMLLinkElement>(
          'link[rel="stylesheet"][href]',
        )).map(link => link.getAttribute("href")).filter(
          (href): href is string => Boolean(href),
        );
        registration.active?.postMessage({
          type: "UDA_CACHE_PUBLIC_LEARN", pathname,
          assets: [...css, "/brand/uda-240.webp", "/brand/uda-480.webp"],
        });
      } catch {
        // Downloaded text worksheets remain the offline fallback.
      }
    })();
    return () => { cancelled = true; };
  }, [pathname]);
  return null;
}
