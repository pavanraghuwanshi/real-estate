import React from "react";

/**
 * B2HCRM mark: an "h" drawn as a house. The amber line below closes it into a "b".
 * Keep the shapes in sync with public/brand/icon.svg.
 */
export function BrandMark({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={`shrink-0 ${className}`} aria-hidden="true">
      <rect width="64" height="64" rx="14" fill="#1d4ed8" />
      <g transform="translate(6.1 5.8) scale(1.08)">
        <path fill="#fff" d="M8 4h8v14l8-6 16 12v12h-8v-8l-8-6-8 6v8H8z" />
        <path fill="#fbbf24" d="M8 38.5h32v6H8z" />
      </g>
    </svg>
  );
}

/** "B2HCRM" as text; `onDark` for use over dark backgrounds. */
export function BrandName({ className = "", onDark = false }: { className?: string; onDark?: boolean }) {
  return (
    <span className={`font-bold tracking-tight ${onDark ? "text-white" : "text-slate-900"} ${className}`}>
      B2H<span className={onDark ? "text-amber-300" : "text-blue-700"}>CRM</span>
    </span>
  );
}
