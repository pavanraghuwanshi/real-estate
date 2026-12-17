"use client";

/**
 * An inline <script> that runs once, from the server-rendered HTML, before
 * the first paint. When React renders it again in the browser it is given
 * type="text/plain", so React 19 does not warn "Encountered a script tag
 * while rendering React component" (scripts rendered by React never run
 * anyway). suppressHydrationWarning accepts the type difference.
 * See node_modules/next/dist/docs/01-app/02-guides/preventing-flash-before-hydration.md
 */
export function InlineScript({ html }: { html: string }) {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
