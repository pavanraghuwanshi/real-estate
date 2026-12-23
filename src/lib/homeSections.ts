/**
 * Extra home page sections managed from Website Management → Home Sections:
 *
 *  - Latest Properties (For Sale / For Rent tabs, filled automatically from the CRM)
 *  - Our Services
 *  - Our Business Verticals
 *  - Strategic Collaborations
 *  - Our Presence
 *  - Our Clients & Partners
 *
 * Every list section is shown on the website only when it is switched on and
 * has at least one item. They appear on all three home templates.
 */

export type HomeListSectionKey =
  | "services"
  | "verticals"
  | "collaborations"
  | "presence"
  | "clients";

export const HOME_SERVICE_ICONS = [
  "home",
  "building",
  "key",
  "handshake",
  "landmark",
  "briefcase",
  "factory",
  "map",
  "scale",
  "wallet",
  "chart",
  "shield",
  "users",
  "hammer",
  "globe",
  "sparkles",
] as const;
export type HomeServiceIcon = (typeof HOME_SERVICE_ICONS)[number];

export interface HomeSectionItem {
  title: string;
  /** Tagline / location / cities / client type, depending on the section. */
  subtitle?: string;
  description?: string;
  /** Logo or picture. */
  imageUrl?: string;
  /** Website or page link (opens in a new tab when it is external). */
  link?: string;
  /** Services only: icon shown when there is no picture. */
  icon?: HomeServiceIcon;
}

/**
 * Clients & Partners only: how the list is shown.
 *  - "cards":   name and logo tiles in a grid (the original look)
 *  - "marquee": logos only, scrolling slowly right to left
 */
export type HomeClientsDisplay = "cards" | "marquee";
export const HOME_CLIENTS_DISPLAYS: readonly HomeClientsDisplay[] = ["cards", "marquee"];

export interface HomeListSection {
  enabled: boolean;
  eyebrow: string;
  title: string;
  subtitle: string;
  items: HomeSectionItem[];
  /** Clients & Partners only (see HomeClientsDisplay); other sections ignore it. */
  display?: HomeClientsDisplay;
}

export interface HomeLatestSection {
  enabled: boolean;
  eyebrow: string;
  title: string;
  subtitle: string;
  /** Properties shown per tab. */
  limit: number;
}

export interface HomeSections {
  latestProperties: HomeLatestSection;
  services: HomeListSection;
  verticals: HomeListSection;
  collaborations: HomeListSection;
  presence: HomeListSection;
  clients: HomeListSection;
}

/** How each list section is labelled in the CRM editor and what its fields mean. */
export const HOME_LIST_SECTION_META: Record<
  HomeListSectionKey,
  {
    label: string;
    help: string;
    itemLabel: string;
    maxItems: number;
    fields: {
      title: string;
      subtitle?: string;
      description?: string;
      image?: string;
      link?: string;
      icon?: boolean;
    };
    defaults: { eyebrow: string; title: string; subtitle: string };
  }
> = {
  services: {
    label: "Our Services",
    help: "The services your company offers (e.g. property buying, leasing, land acquisition…).",
    itemLabel: "Service",
    maxItems: 16,
    fields: {
      title: "Service name *",
      description: "Short description",
      image: "Picture (optional)",
      link: "Link (optional)",
      icon: true,
    },
    defaults: { eyebrow: "What we do", title: "Our Services", subtitle: "" },
  },
  verticals: {
    label: "Business Verticals",
    help: "Your group companies / brands (e.g. 9PILLARS Corporate Ventures, NagpurBhumi.com).",
    itemLabel: "Vertical",
    maxItems: 8,
    fields: {
      title: "Name *",
      subtitle: "Tagline",
      description: "Description",
      image: "Logo",
      link: "Website link",
    },
    defaults: { eyebrow: "Our group", title: "Our Business Verticals", subtitle: "" },
  },
  collaborations: {
    label: "Strategic Collaborations",
    help: "Partner firms you work with (e.g. Goldcrest Real Estate Dubai, Lighthouse Luxury).",
    itemLabel: "Collaboration",
    maxItems: 8,
    fields: {
      title: "Partner name *",
      subtitle: "Location (e.g. Dubai, UAE)",
      description: "Description",
      image: "Logo",
      link: "Website link",
    },
    defaults: { eyebrow: "Partnerships", title: "Strategic Collaborations", subtitle: "" },
  },
  presence: {
    label: "Our Presence",
    help: "Countries / regions where you operate (e.g. India, Dubai) with their cities.",
    itemLabel: "Location",
    maxItems: 8,
    fields: {
      title: "Country / region *",
      subtitle: "Cities (e.g. Nagpur · Mumbai · Pune)",
      description: "Description / office address",
      image: "Picture (optional)",
      link: "Map / page link (optional)",
    },
    defaults: { eyebrow: "Where we are", title: "Our Presence", subtitle: "" },
  },
  clients: {
    label: "Clients & Partners",
    help: "Developers and corporate clients you have worked with. Logos look best.",
    itemLabel: "Client",
    maxItems: 40,
    fields: {
      title: "Client name *",
      subtitle: "Type (e.g. Developer, Corporate)",
      image: "Logo",
      link: "Website link (optional)",
    },
    defaults: { eyebrow: "Trusted by", title: "Our Clients & Partners", subtitle: "" },
  },
};

