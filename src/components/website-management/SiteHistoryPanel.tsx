"use client";

/**
 * Website customizer → History: earlier live versions of the website (max 5,
 * see services/siteDraftService). Make one live again, open it as a draft,
 * or remove it. Also the "history is full" chooser shown before Go live.
 */

import React, { useState } from "react";
import { CheckCircle2, FilePen, History, Loader2, PencilLine, RotateCcw, Tag, Trash2, X } from "lucide-react";

export interface SiteHistoryInfo {
  history: Array<{ id: string; label: string; template: string; liveFrom: string | null; liveUntil: string | null }>;
  live: { label: string; template: string; since: string | null };
  /** What the draft is an edit of: id "" = the live website, else a history version. */
  draftBase?: { id: string; label: string };
  max: number;
}

const fmt = (d: string | null) =>
  d
    ? new Date(d).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" })
    : "earlier";

function Shell({ title, onClose, children }: { title: React.ReactNode; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/50 p-4" onClick={onClose}>
      <div
        className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-3.5">
          <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">{title}</h3>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700 cursor-pointer">
            <X className="size-4" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-5">{children}</div>
      </div>
    </div>
  );
}

export function SiteHistoryPanel({
  info,
  busyId,
  draft,
  onClose,
  onRestore,
  onOpenDraft,
  onDelete,
  onGoLive,
  onDiscard,
  onRename,
  onEditLive,
}: {
  info: SiteHistoryInfo | null;
  busyId: string;
  /** The draft being worked on (not live, so not a history entry). */
  draft: { exists: boolean; savedAt: string | null; unsaved: boolean };
  onClose: () => void;
  onRestore: (id: string) => void;
  onOpenDraft: (id: string) => void;
  onDelete: (id: string) => void;
  onGoLive: () => void;
  onDiscard: () => void;
  /** id "" = the live website. */
  onRename: (id: string) => void;
  onEditLive: () => void;
}) {
  const list = info?.history || [];
  const baseId = info?.draftBase?.id || "";
  const editing = baseId ? `“${info?.draftBase?.label}” from History` : `the live website “${info?.live.label ?? ""}”`;
  const btn =
    "inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition disabled:opacity-40 cursor-pointer";
  return (
    <Shell
      onClose={onClose}
      title={
        <>
          <History className="size-4 text-blue-600" /> Website history ({list.length}/{info?.max ?? 5})
        </>
      }
    >
      {!info ? (
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <Loader2 className="size-4 animate-spin" /> Loading…
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-[11px] text-slate-500">
            The website marked <b className="text-emerald-700">LIVE</b> is what visitors see. Edit it and press Go live:
            it is updated with the same name, no copy is made. Names change only when you rename (
            <Tag className="inline size-3" />
            ).
          </p>

          <div className="rounded-xl border border-blue-300 bg-blue-50 p-3.5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs font-bold text-blue-900">
                  <FilePen className="size-4" /> Your draft (not live)
                </div>
                <div className="mt-0.5 pl-6 text-[11px] text-blue-800">
                  {draft.exists || draft.unsaved
                    ? `Changes to ${editing}. ${draft.savedAt ? `Last saved ${fmt(draft.savedAt)}` : "Saved"}${
                        draft.unsaved ? " · newer changes are being saved" : ""
                      }. ${
                        baseId
                          ? "Go live makes this version live and moves the current live website into this list."
                          : "Go live updates the live website with these changes. No copy is made."
                      }`
                    : "No draft yet. Any change you make in the customizer is saved here (not live) and shown in the preview."}
                </div>
              </div>
              {(draft.exists || draft.unsaved) && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <button type="button" disabled={!!busyId} onClick={onClose} className={`${btn} border-blue-200 bg-white text-blue-700 hover:bg-blue-100`}>
                    <PencilLine className="size-3.5" /> Keep editing
                  </button>
                  <button type="button" disabled={!!busyId} onClick={onGoLive} className={`${btn} border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700`}>
                    <CheckCircle2 className="size-3.5" /> Go live
                  </button>
                  <button type="button" disabled={!!busyId} onClick={onDiscard} className={`${btn} border-rose-200 bg-white text-rose-600 hover:bg-rose-50`}>
                    <Trash2 className="size-3.5" /> Discard
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="pt-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">Your websites</div>

          <div className="rounded-xl border-2 border-emerald-400 bg-emerald-50 p-3.5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs font-bold text-emerald-900">
                  <span className="rounded bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold text-white">LIVE</span>
                  {info.live.label}
                  {!baseId && (draft.exists || draft.unsaved) && (
                    <span className="rounded bg-blue-100 px-1.5 py-0.5 text-[10px] font-bold text-blue-700">being edited</span>
                  )}
                </div>
                <div className="mt-0.5 text-[11px] text-emerald-800">Visitors see this · live since {fmt(info.live.since)}</div>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {busyId === "live" && <Loader2 className="size-4 animate-spin text-slate-400" />}
                <button
                  type="button"
                  disabled={!!busyId}
                  onClick={onEditLive}
                  className={`${btn} border-blue-200 bg-white text-blue-700 hover:bg-blue-50`}
                  title="Change the live website (visitors see it after Go live)"
                >
                  <PencilLine className="size-3.5" /> Edit
                </button>
                <button
                  type="button"
                  disabled={!!busyId}
                  onClick={() => onRename("")}
                  className={`${btn} border-slate-200 bg-white text-slate-600 hover:bg-slate-50`}
                  title="Rename"
                >
                  <Tag className="size-3.5" />
                </button>
              </div>
            </div>
          </div>

          <div className="pt-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Not live ({list.length}/{info.max})
          </div>
          {list.length === 0 && (
            <p className="rounded-xl border border-dashed border-slate-300 p-4 text-center text-xs text-slate-400">
              Nothing here yet. A website comes here when another one is made live in its place.
            </p>
          )}

          {list.map((h, i) => (
            <div key={h.id} className="rounded-xl border border-slate-200 bg-white p-3.5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900">
                    {h.label}
                    {baseId === h.id && (
                      <span className="ml-2 rounded bg-blue-100 px-1.5 py-0.5 text-[10px] font-bold text-blue-700">being edited</span>
                    )}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500">
                    Was live {fmt(h.liveFrom)} → {fmt(h.liveUntil)}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {busyId === h.id && <Loader2 className="size-4 animate-spin text-slate-400" />}
                  <button
                    type="button"
                    disabled={!!busyId}
                    onClick={() => onOpenDraft(h.id)}
                    className={`${btn} border-blue-200 bg-white text-blue-700 hover:bg-blue-50`}
                    title="Edit this version in the draft (not live until you press Go live)"
                  >
                    <PencilLine className="size-3.5" /> Edit
                  </button>
                  <button
                    type="button"
                    disabled={!!busyId}
                    onClick={() => onRestore(h.id)}
                    className={`${btn} border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700`}
                  >
                    <RotateCcw className="size-3.5" /> Make live
                  </button>
                  <button
                    type="button"
                    disabled={!!busyId}
                    onClick={() => onRename(h.id)}
                    className={`${btn} border-slate-200 bg-white text-slate-600 hover:bg-slate-50`}
                    title="Rename"
                  >
                    <Tag className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={!!busyId}
                    onClick={() => onDelete(h.id)}
                    className={`${btn} border-rose-200 bg-white text-rose-600 hover:bg-rose-50`}
                    title="Remove from history"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </Shell>
  );
}

/**
 * History already holds the maximum: going live adds the current website to
 * it, so the admin picks which versions to remove (keep any max − 1).
 */
export function HistoryFullChooser({
  info,
  busy,
  onCancel,
  onConfirm,
}: {
  info: SiteHistoryInfo;
  busy: boolean;
  onCancel: () => void;
  onConfirm: (removeIds: string[]) => void;
}) {
  const [remove, setRemove] = useState<string[]>([]);
  const need = Math.max(1, info.history.length - (info.max - 1));
  const toggle = (id: string) => setRemove((r) => (r.includes(id) ? r.filter((x) => x !== id) : [...r, id]));
  return (
    <Shell onClose={onCancel} title={<><History className="size-4 text-amber-600" /> History is full</>}>
      <div className="space-y-3">
        <p className="text-xs text-slate-600">
          History can keep {info.max} versions. Going live saves your current website (<b>{info.live.label}</b>) to
          history, so choose {need === 1 ? "1 version" : `${need} versions`} to remove. You keep the rest.
        </p>
        {info.history.map((h, i) => (
          <label
            key={h.id}
            className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition ${
              remove.includes(h.id) ? "border-rose-300 bg-rose-50" : "border-slate-200 bg-white hover:bg-slate-50"
            }`}
          >
            <input
              type="checkbox"
              checked={remove.includes(h.id)}
              onChange={() => toggle(h.id)}
              className="mt-0.5 size-4 rounded border-slate-300 text-rose-600"
            />
            <div>
              <div className="text-xs font-bold text-slate-900">
                {i + 1}. {h.label} {remove.includes(h.id) && <span className="text-rose-600">(will be removed)</span>}
              </div>
              <div className="text-[11px] text-slate-500">
                Was live {fmt(h.liveFrom)} → {fmt(h.liveUntil)}
              </div>
            </div>
          </label>
        ))}
        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy || remove.length < need}
            onClick={() => onConfirm(remove)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-40 cursor-pointer"
          >
            {busy && <Loader2 className="size-3.5 animate-spin" />}
            Remove {remove.length || ""} &amp; go live
          </button>
        </div>
      </div>
    </Shell>
  );
}
