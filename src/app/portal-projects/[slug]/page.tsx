import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import Link from "next/link";
import {
  getPublicProjectBySlug,
  getRelatedPublicProjects,
  resolveAdminByHostOrSlug,
  getTopLocationsForTenant,
} from "@/services/publicPortalService";
import { isPlatformHost, normalizeHostname } from "@/lib/domains/normalize";
import {
  buildPortalMetadata,
  buildRealEstateListingJsonLd,
  resolvePortalTenant,
  serializeJsonLd,
} from "@/lib/seo/portalMetadata";
import { ProjectDetailInquiryForm } from "@/components/project/ProjectDetailInquiryForm";
import { ProjectMasterPlanViewer } from "@/components/project/ProjectMasterPlanViewer";
import { SocialMediaShowcase } from "@/components/portal/SocialMediaShowcase";
import { normalizeSocialMediaUrls } from "@/lib/socialMediaUtils";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { appendTenantQuery, formatPrice } from "@/lib/portalUtils";
import { getPropertyAreaMeta } from "@/lib/propertyFormHelpers";
import {
  MapPin,
  ShieldCheck,
  ArrowLeft,
  Building,
  Layers,
  Phone,
  Download,
  CalendarCheck,
  Sparkles,
  MessageCircle,
  Award,
  Car,
  Smile,
  Waves,
  Dumbbell,
  Trees,
  Zap,
  Droplets,
  Trophy,
  ArrowUpDown,
} from "lucide-react";
import { SiteShell, Tilt3D, Tower3D } from "@/components/portal/site-ui";
import { ProjectLandingTemplate } from "@/components/project/ProjectLandingTemplates";
import { ProjectCompleteTemplate } from "@/components/project/ProjectCompleteTemplate";
import { ProjectMoreDetails } from "@/components/project/ProjectMoreDetails";
import { RichText, plainText } from "@/components/portal/RichText";
import { AGENCY_LEGAL_META } from "@/lib/agencyLegal";
import { PdfBrochureTemplate } from "@/components/project/PdfBrochureTemplate";
import { resolveProjectTemplate } from "@/lib/projectTemplates";
import { hasPageDetails } from "@/lib/projectContent";
import { getSiteText, type SiteText } from "@/lib/siteText";

function getAmenityMeta(amenity: string, w: SiteText) {
  const lower = amenity.toLowerCase();
  if (lower.includes("play") || lower.includes("child") || lower.includes("kid")) {
    return {
      Icon: Smile,
      subtitle: w("pw_j_am_kids"),
    };
  }
  if (lower.includes("park") || lower.includes("car") || lower.includes("garage")) {
    return {
      Icon: Car,
      subtitle: w("pw_j_am_parking"),
    };
  }
  if (lower.includes("cctv") || lower.includes("security") || lower.includes("guard") || lower.includes("gate")) {
    return {
      Icon: ShieldCheck,
      subtitle: w("pw_j_am_security"),
    };
  }
  if (lower.includes("pool") || lower.includes("swim") || lower.includes("aqua")) {
    return {
      Icon: Waves,
      subtitle: w("pw_j_am_pool"),
    };
  }
  if (lower.includes("gym") || lower.includes("fitness") || lower.includes("yoga")) {
    return {
      Icon: Dumbbell,
      subtitle: w("pw_j_am_gym"),
    };
  }
  if (lower.includes("garden") || lower.includes("green") || lower.includes("landscape") || lower.includes("jog")) {
    return {
      Icon: Trees,
      subtitle: w("pw_j_am_garden"),
    };
  }
  if (lower.includes("power") || lower.includes("backup") || lower.includes("solar")) {
    return {
      Icon: Zap,
      subtitle: w("pw_j_am_power"),
    };
  }
  if (lower.includes("water") || lower.includes("rain") || lower.includes("harvest")) {
    return {
      Icon: Droplets,
      subtitle: w("pw_j_am_water"),
    };
  }
  if (lower.includes("lift") || lower.includes("elevator")) {
    return {
      Icon: ArrowUpDown,
      subtitle: w("pw_j_am_lift"),
    };
  }
  if (lower.includes("sport") || lower.includes("court") || lower.includes("tennis") || lower.includes("badminton")) {
    return {
      Icon: Trophy,
      subtitle: w("pw_j_am_sports"),
    };
  }
  return {
    Icon: Sparkles,
    subtitle: w("pw_j_am_other"),
  };
}

interface PublicProjectDetailPageProps {
  params: Promise<{
    slug: string;
  }>;
  searchParams?: Promise<{
    agency?: string;
    adminId?: string;
    /** dashboard preview of a project page design */
    previewProjectTemplate?: string;
  }>;
}

