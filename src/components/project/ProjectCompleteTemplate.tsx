"use client";

/**
 * "Complete Project Page" design: every piece of information from
 * the project form, in the order of the client's brief, with the
 * enquiry actions always in view (side panel on computers, bottom bar on
 * phones). Sections without information are left out.
 */

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BookOpen,
  CalendarCheck,
  Check,
  Download,
  ExternalLink,
  FileText,
  IndianRupee,
  MapPin,
  Phone,
  PhoneCall,
  Play,
  UserRound,
} from "lucide-react";
import { FaWhatsapp } from "react-icons/fa6";
import type { SanitizedPublicProject } from "@/services/publicPortalService";
import {
  ProjectEnquiryDialog,
  ProjectEnquiryForm,
  type OpenEnquiry,
  type ProjectEnquiryContext,
} from "@/components/project/ProjectEnquiry";
import { ImageViewer, type ViewerImage } from "@/components/project/ImageViewer";
import { ProjectCard } from "@/components/project/ProjectCard";
import { amenityMeta, youtubeEmbed } from "@/components/project/ProjectLandingTemplates";
import { SocialMediaShowcase } from "@/components/portal/SocialMediaShowcase";
import { SiteImage } from "@/components/portal/SiteImage";
import { useSiteText } from "@/components/portal/SiteTextProvider";
import { normalizeSocialMediaUrls } from "@/lib/socialMediaUtils";
import { withDownloadQuery } from "@/lib/uploadWithProgress";
import { formatPrice } from "@/lib/portalUtils";
import { getPropertyAreaMeta } from "@/lib/propertyFormHelpers";
import { GALLERY_KINDS, PLAN_KINDS, type GalleryKind, type ProjectPlan } from "@/lib/projectContent";
import { trackProjectEvent, type ProjectEnquiryType } from "@/lib/projectEnquiry";

interface ProjectCompleteTemplateProps {
  project: SanitizedPublicProject;
  related: SanitizedPublicProject[];
  context: ProjectEnquiryContext;
  officePhone?: string | null;
  backHref: string;
  agencySlug?: string;
  isCustomDomain?: boolean;
  youtubeChannelUrl?: string;
}

const GALLERY_PREVIEW = 8;

function formatDate(iso: string | undefined, withDay = false) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-IN", {
    ...(withDay ? { day: "numeric" as const } : {}),
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
}

/** "850" → "850 sq.ft"; text with its own unit stays as written. */
const areaText = (area: string) =>
  /^[\d,.\s–-]+$/.test(area) ? `${area.trim()} sq.ft` : area;

const paragraphs = "whitespace-pre-line text-[15px] leading-relaxed text-slate-600";

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className="scroll-mt-40 border-t border-slate-200 py-10 first:border-t-0 first:pt-0 sm:py-12"
    >
      <h2 id={`${id}-title`} className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-[28px]">
        {title}
      </h2>
      <div className="mt-6 space-y-8">{children}</div>
    </section>
  );
}

function SubHeading({ children }: { children: React.ReactNode }) {
  return <h3 className="mb-3 text-base font-semibold text-slate-900">{children}</h3>;
}

function CheckList({ items }: { items: string[] }) {
  return (
    <ul className="grid gap-x-8 gap-y-2.5 sm:grid-cols-2">
      {items.map((item) => (
        <li key={item} className="flex items-start gap-2.5 text-[15px] leading-relaxed text-slate-700">
          <Check className="mt-1 size-4 shrink-0 text-ink-green" strokeWidth={2.4} />
          {item}
        </li>
      ))}
    </ul>
  );
}

