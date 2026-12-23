"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronLeft, ChevronRight, Newspaper } from "lucide-react";
import { appendTenantQuery } from "@/lib/portalUtils";
import { getSiteText } from "@/lib/siteText";
import { formatBlogDate, type BlogPostSummary } from "@/lib/blog";
import { resolveBlogPage } from "@/lib/blogPage";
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

  // Heading (Website Management → Blog → Blog page heading) and its optional picture
  const hero = resolveBlogPage(settings);
  const sideImage = hero.imageUrl && hero.imageMode === "side" ? hero.imageUrl : "";
  const bgImage = hero.imageUrl && hero.imageMode === "background" ? hero.imageUrl : "";

  // Featured box: the post marked featured, else the newest (only with enough posts to fill
  // the page, and not when a side picture takes its place)
  const featured = !sideImage && posts.length >= 4 ? posts.find((p) => p.featured) || posts[0] : null;
  const twoColumns = Boolean(featured || sideImage);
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

  return (
    <div className="pb-16">
      {/* Heading + featured article / picture */}
      <section
        className={`relative border-b border-slate-200/70 ${bgImage ? "overflow-hidden bg-slate-900" : "bg-white"}`}
      >
        {bgImage && (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={bgImage} alt="" className="absolute inset-0 h-full w-full object-cover" />
            <div
              className="absolute inset-0"
              style={{ background: "linear-gradient(100deg, rgba(2,6,23,0.85) 0%, rgba(2,6,23,0.6) 55%, rgba(2,6,23,0.35) 100%)" }}
            />
          </>
        )}
        <div
          className={`relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid gap-8 items-center ${
            bgImage ? "py-16 sm:py-24" : "py-12 sm:py-16"
          } ${twoColumns ? "lg:grid-cols-12" : ""}`}
        >
          <div className={twoColumns ? "lg:col-span-7" : "max-w-3xl mx-auto text-center"}>
            {hero.eyebrow && (
              <span
                className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em]"
                style={
                  bgImage
                    ? { borderColor: "rgba(255,255,255,0.4)", color: "#fff", background: "rgba(255,255,255,0.1)" }
                    : { borderColor: "color-mix(in srgb, var(--brass) 45%, transparent)", color: "var(--brass)" }
                }
              >
                <Newspaper className="size-3.5" /> {hero.eyebrow}
              </span>
            )}
            <h1
              className={`mt-4 text-3xl sm:text-5xl font-semibold tracking-tight leading-[1.1] ${
                bgImage ? "text-white" : "text-slate-900"
              }`}
            >
              {hero.title}
              {hero.titleAccent && (
                <>
                  {" "}
                  <span style={{ color: "var(--brass)" }}>{hero.titleAccent}</span>
                </>
              )}
            </h1>
            {hero.subtitle && (
              <p
                className={`mt-4 text-[15px] sm:text-base leading-relaxed whitespace-pre-line ${
                  bgImage ? "text-white/85" : "text-slate-600"
                } ${twoColumns ? "max-w-xl" : ""}`}
              >
                {hero.subtitle}
              </p>
            )}
            {categories.length > 0 && (
              <div className={`mt-6 flex flex-wrap gap-2 ${twoColumns ? "" : "justify-center"}`}>
                {[{ value: "", label: allLabel }, ...categories.map((c) => ({ value: c, label: c }))].map((c) => {
                  const active = c.value.toLowerCase() === category.toLowerCase();
                  return (
                    <button
                      key={c.label}
                      type="button"
                      onClick={() => pickCategory(c.value)}
                      className={`rounded-full px-4 py-2 text-xs font-semibold transition-all cursor-pointer border ${
                        active
                          ? bgImage
                            ? "bg-white text-slate-900 border-white shadow-md"
                            : "bg-slate-900 text-white border-slate-900 shadow-md"
                          : bgImage
                            ? "bg-white/10 text-white border-white/30 hover:bg-white/20"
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

          {sideImage && (
            <Reveal className="lg:col-span-5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={sideImage}
                alt={hero.title}
                className="aspect-[4/3] w-full rounded-[28px] border border-slate-200 object-cover shadow-[0_30px_60px_-30px_rgba(15,23,42,0.5)]"
              />
            </Reveal>
          )}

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
