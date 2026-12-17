import React from "react";
import type { PageLoaderStyle } from "@/lib/pageLoader";

type LoaderVariant = Exclude<PageLoaderStyle, "none">;

interface CustomDomainLoaderProps {
  /** Render just this variant (editor preview). Omit to render every variant and let CSS pick one. */
  variant?: LoaderVariant;
  /** Fill the parent box instead of the whole screen (editor preview). */
  preview?: boolean;
}

/**
 * Branded full-screen loader for tenant custom domains.
 *
 * All variants are rendered and CSS keyed on `html[data-loader]` shows the one
 * the agency chose (set by the root layout; see lib/pageLoader). Texts, logo
 * and colours come from `--cdl-*` CSS variables, and the domain name from the
 * `--cd-brand` / `--cd-suffix` variables set by the layout's inline host script.
 * Pure CSS animation (see `.cdl-*` in globals.css), so it plays on the very
 * first server-rendered paint, before JavaScript loads.
 */
export function CustomDomainLoader({ variant, preview = false }: CustomDomainLoaderProps) {
  const variants: LoaderVariant[] = variant ? [variant] : ["signature", "minimal", "logo", "midnight"];
  return (
    <>
      {variants.map((v) => (
        <aside
          key={v}
          data-variant={v}
          role={preview ? undefined : "progressbar"}
          aria-label={preview ? undefined : "Loading"}
          aria-valuemin={preview ? undefined : 0}
          aria-valuemax={preview ? undefined : 100}
          className={`cdl-root cdl-${v} ${variant ? "cdl-variant-on" : "cdl-variant"} ${
            preview ? "absolute" : "fixed z-[99999]"
          } inset-0 flex items-center justify-center overflow-hidden px-6`}
        >
          {v === "signature" && <SignatureVariant />}
          {v === "minimal" && <MinimalVariant />}
          {v === "logo" && <LogoVariant />}
          {v === "midnight" && <MidnightVariant />}
        </aside>
      ))}
    </>
  );
}

/* ------------------------------------------------------------------ */

function Brand({ className = "" }: { className?: string }) {
  return (
    <p className={`max-w-full break-words font-bold tracking-tight ${className}`} style={{ fontFamily: "var(--font-inter), system-ui, sans-serif" }}>
      <span className="cd-brand" />
      <span className="cd-suffix cdl-accent-text" />
    </p>
  );
}

function Message({ className = "" }: { className?: string }) {
  return (
    <p className={`flex items-baseline justify-center ${className}`}>
      <span className="cdl-t-message" />
      <span aria-hidden className="cdl-dots ml-0.5">
        <span>.</span>
        <span>.</span>
        <span>.</span>
      </span>
    </p>
  );
}

function HouseMark({ className = "size-11" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
      <path className="cdl-draw" d="M7 22 L24 8 L41 22" style={{ stroke: "var(--cdl-c-accent)" }} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <path className="cdl-draw cdl-draw-2" d="M12 19 V40 H36 V19" stroke="white" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <path className="cdl-draw cdl-draw-3" d="M20 40 V29 H28 V40" style={{ stroke: "var(--cdl-c-accent)" }} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ProgressBar({ className = "w-56" }: { className?: string }) {
  return (
    <div className={`h-1.5 overflow-hidden rounded-full bg-slate-200/80 ${className}`}>
      <div className="cdl-bar h-full w-2/5 rounded-full" />
    </div>
  );
}

function SignatureVariant() {
  return (
    <>
      <div aria-hidden className="cdl-glow cdl-glow-a" />
      <div aria-hidden className="cdl-glow cdl-glow-b" />
      <div className="cdl-content relative flex w-full max-w-sm flex-col items-center text-center">
        <div className="relative grid size-32 place-items-center">
          <span aria-hidden className="cdl-ring absolute inset-0 rounded-full" />
          <span aria-hidden className="cdl-pulse absolute inset-3 rounded-full" />
          <div className="cdl-tile relative grid size-20 place-items-center rounded-[26px]">
            <HouseMark />
          </div>
        </div>
        <p className="cdl-t-eyebrow cdl-accent-text mt-8 text-[11px] font-semibold uppercase tracking-[0.28em]" />
        <Brand className="cdl-primary-text mt-2 text-4xl sm:text-5xl" />
        <Message className="mt-4 text-[15px] text-slate-600" />
        <ProgressBar className="mt-7 w-56" />
        <p className="cdl-t-tagline mt-10 text-[11px] font-medium uppercase tracking-[0.22em] text-slate-500" />
      </div>
    </>
  );
}

function MinimalVariant() {
  return (
    <div className="cdl-content flex w-full max-w-sm flex-col items-center text-center">
      <span aria-hidden className="cdl-spinner size-11 rounded-full" />
      <Brand className="mt-7 text-2xl sm:text-3xl text-slate-900" />
      <Message className="mt-2 text-sm text-slate-500" />
    </div>
  );
}

function LogoVariant() {
  return (
    <div className="cdl-content flex w-full max-w-sm flex-col items-center text-center">
      <div className="relative grid size-40 place-items-center">
        <span aria-hidden className="cdl-pulse absolute inset-2 rounded-[36px]" />
        <div className="cdl-logo-card relative grid size-32 place-items-center rounded-[30px] bg-white p-5">
          <span aria-hidden className="cdl-logo-img absolute inset-5" />
          <span className="cdl-logo-fallback cdl-tile grid size-20 place-items-center rounded-[24px]">
            <HouseMark />
          </span>
        </div>
      </div>
      <Brand className="cdl-primary-text mt-6 text-2xl sm:text-3xl" />
      <ProgressBar className="mt-6 w-48" />
      <Message className="mt-4 text-sm text-slate-500" />
      <p className="cdl-t-tagline mt-8 text-[11px] font-medium uppercase tracking-[0.22em] text-slate-400" />
    </div>
  );
}

function MidnightVariant() {
  return (
    <>
      <div aria-hidden className="cdl-glow cdl-glow-a" />
      <div className="cdl-content relative flex w-full max-w-md flex-col items-center text-center">
        <p className="cdl-t-eyebrow cdl-accent-text text-[11px] font-semibold uppercase tracking-[0.3em]" />
        <Brand className="mt-3 text-5xl sm:text-6xl text-white" />
        <div aria-hidden className="cdl-eq mt-8 flex h-8 items-end gap-1.5">
          <span />
          <span />
          <span />
          <span />
          <span />
        </div>
        <Message className="mt-6 text-[15px] text-white/75" />
        <p className="cdl-t-tagline mt-10 text-[11px] font-medium uppercase tracking-[0.22em] text-white/45" />
      </div>
    </>
  );
}
