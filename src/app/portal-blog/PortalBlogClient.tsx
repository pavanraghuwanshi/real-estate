"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronLeft, ChevronRight, Newspaper } from "lucide-react";
import { appendTenantQuery } from "@/lib/portalUtils";
import { getSiteText } from "@/lib/siteText";
import { formatBlogDate, type BlogPostSummary } from "@/lib/blog";
import { BlogCard } from "@/components/portal/BlogParts";
import { Reveal } from "@/components/portal/site-ui";

const PER_PAGE = 9;

/**
 * Blog page: heading with a featured article, category filter and the post
 * cards (9 per page). Clicking a card opens the full article.
 */
export function PortalBlogClient({
  posts,
  settings,
  agencySlug,
  adminId,
  isCustomDomain,
}: {
  posts: BlogPostSummary[];
  settings?: any;
  agencySlug?: string;
  adminId?: string;
  isCustomDomain: boolean;
}) {
  const company = settings?.branding?.companyName?.trim() || "";
  const w = getSiteText(settings, { company });
  const tenant = isCustomDomain ? {} : agencySlug ? { agency: agencySlug } : adminId ? { adminId } : {};
  const postHref = (slug: string) => appendTenantQuery(`/portal-blog/${encodeURIComponent(slug)}`, tenant);

  const allLabel = w("pw_blog_all") || "All";
  const categories = useMemo(() => {
    const seen = new Map<string, string>();
    for (const p of posts) {
      const c = p.category.trim();
      if (c && !seen.has(c.toLowerCase())) seen.set(c.toLowerCase(), c);
    }
    return [...seen.values()];
  }, [posts]);
  const [category, setCategory] = useState("");
  const [page, setPage] = useState(1);
  const gridRef = useRef<HTMLDivElement>(null);

  // Featured box: the post marked featured, else the newest (only with enough posts to fill the page)
  const featured = posts.length >= 4 ? posts.find((p) => p.featured) || posts[0] : null;
  const filtered = posts.filter((p) =>
    category ? p.category.trim().toLowerCase() === category.toLowerCase() : p.id !== featured?.id,
  );
  const pages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const current = Math.min(page, pages);
  const shown = filtered.slice((current - 1) * PER_PAGE, current * PER_PAGE);

  const goTo = (n: number) => {
    setPage(n);
    gridRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const pickCategory = (c: string) => {
    setCategory(c);
    setPage(1);
  };

  const accent = w("pw_blog_title_accent");

  return (
    <div className="pb-16">
      {/* Heading + featured article */}
      <section className="border-b border-slate-200/70 bg-white">
        <div
          className={`mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16 grid gap-8 items-center ${
            featured ? "lg:grid-cols-12" : ""
          }`}
        >
          <div className={featured ? "lg:col-span-7" : "max-w-3xl mx-auto text-center"}>
            {w("pw_blog_eyebrow") && (
              <span
                className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em]"
                style={{ borderColor: "color-mix(in srgb, var(--brass) 45%, transparent)", color: "var(--brass)" }}
              >
                <Newspaper className="size-3.5" /> {w("pw_blog_eyebrow")}
              </span>
            )}
            <h1 className="mt-4 text-3xl sm:text-5xl font-semibold tracking-tight text-slate-900 leading-[1.1]">
              {w("pw_blog_title")}
              {accent && (
                <>
                  {" "}
                  <span style={{ color: "var(--brass)" }}>{accent}</span>
                </>
              )}
            </h1>
            {w("pw_blog_subtitle") && (
              <p className={`mt-4 text-[15px] sm:text-base leading-relaxed text-slate-600 ${featured ? "max-w-xl" : ""}`}>
                {w("pw_blog_subtitle")}
              </p>
            )}
            {categories.length > 0 && (
              <div className={`mt-6 flex flex-wrap gap-2 ${featured ? "" : "justify-center"}`}>
                {[{ value: "", label: allLabel }, ...categories.map((c) => ({ value: c, label: c }))].map((c) => {
                  const active = c.value.toLowerCase() === category.toLowerCase();
                  return (
                    <button
                      key={c.label}
                      type="button"
                      onClick={() => pickCategory(c.value)}
                      className={`rounded-full px-4 py-2 text-xs font-semibold transition-all cursor-pointer border ${
                        active
                          ? "bg-slate-900 text-white border-slate-900 shadow-md"
                          : "bg-white text-slate-600 border-slate-200 hover:border-slate-400"
                      }`}
                    >
                      {c.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {featured && (
            <Reveal className="lg:col-span-5">
              <Link
                href={postHref(featured.slug)}
                className="group block rounded-[24px] border border-slate-200 bg-white p-6 sm:p-7 shadow-[0_24px_50px_-32px_rgba(15,23,42,0.45)] transition-transform hover:-translate-y-1"
              >
                <span
                  className="inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em]"
                  style={{ background: "color-mix(in srgb, var(--brass) 14%, white)", color: "var(--brass)" }}
                >
                  {w("pw_blog_featured")}
                </span>
                <div className="mt-3 text-xs text-slate-400">
                  {[formatBlogDate(featured.publishedAt), w("pw_blog_read_time", { n: featured.readMinutes })]
                    .filter(Boolean)
                    .join(" · ")}
                </div>
                <h2 className="mt-2 text-xl sm:text-2xl font-semibold leading-snug tracking-tight text-slate-900">
                  {featured.title}
                </h2>
                {featured.excerpt && (
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-500 line-clamp-3">{featured.excerpt}</p>
                )}
                <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold" style={{ color: "var(--brass)" }}>
                  {w("pw_blog_read_more")}
                  <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
                </span>
              </Link>
            </Reveal>
          )}
        </div>
      </section>

      {/* Post cards */}
      <div ref={gridRef} className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-12 scroll-mt-28">
        {shown.length === 0 ? (
          <div className="rounded-[28px] border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
            <Newspaper className="mx-auto size-10 text-slate-300" strokeWidth={1.4} />
            <p className="mt-4 text-sm text-slate-500">{w("pw_blog_empty")}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {shown.map((post, i) => (
              <Reveal key={post.id} delay={Math.min(i, 5) * 0.05}>
                <BlogCard post={post} href={postHref(post.slug)} w={w} />
              </Reveal>
            ))}
          </div>
        )}

        {pages > 1 && (
          <nav className="mt-12 flex items-center justify-center gap-1.5" aria-label="Blog pages">
            <button
              type="button"
              onClick={() => goTo(current - 1)}
              disabled={current === 1}
              className="grid size-9 place-items-center rounded-full border border-slate-200 bg-white text-slate-600 hover:border-slate-400 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              aria-label="Previous page"
            >
              <ChevronLeft className="size-4" />
            </button>
            {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => goTo(n)}
                aria-current={n === current ? "page" : undefined}
                className={`size-9 rounded-full text-sm font-semibold transition cursor-pointer ${
                  n === current ? "bg-slate-900 text-white" : "border border-slate-200 bg-white text-slate-600 hover:border-slate-400"
                }`}
              >
                {n}
              </button>
            ))}
            <button
              type="button"
              onClick={() => goTo(current + 1)}
              disabled={current === pages}
              className="grid size-9 place-items-center rounded-full border border-slate-200 bg-white text-slate-600 hover:border-slate-400 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              aria-label="Next page"
            >
              <ChevronRight className="size-4" />
            </button>
          </nav>
        )}
      </div>
    </div>
  );
}
