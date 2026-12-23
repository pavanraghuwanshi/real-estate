import React from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Building2, FileText } from "lucide-react";
import type { LegalPageSlug } from "@/models/LegalPage";
import { getLegalPage, LEGAL_PAGE_DEFAULTS, type LegalPageData } from "@/services/legalPageService";

export async function loadLegalPage(slug: LegalPageSlug): Promise<LegalPageData> {
  try {
    return await getLegalPage(slug);
  } catch (err) {
    console.error(`Failed to load legal page "${slug}":`, err);
    return { slug, title: LEGAL_PAGE_DEFAULTS[slug].title, content: "", externalUrl: "", updatedAt: null };
  }
}

/** Plain text → headings, bullet lists and paragraphs (no HTML is ever injected). */
function renderContent(content: string) {
  const blocks = content.replace(/\r\n/g, "\n").split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean);
  return blocks.map((block, i) => {
    if (block.startsWith("## ")) {
      return <h3 key={i} className="mt-8 text-lg font-semibold text-slate-900">{block.slice(3)}</h3>;
    }
    if (block.startsWith("# ")) {
      return <h2 key={i} className="mt-10 text-xl font-bold tracking-tight text-slate-900 first:mt-0">{block.slice(2)}</h2>;
    }
    const lines = block.split("\n");
    if (lines.every((l) => /^[-*]\s+/.test(l.trim()))) {
      return (
        <ul key={i} className="mt-4 list-disc space-y-1.5 pl-6 text-[15px] leading-7 text-slate-600 marker:text-slate-400">
          {lines.map((l, j) => <li key={j}>{l.trim().replace(/^[-*]\s+/, "")}</li>)}
        </ul>
      );
    }
    return (
      <p key={i} className="mt-4 text-[15px] leading-7 text-slate-600">
        {lines.map((l, j) => (
          <React.Fragment key={j}>
            {j > 0 && <br />}
            {l}
          </React.Fragment>
        ))}
      </p>
    );
  });
}

export async function LegalPageView({ slug }: { slug: LegalPageSlug }) {
  const page = await loadLegalPage(slug);
  if (page.externalUrl) redirect(page.externalUrl);

  const other = slug === "privacy-policy" ? "terms-and-conditions" : "privacy-policy";
  const updated = page.updatedAt
    ? new Date(page.updatedAt).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })
    : null;

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-gradient-to-br from-blue-600 to-indigo-600 text-white">
              <Building2 className="h-5 w-5" />
            </div>
            <span className="text-sm font-bold tracking-tight text-slate-900">Real Estate CRM</span>
          </div>
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 transition hover:text-blue-600"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to sign in
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-6 py-12">
        <div className="mb-8">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-blue-600">Legal</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">{page.title}</h1>
          {updated && <p className="mt-2 text-sm text-slate-500">Last updated {updated}</p>}
        </div>

        <article className="rounded-[16px] border border-slate-200 bg-white p-8 shadow-sm sm:p-10">
          {page.content.trim() ? (
            renderContent(page.content)
          ) : (
            <div className="flex flex-col items-center py-12 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-[12px] bg-slate-100">
                <FileText className="h-6 w-6 text-slate-400" />
              </div>
              <p className="mt-4 text-base font-semibold text-slate-800">This page is being prepared</p>
              <p className="mt-1 max-w-sm text-sm text-slate-500">
                Our {page.title.toLowerCase()} will be published here soon. Please check back later.
              </p>
            </div>
          )}
        </article>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 text-sm text-slate-500">
          <span>&copy; {new Date().getFullYear()} Real Estate CRM</span>
          <Link href={LEGAL_PAGE_DEFAULTS[other].path} className="font-medium text-slate-600 hover:text-blue-600">
            {LEGAL_PAGE_DEFAULTS[other].title}
          </Link>
        </div>
      </main>
    </div>
  );
}
