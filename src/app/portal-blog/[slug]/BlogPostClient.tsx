"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, Link2, MessageCircle } from "lucide-react";
import { appendTenantQuery } from "@/lib/portalUtils";
import { getSiteText } from "@/lib/siteText";
import { blogReadMinutes, type BlogPostData, type BlogPostSummary } from "@/lib/blog";
import { BlogArticleBody, BlogCard, BlogMeta } from "@/components/portal/BlogParts";
import { Reveal } from "@/components/portal/site-ui";

/** Full blog article: title, cover, text, share buttons, contact box and more articles. */
export function BlogPostClient({
  post,
  related,
  settings,
  agencySlug,
  adminId,
  isCustomDomain,
}: {
  post: BlogPostData;
  related: BlogPostSummary[];
  settings?: any;
  agencySlug?: string;
  adminId?: string;
  isCustomDomain: boolean;
}) {
  const company = settings?.branding?.companyName?.trim() || "";
  const w = getSiteText(settings, { company });
  const tenant = isCustomDomain ? {} : agencySlug ? { agency: agencySlug } : adminId ? { adminId } : {};
  const blogHref = appendTenantQuery("/portal-blog", tenant);
  const [copied, setCopied] = useState(false);

  const shareWhatsApp = () => {
    const text = `${post.title} ${window.location.href}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard blocked: nothing to do */
    }
  };

  return (
    <article className="pb-16">
      {/* Title */}
      <header className="bg-white border-b border-slate-200/70">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 pt-8 sm:pt-12 pb-8">
          <Link
            href={blogHref}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-slate-900"
          >
            <ArrowLeft className="size-4" /> {w("pw_blog_back")}
          </Link>
          <div className="mt-6 flex flex-wrap items-center gap-2">
            {post.category && (
              <span
                className="inline-flex rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em]"
                style={{ background: "color-mix(in srgb, var(--brass) 14%, white)", color: "var(--brass)" }}
              >
                {post.category}
              </span>
            )}
            {!post.published && (
              <span className="inline-flex rounded-full bg-amber-400 px-3 py-1 text-[11px] font-bold text-slate-950">
                Not published · only visible in the preview
              </span>
            )}
          </div>
          <h1 className="mt-4 text-3xl sm:text-5xl font-semibold leading-[1.12] tracking-tight text-slate-900">
            {post.title}
          </h1>
          {post.excerpt && <p className="mt-4 text-lg leading-relaxed text-slate-600">{post.excerpt}</p>}
          <div className="mt-6">
            <BlogMeta date={post.publishedAt} minutes={blogReadMinutes(post.content)} author={post.authorName} w={w} />
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        {post.coverImageUrl && (
          <Reveal>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={post.coverImageUrl}
              alt={post.title}
              className="mt-8 w-full rounded-[28px] border border-slate-200 object-cover shadow-[0_30px_60px_-36px_rgba(15,23,42,0.5)]"
            />
          </Reveal>
        )}

        <div className="mt-10 rounded-[28px] bg-white border border-slate-200/70 px-5 py-8 sm:px-12 sm:py-12">
          <BlogArticleBody content={post.content} />

          {/* Share */}
          <div className="mt-10 flex flex-wrap items-center gap-2 border-t border-slate-200 pt-6">
              {w("pw_blog_share") && <span className="mr-1 text-sm font-semibold text-slate-700">{w("pw_blog_share")}</span>}
              <button
                type="button"
                onClick={shareWhatsApp}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-emerald-400 hover:text-emerald-700 cursor-pointer"
              >
                <MessageCircle className="size-3.5" /> WhatsApp
              </button>
              <button
                type="button"
                onClick={() => void copyLink()}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-slate-400 cursor-pointer"
              >
                {copied ? <Check className="size-3.5 text-emerald-600" /> : <Link2 className="size-3.5" />}
                {copied ? "Copied" : "Copy link"}
              </button>
            </div>
        </div>

        {/* Contact box */}
        {(w("pw_blog_cta_title") || w("pw_blog_cta_text")) && (
          <Reveal>
            <div
              className="mt-10 rounded-[28px] p-7 sm:p-10 text-white flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5"
              style={{
                background:
                  "radial-gradient(ellipse at 90% 0%, color-mix(in srgb, var(--brass) 45%, transparent), transparent 60%), linear-gradient(135deg, var(--deep-green), var(--ink-green))",
              }}
            >
              <div>
                {w("pw_blog_cta_title") && <div className="text-xl sm:text-2xl font-semibold">{w("pw_blog_cta_title")}</div>}
                {w("pw_blog_cta_text") && <p className="mt-1.5 text-sm sm:text-base text-white/80">{w("pw_blog_cta_text")}</p>}
              </div>
              {w("pw_blog_cta_button") && (
                <Link
                  href={appendTenantQuery("/portal-contact", tenant)}
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-white px-5 py-3 text-sm font-semibold text-slate-900 hover:bg-slate-100"
                >
                  {w("pw_blog_cta_button")} <ArrowRight className="size-4" />
                </Link>
              )}
            </div>
          </Reveal>
        )}
      </div>

      {/* More articles */}
      {related.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 mt-16">
          <div className="mb-6 flex items-end justify-between gap-3">
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900">{w("pw_blog_related")}</h2>
            <Link href={blogHref} className="inline-flex items-center gap-1 text-sm font-semibold" style={{ color: "var(--brass)" }}>
              {w("pw_blog_all")} <ArrowRight className="size-4" />
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {related.map((r, i) => (
              <Reveal key={r.id} delay={i * 0.05}>
                <BlogCard post={r} href={appendTenantQuery(`/portal-blog/${encodeURIComponent(r.slug)}`, tenant)} w={w} />
              </Reveal>
            ))}
          </div>
        </section>
      )}
    </article>
  );
}
