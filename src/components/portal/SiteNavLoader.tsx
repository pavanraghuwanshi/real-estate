"use client";

/**
 * Page-change loader for the public website.
 *
 * Public pages are rendered on the server, so after tapping a link (e.g.
 * Buy → Rent in the menu) the old page stays on screen until the new one
 * arrives. This shows a thin progress bar at once and, if loading takes a
 * moment, a centred "Loading…" card, until the URL actually changes.
 *
 * Internal <a>/<Link> clicks are picked up automatically; code that navigates
 * with router.push should call `startSiteNavigation(href)` first.
 */

import React, { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Loader2 } from "lucide-react";

const START_EVENT = "site-nav-start";
const CARD_DELAY_MS = 220; // fast loads only flash the bar, never the card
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
  const [cardFor, setCardFor] = useState<string | null>(null);
  // once the URL changes, forget the finished navigation (so coming back to
  // the old URL later, e.g. Buy → Rent → Buy, doesn't re-show the loader)
  const [seenKey, setSeenKey] = useState(routeKey);
  if (seenKey !== routeKey) {
    setSeenKey(routeKey);
    setPendingFrom(null);
    setCardFor(null);
  }
  const timers = useRef<number[]>([]);
  const routeKeyRef = useRef(routeKey);
  useEffect(() => {
    routeKeyRef.current = routeKey;
  }, [routeKey]);
  const active = pendingFrom !== null && pendingFrom === routeKey;
  const showCard = active && cardFor === pendingFrom;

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
      setCardFor(null);
      timers.current.push(window.setTimeout(() => setCardFor(from), CARD_DELAY_MS));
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

  return (
    <AnimatePresence>
      {active && (
        <motion.div
          key="site-nav-loader"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="pointer-events-none fixed inset-0 z-[65]"
          role="status"
          aria-live="polite"
        >
          {/* top progress bar */}
          <div className="absolute inset-x-0 top-0 h-[3px] overflow-hidden bg-transparent">
            <motion.div
              className="h-full w-1/3 rounded-full"
              style={{ background: "linear-gradient(90deg, var(--brass), var(--ink-green))" }}
              initial={{ x: "-100%" }}
              animate={{ x: "300%" }}
              transition={{ duration: 1.1, repeat: Infinity, ease: "easeInOut" }}
            />
          </div>

          <AnimatePresence>
            {showCard && (
              <motion.div
                key="site-nav-card"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 grid place-items-center bg-white/45 backdrop-blur-[2px]"
              >
                <motion.div
                  initial={{ scale: 0.92, y: 8 }}
                  animate={{ scale: 1, y: 0 }}
                  className="flex items-center gap-3 rounded-full bg-white px-5 py-3 text-sm font-semibold text-slate-800 shadow-[0_20px_50px_-18px_rgba(15,23,42,0.45)] ring-1 ring-slate-100"
                >
                  <Loader2 className="size-5 animate-spin" style={{ color: "var(--ink-green)" }} />
                  Loading…
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
          <span className="sr-only">Loading page</span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
