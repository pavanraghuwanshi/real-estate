/**
 * Extra website content for the "Signature Showcase (3D Ready)" template
 * (homeTemplate "template2"), managed from Website Management → Signature
 * Showcase. Stored in WebsiteSetting.siteContent.
 *
 *  - header:  top bar, custom menu, button labels
 *  - home:    hero buttons, home About section (separate from the About page),
 *             "Why clients choose us", free-listing banner, closing call to action
 *  - about:   hero, story, vision/philosophy, values, founder, verticals, SEO
 *  - contact: contact person card, extra emails, affiliations, "I'm looking to" options
 *  - footer:  link columns, localities, closing line, bottom links
 *  - pages:   custom pages (Services, a vertical, Layouts, …) built from blocks,
 *             served at /portal-page/<slug>
 *
 * Everything is optional: empty values leave the website exactly as before.
 * Nothing here is applied when another home template is selected.
 */

export interface SiteLink {
  label: string;
  href: string;
}

/**
 * Heading of the Properties / Projects page when it is opened from this menu
 * link (own menu only). Empty fields keep the page's normal wording; "-" in
 * the text hides it.
 */
export interface MenuPageHeading {
  pageTitle?: string;
  pageText?: string;
}

export type SiteMenuLink = SiteLink & MenuPageHeading;

export interface SiteMenuItem extends SiteMenuLink {
  /** Shown as a dropdown under this item (desktop) / indented (phone). */
  children: SiteMenuLink[];
}

/** Pages whose heading can be set per menu link. */
export const MENU_HEADING_PATHS = [
  "/portal-listings",
  "/portal-projects",
  "/portal-about",
  "/portal-testimonials",
  "/portal-contact",
] as const;

export interface SiteItem {
  /** Big number / short label, e.g. "400+" (optional). */
  value: string;
  title: string;
  text: string;
  /** Small tags, e.g. "Buy · Sell · Invest" (optional). */
  tags: string;
  imageUrl: string;
  link: string;
  button: string;
}

export const SITE_BLOCK_TYPES = [
  "text",
  "cards",
  "steps",
  "list",
  "chips",
  "faq",
  "cta",
  "listings",
  "enquiry",
  "offices",
] as const;
export type SiteBlockType = (typeof SITE_BLOCK_TYPES)[number];

export const SITE_BLOCK_LABELS: Record<SiteBlockType, { label: string; help: string }> = {
  text: { label: "Text", help: "Heading with one or more paragraphs." },
  cards: { label: "Cards", help: "Cards with title, text, tags and an optional button (services, offers, partners…)." },
  steps: { label: "Steps", help: "Numbered steps (How we work / How it works)." },
  list: { label: "Check list", help: "Bullet points with a tick (fees, benefits, Why choose us…)." },
  chips: { label: "Name chips", help: "Names shown as chips (clients, localities, values…)." },
  faq: { label: "FAQ", help: "Questions and answers that open on tap." },
  cta: { label: "Call to action", help: "Coloured banner with text and up to two buttons." },
  listings: { label: "Property listings", help: "Live properties from your CRM, filtered (e.g. Featured Layouts)." },
  enquiry: { label: "Enquiry form", help: "Form with name, phone and your own extra fields; arrives in Website Inquiries." },
  offices: { label: "Our offices", help: "Head office and branches from Contact & Map." },
};

export interface SiteEnquiryField {
  label: string;
  /** "text" or "select" (options separated by commas). */
  type: "text" | "select";
  options: string;
}

export interface SiteBlock {
  id: string;
  type: SiteBlockType;
  eyebrow: string;
  title: string;
  text: string;
  items: SiteItem[];
  buttons: SiteLink[];
  /** listings block */
  filter: { transactionType: string; category: string; propertyType: string; search: string; limit: number };
  /** enquiry block */
  fields: SiteEnquiryField[];
  submitLabel: string;
}

