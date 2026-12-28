/**
 * Everything a project's public page shows beyond the basic CRM fields:
 * configurations & prices, plans, specifications, connectivity, gallery,
 * investment and legal information, plus the "Show on website" tick of every
 * field. Edited in the Create / Edit project form, stored on `Project.pageContent`.
 *
 * Pure helpers only (no database), shared by the API, the public website and
 * the editor.
 */

/* ------------------------------------------------------------------ */
/* Choices                                                             */
/* ------------------------------------------------------------------ */

export const PROJECT_CATEGORIES = [
  "Residential",
  "Commercial",
  "Industrial",
  "Warehousing",
  "Investment",
] as const;

export const PROJECT_STATUSES = [
  "New Launch",
  "Under Construction",
  "Ready to Move",
  "Sold Out",
] as const;

export const AVAILABILITY_OPTIONS = ["Available", "Limited Availability", "Sold Out"] as const;
export const AREA_TYPES = ["Carpet area", "Built-up area", "Super built-up area", "Plot area"] as const;

/** Most "Available types" the project form offers. */
export const MAX_PROJECT_TYPES = 8;
/** Fields of one available type with their own "Show on website" tick (the price has `showPrice`). */
export const TYPE_FIELDS = ["kind", "area", "totalUnits", "availableUnits", "availability", "towerFloor", "details"] as const;
export type TypeField = (typeof TYPE_FIELDS)[number];

export const PLAN_KINDS = ["master", "tower", "floor", "unit", "site", "plot"] as const;
export type PlanKind = (typeof PLAN_KINDS)[number];

export const GALLERY_KINDS = ["photo", "render", "sample", "progress"] as const;
export type GalleryKind = (typeof GALLERY_KINDS)[number];

export const VIDEO_KINDS = ["walkthrough", "drone", "tour"] as const;
export type VideoKind = (typeof VIDEO_KINDS)[number];

export const NEARBY_KINDS = [
  "School",
  "College",
  "Hospital",
  "Retail",
  "Business hub",
  "Railway station",
  "Airport",
  "Highway / road",
  "Landmark",
] as const;

/** Budget filter of the public listing: value = "min-max" in rupees. */
export const BUDGET_RANGES = [
  { value: "0-2500000", label: "Under ₹ 25 L" },
  { value: "2500000-5000000", label: "₹ 25 L – 50 L" },
  { value: "5000000-10000000", label: "₹ 50 L – 1 Cr" },
  { value: "10000000-20000000", label: "₹ 1 Cr – 2 Cr" },
  { value: "20000000-50000000", label: "₹ 2 Cr – 5 Cr" },
  { value: "50000000-", label: "Above ₹ 5 Cr" },
] as const;

/**
 * Every single field with a "Show on website" tick, and whether it is ticked
 * until staff change it. Lists (configurations, plans, gallery…) have the tick
 * on each row instead.
 */
export const WEBSITE_FIELD_DEFAULTS = {
  // basic project fields
  developerName: true,
  projectType: true,
  status: true,
  furnishing: false,
  amenities: true,
  price: true,
  priceNote: true,
  carpetArea: true,
  areaDescription: true,
  city: true,
  reraNumber: true,
  address: false,
  map: true,
  socialMedia: true,
  aboutUs: true,
  brochure: true,
  // project details
  category: true,
  description: true,
  highlights: true,
  landArea: true,
  towers: true,
  floors: true,
  units: true,
  launchDate: true,
  possessionDate: true,
  completionNote: true,
  constructionStage: true,
  constructionProgress: true,
  constructionDetails: true,
  developerLogo: true,
  developerAbout: true,
  developerCredentials: true,
  bookingAmount: true,
  priceList: true,
  facilities: true,
  locality: true,
  investmentHighlights: true,
  growthFactors: true,
  rental: true,
  returns: true,
  investmentOptions: true,
  developerClaims: true,
  advisorView: true,
  reraUrl: true,
  legalNotes: true,
  verifiedAt: true,
} as const;
export type WebsiteField = keyof typeof WEBSITE_FIELD_DEFAULTS;
export type WebsiteFieldTicks = Record<WebsiteField, boolean>;

/* ------------------------------------------------------------------ */
/* Shape                                                               */
/* ------------------------------------------------------------------ */

