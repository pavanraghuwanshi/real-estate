import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import Link from "next/link";
import { getPublicPropertyBySlug, resolveAdminByHostOrSlug } from "@/services/publicPortalService";
import { isPlatformHost, normalizeHostname } from "@/lib/domains/normalize";
import {
  buildPortalMetadata,
  buildRealEstateListingJsonLd,
  resolvePortalTenant,
  serializeJsonLd,
} from "@/lib/seo/portalMetadata";
import { PropertyDetailInquiryForm } from "@/components/property/PropertyDetailInquiryForm";
import { InteractiveFloorMapViewer } from "@/components/property/InteractiveFloorMapViewer";
import { PropertyOverviewSpecs } from "@/components/property/PropertyOverviewSpecs";
import { SocialMediaShowcase } from "@/components/portal/SocialMediaShowcase";
import { GalleryImageSlider } from "@/components/portal/GalleryImageSlider";
import { ShareLinkButton } from "@/components/common/ShareLinkButton";
import { normalizeSocialMediaUrls } from "@/lib/socialMediaUtils";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { PublicFooter } from "@/components/layout/PublicFooter";
import {
  formatPropertyListingPrice,
  formatFloorOrdinal,
} from "@/lib/portalUtils";
import { shouldHideResidentialSpecsSection } from "@/lib/propertyFormHelpers";
import {
  MapPin,
  ShieldCheck,
  Check,
  ArrowLeft,
  Building,
  Phone,
  MessageCircle,
} from "lucide-react";
import { Reveal, SiteShell } from "@/components/portal/site-ui";
import { getSiteText } from "@/lib/siteText";

interface PublicPropertyDetailPageProps {
  params: Promise<{
    slug: string;
  }>;
  searchParams?: Promise<{
    agency?: string;
    adminId?: string;
  }>;
}

export async function generateMetadata({
  params,
  searchParams,
}: PublicPropertyDetailPageProps): Promise<Metadata> {
  const resolvedParams = await params;
  const resolvedSearchParams = searchParams ? await searchParams : {};
  const tenant = await resolvePortalTenant(resolvedSearchParams);

  if (tenant.isCustomDomain && !tenant.agencyBranding) {
    return { title: "Property Not Found" };
  }

  const property = await getPublicPropertyBySlug(
    resolvedParams.slug,
    tenant.isCustomDomain ? tenant.agencyBranding?.adminId : undefined,
  );
  if (!property) {
    return { title: "Property Not Found" };
  }

  let effectiveBranding = tenant.agencyBranding;
  if (!effectiveBranding) {
    const fallbackKey = property.agency?.agencySlug || property.agency?.adminId;
    if (fallbackKey) {
      effectiveBranding = await resolveAdminByHostOrSlug(fallbackKey);
    }
  }

  const propertyImages = [
    ...(property.media?.featuredImage ? [property.media.featuredImage] : []),
    ...(Array.isArray(property.media?.images) ? property.media.images : []),
  ].filter(Boolean);

  return buildPortalMetadata({
    pageType: "property-detail",
    agencyBranding: effectiveBranding,
    origin: tenant.origin,
    pathname: `/portal-properties/${property.slug}`,
    isCustomDomain: tenant.isCustomDomain,
    overrides: {
      title: `${property.title} | ${property.location.city}`,
      description: `${property.propertyType} for ${property.transactionType} in ${property.location.city}. Verified listing dossier.`,
      images: propertyImages,
    },
  });
}

