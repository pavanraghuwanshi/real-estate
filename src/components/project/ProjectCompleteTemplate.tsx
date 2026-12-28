"use client";

/**
 * "Complete Project Page" design: every piece of information from
 * the project form, in the order of the client's brief, with the
 * enquiry actions always in view (side panel on computers, bottom bar on
 * phones). Sections without information are left out. The 3D pieces are in
 * ProjectComplete3D.
 */

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BookOpen,
  Building2,
  CalendarCheck,
  CalendarDays,
  Check,
  Download,
  ExternalLink,
  FileText,
  Home,
  IndianRupee,
  KeyRound,
  LandPlot,
  Layers,
  MapPin,
  Navigation,
  Phone,
  PhoneCall,
  Play,
  Ruler,
  ShieldCheck,
  Sofa,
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
import {
  BlueprintSheet,
  BuildProgress3D,
  Coverflow,
  GridFloor,
  HoardingHero,
  ScrollDeck,
  darkPanelStyle,
} from "@/components/project/ProjectComplete3D";
import { Reveal, Tilt3D, tint } from "@/components/portal/site-ui";
import { SocialMediaShowcase } from "@/components/portal/SocialMediaShowcase";
import { RichText } from "@/components/portal/RichText";
import { SiteImage } from "@/components/portal/SiteImage";
import { useSiteText } from "@/components/portal/SiteTextProvider";
import { normalizeSocialMediaUrls } from "@/lib/socialMediaUtils";
import { withDownloadQuery } from "@/lib/uploadWithProgress";
import { formatPrice } from "@/lib/portalUtils";
import { getPropertyAreaMeta } from "@/lib/propertyFormHelpers";
import {
  GALLERY_KINDS,
  PLAN_KINDS,
  type GalleryKind,
  type LabelValue,
  type ProjectConfiguration,
  type ProjectPlan,
} from "@/lib/projectContent";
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
  /** Only the information sections, placed inside another design (ProjectMoreDetails). */
  embedded?: boolean;
}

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

const card = "rounded-[24px] border border-slate-200/80 bg-white";
const cardShadow = "shadow-[0_24px_50px_-36px_rgba(15,23,42,0.45)]";

/** One available type (2 BHK flat, shop, plot…) with everything ticked for it. */
function TypeCard({ row, onAsk }: { row: ProjectConfiguration; onAsk: () => void }) {
  const w = useSiteText();
  const facts = [
    { label: row.areaType || w("pw_cp_c_area"), value: row.area && areaText(row.area) },
    { label: w("pw_cp_c_total"), value: row.totalUnits },
    { label: w("pw_cp_c_left"), value: row.availableUnits },
    { label: w("pw_cp_c_tower"), value: row.towerFloor },
    ...row.extras,
  ].filter((f) => f.value || (f.label && row.extras.includes(f as LabelValue)));
  const tone =
    row.availability === "Sold Out"
      ? "bg-slate-100 text-slate-600"
      : row.availability === "Limited Availability"
        ? "bg-amber-50 text-amber-800"
        : "bg-emerald-50 text-emerald-800";
  return (
    <li className={`flex min-w-0 flex-col p-5 sm:p-6 ${card} ${cardShadow}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="break-words text-xl font-semibold text-slate-900">{row.name}</h3>
          {row.kind && row.kind !== row.name && <p className="mt-0.5 text-sm text-slate-500">{row.kind}</p>}
        </div>
        {row.availability && (
          <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${tone}`}>{row.availability}</span>
        )}
      </div>
      {row.details && <p className={`mt-3 break-words ${paragraphs}`}>{row.details}</p>}
      {facts.length > 0 && (
        <dl className="mt-4 divide-y divide-slate-100 border-t border-slate-100 text-[15px]">
          {facts.map((f, i) => (
            <div key={i} className="flex justify-between gap-4 py-2.5">
              <dt className="min-w-0 break-words text-slate-500">{f.label}</dt>
              <dd className="min-w-0 break-words text-right font-medium tabular-nums text-slate-900">{f.value}</dd>
            </div>
          ))}
        </dl>
      )}
      <div className="mt-auto flex flex-wrap items-end justify-between gap-3 pt-5">
        <div>
          <p className="text-xs text-slate-500">{w("pw_cp_c_price")}</p>
          <p className="text-lg font-semibold tabular-nums text-slate-900">
            {row.price ? formatPrice(row.price) : w("pw_cp_por")}
          </p>
        </div>
        <button
          type="button"
          onClick={onAsk}
          className="rounded-full border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-900 transition-colors hover:border-ink-green hover:bg-ink-green hover:text-white cursor-pointer"
        >
          {w("pw_cp_c_ask")}
          <span className="sr-only"> {row.name}</span>
        </button>
      </div>
    </li>
  );
}