function DetailRows({ rows }: { rows: Array<{ label: string; value: React.ReactNode }> }) {
  return (
    <dl className="divide-y divide-slate-100">
      {rows.map((row, i) => (
        <div key={i} className="grid gap-1 py-3 sm:grid-cols-[14rem_1fr] sm:gap-6">
          <dt className="text-sm text-slate-500">{row.label}</dt>
          <dd className="whitespace-pre-line break-words text-[15px] font-medium text-slate-900">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function VideoTile({ url, title, label }: { url: string; title: string; label: string }) {
  const [playing, setPlaying] = useState(false);
  const embed = youtubeEmbed(url);
  const videoId = embed?.split("/").pop();
  if (!embed) {
    return (
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="flex aspect-video flex-col items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white p-6 text-center text-slate-900 hover:border-slate-400"
      >
        <ExternalLink className="size-6" />
        <span className="font-semibold">{title || label}</span>
      </a>
    );
  }
  return (
    <figure>
      <div className="relative aspect-video overflow-hidden rounded-2xl bg-slate-900">
        {playing ? (
          <iframe
            src={`${embed}?autoplay=1`}
            title={title || label}
            allow="autoplay; fullscreen"
            allowFullScreen
            className="h-full w-full"
          />
        ) : (
          <button
            type="button"
            onClick={() => setPlaying(true)}
            aria-label={`Play: ${title || label}`}
            className="group absolute inset-0 grid place-items-center cursor-pointer"
          >
            <img
              src={`https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`}
              alt=""
              loading="lazy"
              className="absolute inset-0 h-full w-full object-cover opacity-80"
            />
            <span className="relative grid size-14 place-items-center rounded-full bg-white text-slate-900 transition-transform group-hover:scale-105">
              <Play className="size-6 fill-current" />
            </span>
          </button>
        )}
      </div>
      <figcaption className="mt-2 text-sm font-medium text-slate-700">{title || label}</figcaption>
    </figure>
  );
}

export function ProjectCompleteTemplate({
  project,
  related,
  context,
  officePhone,
  backHref,
  agencySlug,
  isCustomDomain,
  youtubeChannelUrl,
}: ProjectCompleteTemplateProps) {
  const w = useSiteText();
  const c = project.content;
  const company = context.companyName || "property";
  const [enquiry, setEnquiry] = useState<OpenEnquiry | null>(null);
  const [viewer, setViewer] = useState<{ images: ViewerImage[]; index: number } | null>(null);
  const [galleryKind, setGalleryKind] = useState<"all" | GalleryKind>("all");
  const [showAllPhotos, setShowAllPhotos] = useState(false);

  useEffect(() => {
    document.documentElement.setAttribute("data-project-bar", "");
    // previews from the CRM are not visitors
    if (!window.location.search.includes("previewProjectTemplate")) trackProjectEvent(project.id, "view");
    return () => document.documentElement.removeAttribute("data-project-bar");
  }, [project.id]);

  const target = useMemo(
    () => ({
      id: project.id,
      name: project.name,
      city: project.location.city,
      configurations: Array.from(new Set(c.configurations.map((x) => x.name))),
      brochureUrl: project.media.brochureUrl,
      priceListUrl: c.priceListUrl,
    }),
    [project, c],
  );
  const ask = (type: ProjectEnquiryType, configuration?: string) =>
    setEnquiry({ type, project: target, configuration });

  /* ---- data ---- */
  const cover = project.media.coverImage || project.media.images[0] || c.gallery[0]?.url || "";
  const place = [c.locality || project.location.landmark, project.location.city].filter(Boolean).join(", ");
  const perSqft = project.pricingMode === "per_sqft" && Boolean(project.pricePerUnitArea);
  const price = perSqft
    ? `₹ ${project.pricePerUnitArea!.toLocaleString("en-IN")} / sq.ft`
    : project.price
      ? formatPrice(project.price)
      : w("pw_cp_por");
  const hasPrice = perSqft || Boolean(project.price);
  const possession = [formatDate(project.possessionDate), c.completionNote].filter(Boolean).join(" · ");
  const areaMeta = getPropertyAreaMeta(project.projectType, project.pricingMode);

  const facts = [
    { label: w("pw_cp_f_category"), value: project.category },
    {
      label: w("pw_cp_f_type"),
      value: project.projectType.toLowerCase() === project.category.toLowerCase() ? "" : project.projectType,
    },
    { label: w("pw_cp_f_land"), value: c.facts.landArea },
    { label: w("pw_cp_f_towers"), value: c.facts.towers },
    { label: w("pw_cp_f_floors"), value: c.facts.floors },
    { label: w("pw_cp_f_units"), value: c.facts.units || (project.totalUnits ? String(project.totalUnits) : "") },
    {
      label: areaMeta.shortLabel || w("pw_cp_f_area"),
      value: project.carpetArea
        ? `${project.carpetArea.toLocaleString("en-IN")} ${areaMeta.unitLabel || "sq.ft"}`
        : "",
    },
    { label: w("pw_cp_f_areainfo"), value: project.areaDescription || "" },
    { label: w("pw_cp_f_launch"), value: formatDate(project.launchDate) },
    { label: w("pw_cp_f_possession"), value: possession },
    { label: w("pw_cp_f_furnishing"), value: project.furnishing || "" },
    { label: w("pw_cp_f_rera"), value: project.reraNumber || "" },
  ].filter((f) => f.value);

  const plans: ProjectPlan[] = [
    ...c.plans,
    ...(project.media.masterPlanUrl
      ? [{ kind: "master" as const, title: "", imageUrl: project.media.masterPlanUrl, pdfUrl: "", showOnWebsite: true }]
      : []),
    ...(project.media.floorPlans || [])
      .filter((f) => f.imageUrl)
      .map((f) => ({ kind: "floor" as const, title: f.title, imageUrl: f.imageUrl, pdfUrl: "", showOnWebsite: true })),
  ];
  const planGroups = PLAN_KINDS.map((kind) => ({
    kind,
    label: w(`pw_cp_p_${kind}`),
    items: plans.filter((p) => p.kind === kind),
  })).filter((g) => g.items.length);
  const planImages: ViewerImage[] = plans
    .filter((p) => p.imageUrl)
    .map((p) => ({ url: p.imageUrl, caption: p.title || w(`pw_cp_p_${p.kind}`) }));

  const gallery = useMemo(() => {
    const seen = new Set<string>();
    return [
      ...c.gallery,
      ...(project.media.featureImages || []).map((f) => ({
        kind: "photo" as const,
        url: f.imageUrl,
        caption: f.title,
      })),
      ...project.media.images.map((url) => ({ kind: "photo" as const, url, caption: "" })),
    ].filter((g) => g.url && !seen.has(g.url) && seen.add(g.url));
  }, [c.gallery, project.media]);
  const galleryKinds = GALLERY_KINDS.filter((k) => gallery.some((g) => g.kind === k));
  const shownGallery = galleryKind === "all" ? gallery : gallery.filter((g) => g.kind === galleryKind);
  const galleryImages: ViewerImage[] = shownGallery.map((g) => ({
    url: g.url,
    caption: g.caption || w(`pw_cp_g_${g.kind}`),
  }));

  const videos = [
    ...c.videos,
    ...(project.media.videos || []).map((url) => ({ kind: "walkthrough" as const, title: "", url })),
  ];
  const socialUrls = normalizeSocialMediaUrls(project.media.socialMediaUrls, project.media.socialMediaUrl);

  const specGroups = Array.from(new Set(c.specifications.map((s) => s.group))).map((group) => ({
    group,
    rows: c.specifications.filter((s) => s.group === group),
  }));

  const inv = c.investment;
  const hasInvestment = Boolean(
    inv.highlights.length || inv.growthFactors.length || inv.rental || inv.returns || inv.options ||
      inv.developerClaims || inv.advisorView,
  );
  const hasLegal = Boolean(project.reraNumber || c.legal.reraUrl || c.legal.notes);
  const hasDownloads = Boolean(project.media.brochureUrl || c.priceListUrl);
  const hasDeveloper = Boolean(c.developer.about || c.developer.credentials.length);
  const construction = c.construction;
  const hasConstruction = Boolean(construction.details || construction.stage || construction.progress !== undefined);
  const hasPrices = Boolean(
    c.configurations.length || c.paymentPlans.length || c.bookingAmount || c.additionalCharges.length,
  );

  const { lat, lng, address, googleMapsEmbedUrl } = project.location;
  const exactPlace = Boolean(address || googleMapsEmbedUrl || (lat && lng));
  const mapQuery =
    lat && lng ? `${lat},${lng}` : [address, c.locality || project.location.landmark, project.location.city].filter(Boolean).join(", ");
  // no map when it is unticked, or when no place at all may be shown
  const hasMap = project.showMap && Boolean(googleMapsEmbedUrl || mapQuery);
  const locationLine = [address, place, project.location.pincode].filter(Boolean).join(", ");
  const mapSrc =
    googleMapsEmbedUrl || `https://www.google.com/maps?q=${encodeURIComponent(mapQuery)}&output=embed`;

  const nav = [
    { id: "overview", label: w("pw_cp_nav_overview") },
    hasPrices && { id: "prices", label: w("pw_cp_nav_prices") },
    planGroups.length > 0 && { id: "plans", label: w("pw_cp_nav_plans") },
    (project.amenities.length > 0 || c.facilities.length > 0 || specGroups.length > 0) && {
      id: "amenities",
      label: w("pw_cp_nav_amenities"),
    },
    (hasMap || locationLine || c.nearby.length > 0) && { id: "location", label: w("pw_cp_nav_location") },
    (gallery.length > 0 || videos.length > 0 || socialUrls.length > 0) && {
      id: "gallery",
      label: w("pw_cp_nav_gallery"),
    },
    (hasInvestment || hasLegal) && {
      id: "investment",
      label: hasInvestment ? w("pw_cp_nav_investment") : w("pw_cp_nav_legal"),
    },
    hasDownloads && { id: "downloads", label: w("pw_cp_nav_downloads") },
  ].filter((n): n is { id: string; label: string } => Boolean(n));
  const shows = (id: string) => nav.some((n) => n.id === id);

  const actions: Array<{ type: ProjectEnquiryType; Icon: React.ElementType }> = [
    { type: "Schedule_Visit", Icon: CalendarCheck },
    { type: "Callback", Icon: PhoneCall },
    { type: "Brochure", Icon: BookOpen },
    { type: "Latest_Price", Icon: IndianRupee },
    ...(context.whatsappNumber ? [{ type: "WhatsApp" as const, Icon: FaWhatsapp }] : []),
    { type: "Advisor", Icon: UserRound },
  ];
  const callHref = officePhone ? `tel:${officePhone.replace(/[^\d+]/g, "")}` : "";
  const label = (type: ProjectEnquiryType) => w(`pw_en_${type}`, { company });

  const primary =
    "inline-flex items-center justify-center gap-2 rounded-full bg-ink-green px-6 py-3.5 text-sm font-semibold text-white hover:bg-deep-green transition-colors cursor-pointer";
  const secondary =
    "inline-flex items-center justify-center gap-2 rounded-full border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 hover:border-slate-900 transition-colors cursor-pointer";

  return (
    <div className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
      {/* 01 Cover, name, location, developer, status, primary actions */}
      <header className="pt-4">
        <Link
          href={backHref}
          className="inline-flex items-center gap-1.5 py-2 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="size-4" /> {w("pw_cp_back")}
        </Link>
        <div className="mt-2 grid gap-6 lg:grid-cols-12 lg:items-center lg:gap-10">
          <div className="relative aspect-[4/3] overflow-hidden rounded-[28px] bg-deep-green sm:aspect-[16/9] lg:order-2 lg:col-span-7 lg:aspect-[4/3]">
            {cover && (
              <SiteImage src={cover} alt={project.name} sizes="(max-width: 1024px) 100vw, 58vw" eager />
            )}
            {c.developer.logoUrl && (
              <span className="absolute bottom-4 left-4 block h-14 w-28 rounded-xl bg-white p-2">
                <span className="relative block h-full w-full">
                  <SiteImage
                    src={c.developer.logoUrl}
                    alt={project.developerName}
                    sizes="112px"
                    className="object-contain"
                  />
                </span>
              </span>
            )}
          </div>
          <div className="lg:col-span-5">
            <p className="text-sm font-medium text-slate-600">
              {[project.constructionStatus, project.category].filter(Boolean).join(" · ")}
            </p>
            <h1 className="mt-2 break-words text-4xl font-semibold leading-[1.08] tracking-tight text-slate-900 sm:text-5xl">
              {project.name}
            </h1>
            {project.developerName && (
              <p className="mt-3 text-base text-slate-600">{w("pw_cp_by", { developer: project.developerName })}</p>
            )}
            {place && (
              <p className="mt-1 flex items-start gap-1.5 text-base text-slate-600">
                <MapPin className="mt-1 size-4 shrink-0" /> {place}
              </p>
            )}
            <div className="mt-6">
              {hasPrice && (
                <p className="text-sm text-slate-500">{perSqft ? w("pw_cp_rate") : w("pw_cp_from")}</p>
              )}
              <p className="text-3xl font-semibold tracking-tight text-slate-900">{price}</p>
              {project.priceNote && <p className="mt-1 text-sm text-slate-500">{project.priceNote}</p>}
            </div>
            <div className="mt-6 flex flex-wrap gap-2.5">
              <button type="button" onClick={() => ask("Project")} className={primary}>
                {label("Project")}
              </button>
              <button type="button" onClick={() => ask("Schedule_Visit")} className={secondary}>
                <CalendarCheck className="size-4" /> {label("Schedule_Visit")}
              </button>
              <button type="button" onClick={() => ask("Brochure")} className={secondary}>
                <BookOpen className="size-4" /> {label("Brochure")}
              </button>
              {context.whatsappNumber && (
                <button type="button" onClick={() => ask("WhatsApp")} className={secondary}>
                  <FaWhatsapp className="size-4 text-[#128C4B]" /> {label("WhatsApp")}
                </button>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Section links */}
      <nav
        aria-label={project.name}
        className="sticky top-[84px] z-30 -mx-4 mt-8 border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:mx-0 sm:rounded-2xl sm:border sm:px-2"
      >
        <ul className="flex gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {nav.map((n) => (
            <li key={n.id} className="shrink-0">
              <a
                href={`#${n.id}`}
                className="block whitespace-nowrap px-3 py-3.5 text-sm font-medium text-slate-600 hover:text-slate-900"
              >
                {n.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-14">
        <div className="min-w-0">
          {/* 02 Overview and highlights */}
          <Section id="overview" title={w("pw_cp_overview", { name: project.name })}>
            {project.description && <p className={paragraphs}>{project.description}</p>}
            {project.aboutUs && project.aboutUs !== project.description && (
              <p className={paragraphs}>{project.aboutUs}</p>
            )}
            <DetailRows rows={facts} />
            {c.highlights.length > 0 && (
              <div>
                <SubHeading>{w("pw_cp_highlights")}</SubHeading>
                <CheckList items={c.highlights} />
              </div>
            )}
            {hasConstruction && (
              <div>
                <SubHeading>{w("pw_cp_progress")}</SubHeading>
                {(construction.stage || construction.progress !== undefined) && (
                  <p className="text-[15px] font-medium text-slate-900">
                    {[
                      construction.stage,
                      construction.progress !== undefined
                        ? w("pw_cp_progress_done", { n: construction.progress })
                        : "",
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                )}
                {construction.progress !== undefined && (
                  <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-slate-200" aria-hidden>
                    <div className="h-full bg-ink-green" style={{ width: `${construction.progress}%` }} />
                  </div>
                )}
                {construction.details && <p className={`mt-4 ${paragraphs}`}>{construction.details}</p>}
              </div>
            )}
            {hasDeveloper && (
              <div>
                <SubHeading>{w("pw_cp_developer")}</SubHeading>
                {project.developerName && (
                  <p className="text-[15px] font-medium text-slate-900">{project.developerName}</p>
                )}
                {c.developer.about && <p className={`mt-2 ${paragraphs}`}>{c.developer.about}</p>}
                {c.developer.credentials.length > 0 && (
                  <div className="mt-4">
                    <CheckList items={c.developer.credentials} />
                  </div>
                )}
              </div>
            )}
          </Section>

          {/* 03 Configurations, areas, pricing, availability */}
          {shows("prices") && (
            <Section id="prices" title={w("pw_cp_prices")}>
              {c.configurations.length > 0 && (
                <div className="rounded-2xl border border-slate-200 bg-white">
                  <table className="block w-full text-left text-[15px] md:table">
                    <thead className="hidden border-b border-slate-200 text-sm text-slate-500 md:table-header-group">
                      <tr>
                        {["name", "area", "tower", "price", "avail"].map((k) => (
                          <th key={k} scope="col" className="px-4 py-3 font-medium">
                            {w(`pw_cp_c_${k}`)}
                          </th>
                        ))}
                        <th scope="col" className="px-4 py-3">
                          <span className="sr-only">{w("pw_cp_c_ask")}</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody className="block divide-y divide-slate-100 md:table-row-group">
                      {c.configurations.map((row, i) => (
                        <tr key={i} className="grid grid-cols-2 gap-x-4 gap-y-1.5 p-4 md:table-row md:p-0">
                          <th scope="row" className="font-semibold text-slate-900 md:px-4 md:py-4">
                            {row.name}
                          </th>
                          <td className="text-slate-700 max-md:text-right md:px-4 md:py-4">
                            {row.area && (
                              <>
                                <span className="tabular-nums">{areaText(row.area)}</span>
                                <span className="block text-xs text-slate-500">{row.areaType}</span>
                              </>
                            )}
                          </td>
                          <td className="text-slate-700 max-md:order-3 md:px-4 md:py-4">{row.towerFloor}</td>
                          <td className="whitespace-nowrap font-semibold tabular-nums text-slate-900 max-md:order-1 md:px-4 md:py-4">
                            {row.price ? formatPrice(row.price) : w("pw_cp_por")}
                          </td>
                          <td
                            className={`text-sm font-medium max-md:order-2 max-md:text-right md:px-4 md:py-4 ${
                              row.availability === "Sold Out"
                                ? "text-slate-500"
                                : row.availability === "Limited Availability"
                                  ? "text-amber-700"
                                  : "text-emerald-700"
                            }`}
                          >
                            {row.availability}
                          </td>
                          <td className="text-right max-md:order-4 md:px-4 md:py-4">
                            <button
                              type="button"
                              onClick={() => ask("Latest_Price", row.name)}
                              className="py-1 text-sm font-semibold text-ink-green underline underline-offset-4 cursor-pointer"
                            >
                              {w("pw_cp_c_ask")}
                              <span className="sr-only"> {row.name}</span>
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="max-w-lg text-sm text-slate-500">
                  {c.pricesChangeOften ? w("pw_cp_price_changes") : w("pw_cp_price_note")}
                </p>
                <button type="button" onClick={() => ask("Latest_Price")} className={`shrink-0 ${secondary}`}>
                  <IndianRupee className="size-4" /> {label("Latest_Price")}
                </button>
              </div>
              {(c.bookingAmount || c.additionalCharges.length > 0) && (
                <div>
                  {c.additionalCharges.length > 0 && <SubHeading>{w("pw_cp_charges")}</SubHeading>}
                  <DetailRows
                    rows={[
                      ...(c.bookingAmount ? [{ label: w("pw_cp_booking"), value: c.bookingAmount }] : []),
                      ...c.additionalCharges,
                    ]}
                  />
                </div>
              )}
              {c.paymentPlans.length > 0 && (
                <div>
                  <SubHeading>{w("pw_cp_payment")}</SubHeading>
                  <DetailRows rows={c.paymentPlans} />
                </div>
              )}
            </Section>
          )}

          {/* 04 Master plan, tower plans, floor plans */}
          {shows("plans") && (
            <Section id="plans" title={w("pw_cp_plans")}>
              {planGroups.map((group) => (
                <div key={group.kind}>
                  <SubHeading>{group.label}</SubHeading>
                  <div className={`grid gap-5 ${group.kind === "master" ? "" : "sm:grid-cols-2"}`}>
                    {group.items.map((plan, i) => (
                      <figure key={i} className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                        {plan.imageUrl ? (
                          <button
                            type="button"
                            onClick={() => {
                              trackProjectEvent(project.id, "plan");
                              setViewer({
                                images: planImages,
                                index: planImages.findIndex((x) => x.url === plan.imageUrl),
                              });
                            }}
                            className="relative block aspect-[4/3] w-full cursor-zoom-in"
                          >
                            <SiteImage
                              src={plan.imageUrl}
                              alt={plan.title || group.label}
                              sizes="(max-width: 640px) 100vw, 45vw"
                              className="object-contain p-3"
                            />
                          </button>
                        ) : (
                          <div className="grid aspect-[4/3] place-items-center text-slate-400">
                            <FileText className="size-12" strokeWidth={1.2} />
                          </div>
                        )}
                        <figcaption className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-slate-200 px-4 py-3">
                          <span className="text-sm font-semibold text-slate-900">{plan.title || group.label}</span>
                          <a
                            href={withDownloadQuery(plan.pdfUrl || plan.imageUrl)}
                            download
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => trackProjectEvent(project.id, "plan")}
                            className="inline-flex items-center gap-1.5 py-1 text-sm font-semibold text-ink-green underline underline-offset-4"
                          >
                            <Download className="size-4" /> {plan.pdfUrl ? w("pw_cp_p_pdf") : w("pw_cp_p_image")}
                          </a>
                        </figcaption>
                      </figure>
                    ))}
                  </div>
                </div>
              ))}
            </Section>
          )}

          {/* 05 Amenities, features, specifications */}
          {shows("amenities") && (
            <Section id="amenities" title={w("pw_cp_amenities")}>
              {project.amenities.length > 0 && (
                <ul className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3">
                  {project.amenities.map((a) => {
                    const { Icon } = amenityMeta(a);
                    return (
                      <li key={a} className="flex items-center gap-3 text-[15px] text-slate-800">
                        <Icon className="size-5 shrink-0 text-ink-green" strokeWidth={1.7} /> {a}
                      </li>
                    );
                  })}
                </ul>
              )}
              {c.facilities.length > 0 && (
                <div>
                  <SubHeading>{w("pw_cp_facilities")}</SubHeading>
                  <CheckList items={c.facilities} />
                </div>
              )}
              {specGroups.map((g) => (
                <div key={g.group}>
                  <SubHeading>
                    {g.group ? `${w("pw_cp_specs")}: ${g.group}` : w("pw_cp_specs")}
                  </SubHeading>
                  <DetailRows rows={g.rows} />
                </div>
              ))}
            </Section>
          )}

          {/* 06 Location, map, connectivity */}
          {shows("location") && (
            <Section id="location" title={w("pw_cp_location")}>
              <div>
                {locationLine && <p className="text-[15px] text-slate-700">{locationLine}</p>}
                {hasMap && !exactPlace && <p className="mt-1 text-sm text-slate-500">{w("pw_cp_map_area")}</p>}
                {hasMap && (
                  <>
                    <div className="mt-4 aspect-[4/3] overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 sm:aspect-[16/9]">
                      <iframe
                        src={mapSrc}
                        title={`${project.name}: ${w("pw_cp_location")}`}
                        loading="lazy"
                        referrerPolicy="no-referrer-when-downgrade"
                        className="h-full w-full"
                      />
                    </div>
                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQuery)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-3 inline-flex items-center gap-1.5 py-1 text-sm font-semibold text-ink-green underline underline-offset-4"
                    >
                      <MapPin className="size-4" /> {w("pw_cp_directions")}
                    </a>
                  </>
                )}
              </div>
              {c.nearby.length > 0 && (
                <div>
                  <DetailRows
                    rows={c.nearby.map((n) => ({
                      label: n.kind,
                      value: (
                        <span className="flex justify-between gap-4">
                          <span>{n.name}</span>
                          {n.distance && (
                            <span className="shrink-0 font-normal tabular-nums text-slate-600">
                              {n.distance}
                              {n.approximate ? ` ${w("pw_cp_approx")}` : ""}
                            </span>
                          )}
                        </span>
                      ),
                    }))}
                  />
                  {c.nearby.some((n) => n.distance && n.approximate) && (
                    <p className="mt-2 text-sm text-slate-500">{w("pw_cp_approx_note")}</p>
                  )}
                </div>
              )}
            </Section>
          )}

          {/* 07 Gallery, renders, videos, virtual tour */}
          {shows("gallery") && (
            <Section id="gallery" title={w("pw_cp_gallery")}>
              {gallery.length > 0 && (
                <div>
                  {galleryKinds.length > 1 && (
                    <div className="mb-4 flex flex-wrap gap-2">
                      {(["all", ...galleryKinds] as const).map((k) => (
                        <button
                          key={k}
                          type="button"
                          aria-pressed={galleryKind === k}
                          onClick={() => {
                            setGalleryKind(k);
                            setShowAllPhotos(false);
                          }}
                          className={`rounded-full border px-4 py-2 text-sm font-medium cursor-pointer ${
                            galleryKind === k
                              ? "border-slate-900 bg-slate-900 text-white"
                              : "border-slate-200 bg-white text-slate-700 hover:border-slate-400"
                          }`}
                        >
                          {w(`pw_cp_g_${k}`)}
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3">
                    {(showAllPhotos ? shownGallery : shownGallery.slice(0, GALLERY_PREVIEW)).map((g, i) => (
                      <button
                        key={g.url}
                        type="button"
                        aria-label={galleryImages[i].caption}
                        onClick={() => setViewer({ images: galleryImages, index: i })}
                        className={`relative aspect-[4/3] cursor-zoom-in overflow-hidden rounded-2xl bg-slate-200 ${
                          i === 0 ? "col-span-2 row-span-2 aspect-auto min-h-[220px]" : ""
                        }`}
                      >
                        <SiteImage
                          src={g.url}
                          alt=""
                          sizes={i === 0 ? "(max-width: 640px) 100vw, 45vw" : "(max-width: 640px) 50vw, 22vw"}
                        />
                      </button>
                    ))}
                  </div>
                  {!showAllPhotos && shownGallery.length > GALLERY_PREVIEW && (
                    <button type="button" onClick={() => setShowAllPhotos(true)} className={`mt-4 ${secondary}`}>
                      {w("pw_cp_g_more", { n: shownGallery.length })}
                    </button>
                  )}
                  {shownGallery.some((g) => g.kind === "render") && (
                    <p className="mt-3 text-sm text-slate-500">{w("pw_cp_render_note")}</p>
                  )}
                </div>
              )}
              {videos.length > 0 && (
                <div>
                  <SubHeading>{w("pw_cp_videos")}</SubHeading>
                  <div className="grid gap-5 sm:grid-cols-2">
                    {videos.map((v) => (
                      <VideoTile key={v.url} url={v.url} title={v.title} label={w(`pw_cp_v_${v.kind}`)} />
                    ))}
                  </div>
                </div>
              )}
              {socialUrls.length > 0 && (
                <SocialMediaShowcase
                  compactSingle={socialUrls.length === 1}
                  heading={w("pw_cp_videos")}
                  items={socialUrls.map((url, idx) => ({
                    id: `${project.id}-social-${idx}`,
                    title: project.name,
                    subtitle: [project.location.city, project.developerName].filter(Boolean).join(" • "),
                    socialMediaUrl: url,
                    fallbackImageUrl: cover,
                  }))}
                  channelUrl={youtubeChannelUrl}
                />
              )}
            </Section>
          )}

          {/* 08 Investment information, RERA / legal */}
          {shows("investment") && (
            <Section id="investment" title={hasInvestment ? w("pw_cp_investment") : w("pw_cp_legal")}>
              {inv.highlights.length > 0 && (
                <div>
                  <SubHeading>{w("pw_cp_i_highlights")}</SubHeading>
                  <CheckList items={inv.highlights} />
                </div>
              )}
              {inv.growthFactors.length > 0 && (
                <div>
                  <SubHeading>{w("pw_cp_i_growth")}</SubHeading>
                  <CheckList items={inv.growthFactors} />
                </div>
              )}
              {inv.rental && (
                <div>
                  <SubHeading>{w("pw_cp_i_rental")}</SubHeading>
                  <p className={paragraphs}>{inv.rental}</p>
                </div>
              )}
              {inv.returns && (
                <div>
                  <SubHeading>{w("pw_cp_i_returns")}</SubHeading>
                  <p className={paragraphs}>{inv.returns}</p>
                  <p className="mt-2 text-sm text-slate-500">{w("pw_cp_i_basis", { basis: inv.returnsBasis })}</p>
                </div>
              )}
              {inv.options && (
                <div>
                  <SubHeading>{w("pw_cp_i_options")}</SubHeading>
                  <p className={paragraphs}>{inv.options}</p>
                </div>
              )}
              {inv.developerClaims && (
                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                  <SubHeading>{w("pw_cp_i_dev")}</SubHeading>
                  <p className={paragraphs}>{inv.developerClaims}</p>
                  <p className="mt-3 text-sm text-slate-500">
                    {w("pw_cp_i_dev_note", { developer: project.developerName || w("pw_cp_the_developer") })}
                  </p>
                </div>
              )}
              {inv.advisorView && (
                <div className="rounded-2xl bg-ink-green p-5 text-white">
                  <h3 className="mb-3 text-base font-semibold">{w("pw_cp_i_view", { company })}</h3>
                  <p className="whitespace-pre-line text-[15px] leading-relaxed text-white/90">{inv.advisorView}</p>
                </div>
              )}
              {hasInvestment && <p className="text-sm text-slate-500">{w("pw_cp_i_note")}</p>}
              {hasLegal && (
                <div>
                  {hasInvestment && <SubHeading>{w("pw_cp_legal")}</SubHeading>}
                  {project.reraNumber && (
                    <DetailRows rows={[{ label: w("pw_cp_f_rera"), value: project.reraNumber }]} />
                  )}
                  {c.legal.reraUrl && (
                    <a
                      href={c.legal.reraUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 py-2 text-sm font-semibold text-ink-green underline underline-offset-4"
                    >
                      {w("pw_cp_rera_link")} <ExternalLink className="size-3.5" />
                    </a>
                  )}
                  {c.legal.notes && <p className={`mt-2 ${paragraphs}`}>{c.legal.notes}</p>}
                </div>
              )}
            </Section>
          )}

          {/* 09 Downloads */}
          {hasDownloads && (
            <Section id="downloads" title={w("pw_cp_downloads")}>
              <div>
                <p className="text-[15px] text-slate-600">{w("pw_cp_d_text")}</p>
                <div className="mt-4 flex flex-wrap gap-3">
                  {project.media.brochureUrl && (
                    <button type="button" onClick={() => ask("Brochure")} className={secondary}>
                      <Download className="size-4" /> {w("pw_cp_d_brochure")}
                    </button>
                  )}
                  {c.priceListUrl && (
                    <button type="button" onClick={() => ask("Latest_Price")} className={secondary}>
                      <Download className="size-4" /> {w("pw_cp_d_price")}
                    </button>
                  )}
                </div>
              </div>
            </Section>
          )}
        </div>

        {/* Enquiry actions, always in view on computers */}
        <aside className="hidden lg:block">
          <div className="sticky top-[156px] max-h-[calc(100dvh-172px)] overflow-y-auto rounded-[24px] border border-slate-200 bg-white p-5">
            {hasPrice && <p className="text-sm text-slate-500">{perSqft ? w("pw_cp_rate") : w("pw_cp_from")}</p>}
            <p className="text-2xl font-semibold tracking-tight text-slate-900">{price}</p>
            <button type="button" onClick={() => ask("Project")} className={`mt-4 w-full ${primary}`}>
              {label("Project")}
            </button>
            <ul className="mt-3 divide-y divide-slate-100">
              {actions.map(({ type, Icon }) => (
                <li key={type}>
                  <button
                    type="button"
                    onClick={() => ask(type)}
                    className="flex w-full items-center gap-3 py-3 text-left text-sm font-medium text-slate-800 hover:text-ink-green cursor-pointer"
                  >
                    <Icon className="size-[18px] shrink-0 text-slate-500" /> {label(type)}
                  </button>
                </li>
              ))}
              {callHref && (
                <li>
                  <a
                    href={callHref}
                    onClick={() => trackProjectEvent(project.id, "call")}
                    className="flex items-center gap-3 py-3 text-sm font-medium text-slate-800 hover:text-ink-green"
                  >
                    <Phone className="size-[18px] shrink-0 text-slate-500" /> {officePhone}
                  </a>
                </li>
              )}
            </ul>
          </div>
        </aside>
      </div>

      {/* Final enquiry panel */}
      <section
        id="contact"
        aria-labelledby="contact-title"
        className="mt-6 scroll-mt-40 grid gap-8 rounded-[28px] bg-ink-green p-5 text-white sm:p-10 lg:grid-cols-2 lg:gap-12"
      >
        <div>
          <h2 id="contact-title" className="text-3xl font-semibold tracking-tight">
            {w("pw_cp_final", { name: project.name })}
          </h2>
          <p className="mt-3 max-w-md text-[15px] leading-relaxed text-white/85">
            {w("pw_cp_final_text", { company })}
          </p>
          <div className="mt-6 flex flex-wrap gap-2.5">
            {callHref && (
              <a
                href={callHref}
                onClick={() => trackProjectEvent(project.id, "call")}
                className="inline-flex items-center gap-2 rounded-full border border-white/40 px-5 py-3 text-sm font-semibold hover:bg-white hover:text-slate-900"
              >
                <Phone className="size-4" /> {officePhone}
              </a>
            )}
            <button
              type="button"
              onClick={() => ask("Callback")}
              className="inline-flex items-center gap-2 rounded-full border border-white/40 px-5 py-3 text-sm font-semibold hover:bg-white hover:text-slate-900 cursor-pointer"
            >
              <PhoneCall className="size-4" /> {label("Callback")}
            </button>
          </div>
        </div>
        <div className="rounded-[24px] bg-white p-5 text-slate-900 sm:p-6">
          <ProjectEnquiryForm project={target} context={context} />
        </div>
      </section>

      <p className="mt-5 text-sm text-slate-500">
        {project.verifiedAt
          ? w("pw_cp_verified", { date: formatDate(project.verifiedAt, true) })
          : w("pw_cp_updated", { date: formatDate(project.updatedAt || project.createdAt, true) })}
      </p>

      {related.length > 0 && (
        <section aria-labelledby="related-title" className="mt-14">
          <h2 id="related-title" className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-[28px]">
            {w("pw_cp_related")}
          </h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
            {related.map((p) => (
              <ProjectCard
                key={p.id}
                project={p}
                agencySlug={agencySlug}
                isCustomDomain={isCustomDomain}
                onEnquireClick={(x) =>
                  setEnquiry({
                    type: "Project",
                    project: {
                      id: x.id,
                      name: x.name,
                      city: x.location.city,
                      configurations: x.content.configurations.map((r) => r.name),
                    },
                  })
                }
              />
            ))}
          </div>
        </section>
      )}

      {/* Phones and tablets: actions fixed at the bottom */}
      <div className="fixed inset-x-0 bottom-0 z-40 flex gap-2 border-t border-slate-200 bg-white px-3 pb-[max(0.625rem,env(safe-area-inset-bottom))] pt-2.5 lg:hidden">
        {callHref && (
          <a
            href={callHref}
            aria-label={w("pw_en_call")}
            onClick={() => trackProjectEvent(project.id, "call")}
            className="grid size-12 shrink-0 place-items-center rounded-full border border-slate-300 text-slate-800"
          >
            <Phone className="size-5" />
          </a>
        )}
        {context.whatsappNumber && (
          <button
            type="button"
            aria-label={label("WhatsApp")}
            onClick={() => ask("WhatsApp")}
            className="grid size-12 shrink-0 place-items-center rounded-full border border-slate-300 text-[#128C4B] cursor-pointer"
          >
            <FaWhatsapp className="size-5" />
          </button>
        )}
        <button
          type="button"
          aria-label={label("Schedule_Visit")}
          onClick={() => ask("Schedule_Visit")}
          className="grid size-12 shrink-0 place-items-center rounded-full border border-slate-300 text-slate-800 cursor-pointer"
        >
          <CalendarCheck className="size-5" />
        </button>
        <button type="button" onClick={() => ask("Project")} className={`min-h-12 flex-1 !px-3 ${primary}`}>
          {label("Project")}
        </button>
      </div>

      <ProjectEnquiryDialog enquiry={enquiry} context={context} onClose={() => setEnquiry(null)} />
      <ImageViewer
        images={viewer?.images || []}
        index={viewer ? viewer.index : null}
        onIndex={(index) => setViewer((v) => (v ? { ...v, index } : v))}
        onClose={() => setViewer(null)}
      />
    </div>
  );
}
