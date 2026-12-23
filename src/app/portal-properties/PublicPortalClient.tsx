"use client";

import { getSiteContent } from "@/lib/siteContent";
import { getSiteText } from "@/lib/siteText";
import React, { useState } from "react";
import Link from "next/link";
import { MapPin, Building, ExternalLink, Newspaper } from "lucide-react";
import {
  SanitizedPublicProperty,
  SanitizedPublicProject,
} from "@/services/publicPortalService";
import { SocialMediaShowcase } from "@/components/portal/SocialMediaShowcase";
import { DefaultHomeTemplate } from "@/components/portal/DefaultHomeTemplate";
import { SignatureHomeTemplate } from "@/components/portal/SignatureHomeTemplate";
import { HeroCoverMedia, PageHero } from "@/components/portal/site-ui";
import { PropertyFilterBar } from "@/components/portal/PropertyFilterBar";
import { RegisterPropertyCTA } from "@/components/portal/RegisterPropertyCTA";
import {
  HomeAboutSection,
  HomeExtraSections,
  LatestPropertiesSection,
} from "@/components/portal/HomeExtraSections";
import {
  extractYouTubeVideoId,
  getInstagramEmbedUrl,
  getSocialPlatformLabel,
  normalizeSocialMediaUrls,
} from "@/lib/socialMediaUtils";
import { getHeroCoverAdjust, getHeroCoverRatioOption } from "@/lib/websiteHero";
import { createTemplateText } from "@/lib/templateContent";

interface PublicPortalClientProps {
  initialProperties: SanitizedPublicProperty[];
  initialProjects?: SanitizedPublicProject[];
  initialPagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasMore: boolean;
  };
  /** Cities for the filter bar's City dropdown. */
  topLocations?: string[];
  searchParams: Record<string, string | undefined>;
  agencyBranding?: {
    adminId: string;
    agencyName: string;
    agencySlug: string;
    customDomain?: string;
    settings?: any;
  } | null;
}