/** Each block of a section swings up into place as the visitor reaches it. */
function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-40 pb-14 sm:pb-20">
      <h2
        id={`${id}-title`}
        className="text-balance break-words text-[28px] font-semibold leading-tight tracking-tight text-slate-900 sm:text-4xl"
      >
        {title}
      </h2>
      <div className="mt-6 space-y-6 sm:mt-8">
        {React.Children.toArray(children).map((child, i) => (
          <Reveal key={i}>{child}</Reveal>
        ))}
      </div>
    </section>
  );
}

function IconBox({ Icon }: { Icon: React.ElementType }) {
  return (
    <span
      className="grid size-11 shrink-0 place-items-center rounded-[14px] text-ink-green transition-transform duration-700 motion-safe:group-hover:[transform:perspective(300px)_rotateY(360deg)]"
      style={{ background: tint(16, "var(--brass)") }}
    >
      <Icon className="size-5" strokeWidth={1.7} />
    </span>
  );
}

function SubHeading({ children }: { children: React.ReactNode }) {
  return <h3 className="mb-4 text-lg font-semibold tracking-tight text-slate-900">{children}</h3>;
}

function CheckList({ items }: { items: string[] }) {
  return (
    <ul className="grid gap-x-8 gap-y-3.5 sm:grid-cols-2">
      {items.map((item) => (
        <li key={item} className="flex items-start gap-2.5 text-[15px] leading-relaxed text-slate-700">
          <span
            className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full text-ink-green"
            style={{ background: tint(24, "var(--brass)") }}
          >
            <Check className="size-3" strokeWidth={3} />
          </span>
          {item}
        </li>
      ))}
    </ul>
  );
}

