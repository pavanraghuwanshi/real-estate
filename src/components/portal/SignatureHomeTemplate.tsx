"use client";

/**
 * Template Design 2 — "Signature Showcase"
 *
 * A modern, image-led home layout: rounded full-bleed hero with a floating
 * pill search bar, listing cards, a bento grid for
 * projects, about/journey/testimonial storytelling and a contact CTA band.
 *
 * When `enable3d` is true (and the visitor does not prefer reduced motion)
 * the template adds pointer-driven depth parallax on the hero, 3D tilt cards
 * with glare, and a CSS-3D rotating tower scene — no WebGL dependency.
 *
 * Note: tailwind.config overrides rounded-xl/2xl/3xl to 2px, so the larger
 * radii here are written as arbitrary values (rounded-[28px] etc.).
 */

import React, { useState } from "react";
import Link from "next/link";
import {
  motion,
  useMotionTemplate,
  useReducedMotion,
} from "motion/react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ArrowUpRight,
  Bath,
  BedDouble,
  Building2,
  CalendarClock,
  ExternalLink,
  Home,
  KeyRound,
  LineChart,
  MapPin,
  Maximize2,
  MessageCircle,
  Newspaper,
  Phone,
  Quote,
  Search,
  ShieldCheck,
  Sparkles,
  Wallet,
} from "lucide-react";
import {
  SanitizedPublicProperty,
  SanitizedPublicProject,
} from "@/services/publicPortalService";
import {
  SocialMediaShowcase,
  type SocialShowcaseItem,
} from "@/components/portal/SocialMediaShowcase";
import { PropertyInquiryModal } from "@/components/property/PropertyInquiryModal";
import { FadeUp } from "@/components/motion";
import { HeroCoverMedia, Tilt3D, Tower3D } from "@/components/portal/site-ui";
import { getHeroCoverAdjust } from "@/lib/websiteHero";
import { formatPrice, formatPropertyListingPrice } from "@/lib/portalUtils";
import { shouldHideResidentialSpecsSection } from "@/lib/propertyFormHelpers";
import {
  extractYouTubeVideoId,
  getInstagramEmbedUrl,
  getSocialPlatformLabel,
} from "@/lib/socialMediaUtils";

export interface SignatureSearchQuery {
  search: string;
  transactionType: string;
  category: string;
  bedrooms: string;
  budget: string;
}

interface SignatureHomeTemplateProps {
  properties: SanitizedPublicProperty[];
  projects: SanitizedPublicProject[];
  totalListings?: number;
  settings?: any;
  agencyName?: string;
  adminId?: string;
  agencyQuerySuffix: string;
  initialSearch: SignatureSearchQuery;
  onSearch: (query: SignatureSearchQuery) => void;
  videoItems: SocialShowcaseItem[];
  youtubeChannelUrl?: string;
  newsItems: Array<{ title?: string; category?: string; url?: string }>;
  enable3d?: boolean;
}

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const tint = (percent: number, color = "var(--ink-green)") =>
  `color-mix(in srgb, ${color} ${percent}%, transparent)`;

function getTopCities<T extends { location?: { city?: string } }>(
  items: T[],
): string[] {
  const counts = new Map<string, { label: string; count: number }>();
  for (const item of items) {
    const name = item.location?.city?.trim();
    if (!name) continue;
    const key = name.toLowerCase();
    const existing = counts.get(key);
    if (existing) existing.count += 1;
    else counts.set(key, { label: name, count: 1 });
  }
  return Array.from(counts.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 5)
    .map((e) => e.label);
}

function filterByCity<T extends { location?: { city?: string } }>(
  items: T[],
  city: string,
): T[] {
  if (city === "All") return items;
  return items.filter(
    (i) => (i.location?.city?.trim() || "").toLowerCase() === city.toLowerCase(),
  );
}

function prettify(value?: string) {
  return (value || "").replace(/_/g, " ").trim();
}

function getPropertyArea(p: SanitizedPublicProperty) {
  const a = p.areaDetails;
  const value = a?.carpetArea || a?.builtUpArea || a?.superBuiltUpArea || a?.plotArea;
  return value ? `${value.toLocaleString("en-IN")} ${a?.areaUnit || "sq.ft"}` : "";
}

function getProjectPrice(p: SanitizedPublicProject) {
  if (p.pricingMode === "per_sqft" && p.pricePerUnitArea && p.pricePerUnitArea > 0) {
    return `₹ ${p.pricePerUnitArea.toLocaleString("en-IN")} / sq.ft`;
  }
  return p.price ? `From ${formatPrice(p.price)}` : "";
}

