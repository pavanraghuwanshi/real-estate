import React from "react";

interface CustomDomainLoaderProps {
  message?: string;
  tagline?: string;
}

/**
 * Branded full-screen loader for tenant custom domains. The domain name is
 * drawn from the --cd-brand / --cd-suffix CSS variables that the root
 * layout's inline host script sets on <html> (e.g. "9pillars" + ".co.in").
 * Pure CSS animation (see `.cdl-*` in globals.css) so it plays on the very
 * first server-rendered paint, before JavaScript loads.
 */
export function CustomDomainLoader({
  message = "Finding your dream home",
  tagline = "Your trusted real estate partner",
}: CustomDomainLoaderProps) {
  return (
    <aside
      role="progressbar"
      aria-label="Loading"
      aria-valuemin={0}
      aria-valuemax={100}
      className="cdl-root fixed inset-0 z-[99999] flex items-center justify-center overflow-hidden px-6"
    >
      {/* soft ambient glows */}
      <div aria-hidden className="cdl-glow cdl-glow-a" />
      <div aria-hidden className="cdl-glow cdl-glow-b" />

      <div className="cdl-content relative flex w-full max-w-sm flex-col items-center text-center">
        {/* Animated mark: rotating ring + house drawn line by line */}
        <div className="relative grid size-32 place-items-center">
          <span aria-hidden className="cdl-ring absolute inset-0 rounded-full" />
          <span aria-hidden className="cdl-pulse absolute inset-3 rounded-full" />
          <div className="cdl-tile relative grid size-20 place-items-center rounded-[26px]">
            <svg viewBox="0 0 48 48" className="size-11" fill="none" aria-hidden="true">
              <path
                className="cdl-draw"
                d="M7 22 L24 8 L41 22"
                stroke="var(--brass)"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                className="cdl-draw cdl-draw-2"
                d="M12 19 V40 H36 V19"
                stroke="white"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                className="cdl-draw cdl-draw-3"
                d="M20 40 V29 H28 V40"
                stroke="var(--brass)"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        </div>

        <p className="mt-8 text-[11px] font-semibold uppercase tracking-[0.28em]" style={{ color: "var(--brass)" }}>
          Verified property exchange
        </p>

        <p
          className="mt-2 max-w-full break-words text-4xl font-bold tracking-tight sm:text-5xl"
          style={{ color: "var(--ink-green)", fontFamily: "var(--font-inter), system-ui, sans-serif" }}
        >
          <span className="cd-brand" />
          <span className="cd-suffix" style={{ color: "var(--brass)" }} />
        </p>

        <p className="mt-4 flex items-baseline justify-center text-[15px] text-slate-600">
          {message}
          <span aria-hidden className="cdl-dots ml-0.5">
            <span>.</span>
            <span>.</span>
            <span>.</span>
          </span>
        </p>

        {/* progress bar */}
        <div className="mt-7 h-1.5 w-56 overflow-hidden rounded-full bg-slate-200/80">
          <div className="cdl-bar h-full w-2/5 rounded-full" />
        </div>

        <p className="mt-10 text-[11px] font-medium uppercase tracking-[0.22em] text-slate-500">{tagline}</p>
      </div>
    </aside>
  );
}
