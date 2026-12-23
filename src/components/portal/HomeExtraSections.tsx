"use client";

/**
 * Extra home page sections managed from Website Management → Home Sections
 * (see lib/homeSections): Latest Properties (For Sale / For Rent), Our
 * Services, Business Verticals, Strategic Collaborations, Our Presence and
 * Clients & Partners. Used by all three home templates:
 *  - "modern"  → Template Design 2 (3D)
 *  - "classic" → Template Design 1 and the Editorial Blueprint template
 */

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Briefcase,
  Building2,
  Factory,
  Globe,
  Hammer,
  Handshake,
  Home,
  KeyRound,
  Landmark,
  Map as MapIcon,
  MapPin,
  Scale,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { useReducedMotion } from "motion/react";
import { Reveal, SectionHeading } from "@/components/portal/site-ui";
import { PropertyCard } from "@/components/property/PropertyCard";
import { getSiteText } from "@/lib/siteText";
import { useSiteText } from "@/components/portal/SiteTextProvider";
import type { SanitizedPublicProperty } from "@/services/publicPortalService";
import {
  isListSectionVisible,
  latestSubtitle,
  normalizeHomeSections,
  type HomeListSection,
  type HomeSectionItem,
  type HomeServiceIcon,
} from "@/lib/homeSections";

export type HomeSectionVariant = "modern" | "classic";

const SERVICE_ICONS: Record<HomeServiceIcon, LucideIcon> = {
  home: Home,
  building: Building2,
  key: KeyRound,
  handshake: Handshake,
  landmark: Landmark,
  briefcase: Briefcase,
  factory: Factory,
  map: MapIcon,
  scale: Scale,
  wallet: Wallet,
  chart: TrendingUp,
  shield: ShieldCheck,
  users: Users,
  hammer: Hammer,
  globe: Globe,
  sparkles: Sparkles,
};

const isExternal = (href: string) => /^https?:\/\//i.test(href);

/** Link that opens external sites in a new tab. */
function ItemLink({
  href,
  className,
  children,
  label,
}: {
  href: string;
  className?: string;
  children: React.ReactNode;
  label?: string;
}) {
  return isExternal(href) ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className} aria-label={label}>
      {children}
    </a>
  ) : (
    <Link href={href} className={className} aria-label={label}>
      {children}
    </Link>
  );
}

/* ------------------------------------------------------------------ */
/* Layout helpers                                                      */
/* ------------------------------------------------------------------ */

function SectionShell({
  variant,
  id,
  compact = false,
  children,
}: {
  variant: HomeSectionVariant;
  id?: string;
  /** Less space above (for a section that follows a closely related one). */
  compact?: boolean;
  children: React.ReactNode;
}) {
  const spacing =
    variant === "modern"
      ? compact
        ? "mt-10 sm:mt-14"
        : "mt-16 sm:mt-24"
      : compact
        ? "my-8 sm:my-10"
        : "my-12 sm:my-14";
  return (
    <section
      id={id}
      className={`mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 scroll-mt-28 ${spacing}`}
    >
      {children}
    </section>
  );
}