export interface SitePage {
  id: string;
  /** URL part: /portal-page/<slug> */
  slug: string;
  enabled: boolean;
  /** Name used in menus and breadcrumbs. */
  name: string;
  seoTitle: string;
  seoDescription: string;
  badge: string;
  heading: string;
  subline: string;
  heroButtons: SiteLink[];
  blocks: SiteBlock[];
}

/** One business vertical on the About page (e.g. "9PILLARS Corporate Ventures"). */
export interface AboutVertical {
  name: string;
  tagline: string;
  logoUrl: string;
  text: string;
  listLabel: string;
  list: string[];
  subTitle: string;
  subText: string;
  link: SiteLink;
}

export interface SiteContent {
  header: {
    topBarEnabled: boolean;
    topBarText: string;
    topBarLink: string;
    /** When filled, replaces the default menu. */
    menu: SiteMenuItem[];
  };
  home: {
    heroButtons: SiteLink[];
    aboutBadges: string[];
    why: { enabled: boolean; eyebrow: string; title: string; subtitle: string; items: SiteItem[] };
    register: { title: string; text: string; button: string };
    /** "Whatever you need, we're with you" journey cards (wording in Template Text); the switch hides the section. */
    journey: { enabled: boolean };
    /**
     * The home page About section, kept apart from the About page: when a
     * heading or text is filled here, the home section shows only this.
     */
    about: {
      enabled: boolean;
      eyebrow: string;
      title: string;
      text: string;
      imageUrl: string;
      yearsValue: string;
      yearsLabel: string;
      points: SiteItem[];
      button: SiteLink;
    };
    /** Closing call-to-action band; filled values replace Template Text → Contact banner. */
    cta: { title: string; text: string; buttons: SiteLink[] };
  };
  about: {
    seoTitle: string;
    seoDescription: string;
    badges: string[];
    values: { title: string; chips: string[]; text: string };
    founder: { eyebrow: string; name: string; role: string; photoUrl: string; bio: string };
    group: { title: string; text: string };
    affiliationsTitle: string;
    affiliations: string[];
    /** Top of the About page; empty = About Us tab headline / eyebrow. */
    heroEyebrow: string;
    heroTitle: string;
    /** Heading of the story card ("About Us"); empty = page wording default. */
    storyTitle: string;
    /** Story paragraphs (blank line between); empty = About Us tab story. */
    storyText: string;
    /** Cards such as Our Vision / Our Philosophy; when filled they replace Mission & Vision. */
    statements: SiteItem[];
    verticals: { eyebrow: string; title: string; intro: string; items: AboutVertical[] };
    presence: { eyebrow: string; title: string; label: string; places: string[] };
    approach: { eyebrow: string; title: string; steps: string[] };
    closing: { title: string; tagline: string; line: string };
    /** Extra sections at the end of the About page (same types as custom pages). */
    blocks: SiteBlock[];
  };
  contact: {
    person: { name: string; role: string; photoUrl: string; phone: string; emails: string[] };
    affiliations: string[];
    lookingForLabel: string;
    lookingForOptions: string[];
  };
  footer: {
    ctaTitle: string;
    ctaButton: string;
    columns: Array<{ title: string; links: SiteLink[] }>;
    localitiesTitle: string;
    localities: string[];
    bottomLinks: SiteLink[];
  };
  pages: SitePage[];
}

/* ------------------------------------------------------------------ */
/* Limits                                                              */
/* ------------------------------------------------------------------ */

export const SITE_LIMITS = {
  menu: 10,
  menuChildren: 8,
  heroButtons: 2,
  badges: 6,
  whyItems: 12,
  chips: 40,
  affiliations: 8,
  emails: 4,
  options: 12,
  footerColumns: 3,
  footerLinks: 10,
  localities: 16,
  bottomLinks: 6,
  pages: 12,
  blocks: 20,
  blockItems: 30,
  blockButtons: 2,
  fields: 10,
  verticals: 8,
  verticalList: 20,
  places: 20,
  steps: 10,
  homeAboutPoints: 6,
  ctaButtons: 3,
  statements: 6,
} as const;

