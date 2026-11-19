"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/**
 * Registers a worker scoped to UDA Learn only. It cannot control member,
 * sign-in or private API routes. The worker caches public HTML and no answers,
 * identity information, sessions or progress.
 */
export default function OfflineLearnRegistration() {
  const pathname = usePathname();
  useEffect(() => {
    if (!pathname || !("serviceWorker" in navigator)) return;
    let cancelled = false;
    (async () => {
      try {
        const registration = await navigator.serviceWorker.register("/learn-sw.js", {
          scope: "/learn",
          updateViaCache: "none",
        });
        await navigator.serviceWorker.ready;
        if (!cancelled) registration.active?.postMessage({
          type: "UDA_CACHE_PUBLIC_LEARN", pathname,
        });
      } catch {
        // Offline worksheets still work when service workers are unsupported.
      }
    })();
    return () => { cancelled = true; };
  }, [pathname]);
  return null;
}
