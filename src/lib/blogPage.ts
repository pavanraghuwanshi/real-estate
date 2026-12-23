/**
 * Heading of the website's Blog page (Website Management → Blog → "Blog page
 * heading"), stored in settings.blogPage and published with the website
 * draft (Go live). Works with every home template.
 *
 * Text fields: empty → the default wording, "-" → hidden.
 */

export type BlogHeroImageMode = "side" | "background";

export interface BlogPageSettings {
  eyebrow: string;
  title: string;
  /** Highlighted end of the heading (accent colour). */
  titleAccent: string;
  subtitle: string;
  /** Optional picture for the heading area. */
  imageUrl: string;
  /** "side": picture next to the text · "background": behind the text with a dark overlay. */
  imageMode: BlogHeroImageMode;
}

export const BLOG_PAGE_DEFAULTS: Omit<BlogPageSettings, "imageUrl" | "imageMode"> = {
  eyebrow: "Property insights",
  title: "Guides, news & insights",
  titleAccent: "for smarter property decisions.",
  subtitle: "Expert guides, market updates and practical tips for buying, selling and investing in property.",
};

export const BLOG_PAGE_LIMITS = { eyebrow: 60, title: 120, titleAccent: 120, subtitle: 400 } as const;

const str = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);

/** Clean settings as saved (text kept as written: "" = default, "-" = hidden). */
export function normalizeBlogPage(raw: unknown): BlogPageSettings {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const imageUrl = str(r.imageUrl, 1000);
  return {
    eyebrow: str(r.eyebrow, BLOG_PAGE_LIMITS.eyebrow),
    title: str(r.title, BLOG_PAGE_LIMITS.title),
    titleAccent: str(r.titleAccent, BLOG_PAGE_LIMITS.titleAccent),
    subtitle: str(r.subtitle, BLOG_PAGE_LIMITS.subtitle),
    imageUrl: /^(https?:\/\/|\/)/i.test(imageUrl) ? imageUrl : "",
    imageMode: r.imageMode === "background" ? "background" : "side",
  };
}

/** What the Blog page shows: own text, else the default; "-" hides a line. */
export function resolveBlogPage(settings: any) {
  const s = normalizeBlogPage(settings?.blogPage);
  const pick = (own: string, def: string) => (own === "-" ? "" : own || def);
  return {
    eyebrow: pick(s.eyebrow, BLOG_PAGE_DEFAULTS.eyebrow),
    // the heading never disappears completely
    title: s.title && s.title !== "-" ? s.title : BLOG_PAGE_DEFAULTS.title,
    titleAccent: pick(s.titleAccent, BLOG_PAGE_DEFAULTS.titleAccent),
    subtitle: pick(s.subtitle, BLOG_PAGE_DEFAULTS.subtitle),
    imageUrl: s.imageUrl,
    imageMode: s.imageMode,
  };
}