export default async function PublicPropertyDetailPage({
  params,
  searchParams,
}: PublicPropertyDetailPageProps) {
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

  const property = await getPublicPropertyBySlug(
    resolvedParams.slug,
    tenantFromHost?.adminId,
  );

  if (!property) {
    notFound();
  }

  const agencySlug = isCustomDomain
    ? tenantFromHost?.agencySlug || ""
    : resolvedSearchParams.agency || property.agency?.agencySlug || "";
  const targetAdminId = isCustomDomain
    ? tenantFromHost?.adminId
    : resolvedSearchParams.adminId || property.agency?.adminId;

  // Fetch agency branding and custom theme settings
  const agencyBranding = isCustomDomain
    ? tenantFromHost
    : agencySlug
    ? await resolveAdminByHostOrSlug(agencySlug)
    : targetAdminId
    ? await resolveAdminByHostOrSlug(targetAdminId)
    : null;

  const backToListingsHref = isCustomDomain
    ? "/"
    : agencySlug
    ? `/portal-properties?agency=${agencySlug}`
    : targetAdminId
    ? `/portal-properties?adminId=${targetAdminId}`
    : "/portal-properties";

  const displayPrice = formatPropertyListingPrice({
    transactionType: property.transactionType,
    pricing: property.pricing,
    areaUnit: property.areaDetails?.areaUnit,
  });

  const mainImage =
    property.media.featuredImage ||
    property.media.images?.[0];

  const galleryImages = [
    ...(property.media.featuredImage ? [property.media.featuredImage] : []),
    ...(Array.isArray(property.media.images) ? property.media.images : []),
  ];
  const uniqueImages = Array.from(new Set(galleryImages));

  // Resolved floor plans with corrected ordinal labels and no debug filters
  const resolvedFloorPlans = (
    property.media.floorPlanMaps && property.media.floorPlanMaps.length > 0
      ? property.media.floorPlanMaps
      : property.media.floorPlans && property.media.floorPlans.length > 0
      ? property.media.floorPlans.map((fpUrl, i) => ({
          floorName: formatFloorOrdinal(i),
          floorNumber: i,
          planImageUrl: fpUrl,
          roomTitle: property.title,
          status: "Available",
          hotspots: [],
        }))
      : [
          {
            floorName: "Unit Layout",
            floorNumber: 1,
            planImageUrl: mainImage || "",
            roomTitle: property.title,
            status: "Available",
            hotspots: [],
          },
        ]
  ).filter((fp: any) => Boolean(fp.planImageUrl));

  const hideResidentialSpecs = shouldHideResidentialSpecsSection(
    property.propertyType,
  );
  const showAmenitiesSection =
    !hideResidentialSpecs &&
    Boolean(property.amenities && property.amenities.length > 0);

  const proto =
    (headerList.get("x-forwarded-proto") || "").split(",")[0].trim() ||
    (normalizedHost === "localhost" || normalizedHost === "127.0.0.1"
      ? "http"
      : "https");
  const pageUrl = rawHost
    ? `${proto}://${rawHost}/portal-properties/${property.slug}`
    : undefined;
  const jsonLd = buildRealEstateListingJsonLd({
    kind: "property",
    item: property,
    agencyBranding,
    url: pageUrl,
  });

  const officeNumber =
    agencyBranding?.settings?.contact?.phone ||
    property.agency?.phone ||
    agencyBranding?.settings?.contact?.alternatePhone ||
    undefined;
  const whatsapp = String(
    agencyBranding?.settings?.contact?.whatsappNumber || "",
  ).replace(/[^\d]/g, "");
  const unitRate =
    property.areaDetails?.carpetArea && property.pricing.price
      ? `₹ ${Math.round(property.pricing.price / property.areaDetails.carpetArea).toLocaleString("en-IN")} / ${property.areaDetails.areaUnit || "Sq. Ft."}`
      : "";
  const pretty = (v?: string) => (v || "").replace(/_/g, " ");
  const w = getSiteText(agencyBranding?.settings, {
    company:
      agencyBranding?.settings?.branding?.companyName?.trim() ||
      agencyBranding?.agencyName ||
      "",
  });
  const sectionTitle = "text-xl sm:text-2xl font-semibold tracking-tight text-slate-900";
  const sectionCard =
    "rounded-[28px] bg-white border border-slate-200/70 p-6 sm:p-8";

  return (
    <SiteShell settings={agencyBranding?.settings}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      <PublicHeader
        agencyName={agencyBranding?.agencyName || property.agency?.agencyName}
        agencySlug={agencySlug || undefined}
        adminId={targetAdminId}
        settings={agencyBranding?.settings}
        isCustomDomain={isCustomDomain}
      />

      <main className="flex-1 px-3 sm:px-5 pt-4 sm:pt-6 pb-6">
        <div className="mx-auto max-w-[1400px] space-y-6 sm:space-y-8">
          {/* Breadcrumb row */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0 text-sm">
              <Link
                href={backToListingsHref}
                className="inline-flex items-center gap-1.5 rounded-full bg-white border border-slate-200 px-4 py-2 font-semibold text-slate-900 hover:bg-slate-900 hover:text-white transition-colors"
              >
                <ArrowLeft className="size-4" />
                {w("pw_p_back")}
              </Link>
              <span className="hidden sm:inline text-slate-400">/</span>
              <span className="hidden sm:inline truncate text-slate-500 max-w-[50vw]">{property.title}</span>
            </div>
            <div className="flex items-center gap-2">
              {property.websiteSections?.propertyIdBadge !== false && (
                <>
                  <span className="rounded-full bg-white border border-slate-200 px-3 py-1.5 text-[11px] font-semibold text-slate-600">
                    {w("pw_p_id", { id: property.propertyId })}
                  </span>
                  <span className="rounded-full bg-slate-900 px-3 py-1.5 text-[11px] font-semibold text-white">
                    {w("pw_tx_for", { type: property.transactionType })}
                  </span>
                </>
              )}
              <ShareLinkButton
                path={`/portal-properties/${property.slug}${
                  isCustomDomain
                    ? ""
                    : agencySlug
                      ? `?agency=${encodeURIComponent(agencySlug)}`
                      : targetAdminId
                        ? `?adminId=${encodeURIComponent(targetAdminId)}`
                        : ""
                }`}
                title={property.title}
                label="Share"
                iconClassName="size-3.5"
                tooltip="Share property"
                className="inline-flex items-center gap-1.5 rounded-full bg-white border border-slate-200 px-3.5 py-1.5 text-[11px] font-semibold text-slate-800 hover:bg-slate-900 hover:text-white transition-colors cursor-pointer"
              />
            </div>
          </div>

          {/* Title + price */}
          <Reveal>
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
              <div className="max-w-3xl">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className="rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em]"
                    style={{
                      background: "color-mix(in srgb, var(--brass) 12%, transparent)",
                      color: "var(--brass)",
                    }}
                  >
                    {pretty(property.propertyCategory)} · {pretty(property.propertyType)}
                  </span>
                  {w("pw_p_verified") && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-700">
                      <ShieldCheck className="size-3.5" strokeWidth={1.8} />
                      {w("pw_p_verified")}
                    </span>
                  )}
                </div>
                <h1 className="mt-4 text-[28px] sm:text-5xl lg:text-6xl font-semibold tracking-tight text-slate-900 leading-[1.1] sm:leading-[1.02] break-words">
                  {property.title}
                </h1>
                {(() => {
                  const showAddr = property.websiteSections?.address !== false;
                  const showCity = property.websiteSections?.city !== false;
                  const parts = [
                    showAddr ? property.location.address : null,
                    showAddr ? property.location.landmark : null,
                    showCity ? property.location.city : null,
                    showCity ? property.location.state : null,
                  ].filter(Boolean);
                  if (parts.length === 0) return null;
                  return (
                    <p className="mt-3 flex items-start sm:items-center gap-2 text-sm sm:text-base text-slate-500">
                      {/* icon aligned with the first line when the address wraps */}
                      <MapPin className="size-4 shrink-0 mt-0.5 sm:mt-0" strokeWidth={1.8} />
                      <span>{parts.join(", ")}</span>
                    </p>
                  );
                })()}
              </div>
              {(() => {
                const isRentTx =
                  property.transactionType === "Rent" ||
                  property.transactionType === "Lease";
                const showPriceBlock =
                  property.websiteSections?.price !== false &&
                  (isRentTx
                    ? property.websiteSections?.monthlyRent !== false
                    : property.websiteSections?.salePrice !== false);
                if (!showPriceBlock) return null;
                const showRate = property.websiteSections?.ratePerSqFt !== false;
                return (
                  <div className="lg:text-right">
                    <div className="text-xs font-medium text-slate-500">
                      {property.transactionType === "Rent" ? w("pw_p_rent_label") : w("pw_p_price_label")}
                    </div>
                    <div className="text-3xl sm:text-5xl font-semibold tracking-tight text-slate-900">
                      {displayPrice}
                    </div>
                    {((showRate && unitRate) || property.pricing.isNegotiable) && (
                      <div className="mt-1 flex flex-wrap lg:justify-end gap-2 text-xs text-slate-500">
                        {showRate && unitRate && <span>{unitRate}</span>}
                        {property.pricing.isNegotiable && (
                          <span className="rounded-full bg-amber-50 px-2 py-0.5 font-semibold text-amber-700">
                            {w("pw_p_negotiable")}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          </Reveal>

          {/* Main layout */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-start">
            <div className={`${property.websiteSections?.inquiryForm === false ? "lg:col-span-12" : "lg:col-span-8"} space-y-8 min-w-0`}>
              {property.websiteSections?.gallery !== false && (
                uniqueImages.length > 0 ? (
                  <GalleryImageSlider
                    images={uniqueImages}
                    title={property.title}
                    badgeText={property.featuredProperty ? w("pw_p_featured") : w("pw_tx_for", { type: property.transactionType })}
                  />
                ) : (
                  <div className="grid aspect-[16/10] place-items-center rounded-[32px] bg-gradient-to-br from-slate-200 to-slate-100">
                    <Building className="size-16 text-slate-400" strokeWidth={1.2} />
                  </div>
                )
              )}

              {property.websiteSections?.overview !== false && (
                <Reveal>
                  <h2 className={`${sectionTitle} mb-4`}>{w("pw_p_overview")}</h2>
                  <PropertyOverviewSpecs
                    carpetArea={
                      property.websiteSections?.carpetArea !== false
                        ? property.areaDetails?.carpetArea
                        : undefined
                    }
                    areaUnit={property.areaDetails?.areaUnit}
                    bedrooms={
                      property.websiteSections?.bedrooms !== false &&
                      property.residentialSpecs?.showBedroomsOnWebsite !== false
                        ? property.residentialSpecs?.bedrooms
                        : undefined
                    }
                    bathrooms={
                      property.websiteSections?.bathrooms !== false &&
                      property.residentialSpecs?.showBathroomsOnWebsite !== false
                        ? property.residentialSpecs?.bathrooms
                        : undefined
                    }
                    balconies={
                      property.websiteSections?.balconies !== false
                        ? property.residentialSpecs?.balconies
                        : undefined
                    }
                    furnishing={
                      property.websiteSections?.furnishing !== false &&
                      property.residentialSpecs?.showFurnishingOnWebsite !== false
                        ? property.residentialSpecs?.furnishing
                        : undefined
                    }
                    facing={
                      property.websiteSections?.facing !== false
                        ? property.residentialSpecs?.facing
                        : undefined
                    }
                    floorNo={
                      property.websiteSections?.floor !== false
                        ? property.residentialSpecs?.floorNumber
                        : undefined
                    }
                    totalFloors={
                      property.websiteSections?.floor !== false
                        ? property.residentialSpecs?.totalFloors
                        : undefined
                    }
                    propertyType={property.propertyType}
                    propertyCategory={property.propertyCategory}
                    officeNumber={officeNumber}
                    text={w}
                  />
                  {property.websiteSections?.totalArea !== false &&
                    (property.areaDetails?.builtUpArea ||
                      property.areaDetails?.superBuiltUpArea ||
                      property.areaDetails?.plotArea) && (
                      <div className="mt-3 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-1.5 text-xs font-semibold text-slate-700">
                        <span>Total Area:</span>
                        <span className="text-slate-900">
                          {(
                            property.areaDetails.builtUpArea ||
                            property.areaDetails.superBuiltUpArea ||
                            property.areaDetails.plotArea
                          )?.toLocaleString("en-IN")}{" "}
                          {property.areaDetails.areaUnit || "Sq. Ft."}
                        </span>
                      </div>
                    )}
                </Reveal>
              )}

              {property.websiteSections?.areaDescription !== false && property.areaDetails?.areaDescription && (
                <Reveal>
                  <div className={sectionCard}>
                    <h2 className={sectionTitle}>Area Description</h2>
                    <p className="mt-3 text-[15px] leading-relaxed text-slate-600 whitespace-pre-wrap break-words">
                      {property.areaDetails.areaDescription}
                    </p>
                  </div>
                </Reveal>
              )}

              {property.websiteSections?.aboutUs !== false && property.aboutUs && (
                <Reveal>
                  <div className={sectionCard}>
                    <h2 className={sectionTitle}>{w("pw_p_about") || "About Us"}</h2>
                    <p className="mt-3 text-[15px] leading-relaxed text-slate-600 whitespace-pre-wrap break-words">
                      {property.aboutUs}
                    </p>
                  </div>
                </Reveal>
              )}

              {property.websiteSections?.amenities !== false && showAmenitiesSection && (
                <Reveal>
                  <div className={sectionCard}>
                    <h2 className={sectionTitle}>{w("pw_p_amenities")}</h2>
                    {w("pw_p_amenities_text") && (
                      <p className="mt-1 text-sm text-slate-500">{w("pw_p_amenities_text")}</p>
                    )}
                    <div className="mt-5 flex flex-wrap gap-2">
                      {property.amenities.map((amenity, idx) => (
                        <span
                          key={idx}
                          className="inline-flex items-center gap-2 rounded-full bg-slate-50 border border-slate-200 py-1.5 pl-1.5 pr-4 text-sm font-medium text-slate-700"
                        >
                          <span className="grid size-6 place-items-center rounded-full bg-slate-900 text-white">
                            <Check className="size-3.5" strokeWidth={2.4} />
                          </span>
                          {amenity}
                        </span>
                      ))}
                    </div>
                  </div>
                </Reveal>
              )}

              {property.websiteSections?.googleMaps !== false &&
                property.location?.googleMapsEmbedUrl && (
                  <Reveal>
                    <div className={sectionCard}>
                      <h2 className={sectionTitle}>Location Map</h2>
                      <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200">
                        <iframe
                          src={property.location.googleMapsEmbedUrl}
                          title={`${property.title} Map`}
                          className="w-full h-72 border-0"
                          loading="lazy"
                          referrerPolicy="no-referrer-when-downgrade"
                        />
                      </div>
                    </div>
                  </Reveal>
                )}

              {property.websiteSections?.videos !== false && (() => {
                const socialUrls = normalizeSocialMediaUrls(
                  property.media?.socialMediaUrls,
                  property.media?.socialMediaUrl,
                );
                if (socialUrls.length === 0) return null;
                return (
                  <SocialMediaShowcase
                    compactSingle={socialUrls.length === 1}
                    heading={w("pw_p_videos")}
                    items={socialUrls.map((url, idx) => ({
                      id: `${property.id}-social-${idx}`,
                      title: property.title,
                      subtitle: `${property.location.city} • ${property.propertyType.replace(/_/g, " ")}`,
                      socialMediaUrl: url,
                      fallbackImageUrl:
                        property.media.featuredImage || property.media.images?.[0],
                    }))}
                    channelUrl={agencyBranding?.settings?.socialLinks?.youtube}
                  />
                );
              })()}
            </div>

            {/* Sticky sidebar */}
            {property.websiteSections?.inquiryForm !== false && (
            <aside className="lg:col-span-4 lg:sticky lg:top-24 space-y-4">
              <PropertyDetailInquiryForm
                propertyId={property.id}
                propertyTitle={property.title}
                propertyCode={property.propertyId}
                adminId={targetAdminId}
                brochureUrl={
                  property.websiteSections?.brochure !== false
                    ? property.media?.brochureUrl
                    : undefined
                }
              />
              {(officeNumber || whatsapp) && (
                <div className="grid grid-cols-2 gap-2">
                  {officeNumber && (
                    <a
                      href={`tel:${officeNumber.replace(/\s+/g, "")}`}
                      className="inline-flex items-center justify-center gap-2 rounded-full bg-white border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-900 hover:border-slate-900 transition-colors"
                    >
                      <Phone className="size-4" /> {w("pw_p_call")}
                    </a>
                  )}
                  {whatsapp && (
                    <a
                      href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(w("pw_p_whatsapp_msg", { title: property.title, id: property.propertyId }))}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`inline-flex items-center justify-center gap-2 rounded-full bg-emerald-600 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors ${officeNumber ? "" : "col-span-2"}`}
                    >
                      <MessageCircle className="size-4" /> {w("pw_p_whatsapp")}
                    </a>
                  )}
                </div>
              )}
            </aside>
            )}
          </div>

          {/* Floor plans */}
          {resolvedFloorPlans.length > 0 && (
            <Reveal>
              <section className="pt-6 space-y-5">
                <div>
                  <span
                    className="text-[11px] font-semibold uppercase tracking-[0.16em]"
                    style={{ color: "var(--brass)" }}
                  >
                    {w("pw_p_plans_label")}
                  </span>
                  <h2 className="mt-2 text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900">
                    {w("pw_p_plans_title")}
                  </h2>
                </div>
                <div>
                  <InteractiveFloorMapViewer
                    floorPlans={resolvedFloorPlans}
                    defaultPropertyTitle={property.title}
                    propertyCategory={property.propertyCategory}
                    propertyType={property.propertyType}
                    carpetArea={
                      property.websiteSections?.overview !== false &&
                      property.websiteSections?.carpetArea !== false
                        ? property.areaDetails?.carpetArea
                        : undefined
                    }
                    areaUnit={property.areaDetails?.areaUnit}
                    bedrooms={
                      property.websiteSections?.overview !== false &&
                      property.websiteSections?.bedrooms !== false &&
                      property.residentialSpecs?.showBedroomsOnWebsite !== false
                        ? property.residentialSpecs?.bedrooms
                        : undefined
                    }
                    bathrooms={
                      property.websiteSections?.overview !== false &&
                      property.websiteSections?.bathrooms !== false &&
                      property.residentialSpecs?.showBathroomsOnWebsite !== false
                        ? property.residentialSpecs?.bathrooms
                        : undefined
                    }
                    furnishing={
                      property.websiteSections?.overview !== false &&
                      property.websiteSections?.furnishing !== false &&
                      property.residentialSpecs?.showFurnishingOnWebsite !== false
                        ? property.residentialSpecs?.furnishing
                        : undefined
                    }
                    facing={
                      property.websiteSections?.overview !== false &&
                      property.websiteSections?.facing !== false
                        ? property.residentialSpecs?.facing
                        : undefined
                    }
                    city={
                      property.websiteSections?.city !== false
                        ? property.location.city
                        : undefined
                    }
                    amenities={
                      property.websiteSections?.amenities !== false
                        ? property.amenities
                        : []
                    }
                    propertyImages={
                      property.websiteSections?.gallery !== false
                        ? property.media.images
                        : []
                    }
                  />
                </div>
              </section>
            </Reveal>
          )}
        </div>
      </main>

      <PublicFooter
        agencyName={agencyBranding?.agencyName || property.agency?.agencyName}
        agencySlug={agencySlug || undefined}
        adminId={targetAdminId}
        settings={agencyBranding?.settings}
        isCustomDomain={isCustomDomain}
      />
    </SiteShell>
  );
}