function formatPossession(date?: string) {
  if (!date) return "";
  const d = new Date(date);
  if (isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-IN", { month: "short", year: "numeric" });
}

/* ------------------------------------------------------------------ */
/* Small UI pieces                                                     */
/* ------------------------------------------------------------------ */

function SectionHeading({
  eyebrow,
  title,
  subtitle,
  action,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 mb-8">
      <div className="max-w-2xl">
        {eyebrow && (
          <span
            className="inline-flex items-center gap-2 rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em]"
            style={{ background: tint(10, "var(--brass)"), color: "var(--brass)" }}
          >
            <Sparkles className="size-3" />
            {eyebrow}
          </span>
        )}
        <h2 className="mt-3 font-sans text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900">
          {title}
        </h2>
        {subtitle && <p className="mt-2 text-sm sm:text-base text-slate-500">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

function CityPills({
  cities,
  value,
  onChange,
}: {
  cities: string[];
  value: string;
  onChange: (city: string) => void;
}) {
  if (cities.length < 2) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {["All", ...cities].map((c) => {
        const active = value.toLowerCase() === c.toLowerCase();
        return (
          <button
            key={c}
            type="button"
            onClick={() => onChange(c)}
            className={`rounded-full px-4 py-2 text-xs font-semibold transition-all cursor-pointer border ${
              active
                ? "bg-slate-900 text-white border-slate-900 shadow-md"
                : "bg-white text-slate-600 border-slate-200 hover:border-slate-400"
            }`}
          >
            {c}
          </button>
        );
      })}
    </div>
  );
}

function PillLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="group inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-900 hover:bg-slate-900 hover:text-white hover:border-slate-900 transition-colors"
    >
      {children}
      <ArrowUpRight className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
    </Link>
  );
}

function SearchField({
  icon,
  label,
  children,
}: {
  icon: React.ReactNode;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="flex items-center gap-3 rounded-[22px] px-3 py-2.5 hover:bg-slate-50 transition-colors cursor-pointer min-w-0">
      <span className="grid place-items-center size-11 shrink-0 rounded-full bg-slate-100 text-slate-700">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[11px] font-medium text-slate-500">{label}</span>
        {children}
      </span>
    </label>
  );
}

const fieldClass =
  "w-full bg-transparent text-[15px] font-semibold text-slate-900 focus:outline-none appearance-none cursor-pointer truncate placeholder:text-slate-400 placeholder:font-medium";

/* ------------------------------------------------------------------ */
/* Main template                                                       */
/* ------------------------------------------------------------------ */

export function SignatureHomeTemplate({
  properties,
  projects,
  totalListings,
  settings,
  agencyName,
  adminId,
  agencyQuerySuffix,
  initialSearch,
  onSearch,
  videoItems,
  youtubeChannelUrl,
  newsItems,
  enable3d = true,
}: SignatureHomeTemplateProps) {
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const is3d = Boolean(enable3d) && !reduceMotion;

  const [query, setQuery] = useState<SignatureSearchQuery>(initialSearch);
  const [propertyCity, setPropertyCity] = useState("All");
  const [projectCity, setProjectCity] = useState("All");
  const [inquiryProperty, setInquiryProperty] =
    useState<SanitizedPublicProperty | null>(null);

  /* ---------- content resolution ---------- */
  const hero = settings?.hero || {};
  const about = settings?.aboutUs || {};
  const contact = settings?.contact || {};
  const displayName =
    settings?.branding?.companyName?.trim() || agencyName?.trim() || "our agency";

  const heroImage: string =
    hero.coverImageUrl?.trim() ||
    properties.find((p) => p.media?.featuredImage)?.media.featuredImage ||
    projects.find((p) => p.media?.coverImage)?.media.coverImage ||
    "";

  // admin framing (position / zoom / fit / darkness) applies to an uploaded cover banner
  const heroCoverAdjust = hero.coverImageUrl?.trim() ? getHeroCoverAdjust(hero) : undefined;
  const hideHeroText = Boolean(heroCoverAdjust && !heroCoverAdjust.showText);

  const headline: string = hero.headline?.trim() || "Unlock the door to your future home";
  const headlineWords = headline.split(/\s+/);
  const splitAt = Math.max(1, headlineWords.length - 2);
  const headlineLead = headlineWords.slice(0, splitAt).join(" ");
  const headlineTail = headlineWords.slice(splitAt).join(" ");
  const subheadline: string =
    hero.subheadline?.trim() ||
    settings?.branding?.tagline?.trim() ||
    `Verified homes, plots and commercial spaces curated by ${displayName}.`;
  const trustBadges: string[] = Array.isArray(hero.trustBadges)
    ? hero.trustBadges
        .map((b: { label?: string }) => b?.label?.trim() || "")
        .filter(Boolean)
        .slice(0, 3)
    : [];

  const propertyCities = getTopCities(properties);
  const projectCities = getTopCities(projects);
  const visibleProperties = filterByCity(properties, propertyCity).slice(0, 6);
  const visibleProjects = filterByCity(projects, projectCity).slice(0, 5);

  const testimonials: Array<{
    name?: string;
    designation?: string;
    company?: string;
    description?: string;
    imageUrl?: string;
  }> = Array.isArray(settings?.testimonials)
    ? settings.testimonials.filter((t: any) => t?.description?.trim()).slice(0, 3)
    : [];

  const aboutImage: string =
    about.bannerImageUrl?.trim() ||
    properties[1]?.media?.featuredImage ||
    properties[1]?.media?.images?.[0] ||
    heroImage;
  const aboutHighlights: Array<{ title?: string; description?: string }> =
    Array.isArray(about.highlights)
      ? about.highlights.filter((h: any) => h?.title?.trim()).slice(0, 3)
      : [];
  const hasAbout = Boolean(about.headline?.trim() || about.story?.trim());

  const phone: string = contact.phone?.trim() || "";
  const whatsapp: string = (contact.whatsappNumber || "").replace(/[^\d]/g, "");

  const withSuffix = (path: string, extra?: Record<string, string>) => {
    const params = new URLSearchParams(agencyQuerySuffix.replace(/^\?/, ""));
    Object.entries(extra || {}).forEach(([k, v]) => params.set(k, v));
    const qs = params.toString();
    return qs ? `${path}?${qs}` : path;
  };

  const submitSearch = (overrides: Partial<SignatureSearchQuery> = {}) => {
    const next = { ...query, ...overrides };
    setQuery(next);
    onSearch(next);
  };

  const tabs = [
    { id: "", label: "All" },
    { id: "Sale", label: "Buy" },
    { id: "Rent", label: "Rent" },
    { id: "Lease", label: "Lease" },
    { id: "Projects", label: "Projects" },
  ];

  return (
    <div className="bg-[#f4f5f2] text-slate-900 pb-24 overflow-x-clip">
      {/* ============================== HERO ============================== */}
      <section className="px-3 sm:px-5 pt-4 sm:pt-6">
        <div
          className="relative mx-auto max-w-[1400px] overflow-hidden rounded-[28px] sm:rounded-[40px] bg-deep-green"
          style={{ perspective: 1200 }}
        >
          {/* Background layer */}
          {heroImage && heroCoverAdjust ? (
            <HeroCoverMedia src={heroImage} adjust={heroCoverAdjust} alt={`${displayName} banner`} />
          ) : heroImage ? (
            <motion.img
              src={heroImage}
              alt={`${displayName} featured property`}
              className="absolute inset-0 h-full w-full object-cover"
              initial={{ opacity: 0.6 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 1.2, ease: "easeOut" }}
            />
          ) : (
            <div
              className="absolute inset-0"
              style={{
                background:
                  "radial-gradient(ellipse at 75% 30%, color-mix(in srgb, var(--brass) 45%, transparent), transparent 55%), linear-gradient(135deg, var(--deep-green), var(--ink-green))",
              }}
            />
          )}
          {!heroCoverAdjust && (
            <>
              <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-black/10 to-black/45" />
              <div className="absolute inset-0 bg-gradient-to-r from-black/35 via-transparent to-transparent" />
            </>
          )}

          <div className="relative z-10 flex min-h-[640px] lg:min-h-[700px] flex-col justify-between gap-10 p-5 sm:p-10 lg:p-14">
            {/* Headline */}
            <div className="grid lg:grid-cols-12 gap-8 items-start">
              <motion.div
                className="lg:col-span-7"
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, ease: "easeOut" }}
              >
                {hideHeroText ? (
                  <h1 className="sr-only">{headline}</h1>
                ) : (
                <>
                {hero.eyebrowText?.trim() && (
                  <span className="inline-flex items-center gap-2 rounded-full bg-white/15 backdrop-blur-md border border-white/25 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-white">
                    <span className="size-1.5 rounded-full bg-brass" />
                    {hero.eyebrowText.trim()}
                  </span>
                )}
                <h1 className="mt-5 font-sans text-4xl sm:text-6xl lg:text-7xl leading-[1.02] tracking-tight text-white drop-shadow-[0_2px_20px_rgba(0,0,0,0.25)]">
                  <span className="font-light">{headlineLead} </span>
                  <span className="font-semibold">{headlineTail}</span>
                </h1>
                <p className="mt-5 max-w-xl text-base sm:text-lg text-white/85">{subheadline}</p>

                {trustBadges.length > 0 && (
                  <div className="mt-6 flex flex-wrap gap-2">
                    {trustBadges.map((b) => (
                      <span
                        key={b}
                        className="inline-flex items-center gap-1.5 rounded-full bg-black/25 backdrop-blur-md border border-white/20 px-3 py-1.5 text-xs font-medium text-white"
                      >
                        <ShieldCheck className="size-3.5 text-brass" />
                        {b}
                      </span>
                    ))}
                  </div>
                )}
                </>
                )}
              </motion.div>

              {/* 3D scene when there is no hero photo */}
              <div className="hidden lg:flex lg:col-span-5 justify-end">
                {!heroImage && is3d && <Tower3D scale={1.1} />}
              </div>
            </div>

            {/* Tabs + floating pill search */}
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.25, duration: 0.7, ease: "easeOut" }}
              className="space-y-3"
            >
              <div className="flex flex-wrap gap-1.5">
                {tabs.map((tab) => {
                  const active = tab.id !== "Projects" && query.transactionType === tab.id;
                  return (
                    <button
                      key={tab.label}
                      type="button"
                      onClick={() => {
                        if (tab.id === "Projects") {
                          router.push(withSuffix("/portal-projects"));
                          return;
                        }
                        setQuery((q) => ({ ...q, transactionType: tab.id }));
                      }}
                      className={`rounded-full px-4 py-2 text-xs font-semibold transition-all cursor-pointer backdrop-blur-md border ${
                        active
                          ? "bg-white text-slate-900 border-white"
                          : "bg-white/10 text-white border-white/25 hover:bg-white/25"
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  submitSearch();
                }}
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[1.3fr_1fr_1fr_1fr_auto] items-center gap-1 rounded-[28px] bg-white p-2 sm:p-3 shadow-[0_30px_80px_rgba(0,0,0,0.28)]"
              >
                <SearchField icon={<MapPin className="size-4" />} label="Location">
                  <input
                    type="text"
                    value={query.search}
                    onChange={(e) => setQuery((q) => ({ ...q, search: e.target.value }))}
                    placeholder="City, locality or project"
                    className={fieldClass}
                  />
                </SearchField>
                <SearchField icon={<Home className="size-4" />} label="Property type">
                  <select
                    value={query.category}
                    onChange={(e) => setQuery((q) => ({ ...q, category: e.target.value }))}
                    className={fieldClass}
                  >
                    <option value="">All types</option>
                    <option value="Residential">Residential</option>
                    <option value="Commercial">Commercial</option>
                    <option value="Land">Plots / Land</option>
                  </select>
                </SearchField>
                <SearchField icon={<BedDouble className="size-4" />} label="Bedrooms">
                  <select
                    value={query.bedrooms}
                    onChange={(e) => setQuery((q) => ({ ...q, bedrooms: e.target.value }))}
                    className={fieldClass}
                  >
                    <option value="">Any</option>
                    <option value="1">1 BHK</option>
                    <option value="2">2 BHK</option>
                    <option value="3">3 BHK</option>
                    <option value="4">4+ BHK</option>
                  </select>
                </SearchField>
                <SearchField icon={<Wallet className="size-4" />} label="Budget">
                  <select
                    value={query.budget}
                    onChange={(e) => setQuery((q) => ({ ...q, budget: e.target.value }))}
                    className={fieldClass}
                  >
                    <option value="">Any budget</option>
                    <option value="3000000">Up to ₹ 30 L</option>
                    <option value="5000000">Up to ₹ 50 L</option>
                    <option value="10000000">Up to ₹ 1 Cr</option>
                    <option value="25000000">Up to ₹ 2.5 Cr</option>
                  </select>
                </SearchField>
                <button
                  type="submit"
                  className="sm:col-span-2 lg:col-span-1 inline-flex items-center justify-center gap-2 rounded-[22px] bg-slate-950 px-8 py-4 text-sm font-semibold text-white hover:bg-ink-green transition-colors cursor-pointer"
                >
                  <Search className="size-4" />
                  Search
                </button>
              </form>
            </motion.div>
          </div>
        </div>
      </section>

      {/* ============================ LISTINGS ============================ */}
      {properties.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 mt-20">
          <FadeUp>
            <SectionHeading
              eyebrow="Fresh on the market"
              title="Explore our latest listings"
              subtitle="Handpicked, verified homes and investment properties."
              action={
                <CityPills
                  cities={propertyCities}
                  value={propertyCity}
                  onChange={setPropertyCity}
                />
              }
            />
          </FadeUp>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {visibleProperties.map((p, idx) => {
              const img = p.media?.featuredImage || p.media?.images?.[0] || "";
              const href = `/portal-properties/${p.slug || p.id}${agencyQuerySuffix}`;
              const hideSpecs = shouldHideResidentialSpecsSection(p.propertyType);
              const beds =
                !hideSpecs && p.residentialSpecs?.showBedroomsOnWebsite !== false
                  ? p.residentialSpecs?.bedrooms
                  : undefined;
              const baths =
                !hideSpecs && p.residentialSpecs?.showBathroomsOnWebsite !== false
                  ? p.residentialSpecs?.bathrooms
                  : undefined;
              const area = getPropertyArea(p);
              return (
                <FadeUp key={p.id} delay={Math.min(idx, 5) * 0.05}>
                  <div className="h-full">
                    <article className="group h-full flex flex-col overflow-hidden rounded-[28px] bg-white border border-slate-200/70 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
                      <Link href={href} className="relative block m-2 overflow-hidden rounded-[22px] aspect-[4/3] bg-slate-100">
                        {img ? (
                          <img
                            src={img}
                            alt={p.title}
                            loading="lazy"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="grid h-full place-items-center text-slate-400">
                            <Building2 className="size-10" strokeWidth={1.3} />
                          </div>
                        )}
                        <span className="absolute left-3 top-3 rounded-full bg-white/90 backdrop-blur px-3 py-1 text-[11px] font-semibold text-slate-900">
                          {p.transactionType ? `For ${p.transactionType}` : "Featured"}
                        </span>
                        {p.propertyType && (
                          <span className="absolute right-3 top-3 rounded-full bg-slate-900/70 backdrop-blur px-3 py-1 text-[11px] font-medium capitalize text-white">
                            {prettify(p.propertyType)}
                          </span>
                        )}
                      </Link>

                      <div className="flex flex-1 flex-col px-5 pb-5 pt-3" style={is3d ? { transform: "translateZ(30px)" } : undefined}>
                        <Link href={href}>
                          <h3 className="text-lg font-semibold leading-snug text-slate-900 line-clamp-1 group-hover:text-ink-green transition-colors">
                            {p.title}
                          </h3>
                        </Link>
                        <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-500 line-clamp-1">
                          <MapPin className="size-3.5 shrink-0" />
                          {[p.location?.landmark, p.location?.city].filter(Boolean).join(", ")}
                        </p>

                        {(beds || baths || area) && (
                          <div className="mt-4 flex flex-wrap gap-2 text-xs text-slate-600">
                            {beds ? (
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1.5">
                                <BedDouble className="size-3.5" /> {beds} Beds
                              </span>
                            ) : null}
                            {baths ? (
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1.5">
                                <Bath className="size-3.5" /> {baths} Baths
                              </span>
                            ) : null}
                            {area && (
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1.5">
                                <Maximize2 className="size-3.5" /> {area}
                              </span>
                            )}
                          </div>
                        )}

                        <div className="mt-auto pt-5 flex items-center justify-between gap-3">
                          <div className="text-xl font-semibold tracking-tight text-slate-900">
                            {formatPropertyListingPrice({
                              transactionType: p.transactionType,
                              pricing: p.pricing,
                              areaUnit: p.areaDetails?.areaUnit,
                            })}
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setInquiryProperty(p)}
                              className="rounded-full border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-slate-900 transition-colors cursor-pointer"
                            >
                              Enquire
                            </button>
                            <Link
                              href={href}
                              aria-label={`View ${p.title}`}
                              className="grid size-9 place-items-center rounded-full bg-slate-900 text-white hover:bg-ink-green transition-colors"
                            >
                              <ArrowUpRight className="size-4" />
                            </Link>
                          </div>
                        </div>
                      </div>
                    </article>
                  </div>
                </FadeUp>
              );
            })}
          </div>

          <div className="mt-10 flex justify-center">
            <PillLink href={`/portal-listings${agencyQuerySuffix}`}>View all properties</PillLink>
          </div>
        </section>
      )}

      {/* ============================ PROJECTS ============================ */}
      {projects.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 mt-24">
          <FadeUp>
            <SectionHeading
              eyebrow="New launches"
              title="Discover new projects"
              subtitle="Upcoming and ready-to-move developments from trusted builders."
              action={
                <CityPills cities={projectCities} value={projectCity} onChange={setProjectCity} />
              }
            />
          </FadeUp>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 lg:grid-rows-2 gap-4 lg:h-[620px]">
            {visibleProjects.map((proj, idx) => {
              const img = proj.media?.coverImage || proj.media?.images?.[0] || "";
              const href = `/portal-projects/${proj.slug || proj.id}${agencyQuerySuffix}`;
              const big = idx === 0;
              const price = getProjectPrice(proj);
              const possession = formatPossession(proj.possessionDate);
              return (
                <motion.div
                  key={proj.id}
                  className={`${big ? "sm:col-span-2 lg:row-span-2" : ""} min-h-[260px]`}
                  initial={{ opacity: 0, y: 30, rotateX: is3d ? 14 : 0 }}
                  whileInView={{ opacity: 1, y: 0, rotateX: 0 }}
                  viewport={{ once: true, margin: "-60px" }}
                  transition={{ duration: 0.6, delay: idx * 0.07, ease: "easeOut" }}
                  style={{ transformPerspective: 1200 }}
                >
                  <div className="h-full">
                    <Link
                      href={href}
                      className="group relative flex h-full min-h-[260px] flex-col justify-end overflow-hidden rounded-[28px] bg-deep-green text-white"
                    >
                      {img ? (
                        <img
                          src={img}
                          alt={proj.name}
                          loading="lazy"
                          className="absolute inset-0 h-full w-full object-cover"
                        />
                      ) : (
                        <div className="absolute inset-0 grid place-items-center">
                          <Building2 className="size-14 text-white/30" strokeWidth={1.2} />
                        </div>
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />

                      <div className="absolute left-4 top-4 flex flex-wrap gap-1.5">
                        <span className="rounded-full bg-white/90 px-3 py-1 text-[11px] font-semibold capitalize text-slate-900">
                          {prettify(proj.constructionStatus) || prettify(proj.projectType) || "Project"}
                        </span>
                        {proj.reraNumber && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-black/40 backdrop-blur px-3 py-1 text-[11px] font-medium">
                            <ShieldCheck className="size-3" /> RERA
                          </span>
                        )}
                      </div>
                      <span className="absolute right-4 top-4 grid size-10 place-items-center rounded-full bg-white/15 backdrop-blur-md border border-white/30 transition-transform group-hover:rotate-45">
                        <ArrowUpRight className="size-4" />
                      </span>

                      <div className="relative p-5 sm:p-6" style={is3d ? { transform: "translateZ(40px)" } : undefined}>
                        {proj.developerName && (
                          <div className="text-[11px] font-medium uppercase tracking-[0.14em] text-white/70">
                            {proj.developerName}
                          </div>
                        )}
                        <h3 className={`mt-1 font-semibold tracking-tight ${big ? "text-2xl sm:text-3xl" : "text-lg"} line-clamp-2`}>
                          {proj.name}
                        </h3>
                        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-white/80">
                          {proj.location?.city && (
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="size-3.5" /> {proj.location.city}
                            </span>
                          )}
                          {possession && (
                            <span className="inline-flex items-center gap-1">
                              <CalendarClock className="size-3.5" /> Possession {possession}
                            </span>
                          )}
                        </div>
                        {big && proj.description && (
                          <p className="mt-3 max-w-md text-sm text-white/80 line-clamp-2">
                            {proj.description}
                          </p>
                        )}
                        {price && <div className="mt-3 text-lg font-semibold">{price}</div>}
                      </div>
                    </Link>
                  </div>
                </motion.div>
              );
            })}
          </div>

          <div className="mt-10 flex justify-center">
            <PillLink href={`/portal-projects${agencyQuerySuffix}`}>Browse all projects</PillLink>
          </div>
        </section>
      )}

      {/* ============================== ABOUT ============================== */}
      {hasAbout && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 mt-24">
          <div className="grid lg:grid-cols-2 gap-10 lg:gap-16 items-center">
            <FadeUp className="relative">
              <div>
                <div className="relative aspect-[5/4] overflow-hidden rounded-[32px] bg-deep-green">
                  {aboutImage ? (
                    <img src={aboutImage} alt={`About ${displayName}`} loading="lazy" className="h-full w-full object-cover" />
                  ) : (
                    <div className="grid h-full place-items-center">
                      <Tower3D scale={0.9} />
                    </div>
                  )}
                </div>
              </div>
              {about.yearsExperience?.trim() && (
                <div className="absolute -bottom-6 right-4 sm:-right-6 rounded-[24px] bg-white px-6 py-5 shadow-[0_25px_60px_-15px_rgba(15,23,42,0.3)] border border-slate-100">
                  <div className="text-4xl font-semibold tracking-tight" style={{ color: "var(--brass)" }}>
                    {about.yearsExperience}
                  </div>
                  <div className="text-xs text-slate-500">Years of trusted service</div>
                </div>
              )}
            </FadeUp>

            <FadeUp delay={0.1}>
              <span className="text-xs font-semibold uppercase tracking-[0.16em]" style={{ color: "var(--brass)" }}>
                {about.eyebrowText?.trim() || `About ${displayName}`}
              </span>
              <h2 className="mt-3 text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900">
                {about.headline?.trim() || `Why families choose ${displayName}`}
              </h2>
              {about.story?.trim() && (
                <p className="mt-4 text-slate-600 leading-relaxed line-clamp-5">{about.story}</p>
              )}
              {aboutHighlights.length > 0 && (
                <ul className="mt-6 space-y-3">
                  {aboutHighlights.map((h) => (
                    <li key={h.title} className="flex gap-3">
                      <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-slate-900 text-white">
                        <ShieldCheck className="size-3.5" />
                      </span>
                      <div>
                        <div className="text-sm font-semibold text-slate-900">{h.title}</div>
                        {h.description && <div className="text-sm text-slate-500">{h.description}</div>}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              <div className="mt-8">
                <PillLink href={`/portal-about${agencyQuerySuffix}`}>More about us</PillLink>
              </div>
            </FadeUp>
          </div>
        </section>
      )}

      {/* ============================= JOURNEY ============================= */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 mt-28">
        <div className="rounded-[36px] bg-white border border-slate-200/70 p-6 sm:p-10 lg:p-14">
          <FadeUp>
            <SectionHeading
              eyebrow="On your journey home"
              title="Whatever you need, we're with you"
              subtitle="Personalised guidance for every step — from the first search to handing over the keys."
            />
          </FadeUp>
          <div className="grid md:grid-cols-3 gap-4">
            {[
              {
                icon: <KeyRound className="size-5" />,
                title: "Buy a home",
                desc: "Verified listings, transparent pricing and site visits arranged around your schedule.",
                href: withSuffix("/portal-listings", { transactionType: "Sale" }),
                cta: "Find homes",
              },
              {
                icon: <Home className="size-5" />,
                title: "Rent a home",
                desc: "Move-in ready rentals with clear agreements and quick documentation support.",
                href: withSuffix("/portal-listings", { transactionType: "Rent" }),
                cta: "Find rentals",
              },
              {
                icon: <LineChart className="size-5" />,
                title: "Invest smartly",
                desc: "New launches and high-yield commercial spaces vetted by our advisors.",
                href: withSuffix("/portal-projects"),
                cta: "See projects",
              },
            ].map((item, idx) => (
              <FadeUp key={item.title} delay={idx * 0.08}>
                <Tilt3D enabled={is3d} max={6} className="h-full rounded-[26px]">
                  <Link
                    href={item.href}
                    className="group flex h-full flex-col rounded-[26px] p-6 transition-colors"
                    style={{ background: tint(6) }}
                  >
                    <span className="grid size-12 place-items-center rounded-full bg-slate-900 text-white group-hover:bg-ink-green transition-colors">
                      {item.icon}
                    </span>
                    <h3 className="mt-5 text-xl font-semibold text-slate-900">{item.title}</h3>
                    <p className="mt-2 text-sm text-slate-600 leading-relaxed">{item.desc}</p>
                    <span className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                      {item.cta}
                      <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
                    </span>
                  </Link>
                </Tilt3D>
              </FadeUp>
            ))}
          </div>
        </div>
      </section>

      {/* ============================== VIDEOS ============================= */}
      {videoItems.length > 0 && (
        <div className="mt-24">
          <SocialMediaShowcase
            items={videoItems}
            channelUrl={youtubeChannelUrl}
            eyebrow="Video walkthroughs"
            heading="Tour properties from anywhere"
            columns={5}
          />
        </div>
      )}

      {/* =============================== NEWS ============================== */}
      {newsItems.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 mt-24">
          <FadeUp>
            <SectionHeading
              eyebrow="Market in 60 seconds"
              title="Real estate news & briefings"
              action={
                youtubeChannelUrl ? (
                  <a
                    href={youtubeChannelUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-900 hover:bg-slate-900 hover:text-white transition-colors"
                  >
                    Visit channel <ExternalLink className="size-4" />
                  </a>
                ) : undefined
              }
            />
          </FadeUp>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
            {newsItems.map((news, idx) => {
              const rawUrl = news.url!.trim();
              const ytId = extractYouTubeVideoId(rawUrl);
              const iframeSrc = ytId
                ? `https://www.youtube.com/embed/${ytId}?rel=0`
                : getInstagramEmbedUrl(rawUrl);
              const platform = getSocialPlatformLabel(rawUrl);
              return (
                <FadeUp key={`sig-news-${idx}`} delay={idx * 0.05}>
                  <div className="flex h-full flex-col overflow-hidden rounded-[24px] bg-white border border-slate-200/70">
                    {iframeSrc ? (
                      <div className="relative m-2 aspect-video overflow-hidden rounded-[18px] bg-slate-900">
                        <iframe
                          src={iframeSrc}
                          title={news.title || `News video ${idx + 1}`}
                          className="absolute inset-0 h-full w-full border-0"
                          allowFullScreen
                          allow="accelerometer *; clipboard-write *; encrypted-media *; gyroscope *; picture-in-picture *; web-share *;"
                          referrerPolicy="strict-origin"
                          loading="lazy"
                        />
                      </div>
                    ) : (
                      <a
                        href={rawUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="m-2 grid aspect-video place-items-center rounded-[18px] bg-slate-100 text-slate-500"
                      >
                        <Newspaper className="size-8" />
                      </a>
                    )}
                    <div className="flex flex-1 flex-col gap-2 px-4 pb-4 pt-2">
                      {news.category?.trim() && (
                        <span className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: "var(--brass)" }}>
                          {news.category.trim()}
                        </span>
                      )}
                      <h3 className="text-sm font-semibold text-slate-900 line-clamp-2">
                        {news.title?.trim() || "Market update"}
                      </h3>
                      <a
                        href={rawUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-auto inline-flex items-center gap-1.5 pt-2 text-xs font-semibold text-slate-600 hover:text-slate-900"
                      >
                        Watch on {platform} <ExternalLink className="size-3" />
                      </a>
                    </div>
                  </div>
                </FadeUp>
              );
            })}
          </div>
        </section>
      )}

      {/* =========================== TESTIMONIALS ========================== */}
      {testimonials.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 mt-24">
          <FadeUp>
            <SectionHeading
              eyebrow="Client stories"
              title="What our clients say"
              action={<PillLink href={`/portal-testimonials${agencyQuerySuffix}`}>All stories</PillLink>}
            />
          </FadeUp>
          <div className="grid md:grid-cols-3 gap-4">
            {testimonials.map((t, idx) => (
              <FadeUp key={`${t.name}-${idx}`} delay={idx * 0.08}>
                <div className="h-full">
                  <figure
                    className={`flex h-full flex-col rounded-[26px] p-7 ${
                      idx === 1 ? "bg-slate-900 text-white" : "bg-white border border-slate-200/70"
                    }`}
                  >
                    <Quote className="size-8" style={{ color: "var(--brass)" }} />
                    <blockquote className={`mt-4 text-[15px] leading-relaxed line-clamp-6 ${idx === 1 ? "text-white/85" : "text-slate-600"}`}>
                      {t.description}
                    </blockquote>
                    <figcaption className="mt-auto pt-6 flex items-center gap-3">
                      {t.imageUrl ? (
                        <img src={t.imageUrl} alt={t.name || "Client"} className="size-11 rounded-full object-cover" />
                      ) : (
                        <span className="grid size-11 place-items-center rounded-full bg-brass text-sm font-semibold text-white">
                          {(t.name || "C").charAt(0).toUpperCase()}
                        </span>
                      )}
                      <div>
                        <div className="text-sm font-semibold">{t.name || "Happy client"}</div>
                        {(t.designation || t.company) && (
                          <div className={`text-xs ${idx === 1 ? "text-white/60" : "text-slate-500"}`}>
                            {[t.designation, t.company].filter(Boolean).join(", ")}
                          </div>
                        )}
                      </div>
                    </figcaption>
                  </figure>
                </div>
              </FadeUp>
            ))}
          </div>
        </section>
      )}

      {/* ================================ CTA =============================== */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 mt-24">
        <FadeUp>
          <div
            className="relative overflow-hidden rounded-[36px] px-6 py-12 sm:px-12 sm:py-16 text-white"
            style={{
              background:
                "radial-gradient(ellipse at 85% 20%, color-mix(in srgb, var(--brass) 40%, transparent), transparent 55%), linear-gradient(135deg, var(--deep-green), var(--ink-green))",
            }}
          >
            <div className="relative z-10 grid lg:grid-cols-12 items-center gap-8">
              <div className="lg:col-span-7">
                <h2 className="text-3xl sm:text-5xl font-semibold tracking-tight leading-[1.05]">
                  Ready to find the place
                  <span className="font-light"> you&apos;ll call home?</span>
                </h2>
                <p className="mt-4 max-w-lg text-white/80">
                  Talk to an advisor at {displayName} — we&apos;ll shortlist options, arrange site
                  visits and handle the paperwork.
                </p>
                <div className="mt-8 flex flex-wrap gap-3">
                  <Link
                    href={`/portal-contact${agencyQuerySuffix}`}
                    className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-semibold text-slate-900 hover:bg-brass hover:text-white transition-colors"
                  >
                    Contact us <ArrowUpRight className="size-4" />
                  </Link>
                  {phone && (
                    <a
                      href={`tel:${phone.replace(/\s+/g, "")}`}
                      className="inline-flex items-center gap-2 rounded-full border border-white/40 px-6 py-3 text-sm font-semibold hover:bg-white/10 transition-colors"
                    >
                      <Phone className="size-4" /> {phone}
                    </a>
                  )}
                  {whatsapp && (
                    <a
                      href={`https://wa.me/${whatsapp}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 rounded-full border border-white/40 px-6 py-3 text-sm font-semibold hover:bg-white/10 transition-colors"
                    >
                      <MessageCircle className="size-4" /> WhatsApp
                    </a>
                  )}
                </div>
              </div>
              <div className="hidden lg:flex lg:col-span-5 justify-center">
                {is3d ? (
                  <Tower3D scale={0.95} />
                ) : (
                  <Building2 className="size-40 text-white/15" strokeWidth={0.8} />
                )}
              </div>
            </div>
          </div>
        </FadeUp>
      </section>

      <PropertyInquiryModal
        isOpen={Boolean(inquiryProperty)}
        onClose={() => setInquiryProperty(null)}
        property={
          inquiryProperty
            ? {
                id: inquiryProperty.id,
                title: inquiryProperty.title,
                propertyId: inquiryProperty.propertyId || "PROP",
                location: inquiryProperty.location,
                brochureUrl: inquiryProperty.media?.brochureUrl,
              }
            : null
        }
        adminId={adminId}
      />
    </div>
  );
}