/* ------------------------------------------------------------------ */
/* Normalising                                                         */
/* ------------------------------------------------------------------ */

function str(v: unknown, max = 300): string {
  if (typeof v !== "string") return "";
  return v.replace(/\r\n/g, "\n").trim().slice(0, max);
}

function bool(v: unknown, fallback: boolean): boolean {
  return typeof v === "boolean" ? v : fallback;
}

function arr(v: unknown): any[] {
  return Array.isArray(v) ? v : [];
}

/** Website links: site paths, http(s), mailto, tel, wa.me; bare domains get https://. */
export function safeHref(v: unknown): string {
  const s = str(v, 500);
  if (!s) return "";
  if (s.startsWith("#")) return s;
  if (/^(https?:\/\/|\/(?!\/)|mailto:|tel:)/i.test(s)) return s;
  if (/^[\w-]+(\.[\w-]+)+([/?#].*)?$/i.test(s)) return `https://${s}`;
  return "";
}

/** URL-safe page slug. */
export function slugify(v: unknown): string {
  return str(v, 80)
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

function uid(prefix: string) {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

function strList(v: unknown, max: number, len = 120): string[] {
  return arr(v)
    .map((x) => str(x, len))
    .filter(Boolean)
    .slice(0, max);
}

/**
 * While saving, half-filled entries (a link without its text yet, a card with
 * only a picture…) are kept so nothing the admin typed disappears; the
 * website shows only the complete ones. Set by normalizeSiteContent().
 */
let keepPartial = false;

function link(v: any): SiteLink | null {
  const label = str(v?.label, 80);
  const href = safeHref(v?.href);
  return label || (keepPartial && href) ? { label, href } : null;
}

/** A menu link with its optional page heading (kept only when written). */
function menuLink(v: any): SiteMenuLink | null {
  const l = link(v);
  if (!l) return null;
  const pageTitle = str(v?.pageTitle, 120);
  const pageText = str(v?.pageText, 400);
  return { ...l, ...(pageTitle ? { pageTitle } : {}), ...(pageText ? { pageText } : {}) };
}

function links(v: unknown, max: number): SiteLink[] {
  return arr(v).map(link).filter(Boolean).slice(0, max) as SiteLink[];
}

function item(v: any): SiteItem | null {
  const out: SiteItem = {
    value: str(v?.value, 80),
    title: str(v?.title, 160),
    text: str(v?.text, 2000),
    tags: str(v?.tags, 300),
    imageUrl: str(v?.imageUrl, 1000),
    link: safeHref(v?.link),
    button: str(v?.button, 80),
  };
  if (out.title || out.text || out.value || out.imageUrl) return out;
  return keepPartial && (out.tags || out.link || out.button) ? out : null;
}

function items(v: unknown, max: number): SiteItem[] {
  return arr(v).map(item).filter(Boolean).slice(0, max) as SiteItem[];
}

function block(v: any): SiteBlock | null {
  const type = SITE_BLOCK_TYPES.includes(v?.type) ? (v.type as SiteBlockType) : null;
  if (!type) return null;
  const limit = Number(v?.filter?.limit);
  return {
    id: str(v?.id, 40) || uid("b"),
    type,
    eyebrow: str(v?.eyebrow, 80),
    title: str(v?.title, 160),
    text: str(v?.text, 5000),
    items: items(v?.items, SITE_LIMITS.blockItems),
    buttons: links(v?.buttons, SITE_LIMITS.blockButtons),
    filter: {
      transactionType: str(v?.filter?.transactionType, 30),
      category: str(v?.filter?.category, 60),
      propertyType: str(v?.filter?.propertyType, 60),
      search: str(v?.filter?.search, 80),
      limit: Number.isFinite(limit) ? Math.min(12, Math.max(3, Math.round(limit))) : 6,
    },
    fields: arr(v?.fields)
      .map((f: any) => {
        const label = str(f?.label, 60);
        if (!label && !keepPartial) return null;
        return {
          label,
          type: f?.type === "select" ? "select" : "text",
          options: str(f?.options, 400),
        } as SiteEnquiryField;
      })
      .filter(Boolean)
      .slice(0, SITE_LIMITS.fields) as SiteEnquiryField[],
    submitLabel: str(v?.submitLabel, 80),
  };
}

function vertical(v: any): AboutVertical | null {
  const out: AboutVertical = {
    name: str(v?.name, 120),
    tagline: str(v?.tagline, 200),
    logoUrl: str(v?.logoUrl, 1000),
    text: str(v?.text, 5000),
    listLabel: str(v?.listLabel, 120),
    list: strList(v?.list, SITE_LIMITS.verticalList, 120),
    subTitle: str(v?.subTitle, 160),
    subText: str(v?.subText, 3000),
    link: { label: str(v?.link?.label, 80), href: safeHref(v?.link?.href) },
  };
  if (out.name || out.text || out.list.length) return out;
  return keepPartial && (out.tagline || out.logoUrl || out.subTitle || out.subText) ? out : null;
}

function page(v: any): SitePage | null {
  const name = str(v?.name, 80);
  const slug = slugify(v?.slug) || slugify(name);
  if ((!name || !slug) && !keepPartial) return null;
  return {
    id: str(v?.id, 40) || uid("p"),
    slug,
    enabled: bool(v?.enabled, true),
    name,
    seoTitle: str(v?.seoTitle, 160),
    seoDescription: str(v?.seoDescription, 320),
    badge: str(v?.badge, 80),
    heading: str(v?.heading, 160),
    subline: str(v?.subline, 400),
    heroButtons: links(v?.heroButtons, SITE_LIMITS.heroButtons),
    blocks: arr(v?.blocks).map(block).filter(Boolean).slice(0, SITE_LIMITS.blocks) as SiteBlock[],
  };
}

/**
 * Cleans site content. `forSaving`: keep half-filled entries and duplicate
 * page addresses as typed (the editor shows them; the website skips them).
 */
export function normalizeSiteContent(raw: any, opts: { forSaving?: boolean } = {}): SiteContent {
  const prev = keepPartial;
  keepPartial = opts.forSaving === true;
  try {
    return buildSiteContent(raw);
  } finally {
    keepPartial = prev;
  }
}

function buildSiteContent(raw: any): SiteContent {
  const h = raw?.header || {};
  const home = raw?.home || {};
  const about = raw?.about || {};
  const contact = raw?.contact || {};
  const footer = raw?.footer || {};

  // unique page slugs (first one wins)
  const seen = new Set<string>();
  const pages = (arr(raw?.pages).map(page).filter(Boolean) as SitePage[])
    .filter((p) => keepPartial || (seen.has(p.slug) ? false : (seen.add(p.slug), true)))
    .slice(0, SITE_LIMITS.pages);

  return {
    header: {
      topBarEnabled: bool(h.topBarEnabled, false),
      topBarText: str(h.topBarText, 160),
      topBarLink: safeHref(h.topBarLink),
      menu: arr(h.menu)
        .map((m: any) => {
          const l = menuLink(m);
          return l
            ? {
                ...l,
                children: arr(m?.children).map(menuLink).filter(Boolean).slice(0, SITE_LIMITS.menuChildren) as SiteMenuLink[],
              }
            : null;
        })
        .filter(Boolean)
        .slice(0, SITE_LIMITS.menu) as SiteMenuItem[],
    },
    home: {
      heroButtons: links(home.heroButtons, SITE_LIMITS.heroButtons),
      aboutBadges: strList(home.aboutBadges, SITE_LIMITS.badges, 60),
      why: {
        enabled: bool(home.why?.enabled, true),
        eyebrow: str(home.why?.eyebrow, 80),
        title: str(home.why?.title, 160),
        subtitle: str(home.why?.subtitle, 400),
        items: items(home.why?.items, SITE_LIMITS.whyItems),
      },
      journey: { enabled: bool(home.journey?.enabled, true) },
      register: {
        title: str(home.register?.title, 120),
        text: str(home.register?.text, 600),
        button: str(home.register?.button, 80),
      },
      about: {
        enabled: bool(home.about?.enabled, true),
        eyebrow: str(home.about?.eyebrow, 80),
        title: str(home.about?.title, 160),
        text: str(home.about?.text, 3000),
        imageUrl: str(home.about?.imageUrl, 1000),
        yearsValue: str(home.about?.yearsValue, 40),
        yearsLabel: str(home.about?.yearsLabel, 80),
        points: items(home.about?.points, SITE_LIMITS.homeAboutPoints),
        button: { label: str(home.about?.button?.label, 80), href: safeHref(home.about?.button?.href) },
      },
      cta: {
        title: str(home.cta?.title, 160),
        text: str(home.cta?.text, 600),
        buttons: links(home.cta?.buttons, SITE_LIMITS.ctaButtons),
      },
    },
    about: {
      seoTitle: str(about.seoTitle, 160),
      seoDescription: str(about.seoDescription, 320),
      badges: strList(about.badges, SITE_LIMITS.badges, 60),
      values: {
        title: str(about.values?.title, 120),
        chips: strList(about.values?.chips, SITE_LIMITS.chips, 60),
        text: str(about.values?.text, 1500),
      },
      founder: {
        eyebrow: str(about.founder?.eyebrow, 80),
        name: str(about.founder?.name, 120),
        role: str(about.founder?.role, 120),
        photoUrl: str(about.founder?.photoUrl, 1000),
        bio: str(about.founder?.bio, 5000),
      },
      group: { title: str(about.group?.title, 120), text: str(about.group?.text, 3000) },
      affiliationsTitle: str(about.affiliationsTitle, 120),
      affiliations: strList(about.affiliations, SITE_LIMITS.affiliations, 160),
      heroEyebrow: str(about.heroEyebrow, 80),
      heroTitle: str(about.heroTitle, 160),
      storyTitle: str(about.storyTitle, 160),
      storyText: str(about.storyText, 8000),
      statements: items(about.statements, SITE_LIMITS.statements),
      verticals: {
        eyebrow: str(about.verticals?.eyebrow, 80),
        title: str(about.verticals?.title, 160),
        intro: str(about.verticals?.intro, 1500),
        items: arr(about.verticals?.items).map(vertical).filter(Boolean).slice(0, SITE_LIMITS.verticals) as AboutVertical[],
      },
      presence: {
        eyebrow: str(about.presence?.eyebrow, 80),
        title: str(about.presence?.title, 160),
        label: str(about.presence?.label, 120),
        places: strList(about.presence?.places, SITE_LIMITS.places, 80),
      },
      approach: {
        eyebrow: str(about.approach?.eyebrow, 80),
        title: str(about.approach?.title, 160),
        steps: strList(about.approach?.steps, SITE_LIMITS.steps, 160),
      },
      closing: {
        title: str(about.closing?.title, 120),
        tagline: str(about.closing?.tagline, 160),
        line: str(about.closing?.line, 200),
      },
      blocks: arr(about.blocks).map(block).filter(Boolean).slice(0, SITE_LIMITS.blocks) as SiteBlock[],
    },
    contact: {
      person: {
        name: str(contact.person?.name, 120),
        role: str(contact.person?.role, 120),
        photoUrl: str(contact.person?.photoUrl, 1000),
        phone: str(contact.person?.phone, 40),
        emails: strList(contact.person?.emails, SITE_LIMITS.emails, 120).filter(
          (e) => keepPartial || /\S+@\S+\.\S+/.test(e),
        ),
      },
      affiliations: strList(contact.affiliations, SITE_LIMITS.affiliations, 160),
      lookingForLabel: str(contact.lookingForLabel, 60),
      lookingForOptions: strList(contact.lookingForOptions, SITE_LIMITS.options, 80),
    },
    footer: {
      ctaTitle: str(footer.ctaTitle, 120),
      ctaButton: str(footer.ctaButton, 80),
      columns: arr(footer.columns)
        .map((c: any) => {
          const title = str(c?.title, 60);
          const l = links(c?.links, SITE_LIMITS.footerLinks);
          return title || l.length ? { title, links: l } : null;
        })
        .filter(Boolean)
        .slice(0, SITE_LIMITS.footerColumns) as SiteContent["footer"]["columns"],
      localitiesTitle: str(footer.localitiesTitle, 60),
      localities: strList(footer.localities, SITE_LIMITS.localities, 60),
      bottomLinks: links(footer.bottomLinks, SITE_LIMITS.bottomLinks),
    },
    pages,
  };
}

/* ------------------------------------------------------------------ */
/* Reading on the website                                              */
/* ------------------------------------------------------------------ */

/** True when the agency uses the Signature Showcase home template (the default). */
export function isSignatureTemplate(settings: any): boolean {
  const t = settings?.homeTemplate;
  return !t || t === "template2";
}

const EMPTY = normalizeSiteContent({});

/** Site content to apply, or the empty set when another template is selected. */
export function getSiteContent(settings: any): SiteContent {
  if (!isSignatureTemplate(settings)) return EMPTY;
  return normalizeSiteContent(settings?.siteContent);
}

/** Enabled custom page with this slug (Signature template only). */
export function findSitePage(settings: any, slug: string): SitePage | null {
  const s = slugify(slug);
  return getSiteContent(settings).pages.find((p) => p.enabled && p.slug === s) || null;
}

export function sitePagePath(slug: string) {
  return `/portal-page/${slug}`;
}

/** Splits "A · B, C | D" style text into parts. */
export function splitList(text: string): string[] {
  return text
    .split(/\s*(?:·|•|\||,|\n)\s*/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/** True for links that leave the website (open in a new tab). */
export function isExternalHref(href: string) {
  return /^https?:\/\//i.test(href);
}

/**
 * Turns an admin-entered link into a website href: site paths get the
 * ?agency=… tenant query (on the platform domain), others are left alone.
 */
export function resolveSiteHref(
  href: string,
  appendTenant: (path: string) => string,
): string {
  if (!href) return "";
  if (href.startsWith("/") && !href.startsWith("//")) {
    const [pathAndQuery, hash] = href.split("#");
    const out = appendTenant(pathAndQuery || "/");
    return hash ? `${out}#${hash}` : out;
  }
  return href;
}

/** Path part of a menu link ("/portal-blog?x#y" → "/portal-blog"). */
const linkPath = (href: unknown) => String(href ?? "").split(/[?#]/)[0].replace(/\/+$/, "");

const TENANT_PARAMS = new Set(["agency", "adminid"]);
/** Filter part of a link / page address, comparable: "transactionType=sale&category=commercial". */
function filterKey(params: URLSearchParams | Record<string, string | undefined>, ignore: Set<string>) {
  const entries =
    params instanceof URLSearchParams ? [...params.entries()] : Object.entries(params).map(([k, v]) => [k, v ?? ""]);
  return entries
    .map(([k, v]) => [k.toLowerCase(), String(v).trim().toLowerCase()])
    .filter(([k, v]) => v && !ignore.has(k))
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([k, v]) => `${k}=${v}`)
    .join("&");
}

/**
 * Own-menu heading for the Properties / Projects page: the menu link (top item
 * or dropdown page) that opens exactly this page with these filters, when it
 * has a heading written. Null → the page keeps its normal wording.
 */
export function menuPageHeading(
  settings: any,
  path: string,
  current: Record<string, string | undefined>,
): { title: string; text: string } | null {
  const menu = getSiteContent(settings).header.menu;
  if (!menu.length) return null;
  // paging, sorting and the tenant never change which menu link this is
  const here = filterKey(current, new Set([...TENANT_PARAMS, "page", "sort"]));
  const all: SiteMenuLink[] = menu.flatMap((m) => [m, ...m.children]);
  for (const l of all) {
    if (!l.pageTitle && !l.pageText) continue;
    const [p, q = ""] = l.href.split("#")[0].split("?");
    if (p.replace(/\/+$/, "") !== path) continue;
    if (filterKey(new URLSearchParams(q), new Set([...TENANT_PARAMS, "page", "sort"])) === here) {
      return { title: l.pageTitle || "", text: l.pageText || "" };
    }
  }
  return null;
}

/** Whether a custom menu (top items or dropdown pages) links to this page. */
export function menuHasLink(menu: unknown, path: string): boolean {
  if (!Array.isArray(menu)) return false;
  return menu.some(
    (m: any) =>
      linkPath(m?.href) === path ||
      (Array.isArray(m?.children) && m.children.some((c: any) => linkPath(c?.href) === path)),
  );
}

/** The custom menu without any link to this page (a dropdown keeps its other pages). */
export function removeMenuLink(menu: unknown, path: string): SiteMenuItem[] {
  if (!Array.isArray(menu)) return [];
  const out: SiteMenuItem[] = [];
  for (const m of menu as any[]) {
    const children = (Array.isArray(m?.children) ? m.children : []).filter((c: any) => linkPath(c?.href) !== path);
    const wasLink = linkPath(m?.href) === path;
    // an item that only opened this page goes; other items are left as they are
    if (wasLink && children.length === 0) continue;
    out.push({ ...m, href: wasLink ? "" : m?.href || "", children });
  }
  return out;
}

/** Ready-made website links offered in the customizer's link fields. */
export function sitePresetLinks(pages: Array<{ name: string; slug: string }> = []): SiteLink[] {
  return [
    { label: "Home", href: "/portal-properties" },
    { label: "All properties", href: "/portal-listings" },
    { label: "Buy (for sale)", href: "/portal-listings?transactionType=Sale" },
    { label: "Rent", href: "/portal-listings?transactionType=Rent" },
    { label: "Lease", href: "/portal-listings?transactionType=Lease" },
    { label: "Commercial spaces", href: "/portal-listings?category=Commercial" },
    { label: "Commercial for sale", href: "/portal-listings?category=Commercial&transactionType=Sale" },
    { label: "Commercial for lease", href: "/portal-listings?category=Commercial&transactionType=Lease" },
    { label: "Projects", href: "/portal-projects" },
    { label: "About", href: "/portal-about" },
    { label: "Client stories", href: "/portal-testimonials" },
    { label: "Blog", href: "/portal-blog" },
    { label: "Privacy Policy", href: "/portal-legal/privacy-policy" },
    { label: "Terms & Conditions", href: "/portal-legal/terms-and-conditions" },
    { label: "Contact", href: "/portal-contact" },
    { label: "Our offices (contact page)", href: "/portal-contact#offices" },
    ...pages.map((p) => ({ label: `Page: ${p.name}`, href: sitePagePath(p.slug) })),
  ];
}

export function emptyAboutVertical(): AboutVertical {
  return {
    name: "",
    tagline: "",
    logoUrl: "",
    text: "",
    listLabel: "",
    list: [],
    subTitle: "",
    subText: "",
    link: { label: "", href: "" },
  };
}

export function emptySiteItem(): SiteItem {
  return { value: "", title: "", text: "", tags: "", imageUrl: "", link: "", button: "" };
}

export function emptySiteBlock(type: SiteBlockType): SiteBlock {
  return {
    id: uid("b"),
    type,
    eyebrow: "",
    title: "",
    text: "",
    items: [],
    buttons: [],
    filter: { transactionType: "", category: "", propertyType: "", search: "", limit: 6 },
    fields:
      type === "enquiry"
        ? [
            { label: "I am a", type: "select", options: "Buyer, Seller, Tenant, Owner" },
            { label: "Locality", type: "text", options: "" },
          ]
        : [],
    submitLabel: "",
  };
}

export function emptySitePage(name = "New page"): SitePage {
  return {
    id: uid("p"),
    slug: slugify(name),
    enabled: true,
    name,
    seoTitle: "",
    seoDescription: "",
    badge: "",
    heading: name,
    subline: "",
    heroButtons: [],
    blocks: [],
  };
}
