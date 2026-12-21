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
import { SocialMediaShowcase } from "@/components/portal/SocialMediaShowcase";
import { Reveal } from "@/components/portal/site-ui";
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
}

type AmenityCategory = "Sports" | "Wellness" | "Family" | "Nature" | "Safety" | "Utilities" | "Lifestyle";

function amenityMeta(amenity: string): { Icon: LucideIcon; category: AmenityCategory } {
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

function formatMonthYear(iso?: string) {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleDateString("en-IN", { month: "short", year: "numeric" });
}

function youtubeEmbed(url: string): string | null {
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
  const [enquiryOpen, setEnquiryOpen] = useState(false);
  const [amenityFilter, setAmenityFilter] = useState<"All" | AmenityCategory>("All");
  const [planIndex, setPlanIndex] = useState(0);

  const amenities = project.amenities || [];
  const categories = Array.from(new Set(amenities.map((a) => amenityMeta(a).category)));
  const shownAmenities =
    amenityFilter === "All" ? amenities : amenities.filter((a) => amenityMeta(a).category === amenityFilter);

  const facts = [
    { Icon: Building2, label: "Developer", value: project.developerName },
    { Icon: Layers, label: "Project type", value: project.projectType },
    { Icon: Hammer, label: "Status", value: project.constructionStatus },
    { Icon: CalendarCheck, label: "Possession", value: d.possession },
    { Icon: Ruler, label: d.areaMeta.shortLabel || "Area", value: d.areaText },
    {
      Icon: BadgeCheck,
      label: "Units available",
      value: project.totalUnits > 0 ? `${project.availableUnits} of ${project.totalUnits}` : "",
    },
  ].filter((f) => f.value);

  const navItems = [
    { id: "lp-overview", label: "Overview" },
    { id: "lp-pricing", label: "Pricing" },
    amenities.length ? { id: "lp-amenities", label: "Amenities" } : null,
    d.gallery.length > 1 ? { id: "lp-gallery", label: "Gallery" } : null,
    d.floorPlans.length ? { id: "lp-plans", label: "Floor plans" } : null,
    { id: "lp-location", label: "Location" },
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
          <Link
            href={backHref}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-xs font-semibold backdrop-blur hover:bg-white/20"
          >
            <ArrowLeft className="size-3.5" /> All projects
          </Link>

          <div className="mt-8 grid gap-10 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-7">
              <div className="flex flex-wrap items-center gap-2">
                {project.reraNumber && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[color:var(--brass)]/60 bg-black/30 px-3 py-1 text-[11px] font-semibold text-[color:var(--brass)]">
                    <ShieldCheck className="size-3.5" /> RERA: {project.reraNumber}
                  </span>
                )}
                <span className="rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-white/85">
                  {project.constructionStatus}
                </span>
              </div>
              <h1 className="mt-5 text-[34px] font-semibold leading-[1.06] tracking-tight break-words sm:text-6xl sm:leading-[1.04]">
                {project.name}
              </h1>
              <p className="mt-3 flex items-center gap-1.5 text-base text-white/80">
                <MapPin className="size-4 shrink-0 text-[color:var(--brass)]" />
                {d.locationLine || project.location?.address}
                <span className="text-white/40">·</span>
                <span>By {project.developerName}</span>
              </p>

              <div className="mt-6">
                {d.priceDisplay ? (
                  <p className="text-sm text-white/70">
                    {project.pricingMode === "per_sqft" ? "Rate" : "Starting from"}
                    <span className="ml-2 text-3xl font-semibold text-white sm:text-4xl">{d.priceDisplay}</span>
                    {project.pricingMode !== "per_sqft" && <span className="text-white/60"> onwards*</span>}
                  </p>
                ) : (
                  <p className="text-xl font-semibold text-white">Price on request</p>
                )}
                {project.priceNote && <p className="mt-1 text-xs text-white/55">{project.priceNote}</p>}
              </div>

              <div className="mt-6 flex flex-wrap gap-2.5">
                {[
                  d.areaText && { label: d.areaMeta.shortLabel || "Area", value: d.areaText },
                  project.totalUnits > 0 && { label: "Total units", value: String(project.totalUnits) },
                  amenities.length > 0 && { label: "Amenities", value: `${amenities.length}+` },
                  d.possession && { label: "Possession", value: d.possession },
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
                  <span className="relative">Book free site visit</span>
                </button>
                {d.wa(`Hi, please share the brochure and price details of ${project.name}.`) && (
                  <a
                    href={d.wa(`Hi, please share the brochure and price details of ${project.name}.`)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-6 py-3.5 text-sm font-semibold backdrop-blur hover:bg-white/20"
                  >
                    <FaWhatsapp className="size-4 text-[#25D366]" /> Brochure on WhatsApp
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
            Enquire now
          </button>
        </div>
      </div>

      {/* Overview */}
      <section id="lp-overview" className="scroll-mt-32 mx-auto max-w-7xl px-4 py-12 sm:py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="grid gap-10 lg:grid-cols-12">
          <Reveal className="lg:col-span-6">
            <Kicker>Overview</Kicker>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
              Welcome to {project.name}
            </h2>
            {project.description && (
              <p className="mt-5 whitespace-pre-line text-[15px] leading-relaxed text-white/70">
                {project.description}
              </p>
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
            <Kicker>Pricing &amp; configurations</Kicker>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">Choose your home</h2>
            <p className="mx-auto mt-3 max-w-xl text-sm text-slate-500">
              Get the complete price breakup, offers and payment plans for any configuration.
            </p>
          </Reveal>
          <Reveal>
            <div className="mt-10 overflow-hidden rounded-[28px] border border-slate-200 shadow-[0_30px_70px_-40px_rgba(15,23,42,0.5)]">
              <div className="hidden grid-cols-12 bg-slate-950 px-6 py-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-white/70 sm:grid">
                <div className="col-span-4">Configuration</div>
                <div className="col-span-3">{d.areaMeta.shortLabel || "Area"}</div>
                <div className="col-span-3">Price</div>
                <div className="col-span-2 text-right">Action</div>
              </div>
              {d.configs.map((cfg, i) => (
                <div
                  key={`${cfg}-${i}`}
                  className="grid grid-cols-2 items-center gap-3 border-t border-slate-100 px-6 py-5 sm:grid-cols-12"
                >
                  <div className="col-span-2 text-base font-semibold capitalize sm:col-span-4">{cfg}</div>
                  <div className="text-sm text-slate-600 sm:col-span-3">{d.areaText || "On request"}</div>
                  <div className="text-sm font-semibold sm:col-span-3">
                    {i === 0 && d.priceDisplay ? `${d.priceDisplay} onwards` : "On request"}
                  </div>
                  <div className="col-span-2 sm:col-span-2 sm:text-right">
                    <button
                      type="button"
                      onClick={() => setEnquiryOpen(true)}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-slate-950 px-4 py-2.5 text-xs font-semibold text-white hover:bg-[color:var(--ink-green)] sm:w-auto cursor-pointer"
                    >
                      Price breakup <ArrowRight className="size-3.5" />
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
                <Download className="size-4" /> Download brochure &amp; costing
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
              <Kicker>Amenities</Kicker>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">A lifestyle, curated</h2>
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
                    {c}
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
                  <div className="mt-0.5 text-[11px] uppercase tracking-wide text-white/45">{category}</div>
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
            <Kicker>Gallery</Kicker>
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
                heading="Project walkthroughs"
                items={d.socialUrls.map((url, idx) => ({
                  id: `${project.id}-lp-social-${idx}`,
                  title: project.name,
                  subtitle: `${project.location?.city || ""} • ${project.developerName}`,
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
              <Kicker>Floor plans</Kicker>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">Plans that fit your life</h2>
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
                  {fp.title || `Plan ${i + 1}`}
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
                  Visit the site to see this layout in person, with a personal walkthrough by our team.
                </p>
                <button
                  type="button"
                  onClick={() => setEnquiryOpen(true)}
                  className="mt-6 inline-flex items-center gap-2 rounded-full bg-slate-950 px-6 py-3 text-sm font-semibold text-white hover:bg-[color:var(--ink-green)] cursor-pointer"
                >
                  <CalendarCheck className="size-4" /> Book a visit for this plan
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
            <Kicker>Location</Kicker>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">Everything you need, minutes away</h2>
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
                <Navigation className="size-4" /> Get directions
              </a>
              <button
                type="button"
                onClick={() => setEnquiryOpen(true)}
                className="inline-flex items-center gap-2 rounded-full border border-white/25 px-5 py-3 text-sm font-semibold hover:bg-white/10 cursor-pointer"
              >
                <CalendarCheck className="size-4" /> Book site visit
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

      {/* Closing CTA */}
      <section className="px-4 pb-6 sm:px-8 sm:pb-8">
        <div
          className="relative overflow-hidden rounded-[32px] px-6 py-10 sm:py-16 text-center"
          style={{
            background:
              "radial-gradient(ellipse at 50% 0%, color-mix(in srgb, var(--brass) 45%, transparent), transparent 60%), linear-gradient(135deg, var(--ink-green), var(--deep-green))",
          }}
        >
          <h2 className="text-3xl font-semibold tracking-tight sm:text-5xl">Walk the site. Choose your home.</h2>
          <p className="mx-auto mt-3 max-w-xl text-sm text-white/75">
            Book a free, no-obligation site visit to {project.name}. Our team will plan it around your time.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => setEnquiryOpen(true)}
              className="site-shimmer relative overflow-hidden rounded-full px-7 py-3.5 text-sm font-semibold text-slate-950 cursor-pointer"
              style={{ background: "var(--brass)" }}
            >
              <span className="relative">Book my site visit</span>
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
  const [enquiryOpen, setEnquiryOpen] = useState(false);
  const [galleryTab, setGalleryTab] = useState<"photos" | "videos">("photos");
  const [planIndex, setPlanIndex] = useState(0);
  const amenities = project.amenities || [];
  const hasVideos = d.videos.length > 0 || d.socialUrls.length > 0;
  const priceWa = d.wa(`Hi, please share the floor plans and price of ${project.name}.`);

  const enquiryProject = {
    id: project.id,
    name: project.name,
    projectCode: project.projectId,
    location: { city: project.location?.city, address: project.location?.address },
    brochureUrl: project.media?.brochureUrl,
  };

  const quickFacts = [
    { label: "Configuration", value: project.projectType },
    { label: d.areaMeta.shortLabel || "Area", value: d.areaText },
    { label: "Status", value: project.constructionStatus },
    { label: "Possession", value: d.possession },
    { label: project.pricingMode === "per_sqft" ? "Rate" : "Starting price", value: d.priceDisplay || "On request" },
  ].filter((f) => f.value);

  return (
    <div className="bg-[#f6f7f4] text-slate-900">
      {/* Hero */}
      <section className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
        <Link
          href={backHref}
          className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
        >
          <ArrowLeft className="size-3.5" /> All projects
        </Link>
        <div className="mt-6 grid gap-8 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-6">
            <Kicker>
              {project.projectType} · {project.location?.city}
            </Kicker>
            <h1 className="mt-3 text-[34px] font-semibold leading-[1.08] tracking-tight break-words sm:text-6xl sm:leading-[1.05]">{project.name}</h1>
            <p className="mt-3 flex items-center gap-1.5 text-base text-slate-500">
              <MapPin className="size-4 shrink-0" style={{ color: "var(--ink-green)" }} />
              {d.locationLine || project.location?.address}
            </p>
            {project.reraNumber && (
              <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                <ShieldCheck className="size-3.5" /> RERA registered · {project.reraNumber}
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
                  <Phone className="relative size-4" /> <span className="relative">Call now</span>
                </a>
              )}
              <button
                type="button"
                onClick={() => setEnquiryOpen(true)}
                className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-6 py-3.5 text-sm font-semibold hover:border-slate-900 cursor-pointer"
              >
                <Download className="size-4" /> {project.media?.brochureUrl ? "Download brochure" : "Get details"}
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
                    {project.pricingMode === "per_sqft" ? "Rate" : "Starting from"}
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
                <div className="text-xl font-semibold">Get floor plan &amp; price on WhatsApp</div>
                <div className="text-sm text-white/85">Instant response, no waiting.</div>
              </div>
            </div>
            <span className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-semibold text-[#128C4A]">
              Chat now <ArrowRight className="size-4" />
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
            <Kicker>Overview</Kicker>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">Your gateway to better living</h2>
            <p className="mt-5 whitespace-pre-line text-[15px] leading-relaxed text-slate-600">{project.description}</p>
          </Reveal>
        </section>
      )}

      {/* Gallery tabs */}
      {(d.gallery.length > 1 || hasVideos) && (
        <section className="mx-auto max-w-7xl px-4 pb-12 sm:pb-16 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <Kicker>Gallery</Kicker>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight">Take a closer look</h2>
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
                  heading="Project walkthroughs"
                  items={d.socialUrls.map((url, idx) => ({
                    id: `${project.id}-mt-social-${idx}`,
                    title: project.name,
                    subtitle: `${project.location?.city || ""} • ${project.developerName}`,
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
              <PlayCircle className="size-4" /> Liked what you saw? Ask us anything on WhatsApp.
            </p>
          )}
        </section>
      )}

      {/* Floor plans */}
      {d.floorPlans.length > 0 && (
        <section className="bg-white">
          <div className="mx-auto max-w-7xl px-4 py-12 sm:py-16 sm:px-6 lg:px-8">
            <div className="text-center">
              <Kicker>Floor plans</Kicker>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">Smartly designed homes</h2>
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
                  {fp.title || `Plan ${i + 1}`}
                </button>
              ))}
            </div>
            {(() => {
              const fp = d.floorPlans[Math.min(planIndex, d.floorPlans.length - 1)];
              const planWa = d.wa(`Hi, please share the exact price of ${fp.title || "this plan"} at ${project.name}.`);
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
                        <FaWhatsapp className="size-4" /> Get exact price on WhatsApp
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => setEnquiryOpen(true)}
                      className="inline-flex items-center gap-2 rounded-full border border-slate-300 px-6 py-3 text-sm font-semibold hover:border-slate-900 cursor-pointer"
                    >
                      <Download className="size-4" /> Request this plan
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
              <Kicker>Why choose us</Kicker>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">Why choose {project.name}</h2>
              <p className="mt-3 text-sm text-slate-500">Everything your family needs, inside one gated address.</p>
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
            <Kicker>Prime location</Kicker>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight">Well connected, every day</h2>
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
                <Navigation className="size-4" /> Open in Google Maps
              </a>
              <button
                type="button"
                onClick={() => scrollToId("mt-callback")}
                className="inline-flex items-center gap-2 rounded-full border border-slate-300 px-5 py-3 text-sm font-semibold hover:border-slate-900 cursor-pointer"
              >
                <CalendarCheck className="size-4" /> Schedule site visit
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
            <Kicker>The developer</Kicker>
            <h2 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">About {project.developerName}</h2>
            <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-600">
              {project.aboutUs ||
                `${project.name} is developed by ${project.developerName}. Site visits and documentation are handled by ${
                  agencyName || "our team"
                }.`}
            </p>
          </div>
          <div className="flex flex-wrap gap-2 lg:col-span-4 lg:justify-end">
            {project.reraNumber && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-700">
                <ShieldCheck className="size-4" /> RERA {project.reraNumber}
              </span>
            )}
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-4 py-2 text-xs font-semibold capitalize text-slate-700">
              <Hammer className="size-4" /> {project.constructionStatus}
            </span>
          </div>
        </div>
      </section>

      {/* Urgency band */}
      <section className="px-3 pb-12 sm:pb-16 sm:px-5">
        <div
          className="mx-auto flex max-w-[1400px] flex-col items-center gap-6 rounded-[36px] px-6 py-10 sm:py-14 text-center text-white"
          style={{
            background:
              "radial-gradient(ellipse at 85% 0%, color-mix(in srgb, var(--brass) 50%, transparent), transparent 55%), linear-gradient(135deg, var(--ink-green), var(--deep-green))",
          }}
        >
          <h2 className="text-3xl font-semibold tracking-tight sm:text-5xl">Book your home at {project.name}</h2>
          {project.totalUnits > 0 && project.availableUnits > 0 && (
            <p className="rounded-full bg-white/15 px-4 py-1.5 text-sm font-semibold">
              {project.availableUnits <= Math.max(1, Math.round(project.totalUnits * 0.2)) ? "Only " : ""}
              {project.availableUnits} of {project.totalUnits} units available
            </p>
          )}
          <div className="flex flex-wrap justify-center gap-3">
            {officePhone && (
              <a
                href={`tel:${officePhone}`}
                className="site-shimmer relative inline-flex items-center gap-2 overflow-hidden rounded-full bg-white px-7 py-3.5 text-sm font-semibold text-slate-950"
              >
                <Phone className="relative size-4" /> <span className="relative">Call now</span>
              </a>
            )}
            <button
              type="button"
              onClick={() => scrollToId("mt-callback")}
              className="inline-flex items-center gap-2 rounded-full border border-white/30 px-7 py-3.5 text-sm font-semibold hover:bg-white/10 cursor-pointer"
            >
              <CalendarCheck className="size-4" /> Schedule site visit
            </button>
          </div>
        </div>
      </section>

      {/* Callback form */}
      <section id="mt-callback" className="scroll-mt-28 mx-auto max-w-7xl px-4 pb-12 sm:pb-20 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-5">
            <Kicker>Get a callback</Kicker>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">Talk to our property expert</h2>
            <p className="mt-3 text-sm text-slate-500">
              Share your details and we&apos;ll call you back with prices, availability and a site-visit slot.
            </p>
            <ul className="mt-6 space-y-2.5 text-sm text-slate-700">
              {["Free site visit", "Complete price breakup", "Your details stay private: no spam"].map((t) => (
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
            {plan.title || `Plan ${i + 1}`}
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
          <CalendarCheck className="size-4" /> Get price for {fp.title || project.projectType}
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
          heading="Project walkthroughs"
          items={d.socialUrls.map((url, idx) => ({
            id: `${project.id}-x-social-${idx}`,
            title: project.name,
            subtitle: `${project.location?.city || ""} • ${project.developerName}`,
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
  const [enquiryOpen, setEnquiryOpen] = useState(false);
  const [active, setActive] = useState(0);
  const amenities = project.amenities || [];
  const images = d.gallery.length ? d.gallery : [];
  const current = images[Math.min(active, Math.max(0, images.length - 1))];
  const wa = d.wa(`Hi, I'd like the price list and availability for ${project.name}.`);

  const facts = [
    { label: "Developer", value: project.developerName },
    { label: "Project type", value: project.projectType },
    { label: "Status", value: project.constructionStatus },
    { label: "Possession", value: d.possession },
    { label: d.areaMeta.shortLabel || "Area", value: d.areaText },
    { label: "Units", value: project.totalUnits > 0 ? `${project.availableUnits} available of ${project.totalUnits}` : "" },
    { label: "RERA", value: project.reraNumber || "" },
  ].filter((f) => f.value);

  return (
    <div className="bg-[#f7f5f0] text-slate-900">
      <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
        <Link
          href={backHref}
          className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
        >
          <ArrowLeft className="size-3.5" /> All projects
        </Link>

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
                <span className="absolute left-4 top-4 rounded-full bg-white/90 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-slate-800 backdrop-blur">
                  {project.constructionStatus}
                </span>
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
              {project.projectType} · by {project.developerName}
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
                {d.priceDisplay ? (project.pricingMode === "per_sqft" ? "Rate" : "Starting from") : "Pricing"}
              </div>
              <div className="mt-1 text-3xl font-semibold">{d.priceDisplay || "Price on request"}</div>
              {project.priceNote && <p className="mt-1 text-xs text-white/65">{project.priceNote}</p>}
              <div className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setEnquiryOpen(true)}
                  className="site-shimmer relative inline-flex items-center justify-center gap-2 overflow-hidden rounded-full px-5 py-3 text-sm font-semibold text-slate-950 cursor-pointer"
                  style={{ background: "var(--brass)" }}
                >
                  <span className="relative">Get price breakup</span>
                </button>
                {wa ? (
                  <a
                    href={wa}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 rounded-full bg-white/15 px-5 py-3 text-sm font-semibold hover:bg-white/25"
                  >
                    <FaWhatsapp className="size-4" /> WhatsApp
                  </a>
                ) : officePhone ? (
                  <a
                    href={`tel:${officePhone}`}
                    className="inline-flex items-center justify-center gap-2 rounded-full bg-white/15 px-5 py-3 text-sm font-semibold hover:bg-white/25"
                  >
                    <Phone className="size-4" /> Call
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
                <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-slate-500">Amenities</h2>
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
                <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-slate-500">About the project</h2>
                <p className="mt-3 whitespace-pre-line text-[15px] leading-relaxed text-slate-600">{project.description}</p>
              </div>
            )}

            {project.aboutUs && (
              <div className="mt-8">
                <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-slate-500">
                  About {project.developerName}
                </h2>
                <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-600">{project.aboutUs}</p>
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
            <Kicker>Floor plans</Kicker>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight">Find the layout that fits</h2>
          </div>
          <FloorPlanTabs d={d} project={project} onEnquire={() => setEnquiryOpen(true)} />
        </section>
      )}

      {/* Location + form */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:py-16 sm:px-6 lg:px-8">
        <div className="grid gap-6 lg:grid-cols-2 lg:items-stretch">
          <div className="flex flex-col overflow-hidden rounded-[32px] bg-white">
            <div className="p-7">
              <Kicker>Location</Kicker>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight">Visit {project.name}</h2>
              <p className="mt-2 text-sm text-slate-500">{fullAddress(project)}</p>
              <a
                href={d.directionsHref}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold text-white"
                style={{ background: "var(--ink-green)" }}
              >
                <Navigation className="size-4" /> Get directions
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
              Site visits and paperwork handled by {agencyName || "our team"}.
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
  const [enquiryOpen, setEnquiryOpen] = useState(false);
  const amenities = project.amenities || [];

  const stats = [
    { label: d.priceDisplay ? (project.pricingMode === "per_sqft" ? "Rate" : "Starting") : "Price", value: d.priceDisplay || "On request" },
    { label: d.areaMeta.shortLabel || "Area", value: d.areaText },
    { label: "Possession", value: d.possession },
    { label: "Status", value: project.constructionStatus },
    { label: "Units", value: project.totalUnits > 0 ? String(project.totalUnits) : "" },
  ]
    .filter((s) => s.value)
    .slice(0, 4);

  // alternating story rows: feature images first, then remaining gallery images
  const rows = (d.featureImages.length
    ? d.featureImages.map((f) => ({ title: f.title, imageUrl: f.imageUrl }))
    : d.gallery.slice(1, 3).map((src, i) => ({ title: i === 0 ? "Designed around you" : "Spaces that breathe", imageUrl: src }))
  ).slice(0, 4);

  return (
    <div className="bg-white text-slate-900">
      {/* Hero */}
      <section className="px-3 sm:px-5">
        <div className="relative mx-auto max-w-[1400px]">
          <div className="relative min-h-[560px] overflow-hidden rounded-[28px] bg-slate-900 sm:min-h-[640px] sm:rounded-[40px]">
            {d.cover && <img src={d.cover} alt={project.name} className="absolute inset-0 h-full w-full object-cover" />}
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-black/20" />
            <div className="absolute left-5 top-5 sm:left-8 sm:top-8">
              <Link
                href={backHref}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-4 py-2 text-xs font-semibold text-white backdrop-blur hover:bg-white/20"
              >
                <ArrowLeft className="size-3.5" /> All projects
              </Link>
            </div>
            <div className="absolute inset-x-0 bottom-0 px-6 pb-28 text-white sm:px-12 sm:pb-32">
              <div className="text-[11px] font-semibold uppercase tracking-[0.3em] text-white/75">
                {project.developerName} presents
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
              <span className="relative">Enquire now</span>
            </button>
          </div>
        </div>
      </section>

      {/* Intro */}
      {project.description && (
        <section className="mx-auto max-w-4xl px-4 py-12 sm:py-20 text-center sm:px-6">
          <Reveal>
            <Kicker>The residence</Kicker>
            <p className="mt-5 whitespace-pre-line text-xl leading-relaxed text-slate-700 sm:text-2xl">
              {project.description}
            </p>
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
                      ? `A closer look at ${project.name}: thoughtfully planned spaces by ${project.developerName}.`
                      : "Visit the site to experience the finishes, light and views in person."}
                  </p>
                  <button
                    type="button"
                    onClick={() => setEnquiryOpen(true)}
                    className="mt-6 inline-flex items-center gap-2 text-sm font-semibold cursor-pointer"
                    style={{ color: "var(--ink-green)" }}
                  >
                    Book a private visit <ArrowRight className="size-4" />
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
                <Kicker>Amenities</Kicker>
                <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">Crafted for everyday luxury</h2>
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
            <Kicker>Floor plans</Kicker>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">Considered layouts</h2>
          </div>
          <FloorPlanTabs d={d} project={project} onEnquire={() => setEnquiryOpen(true)} />
        </section>
      )}

      {/* Location + form */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:py-20 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-5">
            <Kicker>Private viewing</Kicker>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">Arrange your visit</h2>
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
                <Navigation className="size-4" /> Directions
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