/** A list row; hidden rows never leave the CRM. */
interface Tickable {
  showOnWebsite: boolean;
}
/** One available type: 2 BHK flat, ground floor shop, office, plot… */
export interface ProjectConfiguration extends Tickable {
  name: string;
  /** What it is used as: Flat, Commercial, Plot… */
  kind: string;
  areaType: string;
  area: string;
  /** Rupees. Only sent to the website when showPrice is on. */
  price?: number;
  showPrice: boolean;
  towerFloor: string;
  availability: string;
  totalUnits: string;
  availableUnits: string;
  details: string;
  /** Anything else staff want to add, each with its own tick. */
  extras: LabelValue[];
  show: Record<TypeField, boolean>;
}
export interface LabelValue extends Tickable {
  label: string;
  value: string;
}
export interface ProjectSpecification extends LabelValue {
  group: string;
}
export interface ProjectPlan extends Tickable {
  kind: PlanKind;
  title: string;
  imageUrl: string;
  pdfUrl: string;
}
export interface ProjectNearby extends Tickable {
  kind: string;
  name: string;
  distance: string;
  approximate: boolean;
}
export interface ProjectGalleryItem extends Tickable {
  kind: GalleryKind;
  url: string;
  caption: string;
}
export interface ProjectVideo extends Tickable {
  kind: VideoKind;
  title: string;
  url: string;
}

export interface ProjectPageContent {
  /** "Show on website" ticks. */
  show: WebsiteFieldTicks;
  category: string;
  status: string;
  tags: string[];
  locality: string;
  highlights: string[];
  developer: { about: string; logoUrl: string; credentials: string[] };
  facts: { landArea: string; towers: string; floors: string; units: string };
  construction: { details: string; stage: string; progress?: number };
  completionNote: string;
  configurations: ProjectConfiguration[];
  paymentPlans: LabelValue[];
  bookingAmount: string;
  additionalCharges: LabelValue[];
  priceListUrl: string;
  pricesChangeOften: boolean;
  plans: ProjectPlan[];
  facilities: string[];
  specifications: ProjectSpecification[];
  nearby: ProjectNearby[];
  gallery: ProjectGalleryItem[];
  videos: ProjectVideo[];
  investment: {
    highlights: string[];
    growthFactors: string[];
    rental: string;
    returns: string;
    returnsBasis: string;
    options: string;
    developerClaims: string;
    advisorView: string;
  };
  legal: { reraUrl: string; notes: string };
}

/* ------------------------------------------------------------------ */
/* Cleaning                                                            */
/* ------------------------------------------------------------------ */

const MAX_ROWS = 60;

const str = (v: unknown, max = 200) =>
  typeof v === "string" ? v.trim().slice(0, max) : typeof v === "number" ? String(v) : "";

const obj = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};

const lines = (v: unknown, max = 240): string[] => {
  const raw = Array.isArray(v) ? v : typeof v === "string" ? v.split("\n") : [];
  return Array.from(new Set(raw.map((x) => str(x, max)).filter(Boolean))).slice(0, MAX_ROWS);
};

const rows = <T,>(v: unknown, map: (r: Record<string, unknown>) => T | null): T[] =>
  (Array.isArray(v) ? v : [])
    .map((r) => map(obj(r)))
    .filter((r): r is T => r !== null)
    .slice(0, MAX_ROWS);

const oneOf = <T extends string>(v: unknown, list: readonly T[], fallback: T): T =>
  (list as readonly string[]).includes(String(v)) ? (v as T) : fallback;

const positive = (v: unknown): number | undefined => {
  if (v === "" || v === null || v === undefined) return undefined;
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : undefined;
};

