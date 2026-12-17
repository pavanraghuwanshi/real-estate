"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Search,
  MapPin,
  Building,
  ShieldCheck,
  SlidersHorizontal,
  ExternalLink,
  Newspaper,
} from "lucide-react";
import {
  SanitizedPublicProperty,
  SanitizedPublicProject,
} from "@/services/publicPortalService";
import { SocialMediaShowcase } from "@/components/portal/SocialMediaShowcase";
import { DefaultHomeTemplate } from "@/components/portal/DefaultHomeTemplate";
import { SignatureHomeTemplate } from "@/components/portal/SignatureHomeTemplate";
import { PageHero } from "@/components/portal/site-ui";
import {
  extractYouTubeVideoId,
  getInstagramEmbedUrl,
  getSocialPlatformLabel,
  normalizeSocialMediaUrls,
} from "@/lib/socialMediaUtils";
import { getHeroCoverAdjust, getHeroCoverRatioOption } from "@/lib/websiteHero";
import {
  SEARCH_GRID_COLUMNS,
  createTemplateText,
  getSearchSelects,
  getSearchTabs,
} from "@/lib/templateContent";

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
  searchParams,
  agencyBranding,
}: PublicPortalClientProps) {
  const router = useRouter();

  const [search, setSearch] = useState(searchParams.search || "");
  const [transactionType, setTransactionType] = useState(
    searchParams.transactionType || "",
  );
  const [category, setCategory] = useState(searchParams.category || "");
  const [city, setCity] = useState(
    searchParams.city || searchParams.locality || "",
  );
  const [bedrooms, setBedrooms] = useState(searchParams.bedrooms || "");
  const [budget, setBudget] = useState(searchParams.maxPrice || "");
  const [sort] = useState(searchParams.sort || "featured");
  const [selectedProjectCity, setSelectedProjectCity] = useState<string>("All");
  const [selectedPropertyCity, setSelectedPropertyCity] =
    useState<string>("All");

  const activeAgencySlug = agencyBranding?.agencySlug || searchParams.agency;
  const activeAdminId = agencyBranding?.adminId || searchParams.adminId;
  const tenant = { agency: activeAgencySlug, adminId: activeAdminId };

  const applyQuery = (overrides: Record<string, string | undefined> = {}) => {
    const query = new URLSearchParams();
    const currentSearch =
      overrides.search !== undefined ? overrides.search : search;
    const currentTx =
      overrides.transactionType !== undefined
        ? overrides.transactionType
        : transactionType;
    const currentCat =
      overrides.category !== undefined ? overrides.category : category;
    const currentCity = overrides.city !== undefined ? overrides.city : city;
    const currentBhk =
      overrides.bedrooms !== undefined ? overrides.bedrooms : bedrooms;
    const currentBudget =
      overrides.budget !== undefined ? overrides.budget : budget;
    const currentSort = overrides.sort !== undefined ? overrides.sort : sort;

    if (currentSearch) query.set("search", currentSearch);
    if (currentTx) query.set("transactionType", currentTx);
    if (currentCat) query.set("category", currentCat);
    if (currentCity) query.set("city", currentCity);
    if (currentBhk) query.set("bedrooms", currentBhk);
    if (currentBudget) query.set("maxPrice", currentBudget);
    if (currentSort) query.set("sort", currentSort);
    if (activeAgencySlug) query.set("agency", activeAgencySlug);
    else if (activeAdminId) query.set("adminId", activeAdminId);

    router.push(`/portal-listings?${query.toString()}`);
  };

  const handleFilterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    applyQuery();
  };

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

  const searchTabs = getSearchTabs(t, "home");
  const searchSelects = getSearchSelects(t, "home");
  const selectIcons = { category: Building, bedrooms: SlidersHorizontal, budget: ShieldCheck };
  const selectValues = { category, bedrooms, budget };
  const selectSetters = { category: setCategory, bedrooms: setBedrooms, budget: setBudget };

  const heroSettings = agencyBranding?.settings?.hero;
  const heroCoverUrl = heroSettings?.coverImageUrl?.trim() || "";
  const searchSelectCls =
    "w-full bg-transparent text-sm font-semibold text-slate-900 focus:outline-none appearance-none cursor-pointer truncate";

  if (agencyBranding?.settings?.homeTemplate === "template2") {
    return (
      <SignatureHomeTemplate
        properties={initialProperties}
        projects={initialProjects}
        totalListings={initialPagination?.total}
        settings={agencyBranding?.settings}
        agencyName={agencyBranding?.agencyName}
        adminId={activeAdminId}
        agencyQuerySuffix={agencyQuerySuffix}
        initialSearch={{ search, transactionType, category, bedrooms, budget }}
        onSearch={(q) => applyQuery({ ...q })}
        videoItems={topFiveVideoItems}
        youtubeChannelUrl={youtubeChannelUrl}
        newsItems={newsItems}
        enable3d={agencyBranding?.settings?.enable3dEffects !== false}
      />
    );
  }

  return (
    <div className="pb-20">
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
        aspectClass={
          heroCoverUrl ? getHeroCoverRatioOption(heroSettings?.coverAspectRatio).sectionAspectClass : undefined
        }
      />

      {/* Floating search bar */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 -mt-10 relative z-20">
        <div className="rounded-[28px] bg-white p-3 sm:p-4 shadow-[0_30px_70px_-30px_rgba(15,23,42,0.45)] border border-slate-200/70">
          {searchTabs.length > 0 && (
          <div className="flex flex-wrap gap-1.5 px-1 pb-3">
            {searchTabs.map((tab) => {
              const isActive = tab.id === "Projects" ? false : transactionType === tab.id;
              return (
                <button
                  key={tab.id || "ALL"}
                  type="button"
                  onClick={() => {
                    if (tab.id === "Projects") {
                      const q = new URLSearchParams();
                      if (activeAgencySlug) q.set("agency", activeAgencySlug);
                      else if (activeAdminId) q.set("adminId", activeAdminId);
                      router.push(`/portal-projects?${q.toString()}`);
                    } else {
                      setTransactionType(tab.id);
                      applyQuery({ transactionType: tab.id });
                    }
                  }}
                  className={`rounded-full px-4 py-2 text-xs font-semibold transition-all cursor-pointer ${
                    isActive
                      ? "bg-slate-900 text-white shadow-md"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
          )}

          <form
            onSubmit={handleFilterSubmit}
            className={`grid grid-cols-1 sm:grid-cols-2 ${SEARCH_GRID_COLUMNS[searchSelects.length]} items-center gap-1 rounded-[22px] bg-slate-50 p-1.5`}
          >
            {[
              {
                id: "location",
                label: t("home_search_location_label"),
                Icon: MapPin,
                control: (
                  <input
                    type="text"
                    placeholder={t("home_search_location_placeholder")}
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="w-full bg-transparent text-sm font-semibold text-slate-900 placeholder:text-slate-400 placeholder:font-medium focus:outline-none"
                  />
                ),
              },
              ...searchSelects.map((sel) => ({
                id: sel.id,
                label: sel.label,
                Icon: selectIcons[sel.id],
                control: (
                  <select
                    value={selectValues[sel.id]}
                    onChange={(e) => selectSetters[sel.id](e.target.value)}
                    className={searchSelectCls}
                    aria-label={sel.label || undefined}
                  >
                    <option value="">{sel.anyLabel}</option>
                    {sel.options.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                ),
              })),
            ].map(({ id, label, Icon, control }) => (
              <label key={id} className="flex items-center gap-3 rounded-[18px] px-3 py-2 hover:bg-white transition-colors">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white text-slate-700 shadow-sm">
                  <Icon className="size-4" />
                </span>
                <span className="min-w-0 flex-1">
                  {label && <span className="block text-[11px] font-medium text-slate-500">{label}</span>}
                  {control}
                </span>
              </label>
            ))}
            <button
              type="submit"
              aria-label={t("home_search_button") ? undefined : "Search"}
              className="sm:col-span-2 lg:col-span-1 inline-flex items-center justify-center gap-2 rounded-[18px] bg-slate-950 px-7 py-3.5 text-sm font-semibold text-white hover:bg-ink-green transition-colors cursor-pointer"
            >
              <Search className="size-4" />
              {t("home_search_button")}
            </button>
          </form>
        </div>
      </div>

      <div className="h-14" />

      {agencyBranding?.settings?.homeTemplate !== "template1" ? (
        <DefaultHomeTemplate
          initialProperties={initialProperties}
          agencyQuerySuffix={agencyQuerySuffix}
          agencyName={agencyBranding?.agencyName}
          agencySlug={activeAgencySlug}
          adminId={activeAdminId}
          youtubeChannelUrl={youtubeChannelUrl}
          t={t}
        />
      ) : (
        <>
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
      )}

    </div>
  );
}
