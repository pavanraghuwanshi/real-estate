"use client";

import { menuPageHeading } from "@/lib/siteContent";
import { startSiteNavigation } from "@/components/portal/SiteNavLoader";
import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { appendTenantQuery, formatLocationName, uniqueLocationNames } from "@/lib/portalUtils";
import {
  Building,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
} from "lucide-react";
import { GlassStat, PageHero, Reveal } from "@/components/portal/site-ui";
import { PropertyFilterBar } from "@/components/portal/PropertyFilterBar";
import { SanitizedPublicProperty } from "@/services/publicPortalService";
import { PropertyCard } from "@/components/property/PropertyCard";
import { PropertyInquiryModal } from "@/components/property/PropertyInquiryModal";
import { getSiteText } from "@/lib/siteText";

interface PublicListingsClientProps {
  initialProperties: SanitizedPublicProperty[];
  initialPagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasMore: boolean;
  };
  topLocations: string[];
  searchParams: Record<string, string | undefined>;
  agencyBranding?: {
    adminId: string;
    agencyName: string;
    agencySlug: string;
    settings?: any;
  } | null;
}

export function PublicListingsClient({
  initialProperties,
  initialPagination,
  topLocations,
  searchParams,
  agencyBranding,
}: PublicListingsClientProps) {
  const router = useRouter();

  // current filters (from the URL); the filter bar navigates to a new URL to change them
  const search = searchParams.search || "";
  const transactionType = searchParams.transactionType || "";
  const category = searchParams.category || "";
  const city = formatLocationName(searchParams.city || searchParams.locality || "");
  const bedrooms = searchParams.bedrooms || "";
  const sort = searchParams.sort || "featured";
  const [inquiryProperty, setInquiryProperty] =
    useState<SanitizedPublicProperty | null>(null);

  const activeAgencySlug = agencyBranding?.agencySlug || searchParams.agency;
  const activeAdminId = agencyBranding?.adminId || searchParams.adminId;

  // case-insensitive: "NAGPUR" / "Nagpur" / "NAgpur" appear once
  const cityOptions = uniqueLocationNames([
    ...topLocations,
    ...initialProperties.map((p) => p.location?.city),
    city,
  ]);

  const applyFilters = (overrides: Record<string, string | undefined> = {}) => {
    const query = new URLSearchParams();
    const nextSearch =
      overrides.search !== undefined ? overrides.search : search;
    const nextTx =
      overrides.transactionType !== undefined
        ? overrides.transactionType
        : transactionType;
    const nextCat =
      overrides.category !== undefined ? overrides.category : category;
    const nextCity = overrides.city !== undefined ? overrides.city : city;
    const nextBhk =
      overrides.bedrooms !== undefined ? overrides.bedrooms : bedrooms;
    const nextSort = overrides.sort !== undefined ? overrides.sort : sort;
    const nextPage = overrides.page;

    if (nextSearch) query.set("search", nextSearch);
    if (nextTx) query.set("transactionType", nextTx);
    if (nextCat) query.set("category", nextCat);
    if (nextCity) query.set("city", nextCity);
    if (nextBhk) query.set("bedrooms", nextBhk);
    if (nextSort) query.set("sort", nextSort);
    if (nextPage) query.set("page", nextPage);
    if (activeAgencySlug) query.set("agency", activeAgencySlug);
    else if (activeAdminId) query.set("adminId", activeAdminId);

    startSiteNavigation(`/portal-listings?${query.toString()}`);
    router.push(`/portal-listings?${query.toString()}`);
  };

  const handleReset = () =>
    applyFilters({
      search: "",
      transactionType: "",
      category: "",
      city: "",
      bedrooms: "",
      sort: "featured",
      page: undefined,
    });

  const tenantQ = { agency: activeAgencySlug, adminId: activeAdminId };
  const settings = agencyBranding?.settings;
  const company =
    settings?.branding?.companyName?.trim() || agencyBranding?.agencyName || "";
  const w = getSiteText(settings, { company });
  // own menu: the link that opened this page can set its own heading (Navbar Control)
  const menuHeading = menuPageHeading(settings, "/portal-listings", searchParams);
  // standard menu pages: each has its own heading/text, empty = the general one
  const commercial = category.toLowerCase() === "commercial";
  const [stdTitleKey, stdTextKey] =
    transactionType === "Sale"
      ? commercial ? ["pw_l_title_com_sale", "pw_l_sub_com_sale"] : ["pw_l_title_sale", "pw_l_sub_sale"]
      : transactionType === "Rent"
        ? ["pw_l_title_rent", "pw_l_sub_rent"]
        : transactionType === "Lease"
          ? commercial ? ["pw_l_title_com_lease", "pw_l_sub_com_lease"] : ["pw_l_title_lease", "pw_l_subtitle"]
          : ["pw_l_title_all", "pw_l_subtitle"];
  const heroSubtitle =
    menuHeading?.text === "-" ? "" : menuHeading?.text || w(stdTextKey);
  const heroTitle = menuHeading?.title || w(stdTitleKey);
  // "{company} listings" without a company name reads oddly: keep the old wording
  const eyebrow = agencyBranding?.agencyName
    ? w("pw_l_eyebrow", { company: agencyBranding.agencyName })
    : "Verified listings";
  const pageNumbers = Array.from(
    { length: initialPagination.totalPages },
    (_, i) => i + 1,
  ).filter(
    (n) =>
      n === 1 ||
      n === initialPagination.totalPages ||
      Math.abs(n - initialPagination.page) <= 1,
  );

  return (
    <div className="pb-10">
      <PageHero
        compact
        overlapBottom
        crumbs={[
          { label: w("pw_crumb_home"), href: appendTenantQuery("/portal-properties", tenantQ) },
          { label: w("pw_l_crumb") },
        ]}
        eyebrow={eyebrow || undefined}
        title={heroTitle}
        subtitle={heroSubtitle || undefined}
        aside={
          <div className="flex flex-col items-end gap-3">
            <GlassStat value={initialPagination.total} label={w("pw_l_stat_total")} />
            {cityOptions.length > 0 && (
              <GlassStat value={cityOptions.length} label={w("pw_l_stat_cities")} />
            )}
          </div>
        }
      />

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Floating filter bar (same component as on the home page) */}
        <PropertyFilterBar
          className="relative z-20 -mt-12 sm:-mt-16"
          tenant={tenantQ}
          cities={[...topLocations, ...initialProperties.map((p) => p.location?.city)]}
          initial={{ search, transactionType, category, city, bedrooms, sort }}
          autoApply
        />

        <div className="mt-10 mb-6 flex items-center justify-between">
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900">
            {initialPagination.total} {initialPagination.total === 1 ? "property" : "properties"}
          </h2>
          <span className="text-sm text-slate-500">
            Showing {initialProperties.length} on this page
          </span>
        </div>

        {/* Results grid */}
        {initialProperties.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
            {initialProperties.map((prop, idx) => (
              <Reveal key={prop.id} delay={Math.min(idx, 6) * 0.05}>
                <PropertyCard
                  property={prop}
                  agencySlug={activeAgencySlug}
                  onEnquireClick={(p) => setInquiryProperty(p)}
                />
              </Reveal>
            ))}
          </div>
        ) : (
          <div className="rounded-[32px] bg-white border border-dashed border-slate-300 p-12 text-center">
            <span className="mx-auto grid size-16 place-items-center rounded-full bg-slate-100">
              <Building className="size-7 text-slate-500" strokeWidth={1.5} />
            </span>
            <h3 className="mt-4 text-lg font-semibold text-slate-900">
              {w("pw_l_empty_title")}
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              {w("pw_l_empty_text")}
            </p>
            <button
              type="button"
              onClick={handleReset}
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-ink-green cursor-pointer"
            >
              <RotateCcw className="size-4" /> {w("pw_l_reset")}
            </button>
          </div>
        )}

        {/* Pagination */}
        {initialPagination.totalPages > 1 && (
          <nav className="mt-12 flex items-center justify-center gap-1.5" aria-label="Pagination">
            <button
              type="button"
              disabled={initialPagination.page <= 1}
              onClick={() => applyFilters({ page: String(initialPagination.page - 1) })}
              className="grid size-11 place-items-center rounded-full bg-white border border-slate-200 text-slate-700 hover:border-slate-900 disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
              aria-label="Previous page"
            >
              <ChevronLeft className="size-4" />
            </button>
            {pageNumbers.map((n, i) => (
              <React.Fragment key={n}>
                {i > 0 && n - pageNumbers[i - 1] > 1 && (
                  <span className="px-1 text-slate-400">…</span>
                )}
                <button
                  type="button"
                  onClick={() => applyFilters({ page: String(n) })}
                  className={`grid size-11 place-items-center rounded-full text-sm font-semibold transition-colors cursor-pointer ${
                    n === initialPagination.page
                      ? "bg-slate-900 text-white"
                      : "bg-white border border-slate-200 text-slate-700 hover:border-slate-900"
                  }`}
                  aria-current={n === initialPagination.page ? "page" : undefined}
                >
                  {n}
                </button>
              </React.Fragment>
            ))}
            <button
              type="button"
              disabled={!initialPagination.hasMore}
              onClick={() => applyFilters({ page: String(initialPagination.page + 1) })}
              className="grid size-11 place-items-center rounded-full bg-white border border-slate-200 text-slate-700 hover:border-slate-900 disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
              aria-label="Next page"
            >
              <ChevronRight className="size-4" />
            </button>
          </nav>
        )}
      </div>

      <PropertyInquiryModal
        isOpen={Boolean(inquiryProperty)}
        onClose={() => setInquiryProperty(null)}
        property={
          inquiryProperty
            ? {
                id: inquiryProperty.id,
                title: inquiryProperty.title,
                propertyId: inquiryProperty.propertyId || "PROP-NAG",
                location: inquiryProperty.location,
                brochureUrl: inquiryProperty.media?.brochureUrl,
              }
            : null
        }
        adminId={activeAdminId}
      />
    </div>
  );
}