export async function generateMetadata({
  params,
  searchParams,
}: PublicProjectDetailPageProps): Promise<Metadata> {
  const resolvedParams = await params;
  const resolvedSearchParams = searchParams ? await searchParams : {};
  const tenant = await resolvePortalTenant(resolvedSearchParams);

  if (tenant.isCustomDomain && !tenant.agencyBranding) {
    return { title: "Project Not Found" };
  }

  const project = await getPublicProjectBySlug(
    resolvedParams.slug,
    tenant.isCustomDomain ? tenant.agencyBranding?.adminId : undefined,
  );
  if (!project) {
    return { title: "Project Not Found" };
  }

  let effectiveBranding = tenant.agencyBranding;
  if (!effectiveBranding) {
    const fallbackKey = project.agency?.agencySlug || project.agency?.adminId;
    if (fallbackKey) {
      effectiveBranding = await resolveAdminByHostOrSlug(fallbackKey);
    }
  }

  const projectImages = [
    ...(project.media?.coverImage ? [project.media.coverImage] : []),
    ...(Array.isArray(project.media?.images) ? project.media.images : []),
  ].filter(Boolean);

  // hidden on the website when unticked in the project form
  const byline = project.developerName ? `${project.name} by ${project.developerName}` : project.name;

  return buildPortalMetadata({
    pageType: "project-detail",
    agencyBranding: effectiveBranding,
    origin: tenant.origin,
    pathname: `/portal-projects/${project.slug}`,
    isCustomDomain: tenant.isCustomDomain,
    overrides: {
      title:
        project.metaTitle ||
        [byline, project.location.city].filter(Boolean).join(" | "),
      description:
        project.metaDescription ||
        plainText(project.description).slice(0, 300) ||
        `${byline}: ${project.category ? `${project.category} project` : "project"}${project.location.city ? ` in ${project.location.city}` : ""}. See prices, plans, amenities and location.`,
      keywords: project.content.tags,
      images: projectImages,
    },
  });
}