export const HOME_LIST_SECTION_KEYS = Object.keys(HOME_LIST_SECTION_META) as HomeListSectionKey[];

/** Latest Properties subtitle as shown: own text, else the default; "-" hides it. */
export function latestSubtitle(subtitle?: string): string {
  const own = (subtitle || "").trim();
  if (own === "-") return "";
  return own || DEFAULT_LATEST_SECTION.subtitle;
}

export const DEFAULT_LATEST_SECTION: HomeLatestSection = {
  enabled: true,
  eyebrow: "Fresh on the market",
  title: "Latest Properties",
  // shown while the agency's subtitle is empty; "-" hides it (see latestSubtitle)
  subtitle: "The newest homes and spaces for sale and rent, added as soon as they are listed.",
  limit: 6,
};

const str = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);

/** Only http(s), site-relative, mailto and tel links are kept. */
export function safeLink(v: unknown): string {
  const s = str(v, 500);
  if (!s) return "";
  if (/^(https?:\/\/|\/|mailto:|tel:)/i.test(s)) return s;
  if (/^[\w-]+(\.[\w-]+)+([/?#].*)?$/i.test(s)) return `https://${s}`;
  return "";
}

function normalizeItem(raw: any, key: HomeListSectionKey): HomeSectionItem | null {
  const title = str(raw?.title, 120);
  const item: HomeSectionItem = {
    title,
    subtitle: str(raw?.subtitle, 160),
    description: str(raw?.description, 1000),
    imageUrl: str(raw?.imageUrl, 1000),
    link: safeLink(raw?.link),
  };
  // keep anything the admin filled in (e.g. a client logo without a name)
  if (!item.title && !item.imageUrl && !item.description && !item.subtitle) return null;
  if (key === "services") {
    item.icon = (HOME_SERVICE_ICONS as readonly string[]).includes(raw?.icon)
      ? raw.icon
      : "home";
  }
  return item;
}

function normalizeListSection(raw: any, key: HomeListSectionKey): HomeListSection {
  const meta = HOME_LIST_SECTION_META[key];
  const items = Array.isArray(raw?.items)
    ? raw.items
        .map((it: any) => normalizeItem(it, key))
        .filter(Boolean)
        .slice(0, meta.maxItems)
    : [];
  const section: HomeListSection = {
    enabled: raw?.enabled !== false,
    // An empty heading falls back to the default so the section never loses its title
    eyebrow: raw?.eyebrow === undefined ? meta.defaults.eyebrow : str(raw.eyebrow, 60),
    title: str(raw?.title, 100) || meta.defaults.title,
    subtitle: str(raw?.subtitle, 300),
    items: items as HomeSectionItem[],
  };
  if (key === "clients") {
    section.display = HOME_CLIENTS_DISPLAYS.includes(raw?.display) ? raw.display : "cards";
  }
  return section;
}

/** Clean, complete settings for every extra section (safe for any input). */
export function normalizeHomeSections(raw: unknown): HomeSections {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, any>;
  const latest = r.latestProperties || {};
  const limit = Number(latest.limit);
  const out = {
    latestProperties: {
      enabled: latest.enabled !== false,
      eyebrow:
        latest.eyebrow === undefined ? DEFAULT_LATEST_SECTION.eyebrow : str(latest.eyebrow, 60),
      title: str(latest.title, 100) || DEFAULT_LATEST_SECTION.title,
      // kept as written ("" = default wording, "-" = hidden): resolved by latestSubtitle()
      subtitle: str(latest.subtitle, 300),
      limit: Number.isFinite(limit) ? Math.min(12, Math.max(3, Math.round(limit))) : 6,
    },
  } as HomeSections;
  for (const key of HOME_LIST_SECTION_KEYS) {
    out[key] = normalizeListSection(r[key], key);
  }
  return out;
}

/** A list section is shown when switched on and it has items. */
export function isListSectionVisible(section: HomeListSection | undefined): boolean {
  return Boolean(section?.enabled && section.items.length > 0);
}
