/**
 * Building blocks of the agency website blog (/portal-blog): post card and
 * article body. See lib/blog for the article text format.
 */

import React from "react";
import Link from "next/link";
import { ArrowRight, CalendarDays, Clock3, ImageIcon } from "lucide-react";
import {
  blogContentBlocks,
  blogInline,
  formatBlogDate,
  type BlogPostSummary,
} from "@/lib/blog";
import type { SiteText } from "@/lib/siteText";

/** Text with **bold** and [links](…) (no HTML is injected). */
export function BlogInlineText({ text }: { text: string }) {
  return (
    <>
      {blogInline(text).map((part, i) =>
        part.kind === "bold" ? (
          <strong key={i} className="font-semibold text-slate-900">
            {part.text}
          </strong>
        ) : part.kind === "link" ? (
          <a
            key={i}
            href={part.href}
            {...(/^https?:\/\//i.test(part.href) ? { target: "_blank", rel: "noopener noreferrer" } : {})}
            className="font-semibold underline decoration-2 underline-offset-2 hover:opacity-80"
            style={{ color: "var(--ink-green)", textDecorationColor: "var(--brass)" }}
          >
            {part.text}
          </a>
        ) : (
          <React.Fragment key={i}>{part.text}</React.Fragment>
        ),
      )}
    </>
  );
}

/** The article: headings, paragraphs, lists, quotes and pictures. */
export function BlogArticleBody({ content }: { content: string }) {
  return (
    <div className="text-[16px] sm:text-[17px] leading-[1.8] text-slate-700">
      {blogContentBlocks(content).map((block, i) => {
        switch (block.kind) {
          case "h2":
            return (
              <h2 key={i} className="mt-10 mb-3 text-2xl sm:text-[28px] font-semibold tracking-tight text-slate-900 first:mt-0">
                <BlogInlineText text={block.text} />
              </h2>
            );
          case "h3":
            return (
              <h3 key={i} className="mt-8 mb-2 text-xl font-semibold tracking-tight text-slate-900 first:mt-0">
                <BlogInlineText text={block.text} />
              </h3>
            );
          case "quote":
            return (
              <blockquote
                key={i}
                className="my-7 rounded-r-2xl border-l-4 px-5 py-4 text-lg font-medium italic text-slate-800 whitespace-pre-line"
                style={{ borderColor: "var(--brass)", background: "color-mix(in srgb, var(--brass) 8%, white)" }}
              >
                <BlogInlineText text={block.text} />
              </blockquote>
            );
          case "ul":
          case "ol": {
            const List = block.kind === "ul" ? "ul" : "ol";
            return (
              <List
                key={i}
                className={`my-5 space-y-2 pl-6 ${block.kind === "ul" ? "list-disc" : "list-decimal"} marker:font-semibold`}
              >
                {block.items.map((item, j) => (
                  <li key={j} className="pl-1 marker:text-[color:var(--brass)]">
                    <BlogInlineText text={item} />
                  </li>
                ))}
              </List>
            );
          }
          case "img":
            return (
              <figure key={i} className="my-8">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={block.url} alt={block.caption || ""} loading="lazy" className="w-full rounded-[20px] border border-slate-200 object-cover" />
                {block.caption && <figcaption className="mt-2 text-center text-sm text-slate-500">{block.caption}</figcaption>}
              </figure>
            );
          default:
            return (
              <p key={i} className="my-5 whitespace-pre-line first:mt-0">
                <BlogInlineText text={block.text} />
              </p>
            );
        }
      })}
    </div>
  );
}

/** Blog card: cover with date badge, category / author, title, summary, Read more. */
export function BlogCard({ post, href, w }: { post: BlogPostSummary; href: string; w: SiteText }) {
  const meta = [post.category, post.authorName].filter(Boolean);
  return (
    <Link
      href={href}
      className="group flex h-full flex-col overflow-hidden rounded-[22px] border border-slate-200/80 bg-white transition-all hover:-translate-y-1 hover:shadow-[0_24px_50px_-28px_rgba(15,23,42,0.4)]"
    >
      <div className="relative aspect-[16/9] overflow-hidden bg-slate-100">
        {post.coverImageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={post.coverImageUrl}
            alt={post.title}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
          />
        ) : (
          <div
            className="grid h-full w-full place-items-center text-white/70"
            style={{ background: "linear-gradient(135deg, var(--deep-green), var(--ink-green))" }}
          >
            <ImageIcon className="size-10" strokeWidth={1.4} />
          </div>
        )}
        {post.publishedAt && (
          <span className="absolute right-3 top-3 rounded-lg bg-slate-950/85 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur">
            {formatBlogDate(post.publishedAt, "short")}
          </span>
        )}
        {!post.published && (
          <span className="absolute left-3 top-3 rounded-lg bg-amber-400 px-2.5 py-1 text-[11px] font-bold text-slate-950">
            Not published
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col p-5">
        {meta.length > 0 && (
          <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">{meta.join(" / ")}</div>
        )}
        <h3 className="mt-2 text-lg font-semibold leading-snug tracking-tight text-slate-900 line-clamp-2">{post.title}</h3>
        {post.excerpt && <p className="mt-2 text-sm leading-relaxed text-slate-500 line-clamp-3">{post.excerpt}</p>}
        <div className="mt-auto flex items-center justify-between gap-3 pt-5">
          <span
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-3.5 py-1.5 text-xs font-semibold text-slate-800 transition-colors group-hover:border-slate-900 group-hover:bg-slate-900 group-hover:text-white"
          >
            {w("pw_blog_read_more")} <ArrowRight className="size-3.5" />
          </span>
          <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
            <Clock3 className="size-3.5" /> {w("pw_blog_read_time", { n: post.readMinutes })}
          </span>
        </div>
      </div>
    </Link>
  );
}

/** Date · reading time · author line under an article title. */
export function BlogMeta({
  date,
  minutes,
  author,
  w,
  light = false,
}: {
  date: string | null;
  minutes: number;
  author?: string;
  w: SiteText;
  light?: boolean;
}) {
  const muted = light ? "text-white/75" : "text-slate-500";
  return (
    <div className={`flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm ${muted}`}>
      {date && (
        <span className="inline-flex items-center gap-1.5">
          <CalendarDays className="size-4" /> {formatBlogDate(date)}
        </span>
      )}
      <span className="inline-flex items-center gap-1.5">
        <Clock3 className="size-4" /> {w("pw_blog_read_time", { n: minutes })}
      </span>
      {author && <span className="font-semibold">{author}</span>}
    </div>
  );
}