export default async function PublicProjectDetailPage({
  params,
  searchParams,
}: PublicProjectDetailPageProps) {
  const resolvedParams = await params;
  const resolvedSearchParams = searchParams ? await searchParams : {};

  const headerList = await headers();
  const rawHost = (
    headerList.get("x-forwarded-host") ||
    headerList.get("host") ||
    ""
  )
    .split(",")[0]
    .trim();
  const normalizedHost = normalizeHostname(rawHost);
  const isCustomDomain = Boolean(normalizedHost && !isPlatformHost(normalizedHost));

  let tenantFromHost: Awaited<ReturnType<typeof resolveAdminByHostOrSlug>> = null;
  if (isCustomDomain) {
    tenantFromHost = await resolveAdminByHostOrSlug(normalizedHost);
    if (!tenantFromHost) {
      notFound();
    }
  }

  const project = await getPublicProjectBySlug(
    resolvedParams.slug,
    tenantFromHost?.adminId,
  );

  if (!project) {
    notFound();
  }

  const agencySlug = isCustomDomain
    ? tenantFromHost?.agencySlug || ""
    : resolvedSearchParams.agency || project.agency?.agencySlug || "";
  const targetAdminId = isCustomDomain
    ? tenantFromHost?.adminId
    : resolvedSearchParams.adminId || project.agency?.adminId;

  const agencyBranding = isCustomDomain
    ? tenantFromHost
    : agencySlug
    ? await resolveAdminByHostOrSlug(agencySlug)
    : targetAdminId
      ? await resolveAdminByHostOrSlug(targetAdminId)
      : null;

  const topLocations = await getTopLocationsForTenant(
    agencyBranding?.adminId || targetAdminId,
  );

  const officePhone =
    agencyBranding?.settings?.contact?.phone ||
    project.agency?.phone ||
    agencyBranding?.settings?.contact?.alternatePhone ||
    null;

  const backToProjectsHref = isCustomDomain
    ? "/portal-projects"
    : agencySlug
      ? `/portal-projects?agency=${agencySlug}`
      : targetAdminId
        ? `/portal-projects?adminId=${targetAdminId}`
        : "/portal-projects";

  const w = getSiteText(agencyBranding?.settings, {
    company:
      agencyBranding?.settings?.branding?.companyName?.trim() ||
      agencyBranding?.agencyName ||
      "",
  });
  const priceDisplay =
    project.pricingMode === "per_sqft" && project.pricePerUnitArea
      ? `₹${project.pricePerUnitArea.toLocaleString("en-IN")} / sq.ft`
      : project.price
        ? formatPrice(project.price)
        : w("pw_j_price_na");
  const areaMeta = getPropertyAreaMeta(project.projectType, project.pricingMode);

  const mainCover = project.media?.coverImage || project.media?.images?.[0];

  const proto =
    (headerList.get("x-forwarded-proto") || "").split(",")[0].trim() ||
    (normalizedHost === "localhost" || normalizedHost === "127.0.0.1"
      ? "http"
      : "https");
  const pageUrl = rawHost
    ? `${proto}://${rawHost}/portal-projects/${project.slug}`
    : undefined;
  const jsonLd = buildRealEstateListingJsonLd({
    kind: "project",
    item: project,
    agencyBranding,
    url: pageUrl,
  });

  const projectTemplate = resolveProjectTemplate({
    preview: resolvedSearchParams.previewProjectTemplate,
    projectChoice: project.websiteTemplate,
    siteDefault: agencyBranding?.settings?.projectTemplate,
    hasDetails: hasPageDetails(project.content),
  });

  const shownAgencySlug = agencyBranding?.agencySlug || agencySlug || undefined;
  const shownAdminId = agencyBranding?.adminId || targetAdminId;
  const agencyName = agencyBranding?.agencyName || project.agency?.agencyName;
  const enquiryContext = {
    adminId: shownAdminId,
    companyName: agencyBranding?.settings?.branding?.companyName?.trim() || agencyName,
    whatsappNumber: agencyBranding?.settings?.contact?.whatsappNumber || officePhone,
    privacyHref: agencyBranding?.settings?.legalLinks?.privacy
      ? appendTenantQuery(
          AGENCY_LEGAL_META.privacy.path,
          isCustomDomain ? {} : { agency: shownAgencySlug, adminId: shownAgencySlug ? undefined : shownAdminId },
        )
      : undefined,
  };
  // everything ticked "Show on website" is shown, whichever design is chosen
  const moreDetails = projectTemplate !== "complete" && (
    <ProjectMoreDetails design={projectTemplate} project={project} context={enquiryContext} />
  );

  if (projectTemplate === "pdf") {
    return (
      <SiteShell settings={agencyBranding?.settings}>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
        />
        <PublicHeader
          agencyName={agencyBranding?.agencyName || project.agency?.agencyName}
          agencySlug={agencyBranding?.agencySlug || agencySlug || undefined}
          adminId={agencyBranding?.adminId || targetAdminId}
          settings={agencyBranding?.settings}
          isCustomDomain={isCustomDomain}
        />
        <main className="flex-1 pt-2">
          <PdfBrochureTemplate
            project={project}
            adminId={agencyBranding?.adminId || targetAdminId}
            agencyName={agencyBranding?.agencyName || project.agency?.agencyName}
            officePhone={officePhone}
            whatsappNumber={agencyBranding?.settings?.contact?.whatsappNumber}
            backHref={backToProjectsHref}
            youtubeChannelUrl={agencyBranding?.settings?.socialLinks?.youtube}
            moreDetails={moreDetails}
          />
        </main>
        <PublicFooter
          agencyName={agencyBranding?.agencyName || project.agency?.agencyName}
          agencySlug={agencyBranding?.agencySlug || agencySlug || undefined}
          adminId={agencyBranding?.adminId || targetAdminId}
          topLocations={topLocations}
          settings={agencyBranding?.settings}
          isCustomDomain={isCustomDomain}
        />
      </SiteShell>
    );
  }

  if (projectTemplate === "complete") {
    return (
      <SiteShell settings={agencyBranding?.settings}>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
        />
        <PublicHeader
          agencyName={agencyName}
          agencySlug={shownAgencySlug}
          adminId={shownAdminId}
          settings={agencyBranding?.settings}
          isCustomDomain={isCustomDomain}
        />
        <main className="flex-1">
          <ProjectCompleteTemplate
            project={project}
            related={await getRelatedPublicProjects(project)}
            context={enquiryContext}
            officePhone={officePhone}
            backHref={backToProjectsHref}
            agencySlug={shownAgencySlug}
            isCustomDomain={isCustomDomain}
            youtubeChannelUrl={agencyBranding?.settings?.socialLinks?.youtube}
          />
        </main>
        <PublicFooter
          agencyName={agencyName}
          agencySlug={shownAgencySlug}
          adminId={shownAdminId}
          topLocations={topLocations}
          settings={agencyBranding?.settings}
          isCustomDomain={isCustomDomain}
        />
      </SiteShell>
    );
  }

  if (projectTemplate !== "classic") {
    return (
      <SiteShell settings={agencyBranding?.settings}>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
        />
        <PublicHeader
          agencyName={agencyBranding?.agencyName || project.agency?.agencyName}
          agencySlug={agencyBranding?.agencySlug || agencySlug || undefined}
          adminId={agencyBranding?.adminId || targetAdminId}
          settings={agencyBranding?.settings}
          isCustomDomain={isCustomDomain}
        />
        <main className="flex-1 pt-4">
          <ProjectLandingTemplate
            variant={projectTemplate}
            project={project}
            adminId={agencyBranding?.adminId || targetAdminId}
            agencyName={agencyBranding?.agencyName || project.agency?.agencyName}
            officePhone={officePhone}
            whatsappNumber={agencyBranding?.settings?.contact?.whatsappNumber}
            backHref={backToProjectsHref}
            youtubeChannelUrl={agencyBranding?.settings?.socialLinks?.youtube}
            moreDetails={moreDetails}
          />
        </main>
        <PublicFooter
          agencyName={agencyBranding?.agencyName || project.agency?.agencyName}
          agencySlug={agencyBranding?.agencySlug || agencySlug || undefined}
          adminId={agencyBranding?.adminId || targetAdminId}
          topLocations={topLocations}
          settings={agencyBranding?.settings}
          isCustomDomain={isCustomDomain}
        />
      </SiteShell>
    );
  }

  return (
    <SiteShell settings={agencyBranding?.settings}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      <PublicHeader
        agencyName={agencyBranding?.agencyName || project.agency?.agencyName}
        agencySlug={agencyBranding?.agencySlug || agencySlug || undefined}
        adminId={agencyBranding?.adminId || targetAdminId}
        settings={agencyBranding?.settings}
        isCustomDomain={isCustomDomain}
      />

      <main className="flex-1">
        {/* 1. Full-Bleed Luxury Hero Banner */}
        <div className="px-3 sm:px-5 pt-4 sm:pt-6">
        <section className="relative mx-auto max-w-[1400px] min-h-[72vh] flex items-center justify-center overflow-hidden rounded-[28px] sm:rounded-[40px] bg-deep-green text-white">
          {mainCover && (
            <img
              src={mainCover}
              alt={project.name}
              className="absolute inset-0 w-full h-full object-cover scale-105"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-black/35 to-black/75" />
          {!mainCover && (
            <div className="absolute right-6 bottom-6 hidden lg:block opacity-90">
              <Tower3D scale={0.9} />
            </div>
          )}

          {/* Top-left subtle back breadcrumb */}
          <div className="absolute top-5 left-4 sm:left-8 z-20 flex items-center gap-2">
            <Link
              href={backToProjectsHref}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-white/15 text-white hover:bg-white hover:text-slate-900 border border-white/25 backdrop-blur-md transition"
            >
              <ArrowLeft className="size-3.5" />
              <span>{w("pw_j_back")}</span>
            </Link>
          </div>

          {/* Centered Hero Content */}
          <div className="relative z-10 w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-20 pb-10 sm:py-20 text-center">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/10 backdrop-blur-sm border border-white/20 text-[11px] font-bold uppercase tracking-[0.16em] text-brass mb-5">
              <Sparkles className="size-3.5" />
              <span>
                {project.developerName
                  ? w("pw_j_by", { type: project.projectType, developer: project.developerName })
                  : project.projectType || project.name}
              </span>
            </div>

            <h1 className="text-[34px] sm:text-6xl lg:text-7xl font-semibold text-white tracking-tight leading-[1.05] break-words">
              {project.name}
            </h1>

            <p className="mt-4 inline-flex items-center justify-center gap-1.5 text-sm sm:text-base text-paper/85">
              <MapPin className="size-4 text-brass shrink-0" />
              <span>
                {[project.location.city, project.constructionStatus?.replace(/_/g, " ")].filter(Boolean).join(" · ")}
              </span>
            </p>

            {/* Glassmorphism Highlight Pills */}
            <div className="mt-6 sm:mt-8 grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap sm:items-center sm:justify-center sm:gap-4">
              <div className="col-span-2 min-w-0 px-4 sm:px-6 py-3 sm:py-3.5 rounded-xl bg-white/10 backdrop-blur-md border border-white/20 sm:min-w-[170px]">
                <span className="text-[10px] uppercase tracking-widest text-paper/70 block font-semibold">
                  {w("pw_j_price")}
                </span>
                <span className="font-serif text-xl sm:text-3xl font-bold break-words text-brass mt-0.5 block">
                  {priceDisplay}
                </span>
              </div>

              {project.carpetArea ? (
                <div className="min-w-0 px-4 sm:px-6 py-3 sm:py-3.5 rounded-xl bg-white/10 backdrop-blur-md border border-white/20 sm:min-w-[170px]">
                  <span className="text-[10px] uppercase tracking-widest text-paper/70 block font-semibold">
                    {areaMeta.shortLabel}
                  </span>
                  <span className="font-serif text-xl sm:text-3xl font-bold break-words text-paper mt-0.5 block">
                    {w("pw_j_sqft", { n: project.carpetArea.toLocaleString() })}
                  </span>
                  {project.areaDescription && (
                    <span className="text-xs text-paper/80 mt-1 block">
                      {project.areaDescription}
                    </span>
                  )}
                </div>
              ) : project.areaDescription ? (
                <div className="min-w-0 px-4 sm:px-6 py-3 sm:py-3.5 rounded-xl bg-white/10 backdrop-blur-md border border-white/20 sm:min-w-[170px]">
                  <span className="text-[10px] uppercase tracking-widest text-paper/70 block font-semibold">
                    {w("pw_j_area_desc")}
                  </span>
                  <span className="text-sm font-semibold text-paper mt-1 block">
                    {project.areaDescription}
                  </span>
                </div>
              ) : (
                <div className="min-w-0 px-4 sm:px-6 py-3 sm:py-3.5 rounded-xl bg-white/10 backdrop-blur-md border border-white/20 sm:min-w-[170px]">
                  <span className="text-[10px] uppercase tracking-widest text-paper/70 block font-semibold">
                    {w("pw_j_dev_type")}
                  </span>
                  <span className="font-serif text-xl sm:text-3xl font-bold break-words text-paper mt-0.5 block">
                    {project.projectType || "—"}
                  </span>
                </div>
              )}

              <div className="min-w-0 px-4 sm:px-6 py-3 sm:py-3.5 rounded-xl bg-white/10 backdrop-blur-md border border-white/20 sm:min-w-[170px]">
                <span className="text-[10px] uppercase tracking-widest text-paper/70 block font-semibold">
                  {w("pw_j_inventory")}
                </span>
                <span className="font-serif text-xl sm:text-3xl font-bold break-words text-paper mt-0.5 block">
                  {project.totalUnits ? w("pw_j_units", { n: project.totalUnits }) : w("pw_j_curated")}
                </span>
              </div>
            </div>

            {/* Primary Hero CTAs */}
            <div className="mt-7 sm:mt-9 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center justify-center gap-2.5 sm:gap-3.5">
              <a
                href="#contact"
                className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-white text-slate-900 hover:bg-brass hover:text-white text-sm font-semibold shadow-lg transition"
              >
                <CalendarCheck className="size-4" />
                <span>{w("pw_j_visit_btn")}</span>
              </a>
              {project.media?.brochureUrl && (
                <a
                  href={project.media.brochureUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-white/15 hover:bg-white/25 text-white border border-white/30 backdrop-blur-sm text-sm font-semibold transition"
                >
                  <Download className="size-4" />
                  <span>{w("pw_j_brochure")}</span>
                </a>
              )}
            </div>
          </div>
        </section>
        </div>

        {/* Quick Section Anchor Bar */}
        <div className="sticky top-[84px] z-30 px-3 mt-5 flex justify-center">
          <div className="flex max-w-full items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden rounded-full bg-white/85 backdrop-blur-xl border border-slate-200 p-1.5 shadow-[0_10px_30px_-15px_rgba(15,23,42,0.3)] text-[13px] font-semibold text-slate-600 [&>a]:rounded-full [&>a]:px-4 [&>a]:py-2 [&>a:hover]:bg-slate-100">
            <a href="#overview" className="hover:text-ink-green whitespace-nowrap transition">
              {w("pw_j_nav_overview")}
            </a>
            {project.amenities && project.amenities.length > 0 && (
              <a href="#amenities" className="hover:text-ink-green whitespace-nowrap transition">
                {w("pw_j_nav_amenities")}
              </a>
            )}
            <a href="#gallery" className="hover:text-ink-green whitespace-nowrap transition">
              {w("pw_j_nav_gallery")}
            </a>
            <a href="#contact" className="!bg-slate-900 text-white whitespace-nowrap transition hover:!bg-ink-green">
              {w("pw_j_nav_visit")}
            </a>
          </div>
        </div>

        {/* 2. About The Project & Key Highlights */}
        <section id="overview" className="py-10 sm:py-18 px-4 sm:px-6 lg:px-8">
          <div className="max-w-7xl mx-auto space-y-10">
            <div className="text-center max-w-3xl mx-auto">
              <span className="text-xs font-bold uppercase tracking-[0.18em] text-brass block">
                {w("pw_j_about_label")}
              </span>
              <h2 className="font-serif text-3xl sm:text-4xl font-bold text-ink-green mt-2">
                {w("pw_j_about_title")}
              </h2>
              {project.description && (
                <RichText text={project.description} className="mt-4 text-sm sm:text-base text-body-muted leading-relaxed" />
              )}
              {project.areaDescription && (
                <div className="mt-6 bg-card-white border border-line rounded-xl p-5 text-left shadow-xs">
                  <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-brass block">
                    {w("pw_j_area_desc")}
                  </span>
                  <p className="mt-1.5 text-sm sm:text-base font-medium text-ink leading-relaxed whitespace-pre-wrap break-words">
                    {project.areaDescription}
                  </p>
                </div>
              )}
            </div>

            {/* 3 Key Metric Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6">
              <Tilt3D className="rounded-[24px]"><div className="group h-full bg-white border border-slate-200/70 rounded-[24px] p-6 text-center hover:shadow-[0_24px_50px_-24px_rgba(15,23,42,0.35)] transition-all">
                <div className="size-11 rounded-full bg-slate-900 text-white flex items-center justify-center mx-auto mb-3 shadow-xs group-hover:bg-ink-green transition-colors">
                  <Building className="size-5" strokeWidth={1.8} />
                </div>
                <span className="text-[11px] font-bold uppercase tracking-widest text-muted-ink block">
                  {w("pw_j_developer")}
                </span>
                <div className="font-serif text-lg sm:text-xl font-bold text-ink-green mt-1.5 truncate">
                  {project.developerName || "—"}
                </div>
              </div></Tilt3D>
              <Tilt3D className="rounded-[24px]"><div className="group h-full bg-white border border-slate-200/70 rounded-[24px] p-6 text-center hover:shadow-[0_24px_50px_-24px_rgba(15,23,42,0.35)] transition-all">
                <div className="size-11 rounded-full bg-slate-900 text-white flex items-center justify-center mx-auto mb-3 shadow-xs group-hover:bg-ink-green transition-colors">
                  <Layers className="size-5" strokeWidth={1.8} />
                </div>
                <span className="text-[11px] font-bold uppercase tracking-widest text-muted-ink block">
                  {w("pw_j_total")}
                </span>
                <div className="font-serif text-lg sm:text-xl font-bold text-ink-green mt-1.5">
                  {project.totalUnits
                    ? w("pw_j_units", { n: project.totalUnits })
                    : w("pw_j_master_layout")}
                </div>
              </div></Tilt3D>
              <Tilt3D className="rounded-[24px]"><div className="group h-full bg-white border border-slate-200/70 rounded-[24px] p-6 text-center hover:shadow-[0_24px_50px_-24px_rgba(15,23,42,0.35)] transition-all">
                <div className="size-11 rounded-full bg-slate-900 text-white flex items-center justify-center mx-auto mb-3 shadow-xs group-hover:bg-ink-green transition-colors">
                  <ShieldCheck className="size-5" strokeWidth={1.8} />
                </div>
                <span className="text-[11px] font-bold uppercase tracking-widest text-muted-ink block">
                  {w("pw_j_rera")}
                </span>
                <div className="font-serif text-lg sm:text-xl font-bold text-ink-green mt-1.5 truncate">
                  {project.reraNumber || w("pw_j_rera_na")}
                </div>
              </div></Tilt3D>
            </div>
          </div>
        </section>

        {/* 4. Lifestyle Amenities */}
        {project.amenities && project.amenities.length > 0 && (
          <section id="amenities" className="py-10 sm:py-16 px-4 sm:px-6 lg:px-8">
            <div className="max-w-7xl mx-auto space-y-8">
              <div className="text-center max-w-2xl mx-auto">
                <span className="text-xs font-bold uppercase tracking-[0.18em] text-brass block">
                  {w("pw_j_amen_label")}
                </span>
                <h2 className="font-serif text-3xl sm:text-4xl font-bold text-ink-green mt-2">
                  {w("pw_j_amen_title")}
                </h2>
              </div>

              <div
                className={`grid grid-cols-1 sm:grid-cols-2 gap-5 ${
                  project.amenities.length <= 3 ||
                  project.amenities.length === 5 ||
                  project.amenities.length === 6
                    ? "lg:grid-cols-3"
                    : "lg:grid-cols-4"
                }`}
              >
                {project.amenities.map((amenity, idx) => {
                  const { Icon, subtitle } = getAmenityMeta(amenity, w);
                  return (
                    <Tilt3D key={idx} className="rounded-[24px]">
                    <div
                      className="group h-full bg-white border border-slate-200/70 rounded-[24px] p-6 hover:shadow-[0_24px_50px_-24px_rgba(15,23,42,0.35)] transition-all flex flex-col items-start gap-4"
                    >
                      <div className="size-12 rounded-full bg-slate-900 text-white flex items-center justify-center shrink-0 shadow-xs group-hover:bg-ink-green transition-colors">
                        <Icon className="size-5" strokeWidth={1.8} />
                      </div>
                      <div className="space-y-1">
                        <h3 className="font-serif text-lg font-bold text-ink-green leading-snug">
                          {amenity}
                        </h3>
                        <p className="text-xs text-muted-ink leading-relaxed">
                          {subtitle}
                        </p>
                      </div>
                    </div>
                    </Tilt3D>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {/* 5. Visual Experience — Explore Project (2-Column Feature Cards) & Master Plan */}
        <section
          id="gallery"
          className="py-10 sm:py-16 px-4 sm:px-6 lg:px-8 mx-3 sm:mx-5 my-6 rounded-[36px] bg-white border border-slate-200/70"
        >
          <div className="max-w-7xl mx-auto space-y-12">
            {(() => {
              const featureList = (project.media?.featureImages || [])
                .filter((f) => f.imageUrl || f.title)
                .slice(0, 6);

              if (featureList.length > 0) {
                return (
                  <div className="space-y-8">
                    <div className="text-center max-w-2xl mx-auto">
                      <span className="text-xs font-bold uppercase tracking-[0.18em] text-brass block">
                        {w("pw_j_visual_label")}
                      </span>
                      <h2 className="font-serif text-3xl sm:text-4xl font-bold text-ink-green mt-2">
                        {w("pw_j_visual_title", { name: project.name })}
                      </h2>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8">
                      {featureList.map((feat, idx) => (
                        <div
                          key={idx}
                          className="group bg-paper border border-line rounded-2xl overflow-hidden shadow-xs hover:shadow-lg hover:border-brass/70 transition-all"
                        >
                          <div className="relative h-64 sm:h-72 bg-ink-green/5 overflow-hidden">
                            {feat.imageUrl ? (
                              <img
                                src={feat.imageUrl}
                                alt={feat.title || `Feature ${idx + 1}`}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center bg-ink-green/10 text-ink-green">
                                <Sparkles className="size-10 text-brass" />
                              </div>
                            )}
                          </div>
                          <div className="px-6 py-4 border-t border-line bg-card-white flex items-center justify-between gap-3">
                            <h3 className="font-serif text-lg sm:text-xl font-bold text-ink-green truncate">
                              {feat.title || w("pw_j_feature", { n: idx + 1 })}
                            </h3>
                            <span className="text-[11px] font-mono font-bold text-brass shrink-0">
                              {String(idx + 1).padStart(2, "0")}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              }

              return null;
            })()}

            <div className="space-y-6">
              <div className="text-center max-w-2xl mx-auto">
                <span className="text-xs font-bold uppercase tracking-[0.18em] text-brass block">
                  {w("pw_j_plan_label")}
                </span>
                <h2 className="font-serif text-xl sm:text-3xl font-bold break-words text-ink-green mt-2">
                  {w("pw_j_plan_title")}
                </h2>
              </div>
              <ProjectMasterPlanViewer
                projectName={project.name}
                masterPlanUrl={project.media?.masterPlanUrl || mainCover}
                reraNumber={project.reraNumber}
              />
            </div>
          </div>
        </section>

        {/* 6. Audio Visuals / Walkthroughs */}
        {(() => {
          const socialUrls = normalizeSocialMediaUrls(
            project.media?.socialMediaUrls,
            project.media?.socialMediaUrl,
          );
          if (socialUrls.length === 0) return null;
          return (
            <section id="walkthrough" className="py-10 sm:py-16 px-4 sm:px-6 lg:px-8">
              <div className="max-w-7xl mx-auto">
                <SocialMediaShowcase
                  compactSingle={socialUrls.length === 1}
                  heading={w("pw_j_videos")}
                  items={socialUrls.map((url, idx) => ({
                    id: `${project.id}-social-${idx}`,
                    title: project.name,
                    subtitle: [project.location?.city, project.developerName].filter(Boolean).join(" • "),
                    socialMediaUrl: url,
                    fallbackImageUrl:
                      project.media.coverImage || project.media.images?.[0],
                  }))}
                  channelUrl={agencyBranding?.settings?.socialLinks?.youtube}
                />
              </div>
            </section>
          );
        })()}

        {/* 7. Trust & Authority Band */}
        <section className="px-3 sm:px-5">
          <div
            className="relative mx-auto max-w-[1400px] overflow-hidden rounded-[36px] px-6 py-10 sm:py-14 text-white text-center space-y-4"
            style={{
              background:
                "radial-gradient(ellipse at 85% 20%, color-mix(in srgb, var(--brass) 40%, transparent), transparent 55%), linear-gradient(135deg, var(--deep-green), var(--ink-green))",
            }}
          >
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/20 text-[11px] font-bold uppercase tracking-widest text-brass">
              <Award className="size-3.5" />
              {w("pw_j_trust_label")}
            </div>
            <h2 className="font-serif text-2xl sm:text-4xl font-bold">
              {w("pw_j_trust_title", { developer: project.developerName || project.name })}
            </h2>
            <p className="text-sm text-paper/80 max-w-2xl mx-auto">
              {w("pw_j_trust_text", {
                company: agencyBranding?.agencyName || project.agency?.agencyName || "our advisory team",
              })}
            </p>
            {project.reraNumber && (
              <div className="pt-2">
                <span className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-black/25 border border-brass/50 text-xs font-mono text-brass">
                  <ShieldCheck className="size-4" />
                  {w("pw_j_rera_no", { rera: project.reraNumber })}
                </span>
              </div>
            )}
          </div>
        </section>

        {moreDetails}

        {/* 8. Get In Touch / Book a Free Site Visit */}
        <section id="contact" className="py-10 sm:py-18 px-4 sm:px-6 lg:px-8">
          <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 space-y-6">
              <div>
                <span className="text-xs font-bold uppercase tracking-[0.18em] text-brass block">
                  {w("pw_j_contact_label")}
                </span>
                <h2 className="font-serif text-3xl sm:text-4xl font-bold text-ink-green mt-2">
                  {w("pw_j_contact_title")}
                </h2>
                {w("pw_j_contact_text") && (
                  <p className="mt-3 text-sm text-muted-ink leading-relaxed">{w("pw_j_contact_text")}</p>
                )}
              </div>

              <div className="space-y-3">
                {officePhone && (
                  <a
                    href={`tel:${officePhone}`}
                    className="flex items-center gap-4 p-4 rounded-2xl bg-card-white border border-line hover:border-brass transition"
                  >
                    <div className="size-11 rounded-xl bg-ink-green text-paper flex items-center justify-center shrink-0">
                      <Phone className="size-5 text-brass" />
                    </div>
                    <div>
                      <div className="text-[11px] font-bold uppercase tracking-wider text-muted-ink">
                        {w("pw_j_call")}
                      </div>
                      <div className="text-base font-bold text-ink-green">
                        {officePhone}
                      </div>
                    </div>
                  </a>
                )}

                {agencyBranding?.settings?.contact?.whatsappNumber && (
                  <a
                    href={`https://wa.me/${String(agencyBranding.settings.contact.whatsappNumber).replace(/[^0-9]/g, "")}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-4 p-4 rounded-2xl bg-card-white border border-line hover:border-brass transition"
                  >
                    <div className="size-11 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                      <MessageCircle className="size-5" />
                    </div>
                    <div>
                      <div className="text-[11px] font-bold uppercase tracking-wider text-muted-ink">
                        {w("pw_j_wa")}
                      </div>
                      <div className="text-base font-bold text-ink-green">
                        {w("pw_j_wa_sub")}
                      </div>
                    </div>
                  </a>
                )}

                <div className="flex items-center gap-4 p-4 rounded-2xl bg-card-white border border-line">
                  <div className="size-11 rounded-xl bg-paper border border-line text-ink-green flex items-center justify-center shrink-0">
                    <Building className="size-5 text-brass" />
                  </div>
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-muted-ink">
                      {w("pw_j_ref")}
                    </div>
                    <div className="text-sm font-bold text-ink">
                      {project.name} ({project.projectId || "PRJ"})
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7">
              <ProjectDetailInquiryForm
                projectId={project.id}
                projectName={project.name}
                projectCode={project.projectId}
                adminId={
                  resolvedSearchParams.adminId || project.agency?.adminId
                }
                brochureUrl={project.media?.brochureUrl}
              />
            </div>
          </div>
        </section>
      </main>

      <PublicFooter
        agencyName={agencyBranding?.agencyName || project.agency?.agencyName}
        agencySlug={agencyBranding?.agencySlug || agencySlug || undefined}
        adminId={agencyBranding?.adminId || targetAdminId}
        topLocations={topLocations}
        settings={agencyBranding?.settings}
        isCustomDomain={isCustomDomain}
      />
    </SiteShell>
  );
}
