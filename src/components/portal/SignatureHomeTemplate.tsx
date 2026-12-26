"use client";

/**
 * Template Design 2 — "Signature Showcase"
 *
 * A modern, image-led home layout: rounded full-bleed hero with the
 * property filter bar, listing cards, a bento grid for
 * projects, about/journey/testimonial storytelling and a contact CTA band.
 *
 * When `enable3d` is true (and the visitor does not prefer reduced motion)
 * the template adds pointer-driven depth parallax on the hero, 3D tilt cards
 * with glare, and a CSS-3D rotating tower scene — no WebGL dependency.
 *
 * Note: tailwind.config overrides rounded-xl/2xl/3xl to 2px, so the larger
 * radii here are written as arbitrary values (rounded-[28px] etc.).
 */

import { getSiteContent } from "@/lib/siteContent";
import { getSiteText, type SiteText } from "@/lib/siteText";
import { BadgeRow, SiteButtons, WhyChooseSection, makeToHref } from "@/components/portal/SiteContentBlocks";
import { GoogleReviewCard } from "@/components/portal/GoogleReviewCard";
import { ShareLinkButton } from "@/components/common/ShareLinkButton";
import React, { useState } from "react";
import Link from "next/link";
import {
  motion,
  useMotionTemplate,
  useReducedMotion,
} from "motion/react";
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
  ShieldCheck,
  Sparkles,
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
import { HomeExtraSections, LatestPropertiesSection } from "@/components/portal/HomeExtraSections";
import { getHeroCoverAdjust } from "@/lib/websiteHero";
import { createTemplateText } from "@/lib/templateContent";
import { formatPrice, formatPropertyListingPrice } from "@/lib/portalUtils";
import { shouldHideResidentialSpecsSection } from "@/lib/propertyFormHelpers";
import {
  extractYouTubeVideoId,
  getInstagramEmbedUrl,
  getSocialPlatformLabel,
} from "@/lib/socialMediaUtils";

interface SignatureHomeTemplateProps {
  properties: SanitizedPublicProperty[];
  projects: SanitizedPublicProject[];
  totalListings?: number;
  settings?: any;
  agencyName?: string;
  adminId?: string;
  agencyQuerySuffix: string;
  /** The site-wide property filter bar, shown at the bottom of the hero. */
  filterBar: React.ReactNode;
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

function getProjectPrice(p: SanitizedPublicProject, w: SiteText) {
  if (p.pricingMode === "per_sqft" && p.pricePerUnitArea && p.pricePerUnitArea > 0) {
    return `₹ ${p.pricePerUnitArea.toLocaleString("en-IN")} / sq.ft`;
  }
  return p.price ? w("pw_price_from", { price: formatPrice(p.price) }) || formatPrice(p.price) : "";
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
  title?: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  if (!eyebrow && !title && !subtitle && !action) return null;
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
        {title && (
          <h2 className="mt-3 font-sans text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900">
            {title}
          </h2>
        )}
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
  allLabel,
}: {
  cities: string[];
  value: string;
  onChange: (city: string) => void;
  allLabel: string;
}) {
  if (cities.length < 2) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {(allLabel ? ["All", ...cities] : cities).map((c) => {
        const active = value.toLowerCase() === c.toLowerCase();
        return (
          <button
            key={c}
            type="button"
            onClick={() => onChange(active && c !== "All" ? "All" : c)}
            className={`rounded-full px-4 py-2 text-xs font-semibold transition-all cursor-pointer border ${
              active
                ? "bg-slate-900 text-white border-slate-900 shadow-md"
                : "bg-white text-slate-600 border-slate-200 hover:border-slate-400"
            }`}
          >
            {c === "All" ? allLabel : c}
          </button>
        );
      })}
    </div>
  );
}

