"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { Loader2 } from "lucide-react";
import type { RecentMessage } from "./WhatsAppIntegrationClient";
import { RelativeTime } from "./RelativeTime";

const ROW_HEIGHT = 68; // px; rows are single-line (name + truncated message)
const VISIBLE_ROWS = 7; // the list scrolls past this
const LOAD_AHEAD = 5; // fetch the next page this many rows before the end

/**
 * Received WhatsApp messages, newest first. Only the rows in view are
 * rendered, and older messages are fetched a page at a time on scroll.
 */
export function RecentMessagesList({
  initialItems,
  initialCursor,
  total,
}: {
  initialItems: RecentMessage[];
  initialCursor: string | null;
  total: number;
}) {
  const [items, setItems] = useState(initialItems);
  const [cursor, setCursor] = useState(initialCursor);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inFlight = useRef(false);

  const hasMore = cursor !== null;
  // One extra row at the end for the loader / error / "that's all".
  const rowCount = items.length + (hasMore || error ? 1 : 0);

  // eslint-disable-next-line react-hooks/incompatible-library -- the virtualizer is meant to be read on every render
  const virtualizer = useVirtualizer({
    count: rowCount,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 6,
  });
  const virtualRows = virtualizer.getVirtualItems();

  const loadMore = useCallback(async () => {
    if (!cursor || inFlight.current) return;
    inFlight.current = true;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/whatsapp/messages?cursor=${encodeURIComponent(cursor)}`);
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || "Could not load more messages");
      setItems((prev) => {
        const seen = new Set(prev.map((m) => m.id));
        return [...prev, ...json.data.items.filter((m: RecentMessage) => !seen.has(m.id))];
      });
      setCursor(json.data.nextCursor);
    } catch (err: any) {
      setError(err.message || "Could not load more messages");
    } finally {
      inFlight.current = false;
      setLoading(false);
    }
  }, [cursor]);

  // Fetch the next page as the user scrolls near the end of what's loaded.
  const lastIndex = virtualRows.length ? virtualRows[virtualRows.length - 1].index : -1;
  useEffect(() => {
    if (hasMore && !error && lastIndex >= items.length - LOAD_AHEAD) {
      void loadMore();
    }
  }, [lastIndex, items.length, hasMore, error, loadMore]);

  return (
    <div>
      <div
        ref={scrollRef}
        className="overflow-y-auto overscroll-contain"
        style={{ height: Math.min(rowCount, VISIBLE_ROWS) * ROW_HEIGHT }}
      >
        <ul className="relative w-full" style={{ height: virtualizer.getTotalSize() }}>
          {virtualRows.map((row) => {
            const m = items[row.index];
            const style: React.CSSProperties = {
              position: "absolute",
              top: 0,
              left: 0,
              width: "100%",
              height: row.size,
              transform: `translateY(${row.start}px)`,
            };
            if (!m) {
              return (
                <li key="footer" style={style} className="flex items-center justify-center gap-2 text-sm text-slate-500">
                  {error ? (
                    <>
                      <span className="text-rose-600">{error}</span>
                      <button
                        type="button"
                        onClick={() => void loadMore()}
                        className="font-medium text-emerald-700 hover:text-emerald-900"
                      >
                        Retry
                      </button>
                    </>
                  ) : (
                    <>
                      <Loader2 className="size-4 animate-spin" /> Loading older messages…
                    </>
                  )}
                </li>
              );
            }
            const name = m.contactName || m.phone || "WhatsApp user";
            return (
              <li
                key={m.id}
                style={style}
                className="flex items-center gap-3 border-b border-slate-100 px-6"
              >
                <div className="flex size-9 flex-shrink-0 items-center justify-center rounded-full bg-emerald-50 text-sm font-semibold text-emerald-700">
                  {name.charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="truncate text-sm font-medium text-slate-900">
                      {name}
                      {m.contactName && m.phone && (
                        <span className="ml-2 font-normal text-slate-400">{m.phone}</span>
                      )}
                    </p>
                    <RelativeTime iso={m.eventAt} className="flex-shrink-0 text-xs text-slate-400" />
                  </div>
                  <p className="mt-0.5 truncate text-sm text-slate-600">{m.text || `[${m.type}]`}</p>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
      <div className="flex items-center justify-between border-t border-slate-100 px-6 py-2.5 text-xs text-slate-500">
        <span>
          Showing {items.length.toLocaleString("en-IN")} of {Math.max(total, items.length).toLocaleString("en-IN")}{" "}
          messages
        </span>
        {loading ? (
          <span className="flex items-center gap-1.5">
            <Loader2 className="size-3 animate-spin" /> Loading…
          </span>
        ) : hasMore ? (
          <span>Scroll for older messages</span>
        ) : (
          <span>All messages loaded</span>
        )}
      </div>
    </div>
  );
}
