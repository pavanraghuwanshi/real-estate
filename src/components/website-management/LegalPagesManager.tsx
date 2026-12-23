"use client";

/**
 * Website Management → Legal Pages: the agency website's own Privacy Policy
 * and Terms & Conditions. Each saves straight away; the footer shows its link
 * while it is switched on and has text (see services/agencyLegalService).
 */

import React, { useEffect, useState } from "react";
import { Eye, FileText, Loader2, Save, Sparkles } from "lucide-react";
import { toast } from "sonner";
import {
  AGENCY_LEGAL_KINDS,
  AGENCY_LEGAL_LIMITS,
  AGENCY_LEGAL_META,
  legalStarterText,
  type AgencyLegalKind,
  type AgencyLegalPageData,
} from "@/lib/agencyLegal";
import { confirmPopup } from "@/components/website-management/SignatureContentEditor";

const inputCls =
  "w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:ring-2 focus:ring-blue-500";
const labelCls = "block text-[11px] font-semibold text-slate-700 mb-1";

type Form = Pick<AgencyLegalPageData, "title" | "content" | "enabled">;

export function LegalPagesManager({
  adminId,
  settings,
  onPreview,
}: {
  adminId: string;
  /** Website settings form: company name and contact details for the starter text. */
  settings: any;
  onPreview: (path: string) => void;
}) {
  const api = `/api/website-management/legal?adminId=${encodeURIComponent(adminId)}`;
  const [pages, setPages] = useState<Record<AgencyLegalKind, AgencyLegalPageData> | null>(null);
  const [forms, setForms] = useState<Record<AgencyLegalKind, Form> | null>(null);
  const [active, setActive] = useState<AgencyLegalKind>("privacy");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    fetch(api, { cache: "no-store", credentials: "include" })
      .then((r) => r.json())
      .then((json) => {
        if (!alive) return;
        if (!json?.success) throw new Error(json?.error || "Could not load the legal pages");
        const byKind = Object.fromEntries(
          (json.data as AgencyLegalPageData[]).map((p) => [p.kind, p]),
        ) as Record<AgencyLegalKind, AgencyLegalPageData>;
        setPages(byKind);
        setForms(
          Object.fromEntries(
            AGENCY_LEGAL_KINDS.map((k) => [k, { title: byKind[k].title, content: byKind[k].content, enabled: byKind[k].enabled }]),
          ) as Record<AgencyLegalKind, Form>,
        );
      })
      .catch((err) => alive && setError(err?.message || "Could not load the legal pages"));
    return () => {
      alive = false;
    };
  }, [api]);

  if (error) {
    return <div className="p-3 rounded-lg border border-red-200 bg-red-50 text-xs text-red-700">{error}</div>;
  }
  if (!pages || !forms) {
    return (
      <div className="flex items-center gap-2 p-6 text-xs text-slate-500">
        <Loader2 className="size-4 animate-spin" /> Loading legal pages…
      </div>
    );
  }

  const meta = AGENCY_LEGAL_META[active];
  const form = forms[active];
  const saved = pages[active];
  const changed =
    form.title !== saved.title || form.content !== saved.content || form.enabled !== saved.enabled;
  const set = (patch: Partial<Form>) => setForms((f) => (f ? { ...f, [active]: { ...f[active], ...patch } } : f));
  const live = saved.enabled && saved.content.trim().length > 0;

  const switchTo = async (kind: AgencyLegalKind) => {
    if (kind === active) return;
    if (
      changed &&
      !(await confirmPopup({
        title: "Leave without saving?",
        text: `Your changes to the ${meta.title} are not saved yet. They stay here until you close the customizer.`,
        confirmText: "Switch page",
      }))
    )
      return;
    setActive(kind);
  };

  const insertStarter = async () => {
    if (
      form.content.trim() &&
      !(await confirmPopup({
        title: "Replace the text?",
        text: "The starter text replaces what is written now.",
        confirmText: "Replace",
        danger: true,
      }))
    )
      return;
    set({
      content: legalStarterText(active, {
        company: settings?.branding?.companyName?.trim() || "",
        email: settings?.contact?.email?.trim() || "",
        phone: settings?.contact?.phone?.trim() || "",
        address: [settings?.contact?.address?.trim(), settings?.contact?.city?.trim()].filter(Boolean).join(", "),
      }),
    });
  };

  const save = async () => {
    setSaving(true);
    try {
      const res = await fetch(api, {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: active, ...form }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) throw new Error(json.error || "Could not save");
      const page: AgencyLegalPageData = json.data;
      setPages((p) => (p ? { ...p, [active]: page } : p));
      setForms((f) => (f ? { ...f, [active]: { title: page.title, content: page.content, enabled: page.enabled } } : f));
      const nowLive = page.enabled && page.content.trim().length > 0;
      toast.success(nowLive ? `${meta.title} saved and shown on the website` : `${meta.title} saved (not shown on the website)`);
      if (nowLive) onPreview(meta.path);
    } catch (err: any) {
      toast.error(err?.message || "Could not save");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-sm font-bold text-slate-900">Legal Pages</h3>
        <p className="text-[11px] text-slate-500 max-w-2xl">
          Your website&apos;s own Privacy Policy and Terms &amp; Conditions. Each one gets its own page and a link at the
          bottom of the footer once it has text. Saving puts the change on the website straight away (no Go live needed).
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {AGENCY_LEGAL_KINDS.map((k) => {
          const p = pages[k];
          const on = p.enabled && p.content.trim().length > 0;
          return (
            <button
              key={k}
              type="button"
              onClick={() => void switchTo(k)}
              className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                active === k ? "border-blue-300 bg-blue-50 text-blue-700" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              <FileText className="size-3.5" />
              {AGENCY_LEGAL_META[k].title}
              <span
                className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                  on ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-500"
                }`}
              >
                {on ? "On website" : "Not shown"}
              </span>
            </button>
          );
        })}
      </div>

      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-[11px] text-slate-500">
            Page address: <span className="font-mono text-slate-700">{meta.path}</span>
            {saved.updatedAt && ` · last saved ${new Date(saved.updatedAt).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}`}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {changed && <span className="text-[11px] font-semibold text-amber-600">Not saved</span>}
            {live && (
              <button
                type="button"
                onClick={() => onPreview(meta.path)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 cursor-pointer"
              >
                <Eye className="size-3.5" /> Show page
              </button>
            )}
            <button
              type="button"
              disabled={saving || !changed}
              onClick={() => void save()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {saving ? <Loader2 className="size-3.5 animate-spin" /> : <Save className="size-3.5" />}
              Save
            </button>
          </div>
        </div>

        <label className="flex items-start gap-2.5 cursor-pointer">
          <input
            type="checkbox"
            checked={form.enabled}
            onChange={(e) => set({ enabled: e.target.checked })}
            className="mt-0.5 size-4 rounded border-slate-300 text-blue-600 cursor-pointer"
          />
          <span>
            <span className="block text-xs font-bold text-slate-900">Show on the website</span>
            <span className="block text-[11px] text-slate-500">
              Adds a &ldquo;{form.title.trim() || meta.title}&rdquo; link at the bottom of the footer (named after the
              page title below) that opens this page. Needs some text below.
            </span>
          </span>
        </label>

        <div>
          <label className={labelCls}>Page title</label>
          <input
            type="text"
            maxLength={AGENCY_LEGAL_LIMITS.title}
            value={form.title}
            placeholder={meta.title}
            onChange={(e) => set({ title: e.target.value })}
            className={inputCls}
          />
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between gap-2">
            <label className="text-[11px] font-semibold text-slate-700">Text</label>
            <button
              type="button"
              onClick={() => void insertStarter()}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-violet-700 hover:text-violet-900 cursor-pointer"
              title="Fills in a simple starting text with your company name and contact details"
            >
              <Sparkles className="size-3.5" /> Use starter text
            </button>
          </div>
          <textarea
            rows={20}
            maxLength={AGENCY_LEGAL_LIMITS.content}
            value={form.content}
            onChange={(e) => set({ content: e.target.value })}
            placeholder={`Write your ${meta.title} here, or click "Use starter text" and change it.`}
            className={`${inputCls} resize-y font-mono leading-relaxed`}
          />
          <p className="mt-1 text-[10px] text-slate-400">
            Empty line = new paragraph · ## heading · - bullet list · **bold** · [text](link). The starter text is a simple
            example only; check it fits your business (and local law) before showing it.
          </p>
        </div>
      </div>
    </div>
  );
}
