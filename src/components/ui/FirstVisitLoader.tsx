"use client";

/**
 * Shows the full-screen page loader only the first time a visitor opens a
 * page. Visited paths are remembered in localStorage (VISITED_PAGES_KEY);
 * on later visits the loader is hidden (the thin top progress bar still
 * shows) because `html[data-page-visited]` hides `.first-visit-loader`.
 *
 * - Hard loads: the root layout's inline head script sets the attribute
 *   before first paint.
 * - Client navigations: this component sets/clears it before paint.
 * - <PageVisitTracker> (root layout) records each page once it has loaded.
 */

import React, { useEffect, useLayoutEffect } from "react";
import { usePathname } from "next/navigation";

export const VISITED_PAGES_KEY = "site-visited-pages";
const MAX_REMEMBERED = 300;

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

function readVisited(): string[] {
  try {
    const list = JSON.parse(window.localStorage.getItem(VISITED_PAGES_KEY) || "[]");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function FirstVisitLoader({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "/";

  useIsoLayoutEffect(() => {
    const root = document.documentElement;
    if (readVisited().includes(pathname)) root.setAttribute("data-page-visited", "");
    else root.removeAttribute("data-page-visited");
  }, [pathname]);

  return <div className="first-visit-loader">{children}</div>;
}

/** Remembers each page after it has rendered, so its next visit skips the loader. */
export function PageVisitTracker() {
  const pathname = usePathname() || "/";

  useEffect(() => {
    try {
      const list = readVisited().filter((p) => p !== pathname);
      list.push(pathname);
      window.localStorage.setItem(
        VISITED_PAGES_KEY,
        JSON.stringify(list.slice(-MAX_REMEMBERED)),
      );
    } catch {
      /* storage unavailable — loader simply shows every time */
    }
  }, [pathname]);

  return null;
}
