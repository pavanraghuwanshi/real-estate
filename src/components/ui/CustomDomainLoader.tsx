import React from "react";
import { Building } from "lucide-react";

interface CustomDomainLoaderProps {
  message?: string;
  tagline?: string;
}

/**
 * Branded full-screen loader for tenant custom domains. The domain name is
 * drawn from the --cd-brand / --cd-suffix CSS variables that the root
 * layout's inline host script sets on <html> (e.g. "9pillars" + ".com").
 */
export function CustomDomainLoader({
  message = "Finding your dream home…",
  tagline = "Your Trusted Real Estate Partner",
}: CustomDomainLoaderProps) {
  return (
    <aside
      role="progressbar"
      aria-label="Loading"
      aria-valuemin={0}
      aria-valuemax={100}
      className="fixed inset-0 z-[99999] flex items-center justify-center bg-paper px-6"
    >
      <div className="flex w-full max-w-md flex-col items-center text-center animate-in fade-in duration-200">
        {/* Brand mark — same treatment as the PublicHeader logo tile */}
        <div className="flex size-20 items-center justify-center border border-brass bg-ink-green shadow-hard-brass">
          <Building
            className="size-10 text-brass"
            strokeWidth={1.5}
            aria-hidden="true"
          />
        </div>

        <p className="mt-9 text-[11px] font-semibold uppercase tracking-[0.25em] text-brass">
          Verified Property Exchange
        </p>

        <p className="mt-2 break-all font-serif text-4xl font-bold tracking-tight text-ink-green sm:text-5xl">
          <span className="cd-brand" />
          <span className="cd-suffix text-brass" />
        </p>

        <p className="mt-4 text-base text-body-muted">{message}</p>

        {/* Indeterminate progress rule */}
        <div className="mt-8 h-[3px] w-48 overflow-hidden border-y border-line bg-soft-line">
          <div className="h-full w-full bg-brass motion-safe:animate-indeterminate" />
        </div>

        <div className="blueprint-divider mt-10 w-full" />

        <p className="mt-4 text-xs font-medium uppercase tracking-[0.2em] text-muted-ink">
          {tagline}
        </p>
      </div>
    </aside>
  );
}