/** Only web links and our own uploaded files: blocks javascript: and data: links. */
export function safeUrl(v: unknown): string {
  const s = str(v, 1000);
  if (/^https?:\/\/[^\s"'<>]+$/i.test(s)) return s;
  return /^\/(?!\/)[^\s"'<>\\]*$/.test(s) ? s : "";
}

/** Any saved or submitted value → a complete, trimmed page content object. */
export function normalizePageContent(raw: unknown): ProjectPageContent {
  const c = obj(raw);
  const developer = obj(c.developer);
  const facts = obj(c.facts);
  const construction = obj(c.construction);
  const investment = obj(c.investment);
  const legal = obj(c.legal);
  const ticks = obj(c.show);
  const show = Object.fromEntries(
    Object.entries(WEBSITE_FIELD_DEFAULTS).map(([key, byDefault]) => [
      key,
      typeof ticks[key] === "boolean" ? ticks[key] : byDefault,
    ]),
  ) as WebsiteFieldTicks;
  // saved before every field had its own tick
  if (ticks.address === undefined && c.showExactAddress === true) show.address = true;
  if (c.priceOnRequest === true) show.price = false;
  const showOnWebsite = (r: Record<string, unknown>) => r.showOnWebsite !== false;
  const progress =
    construction.progress === "" || construction.progress === null || construction.progress === undefined
      ? NaN
      : Number(construction.progress);
  const labelValue = (r: Record<string, unknown>): LabelValue | null => {
    const label = str(r.label, 120);
    const value = str(r.value, 600);
    return label || value ? { label, value, showOnWebsite: showOnWebsite(r) } : null;
  };

  return {
    show,
    category: str(c.category, 40),
    status: str(c.status, 40),
    tags: lines(c.tags, 40).slice(0, 20),
    locality: str(c.locality, 80),
    highlights: lines(c.highlights),
    developer: {
      about: str(developer.about, 4000),
      logoUrl: safeUrl(developer.logoUrl),
      credentials: lines(developer.credentials),
    },
    facts: {
      landArea: str(facts.landArea, 60),
      towers: str(facts.towers, 60),
      floors: str(facts.floors, 60),
      units: str(facts.units, 60),
    },
    construction: {
      details: str(construction.details, 4000),
      stage: str(construction.stage, 160),
      ...(Number.isFinite(progress) ? { progress: Math.min(100, Math.max(0, Math.round(progress))) } : {}),
    },
    completionNote: str(c.completionNote, 300),
    configurations: rows(c.configurations, (r) => {
      const kind = str(r.kind, 60);
      const name = str(r.name, 80) || kind;
      if (!name) return null;
      const price = positive(r.price);
      const ticks = obj(r.show);
      return {
        name,
        kind,
        areaType: oneOf(r.areaType, AREA_TYPES, "Carpet area"),
        area: str(r.area, 60),
        ...(price ? { price } : {}),
        showPrice: r.showPrice !== false && c.priceOnRequest !== true,
        towerFloor: str(r.towerFloor, 100),
        availability: oneOf(r.availability, AVAILABILITY_OPTIONS, "Available"),
        totalUnits: str(r.totalUnits, 20),
        availableUnits: str(r.availableUnits, 20),
        details: str(r.details, 1000),
        extras: rows(r.extras, labelValue),
        show: Object.fromEntries(TYPE_FIELDS.map((f) => [f, ticks[f] !== false])) as Record<TypeField, boolean>,
        showOnWebsite: showOnWebsite(r),
      };
    }),
    paymentPlans: rows(c.paymentPlans, labelValue),
    bookingAmount: str(c.bookingAmount, 120),
    additionalCharges: rows(c.additionalCharges, labelValue),
    priceListUrl: safeUrl(c.priceListUrl),
    pricesChangeOften: c.pricesChangeOften === true,
    plans: rows(c.plans, (r) => {
      const imageUrl = safeUrl(r.imageUrl);
      const pdfUrl = safeUrl(r.pdfUrl);
      if (!imageUrl && !pdfUrl) return null;
      return { kind: oneOf(r.kind, PLAN_KINDS, "floor"), title: str(r.title, 120), imageUrl, pdfUrl, showOnWebsite: showOnWebsite(r) };
    }),
    facilities: lines(c.facilities, 120),
    specifications: rows(c.specifications, (r) => {
      const base = labelValue(r);
      return base ? { ...base, group: str(r.group, 60) } : null;
    }),
    nearby: rows(c.nearby, (r) => {
      const name = str(r.name, 120);
      return name
        ? {
            kind: oneOf(r.kind, NEARBY_KINDS, "Landmark"),
            name,
            distance: str(r.distance, 40),
            approximate: r.approximate !== false,
            showOnWebsite: showOnWebsite(r),
          }
        : null;
    }),
    gallery: rows(c.gallery, (r) => {
      const url = safeUrl(r.url);
      return url ? { kind: oneOf(r.kind, GALLERY_KINDS, "photo"), url, caption: str(r.caption, 160), showOnWebsite: showOnWebsite(r) } : null;
    }),
    videos: rows(c.videos, (r) => {
      const url = safeUrl(r.url);
      return url ? { kind: oneOf(r.kind, VIDEO_KINDS, "walkthrough"), title: str(r.title, 120), url, showOnWebsite: showOnWebsite(r) } : null;
    }),
    investment: {
      highlights: lines(investment.highlights),
      growthFactors: lines(investment.growthFactors),
      rental: str(investment.rental, 2000),
      returns: str(investment.returns, 2000),
      returnsBasis: str(investment.returnsBasis, 1000),
      options: str(investment.options, 2000),
      developerClaims: str(investment.developerClaims, 3000),
      advisorView: str(investment.advisorView, 3000),
    },
    legal: { reraUrl: safeUrl(legal.reraUrl), notes: str(legal.notes, 3000) },
  };
}

/**
 * Content rules from the client's brief that must hold before saving:
 * returns need a source, and no guaranteed-return claims.
 */
export function pageContentProblem(content: ProjectPageContent): string | null {
  const inv = content.investment;
  if (inv.returns && !inv.returnsBasis) {
    return "Expected returns need a source: fill in “What the figures are based on”, or clear the expected returns.";
  }
  const promise =
    /\b(guarantee(?:d|s)?|assured|risk[- ]free)\s+(?:\S+\s+){0,2}?(returns?|rent(?:al)?|income|yield|appreciation|profits?|roi)\b/i;
  const texts = [
    ...inv.highlights,
    ...inv.growthFactors,
    inv.rental,
    inv.returns,
    inv.options,
    inv.developerClaims,
    inv.advisorView,
    ...content.highlights,
  ];
  for (const text of texts) {
    // each sentence on its own; "no guaranteed returns" is a disclaimer, not a promise
    for (const sentence of text.split(/[.\n;!]+/)) {
      if (promise.test(sentence) && !/\b(no|not|never|without|cannot|don't|doesn't)\b/i.test(sentence)) {
        return `Please remove the guaranteed-return claim: “${sentence.trim().slice(0, 90)}”.`;
      }
    }
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* What the website shows                                              */
/* ------------------------------------------------------------------ */

/** Chosen category, or the closest match for the CRM project type. */
export function resolveProjectCategory(category?: string, projectType?: string): string {
  if (category?.trim()) return category.trim();
  const t = (projectType || "").trim();
  const l = t.toLowerCase();
  if (/warehous|godown|logistic/.test(l)) return "Warehousing";
  if (/industr|factory/.test(l)) return "Industrial";
  if (/invest|pre-?leased/.test(l)) return "Investment";
  if (/commerc|office|retail|shop|showroom/.test(l)) return "Commercial";
  if (/residen|apartment|flat|villa|house|bungalow|bhk|township|penthouse|duplex/.test(l)) return "Residential";
  return t || "Residential";
}

/** Chosen status, or the closest match for the CRM construction status. */
export function resolveProjectStatus(status?: string, constructionStatus?: string): string {
  if (status?.trim()) return status.trim();
  const t = (constructionStatus || "").replace(/_/g, " ").trim();
  const l = t.toLowerCase();
  if (/sold/.test(l)) return "Sold Out";
  if (/under|construct|progress/.test(l)) return "Under Construction";
  if (/launch|upcoming/.test(l)) return "New Launch";
  if (/ready|complete|possession/.test(l)) return "Ready to Move";
  return t;
}

/** Page content safe to send to visitors: only what is ticked, without unapproved prices. */
export function publicPageContent(raw: unknown): ProjectPageContent {
  const c = normalizePageContent(raw);
  const { show } = c;
  const text = (field: WebsiteField, value: string) => (show[field] ? value : "");
  const list = (field: WebsiteField, value: string[]) => (show[field] ? value : []);
  const ticked = <T extends Tickable>(items: T[]) => items.filter((r) => r.showOnWebsite);
  const { progress, ...construction } = c.construction;
  return {
    ...c,
    category: text("category", c.category),
    status: text("status", c.status),
    locality: text("locality", c.locality),
    highlights: list("highlights", c.highlights),
    developer: {
      about: text("developerAbout", c.developer.about),
      logoUrl: text("developerLogo", c.developer.logoUrl),
      credentials: list("developerCredentials", c.developer.credentials),
    },
    facts: {
      landArea: text("landArea", c.facts.landArea),
      towers: text("towers", c.facts.towers),
      floors: text("floors", c.facts.floors),
      units: text("units", c.facts.units),
    },
    construction: {
      details: text("constructionDetails", construction.details),
      stage: text("constructionStage", construction.stage),
      ...(show.constructionProgress && progress !== undefined ? { progress } : {}),
    },
    completionNote: text("completionNote", c.completionNote),
    configurations: ticked(c.configurations).map(({ price, ...row }) => ({
      ...row,
      ...Object.fromEntries(TYPE_FIELDS.filter((f) => !row.show[f]).map((f) => [f, ""])),
      extras: ticked(row.extras),
      ...(price && row.showPrice ? { price } : {}),
    })),
    paymentPlans: ticked(c.paymentPlans),
    bookingAmount: text("bookingAmount", c.bookingAmount),
    additionalCharges: ticked(c.additionalCharges),
    priceListUrl: text("priceList", c.priceListUrl),
    plans: ticked(c.plans),
    facilities: list("facilities", c.facilities),
    // rows added from a preset and not filled in yet stay in the CRM
    specifications: ticked(c.specifications).filter((r) => r.value),
    nearby: ticked(c.nearby),
    gallery: ticked(c.gallery),
    videos: ticked(c.videos),
    investment: {
      highlights: list("investmentHighlights", c.investment.highlights),
      growthFactors: list("growthFactors", c.investment.growthFactors),
      rental: text("rental", c.investment.rental),
      returns: c.investment.returnsBasis ? text("returns", c.investment.returns) : "",
      returnsBasis: text("returns", c.investment.returnsBasis),
      options: text("investmentOptions", c.investment.options),
      developerClaims: text("developerClaims", c.investment.developerClaims),
      advisorView: text("advisorView", c.investment.advisorView),
    },
    legal: { reraUrl: text("reraUrl", c.legal.reraUrl), notes: text("legalNotes", c.legal.notes) },
  };
}

/**
 * Whether visitors have details to see that only the "Complete Project Page"
 * design has room for.
 */
export function hasPageDetails(content: ProjectPageContent): boolean {
  const filled = (v: unknown): boolean =>
    Array.isArray(v)
      ? v.length > 0
      : v && typeof v === "object"
        ? Object.values(v).some(filled)
        : typeof v === "number" || (typeof v === "string" && v !== "");
  const { show: _show, category: _category, status: _status, tags: _tags, locality: _locality, ...details } = content;
  return filled(details);
}

/* ------------------------------------------------------------------ */
/* Listing: filter, sort                                               */
/* ------------------------------------------------------------------ */

export interface ListableProject {
  id: string;
  name: string;
  developerName: string;
  projectType: string;
  category: string;
  constructionStatus: string;
  location: { city: string; landmark?: string };
  carpetArea?: number;
  price?: number;
  pricePerUnitArea?: number;
  featuredOnWebsite: boolean;
  homepageOrder?: number;
  createdAt: string;
  content: Pick<ProjectPageContent, "locality" | "tags" | "configurations">;
}

export interface ProjectListFilters {
  search?: string;
  city?: string;
  locality?: string;
  category?: string;
  /** Menu links use ?projectType=…, one or several separated by commas; matches the type or the category. */
  projectType?: string;
  configuration?: string;
  status?: string;
  /** "min-max" in rupees, e.g. "5000000-10000000" or "50000000-". */
  budget?: string;
}

const same = (a?: string, b?: string) =>
  (a || "").trim().replace(/\s+/g, " ").toLowerCase() === (b || "").trim().replace(/\s+/g, " ").toLowerCase();

/** Lowest and highest known price of a project; null when only "on request". */
export function projectPriceRange(p: ListableProject): { min: number; max: number } | null {
  const prices = p.content.configurations.map((c) => c.price).filter((n): n is number => Boolean(n));
  if (p.price) prices.push(p.price);
  if (!prices.length && p.pricePerUnitArea && p.carpetArea) prices.push(p.pricePerUnitArea * p.carpetArea);
  return prices.length ? { min: Math.min(...prices), max: Math.max(...prices) } : null;
}

export function filterProjects<T extends ListableProject>(projects: T[], f: ProjectListFilters): T[] {
  const words = (f.search || "").toLowerCase().split(/\s+/).filter(Boolean);
  const types = (f.projectType || "").split(",").map((t) => t.trim()).filter(Boolean);
  const budget = /^(\d+)-(\d*)$/.exec(f.budget || "");
  return projects.filter((p) => {
    if (f.city && !same(p.location.city, f.city)) return false;
    if (f.locality && !same(p.content.locality || p.location.landmark, f.locality)) return false;
    if (f.category && !same(p.category, f.category)) return false;
    if (types.length && !types.some((t) => same(p.projectType, t) || same(p.category, t))) return false;
    if (f.status && !same(p.constructionStatus, f.status)) return false;
    if (f.configuration && !p.content.configurations.some((c) => same(c.name, f.configuration))) return false;
    if (budget) {
      const range = projectPriceRange(p);
      const max = budget[2] ? Number(budget[2]) : Infinity;
      if (!range || range.max < Number(budget[1]) || range.min > max) return false;
    }
    if (words.length) {
      const text = [
        p.name,
        p.developerName,
        p.projectType,
        p.category,
        p.constructionStatus,
        p.location.city,
        p.location.landmark,
        p.content.locality,
        ...p.content.tags,
        ...p.content.configurations.map((c) => c.name),
      ]
        .join(" ")
        .toLowerCase();
      if (!words.every((word) => text.includes(word))) return false;
    }
    return true;
  });
}

/** Featured first, then the homepage order set in the CRM, then newest. */
export function sortProjects<T extends ListableProject>(projects: T[]): T[] {
  const order = (p: T) => p.homepageOrder || Number.MAX_SAFE_INTEGER;
  return [...projects].sort(
    (a, b) =>
      Number(b.featuredOnWebsite) - Number(a.featuredOnWebsite) ||
      order(a) - order(b) ||
      b.createdAt.localeCompare(a.createdAt),
  );
}

/** Values the filter bar offers: only what the agency's projects really have. */
export function projectFacets(projects: ListableProject[]) {
  const unique = (values: Array<string | undefined>) => {
    const seen = new Map<string, string>();
    for (const v of values) {
      const text = (v || "").trim().replace(/\s+/g, " ");
      if (text && !seen.has(text.toLowerCase())) seen.set(text.toLowerCase(), text);
    }
    return Array.from(seen.values()).sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
  };
  return {
    cities: unique(projects.map((p) => p.location.city)),
    localities: unique(projects.map((p) => p.content.locality || p.location.landmark)),
    categories: unique(projects.map((p) => p.category)),
    statuses: unique(projects.map((p) => p.constructionStatus)),
    configurations: unique(projects.flatMap((p) => p.content.configurations.map((c) => c.name))),
  };
}
export type ProjectFacets = ReturnType<typeof projectFacets>;

/** Similar projects: same category counts most, then city, configuration and price. */
export function pickRelatedProjects<T extends ListableProject>(current: T, all: T[], limit = 3): T[] {
  const range = projectPriceRange(current);
  const names = new Set(current.content.configurations.map((c) => c.name.toLowerCase()));
  const score = (p: T) => {
    const other = projectPriceRange(p);
    return (
      (same(p.category, current.category) ? 4 : 0) +
      (same(p.location.city, current.location.city) ? 3 : 0) +
      (p.content.configurations.some((c) => names.has(c.name.toLowerCase())) ? 2 : 0) +
      (range && other && other.min <= range.max * 1.3 && other.max >= range.min * 0.7 ? 1 : 0)
    );
  };
  return sortProjects(all.filter((p) => p.id !== current.id && !same(p.constructionStatus, "Sold Out")))
    .map((p) => ({ p, s: score(p) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s)
    .slice(0, limit)
    .map((x) => x.p);
}

/* ------------------------------------------------------------------ */
/* Web address                                                         */
/* ------------------------------------------------------------------ */

/** Typed web address → lower-case words joined with "-" ("_" is kept for older links). */
export function cleanProjectSlug(value: unknown): string {
  return String(value || "")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}_]+/gu, "-")
    .replace(/^[-_]+|[-_]+$/g, "")
    .slice(0, 100);
}