export default function PublicPortalClient({
  initialProperties,
  initialProjects = [],
  initialPagination,
  topLocations = [],
  searchParams,
  agencyBranding,
}: PublicPortalClientProps) {
  const [selectedProjectCity, setSelectedProjectCity] = useState<string>("All");
  const [selectedPropertyCity, setSelectedPropertyCity] =
    useState<string>("All");

  const activeAgencySlug = agencyBranding?.agencySlug || searchParams.agency;
  const activeAdminId = agencyBranding?.adminId || searchParams.adminId;
  const tenant = { agency: activeAgencySlug, adminId: activeAdminId };

  const agencyQuerySuffix = activeAgencySlug
    ? `?agency=${encodeURIComponent(activeAgencySlug)}`
    : activeAdminId
      ? `?adminId=${encodeURIComponent(activeAdminId)}`
      : "";

  const getTopCities = <T extends { location?: { city?: string } }>(
    items: T[],
  ): string[] => {
    const counts = new Map<string, { label: string; count: number }>();
    for (const item of items) {
      const cityName = item.location?.city?.trim();
      if (!cityName) continue;
      const key = cityName.toLowerCase();
      const existing = counts.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        counts.set(key, { label: cityName, count: 1 });
      }
    }
    return Array.from(counts.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 5)
      .map((entry) => entry.label);
  };

  const propertyCities = getTopCities(initialProperties);

  const filteredProperties =
    selectedPropertyCity === "All"
      ? initialProperties
      : initialProperties.filter(
          (p) =>
            (p.location?.city?.trim() || "").toLowerCase() ===
            selectedPropertyCity.toLowerCase(),
        );

  const visibleProperties = filteredProperties.slice(0, 5);

  const projectCities = getTopCities(initialProjects);

  const filteredProjects =
    selectedProjectCity === "All"
      ? initialProjects
      : initialProjects.filter(
          (p) =>
            (p.location?.city?.trim() || "").toLowerCase() ===
            selectedProjectCity.toLowerCase(),
        );

  const propertyVideoItems = initialProperties.flatMap((p) =>
    normalizeSocialMediaUrls(
      p.media?.socialMediaUrls,
      p.media?.socialMediaUrl,
    ).map((url, idx) => ({
      id: `prop-${p.id}-social-${idx}`,
      title: p.title,
      subtitle: `${p.location?.city || ""}${p.propertyType ? ` • ${p.propertyType.replace(/_/g, " ")}` : ""}`,
      socialMediaUrl: url,
      fallbackImageUrl: p.media?.featuredImage || p.media?.images?.[0],
    })),
  );

  const projectVideoItems = initialProjects.flatMap((proj) =>
    normalizeSocialMediaUrls(
      proj.media?.socialMediaUrls,
      proj.media?.socialMediaUrl,
    ).map((url, idx) => ({
      id: `proj-${proj.id}-social-${idx}`,
      title: proj.name,
      subtitle: `${proj.location?.city || ""}${proj.developerName ? ` • ${proj.developerName}` : ""}`,
      socialMediaUrl: url,
      fallbackImageUrl: proj.media?.coverImage || proj.media?.images?.[0],
    })),
  );

  const topFiveVideoItems: typeof propertyVideoItems = [];
  const maxLen = Math.max(propertyVideoItems.length, projectVideoItems.length);
  for (let i = 0; i < maxLen && topFiveVideoItems.length < 5; i++) {
    if (i < propertyVideoItems.length && topFiveVideoItems.length < 5) {
      topFiveVideoItems.push(propertyVideoItems[i]);
    }
    if (i < projectVideoItems.length && topFiveVideoItems.length < 5) {
      topFiveVideoItems.push(projectVideoItems[i]);
    }
  }

  const rawYoutubeUrl =
    agencyBranding?.settings?.socialLinks?.youtube?.trim() || "";
  const youtubeChannelUrl = rawYoutubeUrl
    ? /^https?:\/\//i.test(rawYoutubeUrl)
      ? rawYoutubeUrl
      : `https://${rawYoutubeUrl}`
    : "";

  const newsItems = Array.isArray(agencyBranding?.settings?.newsItems)
    ? (agencyBranding.settings.newsItems as Array<{
        title?: string;
        category?: string;
        url?: string;
      }>)
        .filter(
          (item) =>
            Boolean(item?.url?.trim()) &&
            /^https?:\/\//i.test(item.url!.trim()),
        )
        .slice(0, 5)
    : [];

  const t = createTemplateText(agencyBranding?.settings, {
    company:
      agencyBranding?.settings?.branding?.companyName?.trim() ||
      agencyBranding?.agencyName?.trim() ||
      "",
  });

  // Template Design 2 (3D) is the default when an agency has not chosen one
  const homeTemplate: "default" | "template1" | "template2" =
    agencyBranding?.settings?.homeTemplate === "default" ||
    agencyBranding?.settings?.homeTemplate === "template1"
      ? agencyBranding.settings.homeTemplate
      : "template2";

  // Same filter bar as the Listings page, on every home template
  const filterBar = (className = "") => (
    <PropertyFilterBar
      className={className}
      tenant={tenant}
      cities={[...topLocations, ...initialProperties.map((p) => p.location?.city)]}
      initial={{
        search: searchParams.search,
        transactionType: searchParams.transactionType,
        category: searchParams.category,
        city: searchParams.city || searchParams.locality,
        bedrooms: searchParams.bedrooms,
        sort: searchParams.sort,
      }}
    />
  );

  const heroSettings = agencyBranding?.settings?.hero;

  // "Register your property for free" — shown on every home template when the
  // agency has switched it on (Website Management → Templates)
  // the banner has its own switch (on unless turned off); the navbar option stays either way
  const guestListingEnabled =
    agencyBranding?.settings?.enableGuestPropertyListing === true &&
    agencyBranding?.settings?.enableGuestListingBanner !== false;
  const registerPropertyCta = (variant: "modern" | "classic") =>
    guestListingEnabled && (activeAdminId || activeAgencySlug) ? (
      <RegisterPropertyCTA
        adminId={activeAdminId}
        agencySlug={activeAgencySlug}
        agencyName={agencyBranding?.agencyName}
        variant={variant}
        copy={(() => {
          const w = getSiteText(agencyBranding?.settings);
          return {
            ...getSiteContent(agencyBranding?.settings).home.register,
            badge: w("pw_reg_badge"),
            points: [w("pw_reg_point1"), w("pw_reg_point2"), w("pw_reg_point3")],
            note: w("pw_reg_note"),
          };
        })()}
      />
    ) : null;
  const heroCoverUrl = heroSettings?.coverImageUrl?.trim() || "";

  if (homeTemplate === "template2") {
    return (
      <>
      <SignatureHomeTemplate
        properties={initialProperties}
        projects={initialProjects}
        totalListings={initialPagination?.total}
        settings={agencyBranding?.settings}
        agencyName={agencyBranding?.agencyName}
        adminId={activeAdminId}
        agencyQuerySuffix={agencyQuerySuffix}
        filterBar={filterBar("shadow-[0_30px_80px_rgba(0,0,0,0.28)] border-white/60")}
        videoItems={topFiveVideoItems}
        youtubeChannelUrl={youtubeChannelUrl}
        newsItems={newsItems}
        enable3d={agencyBranding?.settings?.enable3dEffects !== false}
      />
      {registerPropertyCta("modern")}
      </>
    );
  }

  if (homeTemplate === "default") {
    return (
      <div className="pb-4 sm:pb-20">
        <PageHero
          eyebrow={heroSettings?.eyebrowText?.trim() || undefined}
          title={heroSettings?.headline?.trim() || t("home_hero_headline") || undefined}
          subtitle={
            heroSettings?.subheadline?.trim() ||
            agencyBranding?.settings?.branding?.tagline?.trim() ||
            undefined
          }
          imageUrl={
            heroCoverUrl ||
            initialProperties.find((p) => p.media?.featuredImage)?.media.featuredImage ||
            undefined
          }
          coverAdjust={heroCoverUrl ? getHeroCoverAdjust(heroSettings) : undefined}
          // the filter bar below overlaps the hero's bottom edge
          overlapBottom
          aspectClass={
            heroCoverUrl
              ? getHeroCoverRatioOption(heroSettings?.coverAspectRatio).sectionAspectClass
              : undefined
          }
        />

        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 -mt-10 relative z-20">
          {filterBar()}
        </div>

        <div className="h-14" />

        <DefaultHomeTemplate
          settings={agencyBranding?.settings}
          initialProperties={initialProperties}
          agencyQuerySuffix={agencyQuerySuffix}
          agencyName={agencyBranding?.agencyName}
          agencySlug={activeAgencySlug}
          adminId={activeAdminId}
          youtubeChannelUrl={youtubeChannelUrl}
          t={t}
        />

        {registerPropertyCta("modern")}
      </div>
    );
  }

  /* ---------------- Template Design 1: classic editorial layout ---------------- */
  const heroAdjust = heroCoverUrl ? getHeroCoverAdjust(heroSettings) : undefined;
  const heroRatio = getHeroCoverRatioOption(heroSettings?.coverAspectRatio);
  const showHeroText = !heroAdjust || heroAdjust.showText;
  const heroEyebrow = heroSettings?.eyebrowText?.trim() || "";
  const heroHeadline = heroSettings?.headline?.trim() || t("home_hero_headline");
  const heroSubheadline = heroSettings?.subheadline?.trim() || "";

  return (
    <div className="site-classic min-h-screen bg-paper pb-4 sm:pb-20">
      {/* Hero: solid ink-green plate, or the agency's cover banner */}
      <section
        className={`relative w-full overflow-hidden pt-12 pb-24 border-b-2 border-brass bg-ink-green text-paper ${
          heroCoverUrl && heroRatio.sectionAspectClass
            ? `${heroRatio.sectionAspectClass} flex items-center min-h-[380px]`
            : ""
        }`}
      >
        {heroCoverUrl && heroAdjust && (
          <HeroCoverMedia
            src={heroCoverUrl}
            adjust={heroAdjust}
            alt={agencyBranding?.agencyName || ""}
          />
        )}
        {showHeroText && (heroEyebrow || heroHeadline || heroSubheadline) && (
          <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-3xl mx-auto text-center space-y-4">
              {heroEyebrow && (
                <span className="text-xs uppercase tracking-[0.14em] font-bold block text-brass">
                  {heroEyebrow}
                </span>
              )}
              {heroHeadline && (
                <h1
                  className={`font-serif text-3xl sm:text-4xl lg:text-[52px] font-bold leading-[1.15] tracking-tight text-paper ${
                    heroCoverUrl ? "drop-shadow-[0_2px_10px_rgba(0,0,0,0.45)]" : ""
                  }`}
                >
                  {heroHeadline}
                </h1>
              )}
              {heroSubheadline && (
                <p
                  className={`text-sm sm:text-base leading-relaxed max-w-2xl mx-auto text-center text-paper ${
                    heroCoverUrl ? "drop-shadow-[0_1px_6px_rgba(0,0,0,0.45)]" : "opacity-90"
                  }`}
                >
                  {heroSubheadline}
                </p>
              )}
            </div>
          </div>
        )}
        {!showHeroText && heroHeadline && <h1 className="sr-only">{heroHeadline}</h1>}
      </section>

      {/* Filter bar overlapping the hero bottom (new form design) */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-16 sm:-mt-20 relative z-20">
        {filterBar()}
      </div>

      {/* Blueprint divider */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 my-14">
        <div className="blueprint-divider" />
      </div>

        <>
          {/* 6. New Projects        <>
          {/* 6. New Projects (Centered header, city filter pills, 5-col rounded cards) */}
      {initialProjects.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 my-12">
          <div className="text-center max-w-2xl mx-auto mb-8">
            {t("t1_projects_title") && (
              <>
                <h2 className="font-serif text-3xl sm:text-4xl font-bold text-ink-green">
                  {t("t1_projects_title")}
                </h2>
                <div className="w-10 h-[3px] bg-brass mx-auto my-3 rounded-full" />
              </>
            )}
            {t("t1_projects_subtitle") && (
              <p className="text-xs sm:text-sm italic text-muted-ink">
                {t("t1_projects_subtitle")}
              </p>
            )}

            {projectCities.length > 0 && (
              <div className="flex flex-wrap items-center justify-center gap-2.5 mt-5">
                {projectCities.length > 1 && t("t1_city_all") && (
                  <button
                    type="button"
                    onClick={() => setSelectedProjectCity("All")}
                    className={`px-5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer border ${
                      selectedProjectCity === "All"
                        ? "bg-brass text-paper border-brass shadow-xs"
                        : "bg-card-white text-ink-green border-brass/50 hover:border-brass"
                    }`}
                  >
                    {t("t1_city_all")}
                  </button>
                )}
                {projectCities.map((cityName) => {
                  const isActive =
                    projectCities.length === 1 ||
                    selectedProjectCity.toLowerCase() ===
                      cityName.toLowerCase();
                  return (
                    <button
                      key={cityName}
                      type="button"
                      onClick={() =>
                        setSelectedProjectCity(
                          isActive && projectCities.length > 1 ? "All" : cityName,
                        )
                      }
                      className={`px-5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer border ${
                        isActive
                          ? "bg-brass text-paper border-brass shadow-xs"
                          : "bg-card-white text-ink-green border-brass/50 hover:border-brass"
                      }`}
                    >
                      {cityName}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
            {filteredProjects.slice(0, 5).map((proj) => {
              const coverImg =
                proj.media?.coverImage || proj.media?.images?.[0] || "";
              const projUrl = `/portal-projects/${proj.slug || proj.id}${agencyQuerySuffix}`;
              const badgeLabel =
                proj.projectType?.replace(/_/g, " ") ||
                proj.constructionStatus?.replace(/_/g, " ") ||
                t("t1_projects_badge");
              return (
                <Link
                  key={proj.id}
                  href={projUrl}
                  className="group bg-card-white rounded-xl border border-line/80 shadow-xs hover:shadow-md hover:border-brass/60 transition-all overflow-hidden flex flex-col"
                >
                  <div className="aspect-[16/10] bg-paper relative overflow-hidden flex items-center justify-center">
                    {coverImg ? (
                      <img
                        src={coverImg}
                        alt={proj.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Building
                        className="size-10 text-brass"
                        strokeWidth={1.5}
                      />
                    )}
                    {badgeLabel && (
                      <span className="absolute top-3 left-3 bg-brass text-paper text-[10px] font-bold uppercase tracking-wider px-3 py-1 rounded-full shadow-xs">
                        {badgeLabel}
                      </span>
                    )}
                  </div>

                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div>
                      <h3 className="font-serif text-base font-bold text-ink-green line-clamp-1 group-hover:text-brass transition-colors">
                        {proj.name}
                      </h3>
                      <p className="text-xs text-muted-ink mt-1 flex items-center gap-1.5 line-clamp-1">
                        <MapPin
                          className="size-3.5 text-brass shrink-0"
                          strokeWidth={1.5}
                        />
                        <span>{proj.location?.city || ""}</span>
                      </p>
                    </div>

                    {t("t1_read_more") && (
                      <span className="text-xs font-semibold text-brass group-hover:text-ink-green inline-flex items-center gap-1 transition-colors">
                        {t("t1_read_more")}
                      </span>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>

          {t("t1_see_more") && (
          <div className="flex justify-end pt-6">
            <Link
              href={`/portal-projects${agencyQuerySuffix}`}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-brass hover:bg-brass-hover text-paper text-xs font-bold transition-colors shadow-sm"
            >
              <span>{t("t1_see_more")}</span>
              <span aria-hidden="true">&rarr;</span>
            </Link>
          </div>
          )}
        </section>
      )}

      {/* Listed Properties (Matching New Projects centered header, city pills, rounded cards) */}
      {initialProperties.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 my-12">
          <div className="text-center max-w-2xl mx-auto mb-8">
            {t("t1_properties_title") && (
              <>
                <h2 className="font-serif text-3xl sm:text-4xl font-bold text-ink-green">
                  {t("t1_properties_title")}
                </h2>
                <div className="w-10 h-[3px] bg-brass mx-auto my-3 rounded-full" />
              </>
            )}
            {t("t1_properties_subtitle") && (
              <p className="text-xs sm:text-sm italic text-muted-ink">
                {t("t1_properties_subtitle")}
              </p>
            )}

            {propertyCities.length > 0 && (
              <div className="flex flex-wrap items-center justify-center gap-2.5 mt-5">
                {propertyCities.length > 1 && t("t1_city_all") && (
                  <button
                    type="button"
                    onClick={() => setSelectedPropertyCity("All")}
                    className={`px-5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer border ${
                      selectedPropertyCity === "All"
                        ? "bg-brass text-paper border-brass shadow-xs"
                        : "bg-card-white text-ink-green border-brass/50 hover:border-brass"
                    }`}
                  >
                    {t("t1_city_all")}
                  </button>
                )}
                {propertyCities.map((cityName) => {
                  const isActive =
                    propertyCities.length === 1 ||
                    selectedPropertyCity.toLowerCase() ===
                      cityName.toLowerCase();
                  return (
                    <button
                      key={cityName}
                      type="button"
                      onClick={() =>
                        setSelectedPropertyCity(
                          isActive && propertyCities.length > 1 ? "All" : cityName,
                        )
                      }
                      className={`px-5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer border ${
                        isActive
                          ? "bg-brass text-paper border-brass shadow-xs"
                          : "bg-card-white text-ink-green border-brass/50 hover:border-brass"
                      }`}
                    >
                      {cityName}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
            {visibleProperties.map((prop) => {
              const coverImg =
                prop.media?.featuredImage || prop.media?.images?.[0] || "";
              const propUrl = `/portal-properties/${prop.slug || prop.id}${agencyQuerySuffix}`;
              const badgeLabel =
                prop.propertyType?.replace(/_/g, " ") ||
                prop.propertyCategory ||
                t("t1_property_badge");
              return (
                <Link
                  key={`top5-${prop.id}`}
                  href={propUrl}
                  className="group bg-card-white rounded-xl border border-line/80 shadow-xs hover:shadow-md hover:border-brass/60 transition-all overflow-hidden flex flex-col"
                >
                  <div className="aspect-[16/10] bg-paper relative overflow-hidden flex items-center justify-center">
                    {coverImg ? (
                      <img
                        src={coverImg}
                        alt={prop.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Building
                        className="size-10 text-brass"
                        strokeWidth={1.5}
                      />
                    )}
                    {badgeLabel && (
                      <span className="absolute top-3 left-3 bg-brass text-paper text-[10px] font-bold uppercase tracking-wider px-3 py-1 rounded-full shadow-xs">
                        {badgeLabel}
                      </span>
                    )}
                  </div>

                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div>
                      <h3 className="font-serif text-base font-bold text-ink-green line-clamp-1 group-hover:text-brass transition-colors">
                        {prop.title}
                      </h3>
                      <p className="text-xs text-muted-ink mt-1 flex items-center gap-1.5 line-clamp-1">
                        <MapPin
                          className="size-3.5 text-brass shrink-0"
                          strokeWidth={1.5}
                        />
                        <span>{prop.location?.city || ""}</span>
                      </p>
                    </div>

                    {t("t1_read_more") && (
                      <span className="text-xs font-semibold text-brass group-hover:text-ink-green inline-flex items-center gap-1 transition-colors">
                        {t("t1_read_more")}
                      </span>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>

          {t("t1_see_more") && (
          <div className="flex justify-end pt-6">
            <Link
              href={`/portal-listings${agencyQuerySuffix}`}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-brass hover:bg-brass-hover text-paper text-xs font-bold transition-colors shadow-sm"
            >
              <span>{t("t1_see_more")}</span>
              <span aria-hidden="true">&rarr;</span>
            </Link>
          </div>
          )}
        </section>
      )}

      {/* Latest Properties (For Sale / For Rent) */}
      <LatestPropertiesSection
        settings={agencyBranding?.settings}
        agencyQuerySuffix={agencyQuerySuffix}
        agencySlug={activeAgencySlug}
        variant="classic"
        excludeIds={visibleProperties.map((p) => p.id)}
      />

      {/* About (short profile + Read more → About page) */}
      <HomeAboutSection
        settings={agencyBranding?.settings}
        agencyQuerySuffix={agencyQuerySuffix}
        variant="classic"
      />

      {/* Services, Business Verticals, Collaborations, Presence, Clients & Partners */}
      <HomeExtraSections settings={agencyBranding?.settings} variant="classic" />

      {/* Blueprint divider */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 my-14">
        <div className="blueprint-divider" />
      </div>

      {/* Property & New Projects Video Showcase (Top 5 balanced from Properties & Projects) */}
      <SocialMediaShowcase
        items={topFiveVideoItems}
        channelUrl={youtubeChannelUrl}
        eyebrow={t("t1_videos_eyebrow")}
        heading={t("t1_videos_heading")}
        columns={5}
      />

      {/* Real Estate News in 60 Seconds (Managed from Website Customizer) */}
      {newsItems.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 my-12">
          {(t("t1_news_eyebrow") || t("t1_news_title")) && (
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6 pb-2 border-b border-line">
            <div>
              {t("t1_news_eyebrow") && (
                <span className="text-xs font-bold uppercase tracking-[0.14em] text-brass inline-flex items-center gap-1.5">
                  <Newspaper className="size-3.5" />
                  {t("t1_news_eyebrow")}
                </span>
              )}
              {t("t1_news_title") && (
                <h2 className="font-serif text-2xl sm:text-[32px] font-bold text-ink-green mt-1">
                  {t("t1_news_title")}
                </h2>
              )}
            </div>
          </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 items-stretch">
            {newsItems.map((news, idx) => {
              const rawUrl = news.url!.trim();
              const ytId = extractYouTubeVideoId(rawUrl);
              const instaEmbedUrl = getInstagramEmbedUrl(rawUrl);
              const platformLabel = getSocialPlatformLabel(rawUrl);
              const iframeSrc = ytId
                ? `https://www.youtube.com/embed/${ytId}?rel=0`
                : instaEmbedUrl;

              return (
                <div
                  key={`news-60s-${idx}`}
                  className="bg-card-white border border-line hover:border-ink-green transition-colors flex flex-col h-full overflow-hidden"
                >
                  {iframeSrc ? (
                    <div
                      style={{
                        left: 0,
                        width: "100%",
                        height: 0,
                        position: "relative",
                        paddingBottom: "56.25%",
                      }}
                      className="bg-ink-green border-b border-line"
                    >
                      <iframe
                        src={iframeSrc}
                        title={news.title || `News Video ${idx + 1}`}
                        style={{
                          top: 0,
                          left: 0,
                          width: "100%",
                          height: "100%",
                          position: "absolute",
                          border: 0,
                        }}
                        allowFullScreen
                        scrolling="no"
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
                      className="aspect-video bg-ink-green/5 border-b border-line flex items-center justify-center text-ink-green font-bold text-xs uppercase tracking-wider"
                      aria-label={platformLabel}
                    >
                      {t("t1_watch_on", { platform: platformLabel }) || (
                        <ExternalLink className="size-5" />
                      )}
                    </a>
                  )}

                  <div className="p-4 flex-1 flex flex-col justify-between gap-2">
                    <div>
                      {news.category?.trim() && (
                        <span className="inline-block text-[10px] font-bold uppercase tracking-widest text-brass mb-1">
                          {news.category.trim()}
                        </span>
                      )}
                      {(news.title?.trim() || t("t1_news_fallback_title")) && (
                        <h3 className="font-serif text-sm font-bold text-ink-green line-clamp-2">
                          {news.title?.trim() || t("t1_news_fallback_title")}
                        </h3>
                      )}
                    </div>

                    {t("t1_watch_on", { platform: platformLabel }) && (
                      <a
                        href={rawUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-brass hover:text-ink-green pt-2 border-t border-line"
                      >
                        <span>{t("t1_watch_on", { platform: platformLabel })}</span>
                        <ExternalLink className="size-3" />
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {youtubeChannelUrl && t("t1_channel_button") && (
            <div className="flex justify-end pt-5">
              <a
                href={youtubeChannelUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-brass hover:bg-brass-hover text-paper text-xs font-bold transition-colors shadow-sm"
              >
                <span>{t("t1_channel_button")}</span>
                <ExternalLink className="size-3.5" />
              </a>
            </div>
          )}
        </section>
      )}
        </>

      {registerPropertyCta("classic")}
    </div>
  );
}
