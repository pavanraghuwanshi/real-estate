"use client";

import React, { useSyncExternalStore } from "react";

function timeAgo(iso: string, now: number): string {
  const diff = now - new Date(iso).getTime();
  const min = Math.round(diff / 60_000);
  if (min < 1) return "just now";
  if (min < 60) return `${min} min ago`;
  const hrs = Math.round(min / 60);
  if (hrs < 24) return `${hrs} h ago`;
  const days = Math.round(hrs / 24);
  if (days < 30) return `${days} d ago`;
  return new Date(iso).toLocaleDateString();
}

// "Now", rounded to the minute so the snapshot stays stable between renders.
const subscribeToClock = (onChange: () => void) => {
  const id = setInterval(onChange, 30_000);
  return () => clearInterval(id);
};
const getClockSnapshot = () => Math.floor(Date.now() / 60_000) * 60_000;
// The server has no clock snapshot: relative times render only in the browser,
// so server HTML and the first client render always match.
const getServerClockSnapshot = () => null;

/** "5 min ago", rendered client-side only to avoid hydration mismatches. */
export function RelativeTime({ iso, className }: { iso?: string | null; className?: string }) {
  const now = useSyncExternalStore(subscribeToClock, getClockSnapshot, getServerClockSnapshot);
  if (!iso) return <span className={className}>—</span>;
  return (
    <time
      dateTime={iso}
      title={now === null ? undefined : new Date(iso).toLocaleString()}
      className={className}
    >
      {now === null ? "" : timeAgo(iso, now)}
    </time>
  );
}