function Heading({
  variant,
  eyebrow,
  title,
  subtitle,
  action,
}: {
  variant: HomeSectionVariant;
  eyebrow?: string;
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  if (variant === "modern") {
    return (
      <Reveal>
        <SectionHeading eyebrow={eyebrow || undefined} title={title} subtitle={subtitle || undefined} action={action} />
      </Reveal>
    );
  }
  return (
    <div className="text-center max-w-2xl mx-auto mb-8">
      {eyebrow && (
        <span className="text-xs font-bold uppercase tracking-[0.14em] text-brass block mb-1">
          {eyebrow}
        </span>
      )}
      <h2 className="font-serif text-3xl sm:text-4xl font-bold text-ink-green">{title}</h2>
      <div className="w-10 h-[3px] bg-brass mx-auto my-3 rounded-full" />
      {subtitle && <p className="text-xs sm:text-sm italic text-muted-ink">{subtitle}</p>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}

const cardCls = (variant: HomeSectionVariant) =>
  variant === "modern"
    ? "rounded-[28px] bg-white border border-slate-200/70 shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition-all hover:-translate-y-1 hover:shadow-[0_24px_50px_-28px_rgba(15,23,42,0.35)]"
    : "bg-card-white border border-line transition-colors hover:border-ink-green";

/** Logo / picture box with a lettered fallback. */
function Logo({
  item,
  variant,
  className = "",
  contain = true,
}: {
  item: HomeSectionItem;
  variant: HomeSectionVariant;
  className?: string;
  contain?: boolean;
}) {
  if (item.imageUrl) {
    return (
      <img
        src={item.imageUrl}
        alt={item.title}
        loading="lazy"
        className={`${contain ? "object-contain" : "object-cover"} ${className}`}
      />
    );
  }
  return (
    <span
      className={`grid place-items-center font-bold text-white ${
        variant === "modern" ? "rounded-2xl" : ""
      } ${className}`}
      style={{ background: "linear-gradient(135deg, var(--ink-green), color-mix(in srgb, var(--ink-green) 55%, var(--brass)))" }}
      aria-hidden
    >
      {item.title.charAt(0).toUpperCase()}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Latest Properties (All / For Sale / For Rent)                       */
/* ------------------------------------------------------------------ */

// labels come from Template Text → Page wording (pw_latest_*)
const LATEST_TABS = [
  { value: "", label: "All", key: "pw_latest_all" },
  { value: "Sale", label: "For Sale", key: "pw_latest_sale" },
  { value: "Rent", label: "For Rent", key: "pw_latest_rent" },
] as const;

export function LatestPropertiesSection({
  settings,
  agencyQuerySuffix = "",
  agencySlug,
  variant,
  excludeIds = [],
}: {
  settings?: any;
  agencyQuerySuffix?: string;
  agencySlug?: string;
  variant: HomeSectionVariant;
  /**
   * Properties already shown in the Featured section above: they are left out
   * here so the two sections never show the same listings.
   */
  excludeIds?: string[];
}) {
  const cfg = normalizeHomeSections(settings?.homeSections).latestProperties;
  const w = getSiteText(settings);
  const excludeKey = [...new Set(excludeIds.filter(Boolean))].sort().join(",");
  const [data, setData] = useState<Record<string, SanitizedPublicProperty[]> | null>(null);
  const [tab, setTab] = useState<string>("");

  useEffect(() => {
    if (!cfg.enabled) return;
    let cancelled = false;
    const base = new URLSearchParams(agencyQuerySuffix.replace(/^\?/, ""));
    Promise.all(
      LATEST_TABS.map(async ({ value }) => {
        const params = new URLSearchParams(base);
        if (value) params.set("transactionType", value);
        params.set("sort", "newest");
        // fetch extra so there are still enough left after removing the featured ones
        const excluded = excludeKey ? excludeKey.split(",") : [];
        params.set("limit", String(Math.min(50, cfg.limit + excluded.length)));
        try {
          const res = await fetch(`/api/public/properties?${params.toString()}`);
          const json = await res.json();
          const list: SanitizedPublicProperty[] = res.ok && Array.isArray(json?.data) ? json.data : [];
          return [
            value,
            list.filter((p) => !excluded.includes(p.id)).slice(0, cfg.limit),
          ] as const;
        } catch {
          return [value, []] as const;
        }
      }),
    ).then((entries) => {
      if (cancelled) return;
      const next = Object.fromEntries(entries) as Record<string, SanitizedPublicProperty[]>;
      setData(next);
      // open the first tab that has listings
      const first = LATEST_TABS.find((t) => next[t.value]?.length);
      if (first) setTab(first.value);
    });
    return () => {
      cancelled = true;
    };
  }, [cfg.enabled, cfg.limit, agencyQuerySuffix, excludeKey]);

  if (!cfg.enabled || !data) return null;
  const tabs = LATEST_TABS.filter((t) => data[t.value]?.length);
  if (tabs.length === 0) return null;
  const items = data[tab] || [];

  const viewAllParams = new URLSearchParams(agencyQuerySuffix.replace(/^\?/, ""));
  if (tab) viewAllParams.set("transactionType", tab);
  viewAllParams.set("sort", "newest");

  const tabsUi = (
    <div className="flex gap-1.5">
      {tabs.map((t) => {
        const active = t.value === tab;
        return (
          <button
            key={t.label}
            type="button"
            onClick={() => setTab(t.value)}
            className={
              variant === "modern"
                ? `rounded-full px-4 py-2 text-xs font-semibold transition-all cursor-pointer ${
                    active ? "bg-slate-900 text-white shadow-md" : "bg-white border border-slate-200 text-slate-600 hover:border-slate-400"
                  }`
                : `px-5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer border ${
                    active ? "bg-brass text-paper border-brass" : "bg-card-white text-ink-green border-brass/50 hover:border-brass"
                  }`
            }
          >
            {w(t.key) || t.label}
          </button>
        );
      })}
    </div>
  );

  return (
    <SectionShell variant={variant} id="latest-properties" compact>
      <Heading variant={variant} eyebrow={cfg.eyebrow} title={cfg.title} subtitle={latestSubtitle(cfg.subtitle)} action={tabsUi} />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
        {items.map((p) => (
          <PropertyCard key={p.id} property={p} agencySlug={agencySlug} />
        ))}
      </div>
      <div className="mt-6 flex justify-center">
        <Link
          href={`/portal-listings?${viewAllParams.toString()}`}
          className={
            variant === "modern"
              ? "inline-flex items-center gap-2 rounded-full bg-slate-900 px-6 py-3 text-sm font-semibold text-white hover:bg-ink-green transition-colors"
              : "inline-flex items-center gap-2 rounded-lg bg-ink-green px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-paper hover:bg-brass transition-colors"
          }
        >
          {tab === "Sale" ? w("pw_latest_view_sale") : tab === "Rent" ? w("pw_latest_view_rent") : w("pw_latest_view_all")}{" "}
          <ArrowRight className="size-4" />
        </Link>
      </div>
    </SectionShell>
  );
}

/* ------------------------------------------------------------------ */
/* Our Services                                                        */
/* ------------------------------------------------------------------ */

function ServicesSection({ section, variant }: { section: HomeListSection; variant: HomeSectionVariant }) {
  const w = useSiteText();
  return (
    <SectionShell variant={variant} id="services">
      <Heading variant={variant} eyebrow={section.eyebrow} title={section.title} subtitle={section.subtitle} />
      <div className="grid grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
        {section.items.map((item, i) => {
          const Icon = SERVICE_ICONS[item.icon || "home"] || Home;
          const body = (
            <div className={`group h-full p-5 sm:p-6 ${cardCls(variant)}`}>
              {item.imageUrl ? (
                <img
                  src={item.imageUrl}
                  alt={item.title}
                  loading="lazy"
                  className={`mb-4 h-32 w-full object-cover ${variant === "modern" ? "rounded-[18px]" : ""}`}
                />
              ) : (
                <span
                  className={`mb-4 grid size-12 place-items-center ${variant === "modern" ? "rounded-2xl" : "border border-line"}`}
                  style={{
                    background: "color-mix(in srgb, var(--ink-green) 10%, white)",
                    color: "var(--ink-green)",
                  }}
                >
                  <Icon className="size-5" strokeWidth={1.8} />
                </span>
              )}
              <div className="flex items-start gap-2">
                <span className="text-[11px] font-bold text-brass pt-1">{String(i + 1).padStart(2, "0")}</span>
                <h3
                  className={
                    variant === "modern"
                      ? "text-base font-semibold text-slate-900 leading-snug"
                      : "font-serif text-base font-bold text-ink-green leading-snug"
                  }
                >
                  {item.title}
                </h3>
              </div>
              {item.description && (
                <p className="mt-2 text-sm leading-relaxed text-slate-500 line-clamp-4">{item.description}</p>
              )}
              {item.link && (
                <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-ink-green">
                  {w("pw_h_learn_more")} <ArrowUpRight className="size-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </span>
              )}
            </div>
          );
          return (
            <Reveal key={`${item.title}-${i}`} delay={Math.min(i, 7) * 0.04}>
              {item.link ? (
                <ItemLink href={item.link} className="block h-full">
                  {body}
                </ItemLink>
              ) : (
                body
              )}
            </Reveal>
          );
        })}
      </div>
    </SectionShell>
  );
}

/* ------------------------------------------------------------------ */
/* Business Verticals & Strategic Collaborations                       */
/* ------------------------------------------------------------------ */

function BrandCardsSection({
  section,
  variant,
  id,
  badgeIcon: BadgeIcon,
}: {
  section: HomeListSection;
  variant: HomeSectionVariant;
  id: string;
  badgeIcon: LucideIcon;
}) {
  const w = useSiteText();
  const cols =
    section.items.length === 1
      ? "grid-cols-1 max-w-2xl mx-auto"
      : section.items.length === 2 || section.items.length === 4
        ? "grid-cols-1 md:grid-cols-2"
        : "grid-cols-1 md:grid-cols-2 lg:grid-cols-3";
  return (
    <SectionShell variant={variant} id={id}>
      <Heading variant={variant} eyebrow={section.eyebrow} title={section.title} subtitle={section.subtitle} />
      <div className={`grid ${cols} gap-4 sm:gap-6`}>
        {section.items.map((item, i) => (
          <Reveal key={`${item.title}-${i}`} delay={Math.min(i, 5) * 0.06}>
            <div className={`group flex h-full flex-col p-6 sm:p-7 ${cardCls(variant)}`}>
              <div className="flex items-center gap-4">
                <div
                  className={`grid h-16 w-24 shrink-0 place-items-center overflow-hidden bg-white p-2 ${
                    variant === "modern" ? "rounded-2xl border border-slate-200/80" : "border border-line"
                  }`}
                >
                  <Logo item={item} variant={variant} className="h-full w-full text-xl" />
                </div>
                <div className="min-w-0">
                  <h3
                    className={
                      variant === "modern"
                        ? "text-lg font-semibold text-slate-900 leading-snug break-words"
                        : "font-serif text-lg font-bold text-ink-green leading-snug break-words"
                    }
                  >
                    {item.title}
                  </h3>
                  {item.subtitle && (
                    <span className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-brass">
                      <BadgeIcon className="size-3.5 shrink-0" />
                      {item.subtitle}
                    </span>
                  )}
                </div>
              </div>
              {item.description && (
                <p className="mt-4 flex-1 text-sm leading-relaxed text-slate-600 whitespace-pre-line">
                  {item.description}
                </p>
              )}
              {item.link && (
                <ItemLink
                  href={item.link}
                  className={
                    variant === "modern"
                      ? "mt-5 inline-flex w-fit items-center gap-1.5 rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-900 hover:bg-slate-900 hover:text-white transition-colors"
                      : "mt-5 inline-flex w-fit items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-brass hover:text-ink-green pt-2 border-t border-line"
                  }
                >
                  {w("pw_h_visit_site")} <ArrowUpRight className="size-3.5" />
                </ItemLink>
              )}
            </div>
          </Reveal>
        ))}
      </div>
    </SectionShell>
  );
}

/* ------------------------------------------------------------------ */
/* Our Presence                                                        */
/* ------------------------------------------------------------------ */

function PresenceSection({ section, variant }: { section: HomeListSection; variant: HomeSectionVariant }) {
  const w = useSiteText();
  const cols =
    section.items.length <= 2
      ? "grid-cols-1 md:grid-cols-2"
      : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3";
  return (
    <SectionShell variant={variant} id="presence">
      <Heading variant={variant} eyebrow={section.eyebrow} title={section.title} subtitle={section.subtitle} />
      <div className={`grid ${cols} gap-4 sm:gap-6`}>
        {section.items.map((item, i) => {
          const cities = (item.subtitle || "")
            .split(/[·•,|/]+/)
            .map((c) => c.trim())
            .filter(Boolean);
          return (
            <Reveal key={`${item.title}-${i}`} delay={Math.min(i, 5) * 0.06}>
              <div
                className={`relative h-full overflow-hidden ${
                  variant === "modern" ? "rounded-[28px]" : "border border-ink-green"
                } text-white`}
                style={{
                  background:
                    "radial-gradient(ellipse at 100% 0%, color-mix(in srgb, var(--brass) 45%, transparent), transparent 60%), linear-gradient(140deg, var(--deep-green), var(--ink-green))",
                }}
              >
                {item.imageUrl && (
                  <>
                    <img src={item.imageUrl} alt="" aria-hidden loading="lazy" className="absolute inset-0 h-full w-full object-cover opacity-30" />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-black/10" />
                  </>
                )}
                <div className="relative flex h-full min-h-[200px] flex-col p-6 sm:p-7">
                  <span className="grid size-11 place-items-center rounded-full bg-white/15 ring-1 ring-white/25 backdrop-blur">
                    <MapPin className="size-5" />
                  </span>
                  <h3 className="mt-4 text-2xl sm:text-3xl font-semibold tracking-tight">{item.title}</h3>
                  {cities.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {cities.map((c) => (
                        <span key={c} className="rounded-full bg-white/15 px-3 py-1 text-xs font-medium backdrop-blur">
                          {c}
                        </span>
                      ))}
                    </div>
                  )}
                  {item.description && (
                    <p className="mt-3 text-sm leading-relaxed text-white/80 whitespace-pre-line">{item.description}</p>
                  )}
                  {item.link && (
                    <ItemLink
                      href={item.link}
                      className="mt-auto pt-4 inline-flex w-fit items-center gap-1.5 text-xs font-semibold text-white hover:underline"
                    >
                      {w("pw_h_view_location")} <ArrowUpRight className="size-3.5" />
                    </ItemLink>
                  )}
                </div>
              </div>
            </Reveal>
          );
        })}
      </div>
    </SectionShell>
  );
}

/* ------------------------------------------------------------------ */
/* Clients & Partners                                                  */
/* ------------------------------------------------------------------ */

/** Scroll speed of the "Logos only" strip, in pixels per second. */
const LOGO_MARQUEE_SPEED = 55;

/**
 * "Logos only" style: the client logos in one row moving slowly from right to
 * left in an endless loop (about 4–5 logos in view on a wide screen).
 *
 * A logo never shows twice at once: one lap is at least the strip's width plus
 * one logo, so a logo comes back in from the right only after it has fully
 * left on the left. With only 2–3 logos they are spread out with space between
 * them. Hovering pauses it; reduced-motion visitors get a still, scrollable row.
 */
function ClientsLogoMarquee({ items }: { items: HomeSectionItem[] }) {
  const boxRef = React.useRef<HTMLDivElement>(null);
  const [boxWidth, setBoxWidth] = useState(0);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const measure = () => setBoxWidth(el.clientWidth);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // About 5 logos across a wide strip, never smaller than 120px or larger than 224px.
  const logoWidth = Math.round(Math.min(224, Math.max(120, (boxWidth || 1120) / 5)));
  const lap = Math.max(items.length * logoWidth, boxWidth + logoWidth);
  const slot = lap / items.length;
  const animate = boxWidth > 0 && !reduceMotion;

  const renderLap = (copy: number) =>
    items.map((item, i) => (
      <div
        key={`${copy}-${i}`}
        className="shrink-0 flex items-center justify-center"
        style={{ width: animate ? slot : logoWidth }}
        title={item.title || undefined}
        aria-hidden={copy === 1 ? true : undefined}
      >
        <img
          src={item.imageUrl}
          alt={copy === 0 ? item.title || "Client logo" : ""}
          loading="lazy"
          draggable={false}
          className="h-20 sm:h-24 lg:h-28 object-contain select-none px-4 sm:px-6"
          style={{ width: logoWidth }}
        />
      </div>
    ));

  return (
    <div
      ref={boxRef}
      className={`site-logo-marquee relative ${animate ? "overflow-hidden" : "overflow-x-auto"}`}
      style={{
        maskImage: "linear-gradient(to right, transparent, #000 8%, #000 92%, transparent)",
        WebkitMaskImage: "linear-gradient(to right, transparent, #000 8%, #000 92%, transparent)",
      }}
    >
      <div
        className={`flex w-max items-center ${animate ? "site-logo-marquee-track" : ""}`}
        style={
          animate
            ? ({
                "--site-marquee-shift": `-${lap}px`,
                animationDuration: `${lap / LOGO_MARQUEE_SPEED}s`,
              } as React.CSSProperties)
            : undefined
        }
      >
        {renderLap(0)}
        {animate && renderLap(1)}
      </div>
    </div>
  );
}

function ClientsSection({ section, variant }: { section: HomeListSection; variant: HomeSectionVariant }) {
  const logos = section.items.filter((item) => item.imageUrl);
  if (section.display === "marquee" && logos.length > 0) {
    return (
      <SectionShell variant={variant} id="clients">
        <Heading variant={variant} eyebrow={section.eyebrow} title={section.title} subtitle={section.subtitle} />
        <Reveal>
          <ClientsLogoMarquee items={logos} />
        </Reveal>
      </SectionShell>
    );
  }
  return (
    <SectionShell variant={variant} id="clients">
      <Heading variant={variant} eyebrow={section.eyebrow} title={section.title} subtitle={section.subtitle} />
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3 sm:gap-4">
        {section.items.map((item, i) => {
          const tile = (
            <div
              className={`group flex h-full flex-col items-center justify-center gap-2 p-4 text-center ${
                variant === "modern"
                  ? "rounded-[22px] bg-white border border-slate-200/70 transition-all hover:-translate-y-0.5 hover:shadow-[0_18px_40px_-24px_rgba(15,23,42,0.35)]"
                  : "bg-card-white border border-line hover:border-ink-green transition-colors"
              }`}
              title={item.title}
            >
              {item.imageUrl ? (
                <img
                  src={item.imageUrl}
                  alt={item.title}
                  loading="lazy"
                  className="h-12 sm:h-14 w-full object-contain grayscale opacity-80 transition group-hover:grayscale-0 group-hover:opacity-100"
                />
              ) : (
                <span
                  className={
                    variant === "modern"
                      ? "text-sm font-semibold text-slate-800 leading-snug"
                      : "font-serif text-sm font-bold text-ink-green leading-snug"
                  }
                >
                  {item.title}
                </span>
              )}
              {item.subtitle && (
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">{item.subtitle}</span>
              )}
            </div>
          );
          return (
            <Reveal key={`${item.title}-${i}`} delay={Math.min(i, 11) * 0.03}>
              {item.link ? (
                <ItemLink href={item.link} className="block h-full" label={item.title}>
                  {tile}
                </ItemLink>
              ) : (
                tile
              )}
            </Reveal>
          );
        })}
      </div>
    </SectionShell>
  );
}

/* ------------------------------------------------------------------ */
/* About (short) — Template Design 1 & Editorial Blueprint             */
/* ------------------------------------------------------------------ */

/**
 * Short company profile on the home page: one paragraph from Website
 * Management → About Us, experience / credibility numbers and a "Read more"
 * link to the full About page. Shown once an About headline or story is written.
 */
export function HomeAboutSection({
  settings,
  agencyQuerySuffix = "",
  variant,
}: {
  settings?: any;
  agencyQuerySuffix?: string;
  variant: HomeSectionVariant;
}) {
  const w = getSiteText(settings);
  const about = settings?.aboutUs || {};
  const headline: string = about.headline?.trim() || "";
  const story: string = about.story?.trim() || "";
  if (!headline && !story) return null;

  const company: string = settings?.branding?.companyName?.trim() || "";
  const eyebrow: string =
    about.eyebrowText?.trim() || (company ? w("pw_h_about_eyebrow", { company }) : w("pw_h_about_eyebrow_plain"));
  const stats = [
    { value: about.yearsExperience?.trim(), label: w("pw_h_stat_years") },
    { value: about.propertiesSoldCount?.trim(), label: w("pw_h_stat_sold") },
    { value: about.happyClientsCount?.trim(), label: w("pw_h_stat_clients") },
    { value: about.teamSizeCount?.trim(), label: w("pw_h_stat_team") },
  ].filter((st) => st.value);
  const image: string = about.bannerImageUrl?.trim() || "";
  const aboutHref = `/portal-about${agencyQuerySuffix}`;
  const modern = variant === "modern";

  return (
    <SectionShell variant={variant} id="about">
      <div className={`grid gap-8 lg:gap-12 items-center ${image ? "lg:grid-cols-2" : ""}`}>
        {image && (
          <Reveal>
            <div className={`relative aspect-[5/4] overflow-hidden bg-deep-green ${modern ? "rounded-[32px]" : "border-2 border-ink-green"}`}>
              <img src={image} alt={company ? `About ${company}` : "About us"} loading="lazy" className="h-full w-full object-cover" />
            </div>
          </Reveal>
        )}
        <Reveal delay={0.08}>
          <div className={image ? "" : "max-w-3xl mx-auto text-center"}>
            <span className="text-xs font-bold uppercase tracking-[0.14em] text-brass block">{eyebrow}</span>
            {headline && (
              <h2
                className={
                  modern
                    ? "mt-3 text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900"
                    : "mt-2 font-serif text-3xl sm:text-4xl font-bold text-ink-green"
                }
              >
                {headline}
              </h2>
            )}
            {!modern && <div className={`w-10 h-[3px] bg-brass my-3 rounded-full ${image ? "" : "mx-auto"}`} />}
            {story && (
              <p className="mt-3 text-sm sm:text-base leading-relaxed text-slate-600 line-clamp-4">{story}</p>
            )}

            {stats.length > 0 && (
              <div className={`mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3 ${image ? "" : "text-left"}`}>
                {stats.map((st) => (
                  <div
                    key={st.label}
                    className={modern ? "rounded-[20px] bg-white border border-slate-200/70 px-4 py-3" : "bg-card-white border border-line px-4 py-3"}
                  >
                    <div className="text-2xl font-bold tracking-tight" style={{ color: "var(--brass)" }}>
                      {st.value}
                    </div>
                    <div className="text-[11px] font-medium text-slate-500 leading-tight">{st.label}</div>
                  </div>
                ))}
              </div>
            )}

            <Link
              href={aboutHref}
              className={
                modern
                  ? "mt-7 inline-flex items-center gap-2 rounded-full bg-slate-900 px-6 py-3 text-sm font-semibold text-white hover:bg-ink-green transition-colors"
                  : "mt-7 inline-flex items-center gap-2 rounded-lg bg-ink-green px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-paper hover:bg-brass transition-colors"
              }
            >
              {w("pw_h_about_more")} <ArrowRight className="size-4" />
            </Link>
          </div>
        </Reveal>
      </div>
    </SectionShell>
  );
}

/* ------------------------------------------------------------------ */
/* All list sections, in the client's order                            */
/* ------------------------------------------------------------------ */

/**
 * Our Services → Business Verticals → Strategic Collaborations → Our Presence
 * → Clients & Partners. Each one renders only when switched on and filled in.
 */
export function HomeExtraSections({ settings, variant }: { settings?: any; variant: HomeSectionVariant }) {
  const s = normalizeHomeSections(settings?.homeSections);
  return (
    <>
      {isListSectionVisible(s.services) && <ServicesSection section={s.services} variant={variant} />}
      {isListSectionVisible(s.verticals) && (
        <BrandCardsSection section={s.verticals} variant={variant} id="business-verticals" badgeIcon={Sparkles} />
      )}
      {isListSectionVisible(s.collaborations) && (
        <BrandCardsSection section={s.collaborations} variant={variant} id="collaborations" badgeIcon={MapPin} />
      )}
      {isListSectionVisible(s.presence) && <PresenceSection section={s.presence} variant={variant} />}
      {isListSectionVisible(s.clients) && <ClientsSection section={s.clients} variant={variant} />}
    </>
  );
}
