"use client";

/**
 * Page-change loader for the public website.
 *
 * Public pages are rendered on the server, so after tapping a link (e.g.
 * Buy → Rent in the menu) the old page stays on screen until the new one
 * arrives. Next.js shows the route's loading.tsx only when the page itself
 * changes, not when just the query does (Buy and Rent are both
 * /portal-listings), so this shows the same website loader (HostAwareLoader,
 * the branded loader on public sites) until the URL actually changes.
 *
 * Internal <a>/<Link> clicks are picked up automatically; code that navigates
 * with router.push should call `startSiteNavigation(href)` first.
 */

import React, { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { HostAwareLoader } from "@/components/ui/HostAwareLoader";

const START_EVENT = "site-nav-start";
const SAFETY_TIMEOUT_MS = 15_000; // never leave the loader up forever

function sameAsCurrent(url: URL) {
  return url.pathname === window.location.pathname && url.search === window.location.search;
}

/** Call before router.push(...) so the loader shows for programmatic navigation. */
export function startSiteNavigation(href: string) {
  if (typeof window === "undefined") return;
  try {
    const url = new URL(href, window.location.href);
    if (url.origin !== window.location.origin || sameAsCurrent(url)) return;
  } catch {
    return;
  }
  window.dispatchEvent(new Event(START_EVENT));
}

export function SiteNavLoader() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const routeKey = `${pathname}?${searchParams?.toString() || ""}`;

  // URL the navigation started from; the loader shows only while the URL is
  // still that one, so it disappears by itself once the new page arrives.
  const [pendingFrom, setPendingFrom] = useState<string | null>(null);
  // once the URL changes, forget the finished navigation (so coming back to
  // the old URL later, e.g. Buy → Rent → Buy, doesn't re-show the loader)
  const [seenKey, setSeenKey] = useState(routeKey);
  if (seenKey !== routeKey) {
    setSeenKey(routeKey);
    setPendingFrom(null);
  }
  const timers = useRef<number[]>([]);
  const routeKeyRef = useRef(routeKey);
  useEffect(() => {
    routeKeyRef.current = routeKey;
  }, [routeKey]);
  const active = pendingFrom !== null && pendingFrom === routeKey;

  const clearTimers = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  };

  // start: internal link clicks + explicit startSiteNavigation() calls
  useEffect(() => {
    const begin = () => {
      clearTimers();
      const from = routeKeyRef.current;
      setPendingFrom(from);
      timers.current.push(window.setTimeout(() => setPendingFrom(null), SAFETY_TIMEOUT_MS));
    };

    const onClick = (e: MouseEvent) => {
      if (e.button !== 0) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as HTMLElement | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.hasAttribute("download") || a.dataset.noLoader !== undefined) return;
      if (a.target && a.target !== "_self") return;
      const raw = a.getAttribute("href") || "";
      if (!raw || raw.startsWith("#") || /^(mailto|tel|sms|whatsapp|javascript):/i.test(raw)) return;
      let url: URL;
      try {
        url = new URL(a.href, window.location.href);
      } catch {
        return;
      }
      if (url.origin !== window.location.origin || sameAsCurrent(url)) return;
      begin();
    };

    window.addEventListener(START_EVENT, begin);
    // capture phase: Next.js <Link> calls preventDefault() itself to navigate
    // client-side, so the click must be seen before that happens
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener(START_EVENT, begin);
      document.removeEventListener("click", onClick, true);
      clearTimers();
    };
  }, []);

  if (!active) return null;
  return <HostAwareLoader message="Loading…" subMessage="Please wait while the page loads" />;
}
