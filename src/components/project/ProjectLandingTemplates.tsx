"use client";

/**
 * Alternative public project-page designs (selected in Website Management →
 * Template Design, or per project in Projects → Edit):
 *  - "launchpad": dark luxury, site-visit focused (form inside the hero,
 *    configuration & price table, filterable amenities, closing CTA band).
 *  - "metro": light & clean, WhatsApp focused (feature chips, WhatsApp price
 *    card, gallery tabs, amenity checklist, developer block, callback form).
 * Uses only real project data: sections with no data are hidden.
 */

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ShareLinkButton } from "@/components/common/ShareLinkButton";
import { FaWhatsapp } from "react-icons/fa6";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpDown,
  BadgeCheck,
  Building2,
  CalendarCheck,
  Car,
  CheckCircle2,
  Download,
  Dumbbell,
  Droplets,
  Hammer,
  Layers,
  MapPin,
  Navigation,
  Phone,
  PlayCircle,
  Ruler,
  ShieldCheck,
  Smile,
  Sparkles,
  Trees,
  Trophy,
  Waves,
  Zap,
  type LucideIcon,
} from "lucide-react";
import type { SanitizedPublicProject } from "@/services/publicPortalService";
import { ProjectDetailInquiryForm } from "@/components/project/ProjectDetailInquiryForm";
import { ProjectInquiryModal } from "@/components/project/ProjectInquiryModal";
import { RichText } from "@/components/portal/RichText";
import { SocialMediaShowcase } from "@/components/portal/SocialMediaShowcase";
import { Reveal } from "@/components/portal/site-ui";
import { useSiteText } from "@/components/portal/SiteTextProvider";
import type { SiteText } from "@/lib/siteText";
import { normalizeSocialMediaUrls } from "@/lib/socialMediaUtils";
import { formatPrice } from "@/lib/portalUtils";
import { getPropertyAreaMeta } from "@/lib/propertyFormHelpers";

/* ------------------------------------------------------------------ */
/* Shared helpers                                                      */
/* ------------------------------------------------------------------ */

export interface ProjectLandingTemplateProps {
  variant: "launchpad" | "metro" | "skyline" | "prestige";
  project: SanitizedPublicProject;
  adminId?: string;
  agencyName?: string;
  officePhone?: string | null;
  whatsappNumber?: string | null;
  backHref: string;
  youtubeChannelUrl?: string;
  /** Ticked information this design has no place for; shown before the closing form. */
  moreDetails?: React.ReactNode;
}

type AmenityCategory = "Sports" | "Wellness" | "Family" | "Nature" | "Safety" | "Utilities" | "Lifestyle";

export function amenityMeta(amenity: string): { Icon: LucideIcon; category: AmenityCategory } {
  const l = amenity.toLowerCase();
  if (/(play|child|kid|senior|party|community|club)/.test(l)) return { Icon: Smile, category: "Family" };
  if (/(sport|court|tennis|badminton|cricket|basket|football|skating)/.test(l)) return { Icon: Trophy, category: "Sports" };
  if (/(gym|fitness|yoga|spa|meditation|jacuzzi|sauna)/.test(l)) return { Icon: Dumbbell, category: "Wellness" };
  if (/(pool|swim|aqua)/.test(l)) return { Icon: Waves, category: "Wellness" };
  if (/(garden|green|landscape|jog|park|tree|lawn|walk)/.test(l) && !/parking/.test(l)) return { Icon: Trees, category: "Nature" };
  if (/(cctv|security|guard|gate|fire|intercom)/.test(l)) return { Icon: ShieldCheck, category: "Safety" };
  if (/(parking|car|garage)/.test(l)) return { Icon: Car, category: "Utilities" };
  if (/(power|backup|solar|electric)/.test(l)) return { Icon: Zap, category: "Utilities" };
  if (/(water|rain|harvest|sewage|stp)/.test(l)) return { Icon: Droplets, category: "Utilities" };
  if (/(lift|elevator)/.test(l)) return { Icon: ArrowUpDown, category: "Utilities" };
  return { Icon: Sparkles, category: "Lifestyle" };
}

/** Amenity group name shown on the filter chips (Template Text → Launchpad). */
const amenityCategoryLabel = (w: SiteText, c: string) => w(`pw_amc_${c.toLowerCase()}`) || c;

function formatMonthYear(iso?: string) {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleDateString("en-IN", { month: "short", year: "numeric" });
}

export function youtubeEmbed(url: string): string | null {
  const m = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]{6,})/);
  return m ? `https://www.youtube.com/embed/${m[1]}` : null;
}

