"use client";

import React, { useMemo, useState } from "react";
import { toast } from "sonner";
import { ExternalLink, FileText, Link2, Save, Scale, ShieldCheck } from "lucide-react";
import type { LegalPageData } from "@/services/legalPageService";

const PAGE_META: Record<LegalPageData["slug"], { label: string; path: string; icon: typeof ShieldCheck }> = {
  "privacy-policy": { label: "Privacy Policy", path: "/privacy-policy", icon: ShieldCheck },
  "terms-and-conditions": { label: "Terms & Conditions", path: "/terms-and-conditions", icon: Scale },
};

type Draft = Pick<LegalPageData, "title" | "content" | "externalUrl">;

export function LegalPagesClient({ initialPages }: { initialPages: LegalPageData[] }) {
  const [pages, setPages] = useState(initialPages);
  const [activeSlug, setActiveSlug] = useState<LegalPageData["slug"]>(initialPages[0]?.slug ?? "privacy-policy");
  const [drafts, setDrafts] = useState<Record<string, Draft>>(() =>
    Object.fromEntries(initialPages.map((p) => [p.slug, { title: p.title, content: p.content, externalUrl: p.externalUrl }]))
  );
  const [saving, setSaving] = useState(false);

  const saved = pages.find((p) => p.slug === activeSlug)!;
  const draft = drafts[activeSlug];
  const meta = PAGE_META[activeSlug];
  const dirty = useMemo(
    () =>
      draft.title !== saved.title || draft.content !== saved.content || draft.externalUrl !== saved.externalUrl,
    [draft, saved]
  );

  const update = (patch: Partial<Draft>) =>
    setDrafts((d) => ({ ...d, [activeSlug]: { ...d[activeSlug], ...patch } }));

  const save = async () => {
    const externalUrl = draft.externalUrl.trim();
    if (externalUrl && !/^https?:\/\/\S+$/i.test(externalUrl)) {
      toast.error("The link must start with http:// or https://");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/legal-pages", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug: activeSlug, ...draft, externalUrl }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || "Failed to save");
      const next: LegalPageData = json.data;
      setPages((ps) => ps.map((p) => (p.slug === next.slug ? next : p)));
      setDrafts((d) => ({ ...d, [next.slug]: { title: next.title, content: next.content, externalUrl: next.externalUrl } }));
      toast.success(`${meta.label} saved`);
    } catch (err: any) {
      toast.error(err.message || "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Legal Pages</h1>
          <p className="mt-1 text-sm text-slate-500">
            Content for the Privacy Policy and Terms &amp; Conditions links shown on the CRM sign-in page.
          </p>
        </div>
        <a
          href={meta.path}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50"
        >
          <ExternalLink className="h-4 w-4" />
          View live page
        </a>
      </div>

      <div className="flex gap-2 border-b border-slate-200">
        {pages.map((p) => {
          const m = PAGE_META[p.slug];
          const Icon = m.icon;
          const active = p.slug === activeSlug;
          return (
            <button
              key={p.slug}
              type="button"
              onClick={() => setActiveSlug(p.slug)}
              className={`-mb-px inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
                active ? "border-blue-600 text-blue-700" : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              <Icon className="h-4 w-4" />
              {m.label}
            </button>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-5 rounded-lg border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
          <div>
            <label htmlFor="legal-title" className="block text-sm font-medium text-slate-700">
              Page title
            </label>
            <input
              id="legal-title"
              value={draft.title}
              onChange={(e) => update({ title: e.target.value })}
              placeholder={meta.label}
              maxLength={150}
              className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
            />
          </div>

          <div>
            <label htmlFor="legal-content" className="block text-sm font-medium text-slate-700">
              Content
            </label>
            <textarea
              id="legal-content"
              value={draft.content}
              onChange={(e) => update({ content: e.target.value })}
              rows={20}
              placeholder={`# Introduction\n\nWrite your ${meta.label.toLowerCase()} here.\n\n## A sub-heading\n\n- A bullet point\n- Another bullet point`}
              className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3 py-2.5 font-mono text-[13px] leading-6 text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
            />
            <p className="mt-1.5 text-xs text-slate-500">
              Leave a blank line between paragraphs. Start a line with <code># </code> for a heading,{" "}
              <code>## </code> for a sub-heading and <code>- </code> for a bullet point.
            </p>
          </div>
        </div>

        <div className="space-y-6">
          <div className="space-y-3 rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-2">
              <Link2 className="h-4 w-4 text-slate-500" />
              <label htmlFor="legal-url" className="text-sm font-medium text-slate-700">
                Use an external link instead
              </label>
            </div>
            <input
              id="legal-url"
              value={draft.externalUrl}
              onChange={(e) => update({ externalUrl: e.target.value })}
              placeholder="https://example.com/privacy"
              className="block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
            />
            <p className="text-xs leading-relaxed text-slate-500">
              Optional. When set, the link on the sign-in page opens this address and the content on the left is
              not shown. Leave empty to use the content above.
            </p>
          </div>

          <div className="space-y-3 rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-2 text-sm font-medium text-slate-700">
              <FileText className="h-4 w-4 text-slate-500" />
              Status
            </div>
            <p className="text-sm text-slate-600">
              {draft.externalUrl.trim()
                ? "Visitors are sent to the external link."
                : draft.content.trim()
                  ? "Visitors see the content you wrote."
                  : "No content yet: visitors see “This page is being prepared”."}
            </p>
            <p className="text-xs text-slate-500">
              Public address: <span className="font-mono text-slate-700">{meta.path}</span>
              <br />
              {saved.updatedAt
                ? `Last saved ${new Date(saved.updatedAt).toLocaleString("en-IN")}`
                : "Not saved yet"}
            </p>
            <button
              type="button"
              onClick={save}
              disabled={saving || !dirty}
              className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              {saving ? "Saving..." : dirty ? `Save ${meta.label}` : "Saved"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
