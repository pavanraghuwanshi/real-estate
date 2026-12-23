/**
 * Agency website blog (Website Management → Blog): shared types, input
 * cleaning and the article text format. Safe for client and server.
 *
 * Article text format (plain text, no HTML is ever injected):
 *  - an empty line starts a new paragraph
 *  - "## Heading" / "### Smaller heading"
 *  - lines starting with "- ", "• " or "* " → bullet list; "1. " → numbered list
 *  - "> text" → highlighted quote
 *  - "![caption](https://…/image.jpg)" on its own line → picture
 *  - inside text: **bold** and [link text](https://…)
 */

import { slugify } from "@/lib/siteContent";

export const BLOG_LIMITS = {
  title: 160,
  category: 40,
  excerpt: 400,
  content: 60000,
  author: 80,
  seoTitle: 160,
  seoDescription: 320,
  postsPerAgency: 300,
} as const;

/** A post as the customizer and the website receive it. */
export interface BlogPostData {
  id: string;
  slug: string;
  title: string;
  category: string;
  excerpt: string;
  coverImageUrl: string;
  content: string;
  authorName: string;
  published: boolean;
  featured: boolean;
  publishedAt: string | null;
  seoTitle: string;
  seoDescription: string;
  createdAt: string | null;
  updatedAt: string | null;
}

/** Post card data for the blog list (no article text). */
export type BlogPostSummary = Omit<BlogPostData, "content" | "seoTitle" | "seoDescription"> & {
  readMinutes: number;
};

export type BlogPostInput = Partial<
  Pick<
    BlogPostData,
    | "slug"
    | "title"
    | "category"
    | "excerpt"
    | "coverImageUrl"
    | "content"
    | "authorName"
    | "published"
    | "featured"
    | "publishedAt"
    | "seoTitle"
    | "seoDescription"
  >
>;

const str = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);

/** Only http(s) and site-relative addresses are kept for pictures. */
export function safeImageUrl(v: unknown): string {
  const s = str(v, 1000);
  return /^(https?:\/\/|\/)/i.test(s) ? s : "";
}

/** Cleans what the customizer sends (slug made from the title when empty). */
export function cleanBlogInput(raw: any) {
  const title = str(raw?.title, BLOG_LIMITS.title);
  const slug = slugify(raw?.slug) || slugify(title);
  const date = raw?.publishedAt ? new Date(raw.publishedAt) : null;
  return {
    title,
    slug,
    category: str(raw?.category, BLOG_LIMITS.category),
    excerpt: str(raw?.excerpt, BLOG_LIMITS.excerpt),
    coverImageUrl: safeImageUrl(raw?.coverImageUrl),
    content: String(raw?.content ?? "").replace(/\r\n/g, "\n").slice(0, BLOG_LIMITS.content),
    authorName: str(raw?.authorName, BLOG_LIMITS.author),
    published: raw?.published === true,
    featured: raw?.featured === true,
    publishedAt: date && !Number.isNaN(date.getTime()) ? date : null,
    seoTitle: str(raw?.seoTitle, BLOG_LIMITS.seoTitle),
    seoDescription: str(raw?.seoDescription, BLOG_LIMITS.seoDescription),
  };
}

/** Plain text of the article (formatting marks removed), e.g. for summaries. */
export function blogPlainText(content: string): string {
  return (content || "")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/^\s*(#{1,3}|[-•*>]|\d+[.)])\s+/gm, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Card summary: the excerpt, else the start of the article. */
export function blogExcerpt(post: { excerpt?: string; content?: string }, max = 180): string {
  if (post.excerpt?.trim()) return post.excerpt.trim();
  const text = blogPlainText(post.content || "");
  return text.length > max ? `${text.slice(0, max).replace(/\s+\S*$/, "")}…` : text;
}

/** About 200 words a minute, at least 1. */
export function blogReadMinutes(content: string): number {
  const words = blogPlainText(content).split(" ").filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

export function formatBlogDate(d: string | null | undefined, style: "short" | "long" = "long"): string {
  if (!d) return "";
  const date = new Date(d);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(
    "en-IN",
    style === "short" ? { day: "numeric", month: "short" } : { day: "numeric", month: "long", year: "numeric" },
  );
}

/* ------------------------------------------------------------------ */
/* Article text → blocks                                               */
/* ------------------------------------------------------------------ */

export type BlogBlock =
  | { kind: "h2" | "h3" | "p" | "quote"; text: string }
  | { kind: "ul" | "ol"; items: string[] }
  | { kind: "img"; url: string; caption: string };

const IMG_LINE = /^!\[([^\]]*)\]\(([^)\s]+)\)$/;
const BULLET = /^[-•*]\s+/;
const NUMBERED = /^\d+[.)]\s+/;

export function blogContentBlocks(content: string): BlogBlock[] {
  const blocks: BlogBlock[] = [];
  let para: string[] = [];
  let list: { kind: "ul" | "ol"; items: string[] } | null = null;
  let quote: string[] = [];
  const flush = () => {
    if (para.length) blocks.push({ kind: "p", text: para.join("\n") });
    if (list) blocks.push(list);
    if (quote.length) blocks.push({ kind: "quote", text: quote.join("\n") });
    para = [];
    list = null;
    quote = [];
  };
  for (const raw of (content || "").replace(/\r\n/g, "\n").split("\n")) {
    const line = raw.trim();
    if (!line) {
      flush();
      continue;
    }
    const img = line.match(IMG_LINE);
    if (img) {
      flush();
      const url = safeImageUrl(img[2]);
      if (url) blocks.push({ kind: "img", url, caption: img[1].trim() });
      continue;
    }
    if (line.startsWith("### ")) {
      flush();
      blocks.push({ kind: "h3", text: line.slice(4).trim() });
      continue;
    }
    if (/^#{1,2}\s+/.test(line)) {
      flush();
      blocks.push({ kind: "h2", text: line.replace(/^#{1,2}\s+/, "").trim() });
      continue;
    }
    if (line.startsWith(">")) {
      // a quote never shares a block with a paragraph or list (they flush the quote first)
      if (para.length || list) flush();
      quote.push(line.replace(/^>\s?/, ""));
      continue;
    }
    const listKind = BULLET.test(line) ? "ul" : NUMBERED.test(line) ? "ol" : null;
    if (listKind) {
      if (para.length || quote.length || (list && list.kind !== listKind)) flush();
      if (!list) list = { kind: listKind, items: [] };
      list.items.push(line.replace(listKind === "ul" ? BULLET : NUMBERED, ""));
      continue;
    }
    if (list || quote.length) flush();
    para.push(line);
  }
  flush();
  return blocks;
}

export type BlogInline = { kind: "text" | "bold"; text: string } | { kind: "link"; text: string; href: string };

/** **bold** and [text](link) inside a line; links only http(s), mailto, tel or site-relative. */
export function blogInline(text: string): BlogInline[] {
  const out: BlogInline[] = [];
  const re = /\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push({ kind: "text", text: text.slice(last, m.index) });
    if (m[1] !== undefined) out.push({ kind: "bold", text: m[1] });
    else if (/^(https?:\/\/|\/|mailto:|tel:)/i.test(m[3])) out.push({ kind: "link", text: m[2], href: m[3] });
    else out.push({ kind: "text", text: m[2] });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ kind: "text", text: text.slice(last) });
  return out;
}