function useProjectData(props: ProjectLandingTemplateProps) {
  const { project, whatsappNumber, officePhone } = props;
  return useMemo(() => {
    const priceDisplay =
      project.pricingMode === "per_sqft" && project.pricePerUnitArea
        ? `₹${project.pricePerUnitArea.toLocaleString("en-IN")} / sq.ft`
        : project.price
          ? formatPrice(project.price)
          : "";
    const areaMeta = getPropertyAreaMeta(project.projectType, project.pricingMode);
    const areaText = project.carpetArea
      ? `${project.carpetArea.toLocaleString("en-IN")} ${areaMeta.unitLabel || "Sq. Ft."}`
      : project.areaDescription || "";
    const cover = project.media?.coverImage || project.media?.images?.[0] || "";
    const gallery = Array.from(
      new Set(
        [
          cover,
          ...(project.media?.images || []),
          ...(project.media?.featureImages || []).map((f) => f.imageUrl),
        ].filter(Boolean),
      ),
    );
    const featureImages = (project.media?.featureImages || []).filter((f) => f.imageUrl);
    const floorPlans = (project.media?.floorPlans || []).filter((f) => f.imageUrl);
    const videos = (project.media?.videos || []).map(youtubeEmbed).filter(Boolean) as string[];
    const socialUrls = normalizeSocialMediaUrls(project.media?.socialMediaUrls, project.media?.socialMediaUrl);
    const waDigits = String(whatsappNumber || officePhone || "").replace(/[^\d]/g, "");
    const wa = (text: string) =>
      waDigits ? `https://wa.me/${waDigits}?text=${encodeURIComponent(text)}` : "";
    const locationLine = [project.location?.landmark, project.location?.city].filter(Boolean).join(", ");
    const mapQuery =
      project.location?.lat && project.location?.lng
        ? `${project.location.lat},${project.location.lng}`
        : [project.name, project.location?.address, project.location?.city].filter(Boolean).join(", ");
    const directionsHref = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQuery)}`;
    const possession = formatMonthYear(project.possessionDate);
    const configs = floorPlans.length
      ? floorPlans.map((f) => f.title || project.projectType)
      : [project.projectType];

    return {
      priceDisplay,
      areaMeta,
      areaText,
      cover,
      gallery,
      featureImages,
      floorPlans,
      videos,
      socialUrls,
      wa,
      locationLine,
      directionsHref,
      possession,
      configs,
    };
  }, [project, whatsappNumber, officePhone]);
}

const scrollToId = (id: string) => {
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
};

function Kicker({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-block text-[11px] font-bold uppercase tracking-[0.2em] text-[color:var(--brass)]">
      {children}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Entry                                                               */
/* ------------------------------------------------------------------ */

export function ProjectLandingTemplate(props: ProjectLandingTemplateProps) {
  switch (props.variant) {
    case "metro":
      return <MetroTemplate {...props} />;
    case "skyline":
      return <SkylineTemplate {...props} />;
    case "prestige":
      return <PrestigeTemplate {...props} />;
    default:
      return <LaunchpadTemplate {...props} />;
  }
}

/* ------------------------------------------------------------------ */
/* Launchpad — dark luxury, site-visit focused                         */
/* ------------------------------------------------------------------ */

function LaunchpadTemplate(props: ProjectLandingTemplateProps) {
  const { project, adminId, officePhone, backHref, youtubeChannelUrl } = props;
  const d = useProjectData(props);
  const w = useSiteText();
  const [enquiryOpen, setEnquiryOpen] = useState(false);
  const [amenityFilter, setAmenityFilter] = useState<"All" | AmenityCategory>("All");
  const [planIndex, setPlanIndex] = useState(0);

  const amenities = project.amenities || [];
  const categories = Array.from(new Set(amenities.map((a) => amenityMeta(a).category)));
  const shownAmenities =
    amenityFilter === "All" ? amenities : amenities.filter((a) => amenityMeta(a).category === amenityFilter);

  const facts = [
    { Icon: Building2, label: w("pw_lp_f_developer"), value: project.developerName },
    { Icon: Layers, label: w("pw_lp_f_type"), value: project.projectType },
    { Icon: Hammer, label: w("pw_lp_f_status"), value: project.constructionStatus },
    { Icon: CalendarCheck, label: w("pw_lp_f_possession"), value: d.possession },
    { Icon: Ruler, label: d.areaMeta.shortLabel || w("pw_lp_f_area"), value: d.areaText },
    {
      Icon: BadgeCheck,
      label: w("pw_lp_f_units"),
      value: project.totalUnits > 0 ? w("pw_lp_f_units_value", { available: project.availableUnits, total: project.totalUnits }) : "",
    },
  ].filter((f) => f.value);

  const navItems = [
    { id: "lp-overview", label: w("pw_lp_nav_overview") },
    { id: "lp-pricing", label: w("pw_lp_nav_pricing") },
    amenities.length ? { id: "lp-amenities", label: w("pw_lp_nav_amenities") } : null,
    d.gallery.length > 1 ? { id: "lp-gallery", label: w("pw_lp_nav_gallery") } : null,
    d.floorPlans.length ? { id: "lp-plans", label: w("pw_lp_nav_plans") } : null,
    { id: "lp-location", label: w("pw_lp_nav_location") },
  ].filter(Boolean) as Array<{ id: string; label: string }>;

  const enquiryProject = {
    id: project.id,
    name: project.name,
    projectCode: project.projectId,
    location: { city: project.location?.city, address: project.location?.address },
    brochureUrl: project.media?.brochureUrl,
  };

  return (
    <div className="px-3 sm:px-5">
    <div className="mx-auto max-w-[1400px] overflow-clip rounded-[28px] sm:rounded-[40px] bg-[#0c1210] text-white">
      {/* Hero with built-in enquiry form */}
      <section className="relative overflow-hidden">
        {d.cover ? (
          <img src={d.cover} alt={project.name} className="absolute inset-0 h-full w-full object-cover" />
        ) : null}
        <div
          className="absolute inset-0"
          style={{
            background: d.cover
              ? "linear-gradient(100deg, rgba(8,12,10,0.92) 0%, rgba(8,12,10,0.7) 45%, rgba(8,12,10,0.35) 100%)"
              : "radial-gradient(ellipse at 80% 10%, color-mix(in srgb, var(--brass) 45%, transparent), transparent 55%), linear-gradient(135deg, var(--deep-green), #0c1210)",
          }}
        />
        <div className="relative mx-auto max-w-7xl px-5 sm:px-8 lg:px-10 pt-8 pb-14 lg:pt-10 lg:pb-20">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Link
              href={backHref}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-xs font-semibold backdrop-blur hover:bg-white/20"
            >
              <ArrowLeft className="size-3.5" /> {w("pw_lp_all_projects")}
            </Link>
            <ShareLinkButton
              path={backHref.replace(/\/portal-projects/, `/portal-projects/${project.slug || project.id}`)}
              title={project.name}
              label="Share"
              iconClassName="size-3.5"
              className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-xs font-semibold text-white backdrop-blur hover:bg-white/20 cursor-pointer"
            />
          </div>

          <div className="mt-8 grid gap-10 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-7">
              <div className="flex flex-wrap items-center gap-2">
                {project.reraNumber && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[color:var(--brass)]/60 bg-black/30 px-3 py-1 text-[11px] font-semibold text-[color:var(--brass)]">
                    <ShieldCheck className="size-3.5" /> {w("pw_lp_rera", { rera: project.reraNumber })}
                  </span>
                )}
                {project.constructionStatus && (
                  <span className="rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-white/85">
                    {project.constructionStatus}
                  </span>
                )}
              </div>
              <h1 className="mt-5 text-[34px] font-semibold leading-[1.06] tracking-tight break-words sm:text-6xl sm:leading-[1.04]">
                {project.name}
              </h1>
              <p className="mt-3 flex items-center gap-1.5 text-base text-white/80">
                <MapPin className="size-4 shrink-0 text-[color:var(--brass)]" />
                {d.locationLine || project.location?.address}
                {project.developerName && (
                  <>
                    <span className="text-white/40">·</span>
                    <span>{w("pw_lp_by", { developer: project.developerName })}</span>
                  </>
                )}
              </p>

              <div className="mt-6">
                {d.priceDisplay ? (
                  <p className="text-sm text-white/70">
                    {project.pricingMode === "per_sqft" ? w("pw_lp_rate") : w("pw_lp_from")}
                    <span className="ml-2 text-3xl font-semibold text-white sm:text-4xl">{d.priceDisplay}</span>
                    {project.pricingMode !== "per_sqft" && <span className="text-white/60"> {w("pw_lp_onwards")}</span>}
                  </p>
                ) : (
                  <p className="text-xl font-semibold text-white">{w("pw_lp_price_on_request")}</p>
                )}
                {project.priceNote && <p className="mt-1 text-xs text-white/55">{project.priceNote}</p>}
              </div>

              <div className="mt-6 flex flex-wrap gap-2.5">
                {[
                  d.areaText && { label: d.areaMeta.shortLabel || w("pw_lp_f_area"), value: d.areaText },
                  project.totalUnits > 0 && { label: w("pw_lp_chip_units"), value: String(project.totalUnits) },
                  amenities.length > 0 && { label: w("pw_lp_chip_amenities"), value: `${amenities.length}+` },
                  d.possession && { label: w("pw_lp_f_possession"), value: d.possession },
                ]
                  .filter(Boolean)
                  .map((chip: any) => (
                    <div
                      key={chip.label}
                      className="rounded-2xl border border-white/15 bg-white/10 px-4 py-2.5 backdrop-blur"
                    >
                      <div className="text-base font-semibold">{chip.value}</div>
                      <div className="text-[11px] uppercase tracking-wide text-white/60">{chip.label}</div>
                    </div>
                  ))}
              </div>

              <div className="mt-8 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => setEnquiryOpen(true)}
                  className="site-shimmer relative inline-flex items-center gap-2 overflow-hidden rounded-full px-6 py-3.5 text-sm font-semibold text-slate-950 cursor-pointer"
                  style={{ background: "var(--brass)" }}
                >
                  <CalendarCheck className="relative size-4" />
                  <span className="relative">{w("pw_lp_book_free_site")}</span>
                </button>
                {d.wa(w("pw_lp_wa_brochure", { name: project.name })) && (
                  <a
                    href={d.wa(w("pw_lp_wa_brochure", { name: project.name }))}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-6 py-3.5 text-sm font-semibold backdrop-blur hover:bg-white/20"
                  >
                    <FaWhatsapp className="size-4 text-[#25D366]" /> {w("pw_lp_brochure_on_whatsapp")}
                  </a>
                )}
              </div>
            </div>

            <div id="lp-enquire" className="lg:col-span-5 text-slate-900">
              <ProjectDetailInquiryForm
                projectId={project.id}
                projectName={project.name}
                projectCode={project.projectId}
                adminId={adminId}
                brochureUrl={project.media?.brochureUrl}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Sticky section nav */}
      <div className="sticky top-[84px] z-30 border-y border-white/10 bg-[#0c1210]/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center gap-1 overflow-x-auto px-4 py-2.5 sm:px-6 lg:px-8">
          {navItems.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => scrollToId(n.id)}
              className="shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold text-white/75 hover:bg-white/10 hover:text-white cursor-pointer"
            >
              {n.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setEnquiryOpen(true)}
            className="ml-auto hidden shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold text-slate-950 cursor-pointer sm:inline-flex"
            style={{ background: "var(--brass)" }}
          >
            {w("pw_lp_enquire_now")}
          </button>
        </div>
      </div>

      {/* Overview */}
      <section id="lp-overview" className="scroll-mt-32 mx-auto max-w-7xl px-4 py-12 sm:py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="grid gap-10 lg:grid-cols-12">
          <Reveal className="lg:col-span-6">
            <Kicker>{w("pw_lp_overview")}</Kicker>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
              {w("pw_lp_welcome", { name: project.name })}
            </h2>
            {project.description && (
              <RichText text={project.description} className="mt-5 text-[15px] leading-relaxed text-white/70" />
            )}
          </Reveal>
          <div className="grid grid-cols-2 gap-3 lg:col-span-6">
            {facts.map(({ Icon, label, value }, i) => (
              <Reveal key={label} delay={i * 0.05}>
                <div className="h-full rounded-[22px] border border-white/10 bg-white/[0.04] p-5">
                  <Icon className="size-5 text-[color:var(--brass)]" />
                  <div className="mt-3 text-[11px] uppercase tracking-wide text-white/50">{label}</div>
                  <div className="mt-1 text-sm font-semibold capitalize">{value}</div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Configuration & pricing */}
      <section id="lp-pricing" className="scroll-mt-32 bg-white text-slate-900">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:py-16 sm:px-6 lg:px-8 lg:py-20">
          <Reveal className="text-center">
            <Kicker>{w("pw_lp_pricing_configurations")}</Kicker>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">{w("pw_lp_choose_your_home")}</h2>
            <p className="mx-auto mt-3 max-w-xl text-sm text-slate-500">
              {w("pw_lp_get_the_complete")}
            </p>
          </Reveal>
          <Reveal>
            <div className="mt-10 overflow-hidden rounded-[28px] border border-slate-200 shadow-[0_30px_70px_-40px_rgba(15,23,42,0.5)]">
              <div className="hidden grid-cols-12 bg-slate-950 px-6 py-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-white/70 sm:grid">
                <div className="col-span-4">{w("pw_lp_configuration")}</div>
                <div className="col-span-3">{d.areaMeta.shortLabel || "Area"}</div>
                <div className="col-span-3">{w("pw_lp_price")}</div>
                <div className="col-span-2 text-right">{w("pw_lp_action")}</div>
              </div>
              {d.configs.map((cfg, i) => (
                <div
                  key={`${cfg}-${i}`}
                  className="grid grid-cols-2 items-center gap-3 border-t border-slate-100 px-6 py-5 sm:grid-cols-12"
                >
                  <div className="col-span-2 text-base font-semibold capitalize sm:col-span-4">{cfg}</div>
                  <div className="text-sm text-slate-600 sm:col-span-3">{d.areaText || w("pw_lp_on_request")}</div>
                  <div className="text-sm font-semibold sm:col-span-3">
                    {i === 0 && d.priceDisplay ? w("pw_lp_price_onwards", { price: d.priceDisplay }) : w("pw_lp_on_request")}
                  </div>
                  <div className="col-span-2 sm:col-span-2 sm:text-right">
                    <button
                      type="button"
                      onClick={() => setEnquiryOpen(true)}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-slate-950 px-4 py-2.5 text-xs font-semibold text-white hover:bg-[color:var(--ink-green)] sm:w-auto cursor-pointer"
                    >
                      {w("pw_lp_price_breakup")} <ArrowRight className="size-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </Reveal>
          {project.media?.brochureUrl && (
            <div className="mt-6 text-center">
              <button
                type="button"
                onClick={() => setEnquiryOpen(true)}
                className="inline-flex items-center gap-2 rounded-full border border-slate-300 px-6 py-3 text-sm font-semibold hover:border-slate-900 cursor-pointer"
              >
                <Download className="size-4" /> {w("pw_lp_download_brochure_costing")}
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Amenities */}
      {amenities.length > 0 && (
        <section id="lp-amenities" className="scroll-mt-32 mx-auto max-w-7xl px-4 py-12 sm:py-16 sm:px-6 lg:px-8 lg:py-20">
          <Reveal className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <Kicker>{w("pw_lp_amenities")}</Kicker>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">{w("pw_lp_a_lifestyle_curated")}</h2>
            </div>
            {categories.length > 1 && (
              <div className="flex flex-wrap gap-1.5">
                {(["All", ...categories] as Array<"All" | AmenityCategory>).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setAmenityFilter(c)}
                    className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      amenityFilter === c ? "bg-white text-slate-950" : "bg-white/10 text-white/75 hover:bg-white/20"
                    }`}
                  >
                    {amenityCategoryLabel(w, c)}
                  </button>
                ))}
              </div>
            )}
          </Reveal>
          <div className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {shownAmenities.map((a) => {
              const { Icon, category } = amenityMeta(a);
              return (
                <div key={a} className="rounded-[22px] border border-white/10 bg-white/[0.04] p-5">
                  <span
                    className="grid size-11 place-items-center rounded-2xl"
                    style={{ background: "color-mix(in srgb, var(--brass) 18%, transparent)", color: "var(--brass)" }}
                  >
                    <Icon className="size-5" />
                  </span>
                  <div className="mt-4 text-sm font-semibold">{a}</div>
                  <div className="mt-0.5 text-[11px] uppercase tracking-wide text-white/45">{amenityCategoryLabel(w, category)}</div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Gallery */}
      {d.gallery.length > 1 && (
        <section id="lp-gallery" className="scroll-mt-32 mx-auto max-w-7xl px-4 pb-12 sm:pb-16 sm:px-6 lg:px-8 lg:pb-20">
          <Reveal>
            <Kicker>{w("pw_lp_gallery")}</Kicker>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">Experience {project.name}</h2>
          </Reveal>
          <div className="mt-8 grid auto-rows-[180px] grid-cols-2 gap-3 sm:auto-rows-[220px] lg:grid-cols-4">
            {d.gallery.slice(0, 7).map((src, i) => (
              <div
                key={src}
                className={`overflow-hidden rounded-[22px] bg-white/5 ${i === 0 ? "col-span-2 row-span-2" : ""}`}
              >
                <img src={src} alt={`${project.name} ${i + 1}`} className="h-full w-full object-cover" />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Videos */}
      {(d.videos.length > 0 || d.socialUrls.length > 0) && (
        <section className="mx-auto max-w-7xl px-4 pb-12 sm:pb-16 sm:px-6 lg:px-8 lg:pb-20">
          {d.videos.length > 0 && (
            <div className="grid gap-4 md:grid-cols-2">
              {d.videos.slice(0, 2).map((src) => (
                <div key={src} className="aspect-video overflow-hidden rounded-[24px] border border-white/10">
                  <iframe src={src} title={`${project.name} video`} className="h-full w-full" allowFullScreen />
                </div>
              ))}
            </div>
          )}
          {d.socialUrls.length > 0 && (
            <div className={d.videos.length ? "mt-8" : ""}>
              <SocialMediaShowcase
                compactSingle={d.socialUrls.length === 1}
                heading={w("pw_lp_videos")}
                items={d.socialUrls.map((url, idx) => ({
                  id: `${project.id}-lp-social-${idx}`,
                  title: project.name,
                  subtitle: [project.location?.city, project.developerName].filter(Boolean).join(" • "),
                  socialMediaUrl: url,
                  fallbackImageUrl: d.cover,
                }))}
                channelUrl={youtubeChannelUrl}
              />
            </div>
          )}
        </section>
      )}

      {/* Floor plans */}
      {d.floorPlans.length > 0 && (
        <section id="lp-plans" className="scroll-mt-32 bg-white text-slate-900">
          <div className="mx-auto max-w-7xl px-4 py-12 sm:py-16 sm:px-6 lg:px-8 lg:py-20">
            <Reveal className="text-center">
              <Kicker>{w("pw_lp_floor_plans")}</Kicker>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">{w("pw_lp_plans_that_fit")}</h2>
            </Reveal>
            <div className="mt-8 flex flex-wrap justify-center gap-2">
              {d.floorPlans.map((fp, i) => (
                <button
                  key={`${fp.title}-${i}`}
                  type="button"
                  onClick={() => setPlanIndex(i)}
                  className={`rounded-full px-5 py-2 text-sm font-semibold transition-colors cursor-pointer ${
                    planIndex === i ? "bg-slate-950 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  {fp.title || w("pw_lp_plan_n", { n: i + 1 })}
                </button>
              ))}
            </div>
            <div className="mt-8 grid items-center gap-8 lg:grid-cols-12">
              <div className="overflow-hidden rounded-[28px] border border-slate-200 bg-slate-50 p-4 lg:col-span-8">
                <img
                  src={d.floorPlans[Math.min(planIndex, d.floorPlans.length - 1)].imageUrl}
                  alt={d.floorPlans[Math.min(planIndex, d.floorPlans.length - 1)].title || "Floor plan"}
                  className="mx-auto max-h-[520px] w-full object-contain"
                />
              </div>
              <div className="lg:col-span-4">
                <h3 className="text-2xl font-semibold capitalize">
                  {d.floorPlans[Math.min(planIndex, d.floorPlans.length - 1)].title || project.projectType}
                </h3>
                <p className="mt-2 text-sm text-slate-500">
                  {w("pw_lp_visit_the_site")}
                </p>
                <button
                  type="button"
                  onClick={() => setEnquiryOpen(true)}
                  className="mt-6 inline-flex items-center gap-2 rounded-full bg-slate-950 px-6 py-3 text-sm font-semibold text-white hover:bg-[color:var(--ink-green)] cursor-pointer"
                >
                  <CalendarCheck className="size-4" /> {w("pw_lp_book_a_visit")}
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Location */}
      <section id="lp-location" className="scroll-mt-32 mx-auto max-w-7xl px-4 py-12 sm:py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
          <Reveal className="lg:col-span-5">
            <Kicker>{w("pw_lp_location")}</Kicker>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">{w("pw_lp_everything_you_need")}</h2>
            <p className="mt-4 flex items-start gap-2 text-sm text-white/70">
              <MapPin className="mt-0.5 size-4 shrink-0 text-[color:var(--brass)]" />
              {[project.location?.address, project.location?.landmark, project.location?.city, project.location?.pincode]
                .filter(Boolean)
                .join(", ")}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <a
                href={d.directionsHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-3 text-sm font-semibold text-slate-950"
              >
                <Navigation className="size-4" /> {w("pw_lp_get_directions")}
              </a>
              <button
                type="button"
                onClick={() => setEnquiryOpen(true)}
                className="inline-flex items-center gap-2 rounded-full border border-white/25 px-5 py-3 text-sm font-semibold hover:bg-white/10 cursor-pointer"
              >
                <CalendarCheck className="size-4" /> {w("pw_lp_book_site_visit")}
              </button>
            </div>
          </Reveal>
          <div className="lg:col-span-7">
            {project.location?.googleMapsEmbedUrl ? (
              <div className="aspect-[4/3] overflow-hidden rounded-[28px] border border-white/10 sm:aspect-[16/10]">
                <iframe
                  src={project.location.googleMapsEmbedUrl}
                  title={`${project.name} location`}
                  className="h-full w-full"
                  loading="lazy"
                />
              </div>
            ) : (
              d.cover && (
                <div className="aspect-[16/10] overflow-hidden rounded-[28px]">
                  <img src={d.cover} alt={project.name} className="h-full w-full object-cover" />
                </div>
              )
            )}
          </div>
        </div>
      </section>

      {props.moreDetails}

      {/* Closing CTA */}
      <section className="px-4 pb-6 sm:px-8 sm:pb-8">
        <div
          className="relative overflow-hidden rounded-[32px] px-6 py-10 sm:py-16 text-center"
          style={{
            background:
              "radial-gradient(ellipse at 50% 0%, color-mix(in srgb, var(--brass) 45%, transparent), transparent 60%), linear-gradient(135deg, var(--ink-green), var(--deep-green))",
          }}
        >
          <h2 className="text-3xl font-semibold tracking-tight sm:text-5xl">{w("pw_lp_walk_the_site")}</h2>
          <p className="mx-auto mt-3 max-w-xl text-sm text-white/75">
            {w("pw_lp_cta_text", { name: project.name })}
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => setEnquiryOpen(true)}
              className="site-shimmer relative overflow-hidden rounded-full px-7 py-3.5 text-sm font-semibold text-slate-950 cursor-pointer"
              style={{ background: "var(--brass)" }}
            >
              <span className="relative">{w("pw_lp_book_my_site")}</span>
            </button>
            {officePhone && (
              <a
                href={`tel:${officePhone}`}
                className="inline-flex items-center gap-2 rounded-full border border-white/30 px-7 py-3.5 text-sm font-semibold hover:bg-white/10"
              >
                <Phone className="size-4" /> {officePhone}
              </a>
            )}
          </div>
        </div>
      </section>

      <ProjectInquiryModal
        isOpen={enquiryOpen}
        onClose={() => setEnquiryOpen(false)}
        project={enquiryProject}
        adminId={adminId}
      />
    </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Metro Clean — light, WhatsApp focused                               */
/* ------------------------------------------------------------------ */

function MetroTemplate(props: ProjectLandingTemplateProps) {
  const { project, adminId, officePhone, backHref, agencyName, youtubeChannelUrl } = props;
  const d = useProjectData(props);
  const w = useSiteText();
  const [enquiryOpen, setEnquiryOpen] = useState(false);
  const [galleryTab, setGalleryTab] = useState<"photos" | "videos">("photos");
  const [planIndex, setPlanIndex] = useState(0);
  const amenities = project.amenities || [];
  const hasVideos = d.videos.length > 0 || d.socialUrls.length > 0;
  const priceWa = d.wa(w("pw_mt_wa_price", { name: project.name }));

  const enquiryProject = {
    id: project.id,
    name: project.name,
    projectCode: project.projectId,
    location: { city: project.location?.city, address: project.location?.address },
    brochureUrl: project.media?.brochureUrl,
  };

  const quickFacts = [
    { label: w("pw_mt_f_config"), value: project.projectType },
    { label: d.areaMeta.shortLabel || w("pw_mt_f_area"), value: d.areaText },
    { label: w("pw_mt_f_status"), value: project.constructionStatus },
    { label: w("pw_mt_f_possession"), value: d.possession },
    { label: project.pricingMode === "per_sqft" ? w("pw_mt_rate") : w("pw_mt_f_price"), value: d.priceDisplay || w("pw_mt_on_request") },
  ].filter((f) => f.value);

  return (
    <div className="bg-[#f6f7f4] text-slate-900">
      {/* Hero */}
      <section className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            href={backHref}
            className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
          >
            <ArrowLeft className="size-3.5" /> {w("pw_mt_all_projects")}
          </Link>
          <ShareLinkButton
            path={backHref.replace(/\/portal-projects/, `/portal-projects/${project.slug || project.id}`)}
            title={project.name}
            label="Share"
            iconClassName="size-3.5"
            className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 cursor-pointer"
          />
        </div>
        <div className="mt-6 grid gap-8 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-6">
            <Kicker>
              {[project.projectType, project.location?.city].filter(Boolean).join(" · ")}
            </Kicker>
            <h1 className="mt-3 text-[34px] font-semibold leading-[1.08] tracking-tight break-words sm:text-6xl sm:leading-[1.05]">{project.name}</h1>
            <p className="mt-3 flex items-center gap-1.5 text-base text-slate-500">
              <MapPin className="size-4 shrink-0" style={{ color: "var(--ink-green)" }} />
              {d.locationLine || project.location?.address}
            </p>
            {project.reraNumber && (
              <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                <ShieldCheck className="size-3.5" /> {w("pw_mt_rera", { rera: project.reraNumber })}
              </p>
            )}
            {amenities.length > 0 && (
              <div className="mt-6 flex flex-wrap gap-2">
                {amenities.slice(0, 4).map((a) => {
                  const { Icon } = amenityMeta(a);
                  return (
                    <span
                      key={a}
                      className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700"
                    >
                      <Icon className="size-3.5" style={{ color: "var(--ink-green)" }} /> {a}
                    </span>
                  );
                })}
              </div>
            )}
            <div className="mt-8 flex flex-wrap gap-3">
              {officePhone && (
                <a
                  href={`tel:${officePhone}`}
                  className="site-shimmer relative inline-flex items-center gap-2 overflow-hidden rounded-full px-6 py-3.5 text-sm font-semibold text-white"
                  style={{ background: "var(--ink-green)" }}
                >
                  <Phone className="relative size-4" /> <span className="relative">{w("pw_mt_call_now")}</span>
                </a>
              )}
              <button
                type="button"
                onClick={() => setEnquiryOpen(true)}
                className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-6 py-3.5 text-sm font-semibold hover:border-slate-900 cursor-pointer"
              >
                <Download className="size-4" /> {project.media?.brochureUrl ? w("pw_mt_brochure") : w("pw_mt_details")}
              </button>
            </div>
          </div>
          <div className="lg:col-span-6">
            <div className="relative aspect-[4/3] overflow-hidden rounded-[32px] bg-slate-200 shadow-[0_40px_80px_-40px_rgba(15,23,42,0.5)]">
              {d.cover ? (
                <img src={d.cover} alt={project.name} className="h-full w-full object-cover" />
              ) : (
                <div className="grid h-full place-items-center text-slate-400">
                  <Building2 className="size-16" />
                </div>
              )}
              {d.priceDisplay && (
                <div className="absolute bottom-4 left-4 rounded-2xl bg-white/95 px-4 py-3 shadow-lg backdrop-blur">
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                    {project.pricingMode === "per_sqft" ? w("pw_mt_rate") : w("pw_mt_from")}
                  </div>
                  <div className="text-xl font-bold">{d.priceDisplay}</div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* WhatsApp price card */}
      {priceWa && (
        <section className="mx-auto mt-10 max-w-7xl px-4 sm:px-6 lg:px-8">
          <a
            href={priceWa}
            target="_blank"
            rel="noopener noreferrer"
            className="flex flex-col items-start gap-4 rounded-[28px] bg-[#0f9d58] p-6 text-white sm:flex-row sm:items-center sm:justify-between sm:p-8"
            style={{ background: "linear-gradient(120deg, #128C4A, #25D366)" }}
          >
            <div className="flex items-center gap-4">
              <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-white/20">
                <FaWhatsapp className="size-8" />
              </span>
              <div>
                <div className="text-xl font-semibold">{w("pw_mt_get_floor_plan")}</div>
                <div className="text-sm text-white/85">{w("pw_mt_instant_response_no")}</div>
              </div>
            </div>
            <span className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-semibold text-[#128C4A]">
              {w("pw_mt_chat_now")} <ArrowRight className="size-4" />
            </span>
          </a>
        </section>
      )}

      {/* Quick facts */}
      <section className="mx-auto mt-10 max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap gap-3 rounded-[28px] bg-white p-4 shadow-sm">
          {quickFacts.map((f) => (
            <div key={f.label} className="min-w-[140px] sm:min-w-[150px] flex-1 rounded-2xl bg-slate-50 px-4 py-4">
              <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">{f.label}</div>
              <div className="mt-1 text-sm font-semibold capitalize">{f.value}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Overview */}
      {project.description && (
        <section className="mx-auto max-w-4xl px-4 py-10 sm:py-16 text-center sm:px-6 lg:px-8">
          <Reveal>
            <Kicker>{w("pw_mt_overview")}</Kicker>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">{w("pw_mt_your_gateway_to")}</h2>
            <RichText text={project.description} className="mt-5 text-[15px] leading-relaxed text-slate-600" />
          </Reveal>
        </section>
      )}

      {/* Gallery tabs */}
      {(d.gallery.length > 1 || hasVideos) && (
        <section className="mx-auto max-w-7xl px-4 pb-12 sm:pb-16 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <Kicker>{w("pw_mt_gallery")}</Kicker>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight">{w("pw_mt_take_a_closer")}</h2>
            </div>
            {d.gallery.length > 1 && hasVideos && (
              <div className="flex gap-1.5 rounded-full bg-white p-1 shadow-sm">
                {(["photos", "videos"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setGalleryTab(t)}
                    className={`rounded-full px-5 py-2 text-xs font-semibold capitalize cursor-pointer ${
                      galleryTab === t ? "text-white" : "text-slate-600 hover:bg-slate-100"
                    }`}
                    style={galleryTab === t ? { background: "var(--ink-green)" } : undefined}
                  >
                    {t}
                  </button>
                ))}
              </div>
            )}
          </div>
          {(galleryTab === "photos" && d.gallery.length > 1) || !hasVideos ? (
            <div className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-3">
              {d.gallery.slice(0, 9).map((src, i) => (
                <div key={src} className="aspect-[4/3] overflow-hidden rounded-[22px] bg-slate-200">
                  <img src={src} alt={`${project.name} ${i + 1}`} className="h-full w-full object-cover" />
                </div>
              ))}
            </div>
          ) : (
            <div className="mt-8 space-y-8">
              {d.videos.length > 0 && (
                <div className="grid gap-4 md:grid-cols-2">
                  {d.videos.slice(0, 4).map((src) => (
                    <div key={src} className="aspect-video overflow-hidden rounded-[24px] bg-slate-900">
                      <iframe src={src} title={`${project.name} video`} className="h-full w-full" allowFullScreen />
                    </div>
                  ))}
                </div>
              )}
              {d.socialUrls.length > 0 && (
                <SocialMediaShowcase
                  compactSingle={d.socialUrls.length === 1}
                  heading={w("pw_ds_videos")}
                  items={d.socialUrls.map((url, idx) => ({
                    id: `${project.id}-mt-social-${idx}`,
                    title: project.name,
                    subtitle: [project.location?.city, project.developerName].filter(Boolean).join(" • "),
                    socialMediaUrl: url,
                    fallbackImageUrl: d.cover,
                  }))}
                  channelUrl={youtubeChannelUrl}
                />
              )}
            </div>
          )}
          {!hasVideos || galleryTab === "photos" ? null : (
            <p className="mt-4 flex items-center gap-1.5 text-xs text-slate-500">
              <PlayCircle className="size-4" /> {w("pw_mt_liked_what_you")}
            </p>
          )}
        </section>
      )}

      {/* Floor plans */}
      {d.floorPlans.length > 0 && (
        <section className="bg-white">
          <div className="mx-auto max-w-7xl px-4 py-12 sm:py-16 sm:px-6 lg:px-8">
            <div className="text-center">
              <Kicker>{w("pw_mt_floor_plans")}</Kicker>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">{w("pw_mt_smartly_designed_homes")}</h2>
            </div>
            <div className="mt-8 flex flex-wrap justify-center gap-2">
              {d.floorPlans.map((fp, i) => (
                <button
                  key={`${fp.title}-${i}`}
                  type="button"
                  onClick={() => setPlanIndex(i)}
                  className={`rounded-full px-5 py-2 text-sm font-semibold cursor-pointer ${
                    planIndex === i ? "text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                  style={planIndex === i ? { background: "var(--ink-green)" } : undefined}
                >
                  {fp.title || w("pw_lp_plan_n", { n: i + 1 })}
                </button>
              ))}
            </div>
            {(() => {
              const fp = d.floorPlans[Math.min(planIndex, d.floorPlans.length - 1)];
              const planWa = d.wa(w("pw_mt_wa_plan", { plan: fp.title || w("pw_mt_this_plan"), name: project.name }));
              return (
                <div className="mx-auto mt-8 max-w-4xl">
                  <div className="overflow-hidden rounded-[28px] border border-slate-200 bg-slate-50 p-4">
                    <img src={fp.imageUrl} alt={fp.title || "Floor plan"} className="mx-auto max-h-[520px] w-full object-contain" />
                  </div>
                  <div className="mt-5 flex flex-wrap justify-center gap-3">
                    {planWa && (
                      <a
                        href={planWa}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 rounded-full bg-[#25D366] px-6 py-3 text-sm font-semibold text-white"
                      >
                        <FaWhatsapp className="size-4" /> {w("pw_mt_get_exact_price")}
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => setEnquiryOpen(true)}
                      className="inline-flex items-center gap-2 rounded-full border border-slate-300 px-6 py-3 text-sm font-semibold hover:border-slate-900 cursor-pointer"
                    >
                      <Download className="size-4" /> {w("pw_mt_request_this_plan")}
                    </button>
                  </div>
                </div>
              );
            })()}
          </div>
        </section>
      )}

      {/* Why choose — amenity checklist */}
      {amenities.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 py-12 sm:py-16 sm:px-6 lg:px-8">
          <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
            <Reveal className="lg:col-span-4">
              <Kicker>{w("pw_mt_why_choose_us")}</Kicker>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">Why choose {project.name}</h2>
              <p className="mt-3 text-sm text-slate-500">{w("pw_mt_everything_your_family")}</p>
            </Reveal>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:col-span-8 lg:grid-cols-3">
              {amenities.map((a) => (
                <div key={a} className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3.5 shadow-sm">
                  <CheckCircle2 className="size-5 shrink-0" style={{ color: "var(--ink-green)" }} />
                  <span className="text-sm font-medium">{a}</span>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Location */}
      <section className="mx-auto max-w-7xl px-4 pb-12 sm:pb-16 sm:px-6 lg:px-8">
        <div className="grid overflow-hidden rounded-[32px] bg-white shadow-sm lg:grid-cols-12">
          <div className="p-8 lg:col-span-5 lg:p-10">
            <Kicker>{w("pw_mt_prime_location")}</Kicker>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight">{w("pw_mt_well_connected_every")}</h2>
            <p className="mt-4 flex items-start gap-2 text-sm text-slate-600">
              <MapPin className="mt-0.5 size-4 shrink-0" style={{ color: "var(--ink-green)" }} />
              {[project.location?.address, project.location?.landmark, project.location?.city, project.location?.pincode]
                .filter(Boolean)
                .join(", ")}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <a
                href={d.directionsHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full px-5 py-3 text-sm font-semibold text-white"
                style={{ background: "var(--ink-green)" }}
              >
                <Navigation className="size-4" /> {w("pw_mt_open_in_google")}
              </a>
              <button
                type="button"
                onClick={() => scrollToId("mt-callback")}
                className="inline-flex items-center gap-2 rounded-full border border-slate-300 px-5 py-3 text-sm font-semibold hover:border-slate-900 cursor-pointer"
              >
                <CalendarCheck className="size-4" /> {w("pw_mt_schedule_site_visit")}
              </button>
            </div>
          </div>
          <div className="min-h-[280px] bg-slate-100 lg:col-span-7">
            {project.location?.googleMapsEmbedUrl ? (
              <iframe
                src={project.location.googleMapsEmbedUrl}
                title={`${project.name} location`}
                className="h-full min-h-[280px] w-full"
                loading="lazy"
              />
            ) : d.cover ? (
              <img src={d.cover} alt={project.name} className="h-full w-full object-cover" />
            ) : null}
          </div>
        </div>
      </section>

      {/* Developer */}
      <section className="mx-auto max-w-7xl px-4 pb-12 sm:pb-16 sm:px-6 lg:px-8">
        <div className="grid gap-6 rounded-[32px] border border-slate-200 bg-white p-8 lg:grid-cols-12 lg:items-center lg:p-10">
          <div className="lg:col-span-8">
            <Kicker>{w("pw_mt_the_developer")}</Kicker>
            <h2 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">{w("pw_mt_about_dev", { developer: project.developerName || project.name })}</h2>
            <RichText
              className="mt-3 text-sm leading-relaxed text-slate-600"
              text={
                project.aboutUs ||
                (project.developerName
                  ? w("pw_mt_dev_text", { name: project.name, developer: project.developerName, company: agencyName || "our team" })
                  : "")
              }
            />
          </div>
          <div className="flex flex-wrap gap-2 lg:col-span-4 lg:justify-end">
            {project.reraNumber && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-700">
                <ShieldCheck className="size-4" /> {w("pw_mt_rera_dev", { rera: project.reraNumber })}
              </span>
            )}
            {project.constructionStatus && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-4 py-2 text-xs font-semibold capitalize text-slate-700">
                <Hammer className="size-4" /> {project.constructionStatus}
              </span>
            )}
          </div>
        </div>
      </section>

      {props.moreDetails}

      {/* Urgency band */}
      <section className="px-3 pb-12 sm:pb-16 sm:px-5">
        <div
          className="mx-auto flex max-w-[1400px] flex-col items-center gap-6 rounded-[36px] px-6 py-10 sm:py-14 text-center text-white"
          style={{
            background:
              "radial-gradient(ellipse at 85% 0%, color-mix(in srgb, var(--brass) 50%, transparent), transparent 55%), linear-gradient(135deg, var(--ink-green), var(--deep-green))",
          }}
        >
          <h2 className="text-3xl font-semibold tracking-tight sm:text-5xl">{w("pw_mt_urgency_title", { name: project.name })}</h2>
          {project.totalUnits > 0 && project.availableUnits > 0 && (
            <p className="rounded-full bg-white/15 px-4 py-1.5 text-sm font-semibold">
              {w(
                project.availableUnits <= Math.max(1, Math.round(project.totalUnits * 0.2)) ? "pw_mt_units_few" : "pw_mt_units",
                { available: project.availableUnits, total: project.totalUnits },
              )}
            </p>
          )}
          <div className="flex flex-wrap justify-center gap-3">
            {officePhone && (
              <a
                href={`tel:${officePhone}`}
                className="site-shimmer relative inline-flex items-center gap-2 overflow-hidden rounded-full bg-white px-7 py-3.5 text-sm font-semibold text-slate-950"
              >
                <Phone className="relative size-4" /> <span className="relative">{w("pw_mt_call_now_2")}</span>
              </a>
            )}
            <button
              type="button"
              onClick={() => scrollToId("mt-callback")}
              className="inline-flex items-center gap-2 rounded-full border border-white/30 px-7 py-3.5 text-sm font-semibold hover:bg-white/10 cursor-pointer"
            >
              <CalendarCheck className="size-4" /> {w("pw_mt_schedule_site_visit_2")}
            </button>
          </div>
        </div>
      </section>

      {/* Callback form */}
      <section id="mt-callback" className="scroll-mt-28 mx-auto max-w-7xl px-4 pb-12 sm:pb-20 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-5">
            <Kicker>{w("pw_mt_get_a_callback")}</Kicker>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">{w("pw_mt_talk_to_our")}</h2>
            <p className="mt-3 text-sm text-slate-500">
              {w("pw_mt_share_your_details")}
            </p>
            <ul className="mt-6 space-y-2.5 text-sm text-slate-700">
              {[w("pw_mt_point1"), w("pw_mt_point2"), w("pw_mt_point3")].filter(Boolean).map((t) => (
                <li key={t} className="flex items-center gap-2">
                  <CheckCircle2 className="size-4" style={{ color: "var(--ink-green)" }} /> {t}
                </li>
              ))}
            </ul>
          </div>
          <div className="lg:col-span-7">
            <ProjectDetailInquiryForm
              projectId={project.id}
              projectName={project.name}
              projectCode={project.projectId}
              adminId={adminId}
              brochureUrl={project.media?.brochureUrl}
            />
          </div>
        </div>
      </section>

      <ProjectInquiryModal
        isOpen={enquiryOpen}
        onClose={() => setEnquiryOpen(false)}
        project={enquiryProject}
        adminId={adminId}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Shared blocks for Skyline & Prestige                                */
/* ------------------------------------------------------------------ */

type ProjectData = ReturnType<typeof useProjectData>;

function enquiryProjectOf(project: SanitizedPublicProject) {
  return {
    id: project.id,
    name: project.name,
    projectCode: project.projectId,
    location: { city: project.location?.city, address: project.location?.address },
    brochureUrl: project.media?.brochureUrl,
  };
}

function fullAddress(project: SanitizedPublicProject) {
  return [project.location?.address, project.location?.landmark, project.location?.city, project.location?.pincode]
    .filter(Boolean)
    .join(", ");
}

function FloorPlanTabs({
  d,
  project,
  onEnquire,
}: {
  d: ProjectData;
  project: SanitizedPublicProject;
  onEnquire: () => void;
}) {
  const [index, setIndex] = useState(0);
  const w = useSiteText();
  if (!d.floorPlans.length) return null;
  const fp = d.floorPlans[Math.min(index, d.floorPlans.length - 1)];
  return (
    <div>
      <div className="flex flex-wrap justify-center gap-2">
        {d.floorPlans.map((plan, i) => (
          <button
            key={`${plan.title}-${i}`}
            type="button"
            onClick={() => setIndex(i)}
            className={`rounded-full px-5 py-2 text-sm font-semibold cursor-pointer ${
              index === i ? "text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
            style={index === i ? { background: "var(--ink-green)" } : undefined}
          >
            {plan.title || w("pw_ds_plan_n", { n: i + 1 })}
          </button>
        ))}
      </div>
      <div className="mx-auto mt-8 max-w-4xl overflow-hidden rounded-[28px] border border-slate-200 bg-white p-4">
        <img src={fp.imageUrl} alt={fp.title || "Floor plan"} className="mx-auto max-h-[520px] w-full object-contain" />
      </div>
      <div className="mt-5 text-center">
        <button
          type="button"
          onClick={onEnquire}
          className="inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold text-white cursor-pointer"
          style={{ background: "var(--ink-green)" }}
        >
          <CalendarCheck className="size-4" /> {w("pw_ds_plan_price", { plan: fp.title || project.projectType })}
        </button>
      </div>
    </div>
  );
}

function VideosBlock({
  d,
  project,
  youtubeChannelUrl,
}: {
  d: ProjectData;
  project: SanitizedPublicProject;
  youtubeChannelUrl?: string;
}) {
  const w = useSiteText();
  if (!d.videos.length && !d.socialUrls.length) return null;
  return (
    <div className="space-y-8">
      {d.videos.length > 0 && (
        <div className="grid gap-4 md:grid-cols-2">
          {d.videos.slice(0, 2).map((src) => (
            <div key={src} className="aspect-video overflow-hidden rounded-[24px] bg-slate-900">
              <iframe src={src} title={`${project.name} video`} className="h-full w-full" allowFullScreen />
            </div>
          ))}
        </div>
      )}
      {d.socialUrls.length > 0 && (
        <SocialMediaShowcase
          compactSingle={d.socialUrls.length === 1}
          heading={w("pw_ds_videos")}
          items={d.socialUrls.map((url, idx) => ({
            id: `${project.id}-x-social-${idx}`,
            title: project.name,
            subtitle: [project.location?.city, project.developerName].filter(Boolean).join(" • "),
            socialMediaUrl: url,
            fallbackImageUrl: d.cover,
          }))}
          channelUrl={youtubeChannelUrl}
        />
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Skyline — split screen, sticky gallery                              */
/* ------------------------------------------------------------------ */

function SkylineTemplate(props: ProjectLandingTemplateProps) {
  const { project, adminId, officePhone, backHref, agencyName, youtubeChannelUrl } = props;
  const d = useProjectData(props);
  const w = useSiteText();
  const [enquiryOpen, setEnquiryOpen] = useState(false);
  const [active, setActive] = useState(0);
  const amenities = project.amenities || [];
  const images = d.gallery.length ? d.gallery : [];
  const current = images[Math.min(active, Math.max(0, images.length - 1))];
  const wa = d.wa(w("pw_sk_wa_msg", { name: project.name }));

  const facts = [
    { label: w("pw_sk_f_developer"), value: project.developerName },
    { label: w("pw_sk_f_type"), value: project.projectType },
    { label: w("pw_sk_f_status"), value: project.constructionStatus },
    { label: w("pw_sk_f_possession"), value: d.possession },
    { label: d.areaMeta.shortLabel || w("pw_sk_f_area"), value: d.areaText },
    { label: w("pw_sk_f_units"), value: project.totalUnits > 0 ? w("pw_sk_f_units_value", { available: project.availableUnits, total: project.totalUnits }) : "" },
    { label: w("pw_sk_f_rera"), value: project.reraNumber || "" },
  ].filter((f) => f.value);

  return (
    <div className="bg-[#f7f5f0] text-slate-900">
      <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            href={backHref}
            className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
          >
            <ArrowLeft className="size-3.5" /> {w("pw_sk_all_projects")}
          </Link>
          <ShareLinkButton
            path={backHref.replace(/\/portal-projects/, `/portal-projects/${project.slug || project.id}`)}
            title={project.name}
            label="Share"
            iconClassName="size-3.5"
            className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 cursor-pointer"
          />
        </div>

        <div className="mt-6 grid gap-8 lg:grid-cols-12 lg:gap-12">
          {/* Sticky gallery */}
          <div className="lg:col-span-7">
            <div className="lg:sticky lg:top-[100px]">
              <div className="relative aspect-[4/3] overflow-hidden rounded-[32px] bg-slate-200">
                {current ? (
                  <img src={current} alt={project.name} className="h-full w-full object-cover" />
                ) : (
                  <div className="grid h-full place-items-center text-slate-400">
                    <Building2 className="size-16" />
                  </div>
                )}
                {project.constructionStatus && (
                  <span className="absolute left-4 top-4 rounded-full bg-white/90 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-slate-800 backdrop-blur">
                    {project.constructionStatus}
                  </span>
                )}
                {images.length > 1 && (
                  <span className="absolute bottom-4 right-4 rounded-full bg-black/55 px-3 py-1 text-xs font-semibold text-white">
                    {Math.min(active, images.length - 1) + 1} / {images.length}
                  </span>
                )}
              </div>
              {images.length > 1 && (
                <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
                  {images.slice(0, 10).map((src, i) => (
                    <button
                      key={src}
                      type="button"
                      onClick={() => setActive(i)}
                      className={`size-20 shrink-0 overflow-hidden rounded-2xl border-2 cursor-pointer ${
                        active === i ? "border-[color:var(--ink-green)]" : "border-transparent opacity-70"
                      }`}
                    >
                      <img src={src} alt={`${project.name} ${i + 1}`} className="h-full w-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Details column */}
          <div className="lg:col-span-5">
            <Kicker>
              {[project.projectType, project.developerName && `by ${project.developerName}`].filter(Boolean).join(" · ")}
            </Kicker>
            <h1 className="mt-3 text-[34px] font-semibold leading-[1.08] tracking-tight break-words sm:text-5xl sm:leading-[1.05]">{project.name}</h1>
            <p className="mt-3 flex items-start gap-1.5 text-sm text-slate-500">
              <MapPin className="mt-0.5 size-4 shrink-0" style={{ color: "var(--ink-green)" }} />
              {fullAddress(project) || d.locationLine}
            </p>

            <div
              className="mt-6 rounded-[28px] p-6 text-white"
              style={{
                background:
                  "radial-gradient(ellipse at 100% 0%, color-mix(in srgb, var(--brass) 45%, transparent), transparent 60%), linear-gradient(135deg, var(--deep-green), var(--ink-green))",
              }}
            >
              <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/70">
                {d.priceDisplay ? (project.pricingMode === "per_sqft" ? w("pw_sk_rate") : w("pw_sk_from")) : w("pw_sk_pricing")}
              </div>
              <div className="mt-1 text-3xl font-semibold">{d.priceDisplay || w("pw_sk_price_na")}</div>
              {project.priceNote && <p className="mt-1 text-xs text-white/65">{project.priceNote}</p>}
              <div className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setEnquiryOpen(true)}
                  className="site-shimmer relative inline-flex items-center justify-center gap-2 overflow-hidden rounded-full px-5 py-3 text-sm font-semibold text-slate-950 cursor-pointer"
                  style={{ background: "var(--brass)" }}
                >
                  <span className="relative">{w("pw_sk_get_price_breakup")}</span>
                </button>
                {wa ? (
                  <a
                    href={wa}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 rounded-full bg-white/15 px-5 py-3 text-sm font-semibold hover:bg-white/25"
                  >
                    <FaWhatsapp className="size-4" /> {w("pw_sk_whatsapp")}
                  </a>
                ) : officePhone ? (
                  <a
                    href={`tel:${officePhone}`}
                    className="inline-flex items-center justify-center gap-2 rounded-full bg-white/15 px-5 py-3 text-sm font-semibold hover:bg-white/25"
                  >
                    <Phone className="size-4" /> {w("pw_sk_call")}
                  </a>
                ) : null}
              </div>
            </div>

            <dl className="mt-6 divide-y divide-slate-200 rounded-[24px] bg-white px-5">
              {facts.map((f) => (
                <div key={f.label} className="flex items-center justify-between gap-4 py-3.5">
                  <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">{f.label}</dt>
                  <dd className="text-right text-sm font-semibold capitalize">{f.value}</dd>
                </div>
              ))}
            </dl>

            {amenities.length > 0 && (
              <div className="mt-6">
                <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-slate-500">{w("pw_sk_amenities")}</h2>
                <div className="mt-3 flex flex-wrap gap-2">
                  {amenities.map((a) => {
                    const { Icon } = amenityMeta(a);
                    return (
                      <span
                        key={a}
                        className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700"
                      >
                        <Icon className="size-3.5" style={{ color: "var(--ink-green)" }} /> {a}
                      </span>
                    );
                  })}
                </div>
              </div>
            )}

            {project.description && (
              <div className="mt-8">
                <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-slate-500">{w("pw_sk_about_the_project")}</h2>
                <RichText text={project.description} className="mt-3 text-[15px] leading-relaxed text-slate-600" />
              </div>
            )}

            {project.aboutUs && (
              <div className="mt-8">
                <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-slate-500">
                  {w("pw_sk_about_dev", { developer: project.developerName || project.name })}
                </h2>
                <RichText text={project.aboutUs} className="mt-3 text-sm leading-relaxed text-slate-600" />
              </div>
            )}
          </div>
        </div>
      </div>

      {(d.videos.length > 0 || d.socialUrls.length > 0) && (
        <section className="mx-auto max-w-7xl px-4 pt-12 sm:pt-16 sm:px-6 lg:px-8">
          <VideosBlock d={d} project={project} youtubeChannelUrl={youtubeChannelUrl} />
        </section>
      )}

      {d.floorPlans.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pt-12 sm:pt-16 sm:px-6 lg:px-8">
          <div className="mb-8 text-center">
            <Kicker>{w("pw_sk_floor_plans")}</Kicker>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight">{w("pw_sk_find_the_layout")}</h2>
          </div>
          <FloorPlanTabs d={d} project={project} onEnquire={() => setEnquiryOpen(true)} />
        </section>
      )}

      {props.moreDetails}

      {/* Location + form */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:py-16 sm:px-6 lg:px-8">
        <div className="grid gap-6 lg:grid-cols-2 lg:items-stretch">
          <div className="flex flex-col overflow-hidden rounded-[32px] bg-white">
            <div className="p-7">
              <Kicker>{w("pw_sk_location")}</Kicker>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight">Visit {project.name}</h2>
              <p className="mt-2 text-sm text-slate-500">{fullAddress(project)}</p>
              <a
                href={d.directionsHref}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold text-white"
                style={{ background: "var(--ink-green)" }}
              >
                <Navigation className="size-4" /> {w("pw_sk_get_directions")}
              </a>
            </div>
            <div className="min-h-[260px] flex-1 bg-slate-100">
              {project.location?.googleMapsEmbedUrl ? (
                <iframe
                  src={project.location.googleMapsEmbedUrl}
                  title={`${project.name} location`}
                  className="h-full min-h-[260px] w-full"
                  loading="lazy"
                />
              ) : d.cover ? (
                <img src={d.cover} alt={project.name} className="h-full min-h-[260px] w-full object-cover" />
              ) : null}
            </div>
          </div>
          <div>
            <ProjectDetailInquiryForm
              projectId={project.id}
              projectName={project.name}
              projectCode={project.projectId}
              adminId={adminId}
              brochureUrl={project.media?.brochureUrl}
            />
            <p className="mt-3 text-center text-xs text-slate-500">
              {w("pw_sk_form_note", { company: agencyName || "our team" })}
            </p>
          </div>
        </div>
      </section>

      <ProjectInquiryModal
        isOpen={enquiryOpen}
        onClose={() => setEnquiryOpen(false)}
        project={enquiryProjectOf(project)}
        adminId={adminId}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Prestige — editorial luxury                                         */
/* ------------------------------------------------------------------ */

function PrestigeTemplate(props: ProjectLandingTemplateProps) {
  const { project, adminId, officePhone, backHref, youtubeChannelUrl } = props;
  const d = useProjectData(props);
  const w = useSiteText();
  const [enquiryOpen, setEnquiryOpen] = useState(false);
  const amenities = project.amenities || [];

  const stats = [
    { label: d.priceDisplay ? (project.pricingMode === "per_sqft" ? w("pw_pr_rate") : w("pw_pr_from")) : w("pw_pr_price"), value: d.priceDisplay || w("pw_pr_price_na") },
    { label: d.areaMeta.shortLabel || w("pw_pr_area"), value: d.areaText },
    { label: w("pw_pr_possession"), value: d.possession },
    { label: w("pw_pr_status"), value: project.constructionStatus },
    { label: w("pw_pr_units"), value: project.totalUnits > 0 ? String(project.totalUnits) : "" },
  ]
    .filter((s) => s.value)
    .slice(0, 4);

  // alternating story rows: feature images first, then remaining gallery images
  const rows = (d.featureImages.length
    ? d.featureImages.map((f) => ({ title: f.title, imageUrl: f.imageUrl }))
    : d.gallery.slice(1, 3).map((src, i) => ({ title: i === 0 ? w("pw_pr_row1") : w("pw_pr_row2"), imageUrl: src }))
  ).slice(0, 4);

  return (
    <div className="bg-white text-slate-900">
      {/* Hero */}
      <section className="px-3 sm:px-5">
        <div className="relative mx-auto max-w-[1400px]">
          <div className="relative min-h-[560px] overflow-hidden rounded-[28px] bg-slate-900 sm:min-h-[640px] sm:rounded-[40px]">
            {d.cover && <img src={d.cover} alt={project.name} className="absolute inset-0 h-full w-full object-cover" />}
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-black/20" />
            <div className="absolute left-5 top-5 right-5 flex items-center justify-between gap-2 sm:left-8 sm:right-8 sm:top-8">
              <Link
                href={backHref}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-4 py-2 text-xs font-semibold text-white backdrop-blur hover:bg-white/20"
              >
                <ArrowLeft className="size-3.5" /> {w("pw_pr_all_projects")}
              </Link>
              <ShareLinkButton
                path={backHref.replace(/\/portal-projects/, `/portal-projects/${project.slug || project.id}`)}
                title={project.name}
                label="Share"
                iconClassName="size-3.5"
                className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-4 py-2 text-xs font-semibold text-white backdrop-blur hover:bg-white/20 cursor-pointer"
              />
            </div>
            <div className="absolute inset-x-0 bottom-0 px-6 pb-28 text-white sm:px-12 sm:pb-32">
              <div className="text-[11px] font-semibold uppercase tracking-[0.3em] text-white/75">
                {project.developerName && w("pw_pr_presents", { developer: project.developerName })}
              </div>
              <h1 className="mt-3 max-w-4xl text-[38px] font-semibold leading-[1.02] tracking-tight break-words sm:text-7xl sm:leading-[0.98]">
                {project.name}
              </h1>
              <p className="mt-4 flex items-center gap-1.5 text-sm text-white/80 sm:text-base">
                <MapPin className="size-4 shrink-0" /> {d.locationLine || project.location?.address}
                {project.reraNumber && (
                  <>
                    <span className="text-white/40">·</span>
                    <ShieldCheck className="size-4 shrink-0" /> RERA {project.reraNumber}
                  </>
                )}
              </p>
            </div>
          </div>

          {/* Stat ribbon overlapping the hero */}
          <div className="relative z-10 mx-4 -mt-16 flex flex-col gap-4 rounded-[28px] border border-slate-200 bg-white p-4 shadow-[0_30px_70px_-35px_rgba(15,23,42,0.5)] sm:mx-10 md:flex-row md:items-center md:p-5">
            <div className="grid flex-1 grid-cols-2 gap-y-3 md:flex md:divide-x md:divide-slate-200">
              {stats.map((st) => (
                <div key={st.label} className="px-4 md:flex-1">
                  <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">{st.label}</div>
                  <div className="mt-1 text-base font-semibold capitalize sm:text-lg">{st.value}</div>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setEnquiryOpen(true)}
              className="site-shimmer relative shrink-0 overflow-hidden rounded-full px-7 py-3.5 text-sm font-semibold text-white cursor-pointer"
              style={{ background: "var(--ink-green)" }}
            >
              <span className="relative">{w("pw_pr_enquire_now")}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Intro */}
      {project.description && (
        <section className="mx-auto max-w-4xl px-4 py-12 sm:py-20 text-center sm:px-6">
          <Reveal>
            <Kicker>{w("pw_pr_the_residence")}</Kicker>
            <RichText text={project.description} className="mt-5 text-xl leading-relaxed text-slate-700 sm:text-2xl" />
          </Reveal>
        </section>
      )}

      {/* Alternating story rows */}
      {rows.length > 0 && (
        <section className={`mx-auto max-w-7xl space-y-12 sm:space-y-16 px-4 sm:px-6 lg:px-8 ${project.description ? "" : "pt-12 sm:pt-20"}`}>
          {rows.map((row, i) => (
            <Reveal key={`${row.imageUrl}-${i}`}>
              <div className="grid items-center gap-8 lg:grid-cols-2 lg:gap-16">
                <div className={`overflow-hidden rounded-[32px] ${i % 2 ? "lg:order-2" : ""}`}>
                  <img src={row.imageUrl} alt={row.title || project.name} className="aspect-[4/3] w-full object-cover" />
                </div>
                <div className={i % 2 ? "lg:order-1" : ""}>
                  <span className="text-5xl font-semibold text-slate-200">{String(i + 1).padStart(2, "0")}</span>
                  <h2 className="mt-2 text-3xl font-semibold tracking-tight">{row.title || project.name}</h2>
                  <p className="mt-3 text-sm leading-relaxed text-slate-500">
                    {i === 0
                      ? project.developerName
                        ? w("pw_pr_row1_text", { name: project.name, developer: project.developerName })
                        : project.description?.split("\n")[0]
                      : w("pw_pr_row2_text")}
                  </p>
                  <button
                    type="button"
                    onClick={() => setEnquiryOpen(true)}
                    className="mt-6 inline-flex items-center gap-2 text-sm font-semibold cursor-pointer"
                    style={{ color: "var(--ink-green)" }}
                  >
                    {w("pw_pr_book_a_private")} <ArrowRight className="size-4" />
                  </button>
                </div>
              </div>
            </Reveal>
          ))}
        </section>
      )}

      {/* Amenities on dark panel */}
      {amenities.length > 0 && (
        <section className="px-3 pt-12 sm:pt-20 sm:px-5">
          <div className="mx-auto max-w-[1400px] rounded-[36px] bg-slate-950 px-6 py-10 sm:py-16 text-white sm:px-12">
            <div className="grid gap-10 lg:grid-cols-12">
              <div className="lg:col-span-4">
                <Kicker>{w("pw_pr_amenities")}</Kicker>
                <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">{w("pw_pr_crafted_for_everyday")}</h2>
                <p className="mt-3 text-sm text-white/60">{amenities.length} amenities designed for every age.</p>
              </div>
              <div className="grid grid-cols-1 gap-x-8 sm:grid-cols-2 lg:col-span-8">
                {amenities.map((a) => {
                  const { Icon } = amenityMeta(a);
                  return (
                    <div key={a} className="flex items-center gap-4 border-b border-white/10 py-4">
                      <Icon className="size-5 shrink-0 text-[color:var(--brass)]" />
                      <span className="text-sm font-medium">{a}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      )}

      {(d.videos.length > 0 || d.socialUrls.length > 0) && (
        <section className="mx-auto max-w-7xl px-4 pt-12 sm:pt-20 sm:px-6 lg:px-8">
          <VideosBlock d={d} project={project} youtubeChannelUrl={youtubeChannelUrl} />
        </section>
      )}

      {d.floorPlans.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pt-12 sm:pt-20 sm:px-6 lg:px-8">
          <div className="mb-8 text-center">
            <Kicker>{w("pw_pr_floor_plans")}</Kicker>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">{w("pw_pr_considered_layouts")}</h2>
          </div>
          <FloorPlanTabs d={d} project={project} onEnquire={() => setEnquiryOpen(true)} />
        </section>
      )}

      {props.moreDetails}

      {/* Location + form */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:py-20 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-5">
            <Kicker>{w("pw_pr_private_viewing")}</Kicker>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">{w("pw_pr_arrange_your_visit")}</h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-500">
              {fullAddress(project) || d.locationLine}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <a
                href={d.directionsHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full border border-slate-300 px-5 py-3 text-sm font-semibold hover:border-slate-900"
              >
                <Navigation className="size-4" /> {w("pw_pr_directions")}
              </a>
              {officePhone && (
                <a
                  href={`tel:${officePhone}`}
                  className="inline-flex items-center gap-2 rounded-full px-5 py-3 text-sm font-semibold text-white"
                  style={{ background: "var(--ink-green)" }}
                >
                  <Phone className="size-4" /> {officePhone}
                </a>
              )}
            </div>
            {project.location?.googleMapsEmbedUrl && (
              <div className="mt-6 aspect-[16/10] overflow-hidden rounded-[24px] border border-slate-200">
                <iframe
                  src={project.location.googleMapsEmbedUrl}
                  title={`${project.name} location`}
                  className="h-full w-full"
                  loading="lazy"
                />
              </div>
            )}
          </div>
          <div className="lg:col-span-7">
            <ProjectDetailInquiryForm
              projectId={project.id}
              projectName={project.name}
              projectCode={project.projectId}
              adminId={adminId}
              brochureUrl={project.media?.brochureUrl}
            />
          </div>
        </div>
      </section>

      <ProjectInquiryModal
        isOpen={enquiryOpen}
        onClose={() => setEnquiryOpen(false)}
        project={enquiryProjectOf(project)}
        adminId={adminId}
      />
    </div>
  );
}