function PillLink({ href, children }: { href: string; children: React.ReactNode }) {
  if (!children) return null;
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
  filterBar,
  videoItems,
  youtubeChannelUrl,
  newsItems,
  enable3d = true,
}: SignatureHomeTemplateProps) {
  const reduceMotion = useReducedMotion();
  const is3d = Boolean(enable3d) && !reduceMotion;

  const [propertyCity, setPropertyCity] = useState("All");
  const [projectCity, setProjectCity] = useState("All");
  const [inquiryProperty, setInquiryProperty] =
    useState<SanitizedPublicProperty | null>(null);

  /* ---------- content resolution ---------- */
  // Signature Showcase extras (Website Management → Signature Showcase)
  const siteContent = getSiteContent(settings);
  const w = getSiteText(settings);
  const suffixParams = new URLSearchParams((agencyQuerySuffix || "").replace(/^\?/, ""));
  const toSiteHref = makeToHref({
    agency: suffixParams.get("agency") || undefined,
    adminId: suffixParams.get("adminId") || undefined,
  });
  const hero = settings?.hero || {};
  const about = settings?.aboutUs || {};
  const contact = settings?.contact || {};
  const displayName =
    settings?.branding?.companyName?.trim() || agencyName?.trim() || "";
  const t = createTemplateText(settings, { company: displayName });

  const heroImage: string =
    hero.coverImageUrl?.trim() ||
    properties.find((p) => p.media?.featuredImage)?.media.featuredImage ||
    projects.find((p) => p.media?.coverImage)?.media.coverImage ||
    "";

  // admin framing (position / zoom / fit / darkness) applies to an uploaded cover banner
  const heroCoverAdjust = hero.coverImageUrl?.trim() ? getHeroCoverAdjust(hero) : undefined;
  const hideHeroText = Boolean(heroCoverAdjust && !heroCoverAdjust.showText);

  const headline: string = hero.headline?.trim() || t("sig_hero_headline");
  const headlineWords = headline.split(/\s+/);
  const splitAt = Math.max(1, headlineWords.length - 2);
  const headlineLead = headlineWords.slice(0, splitAt).join(" ");
  const headlineTail = headlineWords.slice(splitAt).join(" ");
  const subheadline: string =
    hero.subheadline?.trim() ||
    settings?.branding?.tagline?.trim() ||
    t("sig_hero_subheadline");
  const trustBadges: string[] = Array.isArray(hero.trustBadges)
    ? hero.trustBadges
        // only badges the agency ticked "Show on website" for
        .map((b: { label?: string; show?: boolean }) => (b?.show === true ? b.label?.trim() || "" : ""))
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

  // Home About section: its own content (Signature Showcase → Home → About section)
  // once a heading or text is written there; until then the About Us tab, as before.
  const homeAbout = siteContent.home.about;
  const homeAboutOwn = Boolean(homeAbout.title || homeAbout.text);
  const aboutImage: string =
    (homeAboutOwn ? homeAbout.imageUrl : homeAbout.imageUrl || about.bannerImageUrl?.trim()) ||
    properties[1]?.media?.featuredImage ||
    properties[1]?.media?.images?.[0] ||
    heroImage;
  const aboutHighlights: Array<{ title?: string; description?: string }> = homeAboutOwn
    ? homeAbout.points
        .map((p) => ({ title: p.title, description: p.text }))
        .filter((h) => h.title || h.description)
    : Array.isArray(about.highlights)
      ? about.highlights.filter((h: any) => h?.title?.trim()).slice(0, 3)
      : [];
  const aboutStory: string = homeAboutOwn ? homeAbout.text : about.story?.trim() || "";
  const aboutYears: string = homeAboutOwn ? homeAbout.yearsValue : about.yearsExperience?.trim() || "";
  const aboutYearsLabel: string = homeAbout.yearsLabel || t("sig_about_years_label");
  const hasAbout =
    homeAbout.enabled && (homeAboutOwn || Boolean(about.headline?.trim() || about.story?.trim()));
  const aboutEyebrow: string =
    homeAbout.eyebrow || (homeAboutOwn ? "" : about.eyebrowText?.trim()) || t("sig_about_eyebrow");
  const aboutHeadline: string = homeAboutOwn
    ? homeAbout.title
    : about.headline?.trim() || t("sig_about_headline");
  const aboutButtonLabel: string = homeAbout.button.label || t("sig_about_button");
  const aboutButtonHref: string = homeAbout.button.href
    ? toSiteHref(homeAbout.button.href)
    : `/portal-about${agencyQuerySuffix}`;

  // Journey cards (default wording from Template Text; a card with all lines hidden is left out)
  const journeyCards = [
    {
      icon: <KeyRound className="size-5" />,
      title: t("sig_journey1_title"),
      desc: t("sig_journey1_desc"),
      href: `/portal-listings`,
      extra: { transactionType: "Sale" } as Record<string, string>,
      cta: t("sig_journey1_cta"),
    },
    {
      icon: <Home className="size-5" />,
      title: t("sig_journey2_title"),
      desc: t("sig_journey2_desc"),
      href: `/portal-listings`,
      extra: { transactionType: "Rent" } as Record<string, string>,
      cta: t("sig_journey2_cta"),
    },
    {
      icon: <LineChart className="size-5" />,
      title: t("sig_journey3_title"),
      desc: t("sig_journey3_desc"),
      href: `/portal-projects`,
      extra: undefined as Record<string, string> | undefined,
      cta: t("sig_journey3_cta"),
    },
  ].filter((card) => card.title || card.desc || card.cta);

  // closing band: Signature Showcase → Home → Closing call to action overrides Template Text
  const homeCta = siteContent.home.cta;
  const ctaTitle = homeCta.title || t("sig_cta_title");
  const ctaTitleLight = homeCta.title ? "" : t("sig_cta_title_light");
  const ctaText = homeCta.text || t("sig_cta_text");
  const ctaButtons = homeCta.buttons.filter((b) => b.label && b.href);
  const ctaContact = t("sig_cta_contact");

  const phone: string = contact.phone?.trim() || "";
  const whatsapp: string = (contact.whatsappNumber || "").replace(/[^\d]/g, "");

  const withSuffix = (path: string, extra?: Record<string, string>) => {
    const params = new URLSearchParams(agencyQuerySuffix.replace(/^\?/, ""));
    Object.entries(extra || {}).forEach(([k, v]) => params.set(k, v));
    const qs = params.toString();
    return qs ? `${path}?${qs}` : path;
  };

  return (
    <div className="bg-[#f4f5f2] text-slate-900 pb-4 sm:pb-24 overflow-x-clip">
      {/* ============================== HERO ============================== */}
      <section className="px-3 sm:px-5 pt-4 sm:pt-6">
        {/* Phones / tablets: the banner is its own card and the filter bar sits
            just below it (overlapping its bottom edge) so it never hides the
            banner. Desktop (lg+): the filter bar floats over the banner. */}
        <div
          className="relative mx-auto max-w-[1400px] lg:overflow-hidden lg:rounded-[40px] lg:bg-deep-green"
          style={{ perspective: 1200 }}
        >
          <div className="relative z-10 flex lg:min-h-[700px] flex-col justify-between lg:gap-10 lg:p-14">
            {/* Headline (+ banner background on phones / tablets) */}
            <div
              className={`relative flex flex-col justify-end overflow-hidden rounded-[28px] sm:rounded-[36px] bg-deep-green p-5 pb-16 sm:p-10 sm:pb-20 lg:static lg:block lg:overflow-visible lg:rounded-none lg:bg-transparent lg:p-0 ${
                hideHeroText ? "aspect-[16/10] min-h-[220px] lg:aspect-auto lg:min-h-0" : "min-h-[360px] sm:min-h-[440px] lg:min-h-0"
              }`}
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

            <div className="relative z-10 grid lg:grid-cols-12 gap-8 items-start">
              <motion.div
                className="lg:col-span-7"
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, ease: "easeOut" }}
              >
                {hideHeroText ? (
                  headline ? <h1 className="sr-only">{headline}</h1> : null
                ) : (
                <>
                {hero.eyebrowText?.trim() && (
                  <span className="inline-flex items-center gap-2 rounded-full bg-white/15 backdrop-blur-md border border-white/25 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-white">
                    <span className="size-1.5 rounded-full bg-brass" />
                    {hero.eyebrowText.trim()}
                  </span>
                )}
                {headline && (
                  <h1 className="mt-5 font-sans text-4xl sm:text-6xl lg:text-7xl leading-[1.02] tracking-tight text-white drop-shadow-[0_2px_20px_rgba(0,0,0,0.25)]">
                    <span className="font-light">{headlineLead} </span>
                    <span className="font-semibold">{headlineTail}</span>
                  </h1>
                )}
                {subheadline && (
                  <p className="mt-5 max-w-xl text-base sm:text-lg text-white/85">{subheadline}</p>
                )}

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
                <SiteButtons
                  links={siteContent.home.heroButtons}
                  toHref={toSiteHref}
                  tones={["light", "ghost-light"]}
                  className="mt-6"
                  compact
                />
                </>
                )}
              </motion.div>

              {/* 3D scene when there is no hero photo */}
              <div className="hidden lg:flex lg:col-span-5 justify-end">
                {!heroImage && is3d && <Tower3D scale={1.1} />}
              </div>
            </div>
            </div>

            {/* Property filter bar (same as the Listings page) */}
            <motion.div
              className="relative z-10 -mt-10 px-2 sm:-mt-12 sm:px-6 lg:mt-0 lg:px-0"
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.25, duration: 0.7, ease: "easeOut" }}
            >
              {filterBar}
            </motion.div>
          </div>
        </div>
      </section>

      {/* ============================ LISTINGS ============================ */}
      {properties.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 mt-14 sm:mt-20">
          <FadeUp>
            <SectionHeading
              eyebrow={t("sig_listings_eyebrow")}
              title={t("sig_listings_title")}
              subtitle={t("sig_listings_subtitle")}
              action={
                <CityPills
                  cities={propertyCities}
                  value={propertyCity}
                  onChange={setPropertyCity}
                  allLabel={t("sig_city_all")}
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
                        {(() => {
                          const badge = p.transactionType
                            ? [t("sig_for_prefix"), p.transactionType].filter(Boolean).join(" ")
                            : t("sig_featured_badge");
                          return badge ? (
                            <span className="absolute left-3 top-3 rounded-full bg-white/90 backdrop-blur px-3 py-1 text-[11px] font-semibold text-slate-900">
                              {badge}
                            </span>
                          ) : null;
                        })()}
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
                                <BedDouble className="size-3.5" /> {beds} {t("sig_beds")}
                              </span>
                            ) : null}
                            {baths ? (
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1.5">
                                <Bath className="size-3.5" /> {baths} {t("sig_baths")}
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
                            {t("sig_enquire") && (
                              <button
                                type="button"
                                onClick={() => setInquiryProperty(p)}
                                className="rounded-full border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-slate-900 transition-colors cursor-pointer"
                              >
                                {t("sig_enquire")}
                              </button>
                            )}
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

          <div className="mt-6 sm:mt-10 flex justify-center">
            <PillLink href={`/portal-listings${agencyQuerySuffix}`}>{t("sig_view_all_properties")}</PillLink>
          </div>
        </section>
      )}

      {/* ======================= LATEST (Sale / Rent) ====================== */}
      <LatestPropertiesSection
        settings={settings}
        agencyQuerySuffix={agencyQuerySuffix}
        variant="modern"
        excludeIds={visibleProperties.map((p) => p.id)}
      />

      {/* ============================ PROJECTS ============================ */}
      {projects.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 mt-12">
          <FadeUp>
            <SectionHeading
              eyebrow={t("sig_projects_eyebrow")}
              title={t("sig_projects_title")}
              subtitle={t("sig_projects_subtitle")}
              action={
                <CityPills
                  cities={projectCities}
                  value={projectCity}
                  onChange={setProjectCity}
                  allLabel={t("sig_city_all")}
                />
              }
            />
          </FadeUp>

          {visibleProjects.length === 1 ? (
            (() => {
              const proj = visibleProjects[0];
              const img = proj.media?.coverImage || proj.media?.images?.[0] || "";
              const href = `/portal-projects/${proj.slug || proj.id}${agencyQuerySuffix}`;
              const price = getProjectPrice(proj, w);
              const possession = formatPossession(proj.possessionDate);
              return (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                  <Link
                    href={href}
                    className="group relative lg:col-span-7 flex min-h-[340px] lg:min-h-[440px] flex-col justify-end overflow-hidden rounded-[28px] bg-deep-green text-white shadow-lg"
                  >
                    {img ? (
                      <img
                        src={img}
                        alt={proj.name}
                        loading="lazy"
                        className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105"
                      />
                    ) : (
                      <div className="absolute inset-0 grid place-items-center">
                        <Building2 className="size-16 text-white/30" strokeWidth={1.2} />
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                    <div className="absolute left-5 top-5 flex flex-wrap gap-2">
                      {(prettify(proj.constructionStatus) || prettify(proj.projectType) || t("sig_project_badge")) && (
                        <span className="rounded-full bg-white/95 px-3.5 py-1 text-[11px] font-bold capitalize text-slate-900">
                          {prettify(proj.constructionStatus) || prettify(proj.projectType) || t("sig_project_badge")}
                        </span>
                      )}
                      {proj.reraNumber && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-black/45 backdrop-blur px-3 py-1 text-[11px] font-medium text-white">
                          <ShieldCheck className="size-3" /> {t("sig_rera")}
                        </span>
                      )}
                    </div>
                    <div className="absolute right-5 top-5 flex items-center gap-1.5">
                      <ShareLinkButton
                        path={href}
                        title={proj.name}
                        tooltip="Share project"
                        className="grid size-10 place-items-center rounded-full bg-white/15 backdrop-blur-md border border-white/30 text-white hover:bg-white/30 transition cursor-pointer"
                      />
                      <span className="grid size-10 place-items-center rounded-full bg-white/15 backdrop-blur-md border border-white/30 transition-transform group-hover:rotate-45">
                        <ArrowUpRight className="size-4" />
                      </span>
                    </div>
                    <div className="relative p-6 sm:p-8">
                      {proj.developerName && (
                        <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/75">
                          {proj.developerName}
                        </div>
                      )}
                      <h3 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight">
                        {proj.name}
                      </h3>
                      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-white/85">
                        {proj.location?.city && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="size-3.5" /> {proj.location.city}
                          </span>
                        )}
                        {possession && (
                          <span className="inline-flex items-center gap-1">
                            <CalendarClock className="size-3.5" /> {[t("sig_possession"), possession].filter(Boolean).join(" ")}
                          </span>
                        )}
                      </div>
                    </div>
                  </Link>

                  <div className="lg:col-span-5 rounded-[28px] border border-slate-200/80 bg-white p-6 sm:p-8 shadow-sm flex flex-col justify-between gap-6">
                    <div className="space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-[0.16em]" style={{ color: "var(--brass)" }}>
                          {proj.projectType || w("pw_project_type")}
                        </span>
                        {price && (
                          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-900">
                            {price}
                          </span>
                        )}
                      </div>
                      <div>
                        <h4 className="text-xl font-bold text-slate-900">{proj.name}</h4>
                        <p className="mt-2 text-sm leading-relaxed text-slate-600 line-clamp-4">
                          {proj.description?.trim() ||
                            w("pw_project_desc", {
                              name: proj.name,
                              developer: proj.developerName || "",
                              city: proj.location?.city ? ` in ${proj.location.city}` : "",
                            })}
                        </p>
                      </div>
                      {Array.isArray(proj.amenities) && proj.amenities.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {proj.amenities.slice(0, 5).map((am) => (
                            <span
                              key={am}
                              className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-medium text-slate-700"
                            >
                              {am}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100">
                      <Link
                        href={href}
                        className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-5 py-2.5 text-xs font-bold text-white transition hover:bg-slate-800"
                      >
                        {w("pw_h_explore_project")}
                        <ArrowUpRight className="size-3.5" />
                      </Link>
                      {proj.location?.city && (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                          <MapPin className="size-3.5" />
                          {proj.location.city}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })()
          ) : (
            <div
              className={
                visibleProjects.length === 2
                  ? "grid grid-cols-1 sm:grid-cols-2 gap-4 lg:h-[440px]"
                  : visibleProjects.length === 3
                    ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 lg:grid-rows-2 gap-4 lg:h-[540px]"
                    : "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 lg:grid-rows-2 gap-4 lg:h-[620px]"
              }
            >
              {visibleProjects.map((proj, idx) => {
                const img = proj.media?.coverImage || proj.media?.images?.[0] || "";
                const href = `/portal-projects/${proj.slug || proj.id}${agencyQuerySuffix}`;
                const big = visibleProjects.length >= 3 && idx === 0;
                const wideSecondRow = visibleProjects.length === 3 && idx > 0;
                const price = getProjectPrice(proj, w);
                const possession = formatPossession(proj.possessionDate);
                return (
                  <motion.div
                    key={proj.id}
                    className={`${big ? "sm:col-span-2 lg:row-span-2" : wideSecondRow ? "lg:col-span-2" : ""} min-h-[260px]`}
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
                        {(prettify(proj.constructionStatus) || prettify(proj.projectType) || t("sig_project_badge")) && (
                          <span className="rounded-full bg-white/90 px-3 py-1 text-[11px] font-semibold capitalize text-slate-900">
                            {prettify(proj.constructionStatus) || prettify(proj.projectType) || t("sig_project_badge")}
                          </span>
                        )}
                        {proj.reraNumber && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-black/40 backdrop-blur px-3 py-1 text-[11px] font-medium">
                            <ShieldCheck className="size-3" /> {t("sig_rera")}
                          </span>
                        )}
                      </div>
                      <div className="absolute right-4 top-4 flex items-center gap-1.5">
                        <ShareLinkButton
                          path={href}
                          title={proj.name}
                          tooltip="Share project"
                          className="grid size-10 place-items-center rounded-full bg-white/15 backdrop-blur-md border border-white/30 text-white hover:bg-white/30 transition cursor-pointer"
                        />
                        <span className="grid size-10 place-items-center rounded-full bg-white/15 backdrop-blur-md border border-white/30 transition-transform group-hover:rotate-45">
                          <ArrowUpRight className="size-4" />
                        </span>
                      </div>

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
                              <CalendarClock className="size-3.5" /> {[t("sig_possession"), possession].filter(Boolean).join(" ")}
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
          )}

          <div className="mt-6 sm:mt-10 flex justify-center">
            <PillLink href={`/portal-projects${agencyQuerySuffix}`}>
              {t("sig_browse_projects")}
            </PillLink>
          </div>
        </section>
      )}

      {/* ============================== ABOUT ============================== */}
      {hasAbout && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 mt-16 sm:mt-24">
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
              {aboutYears && (
                <div className="absolute -bottom-6 right-4 sm:-right-6 rounded-[24px] bg-white px-6 py-5 shadow-[0_25px_60px_-15px_rgba(15,23,42,0.3)] border border-slate-100">
                  <div className="text-4xl font-semibold tracking-tight" style={{ color: "var(--brass)" }}>
                    {aboutYears}
                  </div>
                  {aboutYearsLabel && (
                    <div className="text-xs text-slate-500">{aboutYearsLabel}</div>
                  )}
                </div>
              )}
            </FadeUp>

            <FadeUp delay={0.1}>
              {aboutEyebrow && (
                <span className="text-xs font-semibold uppercase tracking-[0.16em]" style={{ color: "var(--brass)" }}>
                  {aboutEyebrow}
                </span>
              )}
              {aboutHeadline && (
                <h2 className="mt-3 text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900">
                  {aboutHeadline}
                </h2>
              )}
              {aboutStory &&
                (homeAboutOwn ? (
                  <div className="mt-4 space-y-3 text-slate-600 leading-relaxed">
                    {aboutStory
                      .split(/\n\s*\n/)
                      .map((para) => para.trim())
                      .filter(Boolean)
                      .map((para, idx) => (
                        <p key={idx} className="whitespace-pre-line">{para}</p>
                      ))}
                  </div>
                ) : (
                  <p className="mt-4 text-slate-600 leading-relaxed line-clamp-5">{aboutStory}</p>
                ))}
              <BadgeRow badges={siteContent.home.aboutBadges} className="mt-5" />
              {aboutHighlights.length > 0 && (
                <ul className="mt-6 space-y-3">
                  {aboutHighlights.map((h, idx) => (
                    <li key={`${h.title}-${idx}`} className="flex gap-3">
                      <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-slate-900 text-white">
                        <ShieldCheck className="size-3.5" />
                      </span>
                      <div>
                        {h.title && <div className="text-sm font-semibold text-slate-900">{h.title}</div>}
                        {h.description && <div className="text-sm text-slate-500">{h.description}</div>}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              {/* always offer the full About page (custom text from Template Text, if written) */}
              {aboutButtonLabel && (
                <div className="mt-8">
                  <PillLink href={aboutButtonHref}>{aboutButtonLabel}</PillLink>
                </div>
              )}
            </FadeUp>
          </div>
        </section>
      )}

      {/* ======================= WHY CLIENTS CHOOSE US ====================== */}
      <WhyChooseSection content={siteContent} />

      {/* ==== SERVICES / VERTICALS / COLLABORATIONS / PRESENCE / CLIENTS ==== */}
      <HomeExtraSections settings={settings} variant="modern" />

      {/* ============================= JOURNEY ============================= */}
      {siteContent.home.journey.enabled &&
        (journeyCards.length > 0 || t("sig_journey_title") || t("sig_journey_eyebrow")) && (
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 mt-16 sm:mt-28">
        <div className="rounded-[36px] bg-white border border-slate-200/70 p-6 sm:p-10 lg:p-14">
          <FadeUp>
            <SectionHeading
              eyebrow={t("sig_journey_eyebrow")}
              title={t("sig_journey_title")}
              subtitle={t("sig_journey_subtitle")}
            />
          </FadeUp>
          {journeyCards.length > 0 && (
          <div className="grid md:grid-cols-3 gap-4">
            {journeyCards.map((item, idx) => (
              <FadeUp key={`${item.href}-${idx}`} delay={idx * 0.08}>
                <Tilt3D enabled={is3d} max={6} className="h-full rounded-[26px]">
                  <Link
                    href={withSuffix(item.href, item.extra)}
                    className="group flex h-full flex-col rounded-[26px] p-6 transition-colors"
                    style={{ background: tint(6) }}
                  >
                    <span className="grid size-12 place-items-center rounded-full bg-slate-900 text-white group-hover:bg-ink-green transition-colors">
                      {item.icon}
                    </span>
                    {item.title && <h3 className="mt-5 text-xl font-semibold text-slate-900">{item.title}</h3>}
                    {item.desc && <p className="mt-2 text-sm text-slate-600 leading-relaxed">{item.desc}</p>}
                    <span className="mt-auto pt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                      {item.cta}
                      <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
                    </span>
                  </Link>
                </Tilt3D>
              </FadeUp>
            ))}
          </div>
          )}
        </div>
      </section>
      )}

      {/* ============================== VIDEOS ============================= */}
      {videoItems.length > 0 && (
        <div className="mt-24">
          <SocialMediaShowcase
            items={videoItems}
            channelUrl={youtubeChannelUrl}
            eyebrow={t("sig_videos_eyebrow")}
            heading={t("sig_videos_heading")}
            columns={5}
          />
        </div>
      )}

      {/* =============================== NEWS ============================== */}
      {newsItems.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 mt-16 sm:mt-24">
          <FadeUp>
            <SectionHeading
              eyebrow={t("sig_news_eyebrow")}
              title={t("sig_news_title")}
              action={
                youtubeChannelUrl && t("sig_news_channel") ? (
                  <a
                    href={youtubeChannelUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-900 hover:bg-slate-900 hover:text-white transition-colors"
                  >
                    {t("sig_news_channel")} <ExternalLink className="size-4" />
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
                      {(news.title?.trim() || t("sig_news_fallback_title")) && (
                        <h3 className="text-sm font-semibold text-slate-900 line-clamp-2">
                          {news.title?.trim() || t("sig_news_fallback_title")}
                        </h3>
                      )}
                      {t("sig_watch_on", { platform }) && (
                        <a
                          href={rawUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-auto inline-flex items-center gap-1.5 pt-2 text-xs font-semibold text-slate-600 hover:text-slate-900"
                        >
                          {t("sig_watch_on", { platform })} <ExternalLink className="size-3" />
                        </a>
                      )}
                    </div>
                  </div>
                </FadeUp>
              );
            })}
          </div>
        </section>
      )}

      {/* =========================== TESTIMONIALS ========================== */}
      {(testimonials.length > 0 || settings?.googleReview?.qrImageUrl || settings?.googleReview?.reviewUrl) && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 mt-16 sm:mt-24">
          <FadeUp>
            <SectionHeading
              eyebrow={t("sig_testimonials_eyebrow")}
              title={t("sig_testimonials_title")}
              action={
                <PillLink href={`/portal-testimonials${agencyQuerySuffix}`}>
                  {t("sig_testimonials_button")}
                </PillLink>
              }
            />
          </FadeUp>
          {testimonials.length > 0 && (
          <div className="grid md:grid-cols-3 gap-4">
            {testimonials.map((item, idx) => (
              <FadeUp key={`${item.name}-${idx}`} delay={idx * 0.08}>
                <div className="h-full">
                  <figure
                    className={`flex h-full flex-col rounded-[26px] p-7 ${
                      idx === 1 ? "bg-slate-900 text-white" : "bg-white border border-slate-200/70"
                    }`}
                  >
                    <Quote className="size-8" style={{ color: "var(--brass)" }} />
                    <blockquote className={`mt-4 text-[15px] leading-relaxed line-clamp-6 ${idx === 1 ? "text-white/85" : "text-slate-600"}`}>
                      {item.description}
                    </blockquote>
                    <figcaption className="mt-auto pt-6 flex items-center gap-3">
                      {item.imageUrl ? (
                        <img src={item.imageUrl} alt={item.name || "Client"} className="size-11 rounded-full object-cover" />
                      ) : (
                        <span className="grid size-11 place-items-center rounded-full bg-brass text-sm font-semibold text-white">
                          {(item.name || "C").charAt(0).toUpperCase()}
                        </span>
                      )}
                      <div>
                        {(item.name || t("sig_testimonial_fallback_name")) && (
                          <div className="text-sm font-semibold">{item.name || t("sig_testimonial_fallback_name")}</div>
                        )}
                        {(item.designation || item.company) && (
                          <div className={`text-xs ${idx === 1 ? "text-white/60" : "text-slate-500"}`}>
                            {[item.designation, item.company].filter(Boolean).join(", ")}
                          </div>
                        )}
                      </div>
                    </figcaption>
                  </figure>
                </div>
              </FadeUp>
            ))}
          </div>
          )}

          {(settings?.googleReview?.qrImageUrl || settings?.googleReview?.reviewUrl) && (
            <FadeUp delay={0.12}>
              <div className={testimonials.length > 0 ? "mt-8" : ""}>
                <GoogleReviewCard
                  qrImageUrl={settings?.googleReview?.qrImageUrl}
                  reviewUrl={settings?.googleReview?.reviewUrl}
                  companyName={displayName}
                  heading={settings?.googleReview?.heading}
                  description={settings?.googleReview?.description}
                />
              </div>
            </FadeUp>
          )}
        </section>
      )}

      {/* ================================ CTA =============================== */}
      {/* Hidden when heading and text are all hidden with "-" (Template Text → Contact banner);
          phone/WhatsApp buttons alone would leave the band looking empty. */}
      {(ctaTitle || ctaTitleLight || ctaText) && (
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 mt-16 sm:mt-24">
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
                {(ctaTitle || ctaTitleLight) && (
                  <h2 className="text-3xl sm:text-5xl font-semibold tracking-tight leading-[1.05] mb-4">
                    {ctaTitle}
                    {ctaTitleLight && <span className="font-light"> {ctaTitleLight}</span>}
                  </h2>
                )}
                {ctaText && <p className="max-w-lg text-white/80">{ctaText}</p>}
                {ctaButtons.length > 0 ? (
                  <SiteButtons
                    links={ctaButtons}
                    toHref={toSiteHref}
                    tones={["light", "ghost-light"]}
                    className="mt-8"
                  />
                ) : (
                <div className="mt-8 flex flex-wrap gap-3">
                  {ctaContact && (
                    <Link
                      href={`/portal-contact${agencyQuerySuffix}`}
                      className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-semibold text-slate-900 hover:bg-brass hover:text-white transition-colors"
                    >
                      {ctaContact} <ArrowUpRight className="size-4" />
                    </Link>
                  )}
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
                      <MessageCircle className="size-4" /> {t("sig_cta_whatsapp")}
                    </a>
                  )}
                </div>
                )}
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
      )}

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