function DetailRows({ rows }: { rows: Array<{ label: string; value: React.ReactNode }> }) {
  return (
    <dl className={`divide-y divide-slate-100 px-5 py-2 sm:px-6 ${card}`}>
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
      <div className="relative aspect-video overflow-hidden rounded-[24px] bg-slate-900">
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
            <span className="relative grid size-14 place-items-center rounded-full bg-white text-slate-900 transition-transform shadow-xl group-hover:scale-110">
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
  embedded = false,
}: ProjectCompleteTemplateProps) {
  const w = useSiteText();
  const c = project.content;
  const company = context.companyName || "property";
  // inside another design the plain names may already be taken
  const sid = (id: string) => (embedded ? `more-${id}` : id);
  const [enquiry, setEnquiry] = useState<OpenEnquiry | null>(null);
  const [viewer, setViewer] = useState<{ images: ViewerImage[]; index: number } | null>(null);
  const [galleryKind, setGalleryKind] = useState<"all" | GalleryKind>("all");
  const [activeSection, setActiveSection] = useState("overview");
  const navList = useRef<HTMLUListElement>(null);

  useEffect(() => {
    if (embedded) return;
    document.documentElement.setAttribute("data-project-bar", "");
    // previews from the CRM are not visitors
    if (!window.location.search.includes("previewProjectTemplate")) trackProjectEvent(project.id, "view");
    return () => document.documentElement.removeAttribute("data-project-bar");
  }, [project.id, embedded]);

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
    {
      id: "type",
      Icon: Home,
      label: w("pw_cp_f_type"),
      value: project.projectType.toLowerCase() === project.category.toLowerCase() ? "" : project.projectType,
    },
    { id: "land", Icon: LandPlot, label: w("pw_cp_f_land"), value: c.facts.landArea },
    { id: "towers", Icon: Building2, label: w("pw_cp_f_towers"), value: c.facts.towers },
    { id: "floors", Icon: Layers, label: w("pw_cp_f_floors"), value: c.facts.floors },
    { id: "units", Icon: KeyRound, label: w("pw_cp_f_units"), value: c.facts.units || (project.totalUnits ? String(project.totalUnits) : "") },
    {
      id: "area",
      Icon: Ruler,
      label: areaMeta.shortLabel || w("pw_cp_f_area"),
      value: project.carpetArea
        ? `${project.carpetArea.toLocaleString("en-IN")} ${areaMeta.unitLabel || "sq.ft"}`
        : "",
    },
    { id: "areainfo", Icon: Ruler, label: w("pw_cp_f_areainfo"), value: project.areaDescription || "" },
    { id: "launch", Icon: CalendarDays, label: w("pw_cp_f_launch"), value: formatDate(project.launchDate) },
    { id: "possession", Icon: CalendarCheck, label: w("pw_cp_f_possession"), value: possession },
    { id: "furnishing", Icon: Sofa, label: w("pw_cp_f_furnishing"), value: project.furnishing || "" },
    { id: "rera", Icon: ShieldCheck, label: w("pw_cp_f_rera"), value: project.reraNumber || "" },
    // the note stands beside the price, which only the full page shows
    {
      id: "price",
      Icon: IndianRupee,
      label: perSqft ? w("pw_cp_rate") : w("pw_cp_from"),
      value: embedded && project.priceNote ? `${price}\n${project.priceNote}` : "",
    },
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
  const heroImages = Array.from(new Set([cover, ...gallery.map((g) => g.url)].filter(Boolean))).slice(0, 6);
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
  // the full page shows the logo on its main picture
  const logoInSection = embedded && c.developer.logoUrl;
  const hasDeveloper = Boolean(c.developer.about || c.developer.credentials.length || logoInSection);
  const construction = c.construction;
  const hasConstruction = Boolean(construction.details || construction.stage || construction.progress !== undefined);
  const hasOverview = Boolean(
    !embedded || project.aboutUs || facts.length || c.highlights.length || hasConstruction || hasDeveloper,
  );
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
  const navIds = nav.map((n) => n.id).join(",");

  // mark the section being read in the section links
  useEffect(() => {
    if (embedded) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const seen = entries.find((e) => e.isIntersecting);
        if (seen) setActiveSection(seen.target.id);
      },
      { rootMargin: "-180px 0px -65% 0px" },
    );
    navIds.split(",").forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, [navIds, embedded]);
  useEffect(() => {
    const list = navList.current;
    const link = list?.querySelector<HTMLElement>("[aria-current]");
    if (list && link) {
      list.scrollTo({ left: link.offsetLeft - (list.clientWidth - link.clientWidth) / 2, behavior: "smooth" });
    }
  }, [activeSection]);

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

  const heroSecondary =
    "inline-flex items-center justify-center gap-2 rounded-full border border-white/30 bg-white/10 px-5 py-3 text-sm font-semibold text-white hover:bg-white hover:text-slate-900 transition-colors cursor-pointer";

  return (
    <div className={`mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 ${embedded ? "" : "pb-16"}`}>
      {!embedded && (
      <>
      {/* 01 Cover, name, location, developer, status, primary actions */}
      <header className="pt-3 xl:-mx-14">
        <Link
          href={backHref}
          className="inline-flex items-center gap-1.5 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 xl:ml-14"
        >
          <ArrowLeft className="size-4" /> {w("pw_cp_back")}
        </Link>
        <div className="mt-1">
          <HoardingHero
            images={heroImages}
            alt={project.name}
            top={
              <div className="flex flex-wrap items-center gap-2">
                {c.developer.logoUrl && (
                  <span className="block h-14 w-28 rounded-[16px] bg-white p-2">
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
                {[project.constructionStatus, project.category].filter(Boolean).map((text) => (
                  <span key={text} className="rounded-full bg-black/45 px-3.5 py-1.5 text-[13px] font-medium backdrop-blur">
                    {text}
                  </span>
                ))}
              </div>
            }
          >
            <div className="grid gap-7 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end lg:gap-12">
              <div className="min-w-0">
                <h1
                  className={`text-balance break-words font-semibold leading-[0.95] tracking-[-0.035em] ${
                    project.name.length > 22 ? "text-4xl sm:text-5xl xl:text-6xl" : "text-5xl sm:text-7xl xl:text-8xl"
                  }`}
                >
                  {project.name}
                </h1>
                <div className="mt-5 flex flex-wrap gap-x-6 gap-y-1 text-base text-white/85">
                  {place && (
                    <p className="flex items-start gap-1.5">
                      <MapPin className="mt-1 size-4 shrink-0" /> {place}
                    </p>
                  )}
                  {project.developerName && <p>{w("pw_cp_by", { developer: project.developerName })}</p>}
                </div>
              </div>
              <div className="lg:text-right">
                {hasPrice && (
                  <p className="text-sm text-white/75">{perSqft ? w("pw_cp_rate") : w("pw_cp_from")}</p>
                )}
                <p className="text-3xl font-semibold tracking-tight sm:text-4xl">{price}</p>
                {project.priceNote && <p className="mt-1 text-sm text-white/75">{project.priceNote}</p>}
              </div>
            </div>
            <div className="mt-7 flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => ask("Project")}
                className="inline-flex items-center justify-center rounded-full bg-white px-7 py-3 text-sm font-semibold text-slate-900 transition-transform hover:-translate-y-0.5 cursor-pointer"
              >
                {label("Project")}
              </button>
              <button type="button" onClick={() => ask("Schedule_Visit")} className={heroSecondary}>
                <CalendarCheck className="size-4" /> {label("Schedule_Visit")}
              </button>
              <button type="button" onClick={() => ask("Brochure")} className={heroSecondary}>
                <BookOpen className="size-4" /> {label("Brochure")}
              </button>
              {context.whatsappNumber && (
                <button type="button" onClick={() => ask("WhatsApp")} className={`max-sm:hidden ${heroSecondary}`}>
                  <FaWhatsapp className="size-4" /> {label("WhatsApp")}
                </button>
              )}
            </div>
          </HoardingHero>
        </div>
      </header>

      {/* Section links */}
      <nav
        aria-label={project.name}
        className="sticky top-[88px] z-30 mt-8 overflow-hidden rounded-full border border-slate-200 bg-white/95 p-1.5 shadow-[0_18px_40px_-28px_rgba(15,23,42,0.5)] backdrop-blur"
      >
        <ul ref={navList} className="relative flex gap-1 overflow-x-auto rounded-full [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {nav.map((n) => (
            <li key={n.id} className="shrink-0">
              <a
                href={`#${n.id}`}
                aria-current={activeSection === n.id ? "location" : undefined}
                className={`block whitespace-nowrap rounded-full px-4 py-2.5 text-sm font-medium transition-colors ${
                  activeSection === n.id ? "bg-ink-green text-white" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                {n.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      </>
      )}

      <div className={embedded ? "" : "mt-12 grid gap-10 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-12"}>
        <div className="min-w-0">
          {/* 02 Overview and highlights */}
          {hasOverview && (
          <Section id={sid("overview")} title={w("pw_cp_overview", { name: project.name })}>
            {project.description && (
              <RichText text={project.description} className="max-w-[68ch] text-lg leading-relaxed text-slate-700" />
            )}
            {project.aboutUs && project.aboutUs !== project.description && (
              <RichText text={project.aboutUs} className="max-w-[75ch] text-[15px] leading-relaxed text-slate-600" />
            )}
            {/* a few facts stay small; the drawing sheet needs at least two rows' worth */}
            {facts.length > 0 && facts.length < 4 && (
              <dl className="flex flex-wrap gap-3">
                {facts.map(({ id, Icon, label: name, value }) => (
                  <div key={id} className={`group flex min-w-0 max-w-full items-center gap-3 py-2.5 pl-2.5 pr-5 ${card}`}>
                    <IconBox Icon={Icon} />
                    <div className="min-w-0">
                      <dt className="text-[13px] text-slate-500">{name}</dt>
                      <dd className="whitespace-pre-line break-words text-[15px] font-semibold text-slate-900">{value}</dd>
                    </div>
                  </div>
                ))}
              </dl>
            )}
            {facts.length >= 4 && (
              <BlueprintSheet>
                <dl className="flex flex-wrap gap-px">
                  {facts.map(({ id, Icon, label: name, value }) => (
                    <div
                      key={id}
                      className="min-w-0 flex-[1_1_9rem] p-4 outline outline-1 outline-white/20 sm:flex-[1_1_13rem] sm:p-6"
                    >
                      <dt className="flex items-center gap-2 text-[13px] text-white/75">
                        <Icon className="size-4 shrink-0" strokeWidth={1.6} /> {name}
                      </dt>
                      <dd
                        className={`mt-3 whitespace-pre-line break-words font-semibold leading-snug tracking-tight ${
                          value.length > 16 ? "text-base" : "text-xl sm:text-2xl"
                        }`}
                      >
                        {value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </BlueprintSheet>
            )}
            {c.highlights.length > 0 && (
              <div className={`p-5 sm:p-7 ${card}`}>
                <SubHeading>{w("pw_cp_highlights")}</SubHeading>
                <CheckList items={c.highlights} />
              </div>
            )}
            {hasConstruction && (
              <div
                className={`grid items-center gap-6 overflow-hidden p-5 sm:p-7 ${card} ${cardShadow} ${
                  construction.progress !== undefined ? "md:grid-cols-[1fr_16rem]" : ""
                }`}
              >
                <div className="min-w-0">
                  <SubHeading>{w("pw_cp_progress")}</SubHeading>
                  {construction.progress !== undefined && (
                    <>
                      <p className="text-4xl font-semibold tracking-tight text-slate-900">
                        {w("pw_cp_progress_done", { n: construction.progress })}
                      </p>
                      <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-slate-200" aria-hidden>
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${construction.progress}%`,
                            background: "linear-gradient(90deg, var(--ink-green), var(--brass))",
                          }}
                        />
                      </div>
                    </>
                  )}
                  {construction.stage && (
                    <p className="mt-4 text-[15px] font-semibold text-slate-900">{construction.stage}</p>
                  )}
                  {construction.details && <p className={`mt-2 ${paragraphs}`}>{construction.details}</p>}
                </div>
                {construction.progress !== undefined && <BuildProgress3D percent={construction.progress} />}
              </div>
            )}
            {hasDeveloper && (
              <div className={`p-5 sm:p-7 ${card}`}>
                <SubHeading>{w("pw_cp_developer")}</SubHeading>
                {logoInSection && (
                  <span className="relative mb-4 block h-14 w-32">
                    <SiteImage
                      src={c.developer.logoUrl}
                      alt={project.developerName}
                      sizes="128px"
                      className="object-contain object-left"
                    />
                  </span>
                )}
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
          )}

          {/* 03 Configurations, areas, pricing, availability */}
          {shows("prices") && (
            <Section id={sid("prices")} title={w("pw_cp_prices")}>
              {c.configurations.length > 0 && (
                <ul className={`grid gap-5 ${c.configurations.length > 1 ? "sm:grid-cols-2" : ""}`}>
                  {c.configurations.map((row, i) => (
                    <TypeCard key={i} row={row} onAsk={() => ask("Latest_Price", row.name)} />
                  ))}
                </ul>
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
            <Section id={sid("plans")} title={w("pw_cp_plans")}>
              {planGroups.map((group) => (
                <div key={group.kind}>
                  <SubHeading>{group.label}</SubHeading>
                  <div className={`grid gap-5 ${group.kind === "master" ? "" : "sm:grid-cols-2"}`}>
                    {group.items.map((plan, i) => (
                      <Tilt3D key={i} max={5} className={`${card} ${cardShadow}`}>
                      <figure className="overflow-hidden rounded-[inherit]">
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
                      </Tilt3D>
                    ))}
                  </div>
                </div>
              ))}
            </Section>
          )}

          {/* 05 Amenities, features, specifications */}
          {shows("amenities") && (
            <Section id={sid("amenities")} title={w("pw_cp_amenities")}>
              {project.amenities.length > 0 && (
                <ScrollDeck>
                <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
                  {project.amenities.map((a) => {
                    const { Icon } = amenityMeta(a);
                    return (
                      <li
                        key={a}
                        className={`group flex min-w-0 flex-col gap-4 p-4 text-[15px] font-medium leading-snug text-slate-900 transition-[transform,box-shadow] duration-300 hover:shadow-[0_24px_40px_-24px_rgba(15,23,42,0.45)] motion-safe:hover:-translate-y-1 sm:p-5 ${card}`}
                      >
                        <IconBox Icon={Icon} /> <span className="break-words">{a}</span>
                      </li>
                    );
                  })}
                </ul>
                </ScrollDeck>
              )}
              {c.facilities.length > 0 && (
                <div className={`p-5 sm:p-7 ${card}`}>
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
            <Section id={sid("location")} title={w("pw_cp_location")}>
              <div>
                {locationLine && <p className="text-[15px] text-slate-700">{locationLine}</p>}
                {hasMap && !exactPlace && <p className="mt-1 text-sm text-slate-500">{w("pw_cp_map_area")}</p>}
                {hasMap && (
                  <>
                    <div className="mt-4 aspect-[4/3] overflow-hidden rounded-[24px] border border-slate-200 bg-slate-100 shadow-[0_24px_50px_-36px_rgba(15,23,42,0.45)] sm:aspect-[16/9]">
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
                  <ul className="grid gap-3 sm:grid-cols-2">
                    {c.nearby.map((n, i) => (
                      <li key={i} className={`group flex items-center gap-3.5 p-4 ${card}`}>
                        <IconBox Icon={Navigation} />
                        <span className="min-w-0 flex-1">
                          <span className="block text-[13px] text-slate-500">{n.kind}</span>
                          <span className="block break-words text-[15px] font-semibold text-slate-900">{n.name}</span>
                        </span>
                        {n.distance && (
                          <span className="shrink-0 text-right text-sm font-semibold tabular-nums text-slate-900">
                            {n.distance}
                            {n.approximate && (
                              <span className="block text-xs font-normal text-slate-500">{w("pw_cp_approx")}</span>
                            )}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                  {c.nearby.some((n) => n.distance && n.approximate) && (
                    <p className="mt-2 text-sm text-slate-500">{w("pw_cp_approx_note")}</p>
                  )}
                </div>
              )}
            </Section>
          )}

          {/* 07 Gallery, renders, videos, virtual tour */}
          {shows("gallery") && (
            <Section id={sid("gallery")} title={w("pw_cp_gallery")}>
              {gallery.length > 0 && (
                <div>
                  {galleryKinds.length > 1 && (
                    <div className="mb-4 flex flex-wrap gap-2">
                      {(["all", ...galleryKinds] as const).map((k) => (
                        <button
                          key={k}
                          type="button"
                          aria-pressed={galleryKind === k}
                          onClick={() => setGalleryKind(k)}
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
                  <Coverflow
                    key={galleryKind}
                    images={galleryImages}
                    onOpen={(index) => setViewer({ images: galleryImages, index })}
                  />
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
            <Section id={sid("investment")} title={hasInvestment ? w("pw_cp_investment") : w("pw_cp_legal")}>
              {(inv.highlights.length > 0 || inv.growthFactors.length > 0) && (
                <div className="flex flex-wrap gap-4">
                  {[
                    { title: w("pw_cp_i_highlights"), items: inv.highlights },
                    { title: w("pw_cp_i_growth"), items: inv.growthFactors },
                  ]
                    .filter((b) => b.items.length)
                    .map((b) => (
                      <div key={b.title} className={`min-w-0 flex-[1_1_18rem] p-5 sm:p-7 ${card}`}>
                        <SubHeading>{b.title}</SubHeading>
                        <CheckList items={b.items} />
                      </div>
                    ))}
                </div>
              )}
              {(inv.rental || inv.returns || inv.options) && (
                <div className="flex flex-wrap gap-4">
                  {[
                    { title: w("pw_cp_i_rental"), text: inv.rental, note: "" },
                    { title: w("pw_cp_i_returns"), text: inv.returns, note: w("pw_cp_i_basis", { basis: inv.returnsBasis }) },
                    { title: w("pw_cp_i_options"), text: inv.options, note: "" },
                  ]
                    .filter((b) => b.text)
                    .map((b) => (
                      <div key={b.title} className={`min-w-0 flex-[1_1_15rem] p-5 sm:p-6 ${card}`}>
                        <SubHeading>{b.title}</SubHeading>
                        <p className={`break-words ${paragraphs}`}>{b.text}</p>
                        {b.note && <p className="mt-2 text-sm text-slate-500">{b.note}</p>}
                      </div>
                    ))}
                </div>
              )}
              {inv.developerClaims && (
                <div className={`p-5 sm:p-7 ${card}`}>
                  <SubHeading>{w("pw_cp_i_dev")}</SubHeading>
                  <p className={paragraphs}>{inv.developerClaims}</p>
                  <p className="mt-3 text-sm text-slate-500">
                    {w("pw_cp_i_dev_note", { developer: project.developerName || w("pw_cp_the_developer") })}
                  </p>
                </div>
              )}
              {inv.advisorView && (
                <div className="rounded-[24px] p-6 text-white sm:p-8" style={darkPanelStyle}>
                  <h3 className="mb-3 text-base font-semibold">{w("pw_cp_i_view", { company })}</h3>
                  <p className="whitespace-pre-line text-lg leading-relaxed text-white/90">{inv.advisorView}</p>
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
            <Section id={sid("downloads")} title={w("pw_cp_downloads")}>
              <p className="text-[15px] text-slate-600">{w("pw_cp_d_text")}</p>
              <div className="grid gap-4 sm:grid-cols-2">
                {[
                  { type: "Brochure" as const, Icon: BookOpen, text: w("pw_cp_d_brochure"), url: project.media.brochureUrl },
                  { type: "Latest_Price" as const, Icon: IndianRupee, text: w("pw_cp_d_price"), url: c.priceListUrl },
                ]
                  .filter((d) => d.url)
                  .map(({ type, Icon, text }) => (
                    <Tilt3D key={type} className={`${card} ${cardShadow}`}>
                      <button
                        type="button"
                        onClick={() => ask(type)}
                        className="group flex w-full items-center gap-4 rounded-[inherit] p-5 text-left cursor-pointer"
                      >
                        <IconBox Icon={Icon} />
                        <span className="min-w-0 flex-1 break-words text-base font-semibold text-slate-900">{text}</span>
                        <Download className="size-5 shrink-0 text-slate-500 transition-transform group-hover:translate-y-0.5" />
                      </button>
                    </Tilt3D>
                  ))}
              </div>
            </Section>
          )}
        </div>

        {/* Enquiry actions, always in view on computers */}
        {!embedded && (
        <aside className="hidden lg:block">
          <div className="sticky top-[156px] max-h-[calc(100dvh-172px)] overflow-y-auto rounded-[28px] border border-slate-200 bg-white p-2.5 shadow-[0_30px_60px_-36px_rgba(15,23,42,0.5)]">
            <div className="rounded-[20px] p-5 text-white" style={darkPanelStyle}>
              {hasPrice && <p className="text-sm text-white/75">{perSqft ? w("pw_cp_rate") : w("pw_cp_from")}</p>}
              <p className="text-[28px] font-semibold leading-tight tracking-tight">{price}</p>
            </div>
            <button type="button" onClick={() => ask("Project")} className={`mt-2.5 w-full ${primary}`}>
              {label("Project")}
            </button>
            <ul className="mt-2 divide-y divide-slate-100 px-2.5">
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
        )}
      </div>

      {embedded && project.verifiedAt && (
        <p className="pb-10 text-sm text-slate-500">
          {w("pw_cp_verified", { date: formatDate(project.verifiedAt, true) })}
        </p>
      )}

      {!embedded && (
      <>
      {/* Final enquiry panel */}
      <section
        id="contact"
        aria-labelledby="contact-title"
        className="relative mt-2 grid scroll-mt-40 gap-8 overflow-hidden rounded-[28px] p-5 text-white sm:rounded-[40px] sm:p-10 lg:grid-cols-2 lg:gap-12 lg:p-14 xl:-mx-14"
        style={darkPanelStyle}
      >
        <GridFloor />
        <div className="relative">
          <h2 id="contact-title" className="text-balance break-words text-3xl font-semibold leading-tight tracking-tight sm:text-5xl">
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
        <div className="relative rounded-[24px] bg-white p-5 text-slate-900 shadow-[0_50px_90px_-30px_rgba(0,0,0,0.7)] sm:p-7">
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
          <h2 id="related-title" className="text-[28px] font-semibold leading-tight tracking-tight text-slate-900 sm:text-4xl">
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

      </>
      )}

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
