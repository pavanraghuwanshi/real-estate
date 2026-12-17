"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { appendTenantQuery } from "@/lib/portalUtils";
import {
  ArrowUpDown,
  BedDouble,
  Building,
  ChevronLeft,
  ChevronRight,
  Home,
  Search,
  MapPin,
  SlidersHorizontal,
  RotateCcw,
} from "lucide-react";
import { GlassStat, PageHero, Reveal } from "@/components/portal/site-ui";
import { SanitizedPublicProperty } from "@/services/publicPortalService";
import { PropertyCard } from "@/components/property/PropertyCard";
import { PropertyInquiryModal } from "@/components/property/PropertyInquiryModal";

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

const TRANSACTION_TABS = [
  { label: "All Properties", value: "" },
  { label: "For Sale", value: "Sale" },
  { label: "For Rent", value: "Rent" },
  { label: "For Lease", value: "Lease" },
];

export function PublicListingsClient({
  initialProperties,
  initialPagination,
  topLocations,
  searchParams,
  agencyBranding,
}: PublicListingsClientProps) {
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
  const [sort, setSort] = useState(searchParams.sort || "featured");
  const [inquiryProperty, setInquiryProperty] =
    useState<SanitizedPublicProperty | null>(null);

  const activeAgencySlug = agencyBranding?.agencySlug || searchParams.agency;
  const activeAdminId = agencyBranding?.adminId || searchParams.adminId;

  const cityOptions = Array.from(
    new Set(
      [
        ...topLocations.map((loc) => loc?.trim()).filter(Boolean),
        ...initialProperties
          .map((p) => p.location?.city?.trim())
          .filter(Boolean),
        city.trim(),
      ].filter((c): c is string => Boolean(c)),
    ),
  );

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

    router.push(`/portal-listings?${query.toString()}`);
  };

  const handleReset = () => {
    setSearch("");
    setTransactionType("");
    setCategory("");
    setCity("");
    setBedrooms("");
    setSort("featured");
    applyFilters({
      search: "",
      transactionType: "",
      category: "",
      city: "",
      bedrooms: "",
      sort: "featured",
      page: undefined,
    });
  };

  const tenantQ = { agency: activeAgencySlug, adminId: activeAdminId };
  const selectCls =
    "w-full bg-transparent text-sm font-semibold text-slate-900 focus:outline-none appearance-none cursor-pointer truncate";
  const heroTitle =
    transactionType === "Sale"
      ? "Homes for sale"
      : transactionType === "Rent"
        ? "Homes for rent"
        : transactionType === "Lease"
          ? "Spaces for lease"
          : "Find your perfect property";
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
          { label: "Home", href: appendTenantQuery("/portal-properties", tenantQ) },
          { label: "Properties" },
        ]}
        eyebrow={agencyBranding?.agencyName ? `${agencyBranding.agencyName} listings` : "Verified listings"}
        title={heroTitle}
        subtitle="Explore residential homes, commercial spaces and plots — filter by city, type and budget."
        aside={
          <div className="flex flex-col items-end gap-3">
            <GlassStat value={initialPagination.total} label="Properties available" />
            {cityOptions.length > 0 && (
              <GlassStat value={cityOptions.length} label="Cities & localities" />
            )}
          </div>
        }
      />

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Floating filter bar */}
        <div className="relative z-20 -mt-12 sm:-mt-16 rounded-[28px] bg-white p-3 sm:p-4 shadow-[0_30px_70px_-30px_rgba(15,23,42,0.45)] border border-slate-200/70">
          <div className="flex flex-wrap items-center justify-between gap-3 px-1 pb-3">
            <div className="flex flex-wrap gap-1.5">
              {TRANSACTION_TABS.map((tab) => {
                const isActive =
                  transactionType.toLowerCase() === tab.value.toLowerCase();
                return (
                  <button
                    key={tab.label}
                    type="button"
                    onClick={() => {
                      setTransactionType(tab.value);
                      applyFilters({ transactionType: tab.value, page: undefined });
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
            <Link
              href={appendTenantQuery("/portal-projects", tenantQ)}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:border-slate-900 transition-colors"
            >
              <Building className="size-3.5" /> New projects
            </Link>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              applyFilters({ page: undefined });
            }}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr_1fr_auto] items-center gap-1 rounded-[22px] bg-slate-50 p-1.5"
          >
            <label className="flex items-center gap-3 rounded-[18px] px-3 py-2 hover:bg-white transition-colors">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white text-slate-700 shadow-sm">
                <Search className="size-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[11px] font-medium text-slate-500">Keyword</span>
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Title, locality, landmark"
                  className="w-full bg-transparent text-sm font-semibold text-slate-900 placeholder:text-slate-400 placeholder:font-medium focus:outline-none"
                />
              </span>
            </label>

            <label className="flex items-center gap-3 rounded-[18px] px-3 py-2 hover:bg-white transition-colors">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white text-slate-700 shadow-sm">
                <MapPin className="size-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[11px] font-medium text-slate-500">City</span>
                <select
                  value={city}
                  onChange={(e) => {
                    setCity(e.target.value);
                    applyFilters({ city: e.target.value, page: undefined });
                  }}
                  className={selectCls}
                >
                  <option value="">All cities</option>
                  {cityOptions.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </span>
            </label>

            <label className="flex items-center gap-3 rounded-[18px] px-3 py-2 hover:bg-white transition-colors">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white text-slate-700 shadow-sm">
                <Home className="size-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[11px] font-medium text-slate-500">Category</span>
                <select
                  value={category}
                  onChange={(e) => {
                    setCategory(e.target.value);
                    applyFilters({ category: e.target.value, page: undefined });
                  }}
                  className={selectCls}
                >
                  <option value="">All types</option>
                  <option value="Residential">Residential</option>
                  <option value="Commercial">Commercial</option>
                  <option value="Plot">Plot / Land</option>
                </select>
              </span>
            </label>

            <label className="flex items-center gap-3 rounded-[18px] px-3 py-2 hover:bg-white transition-colors">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white text-slate-700 shadow-sm">
                <BedDouble className="size-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[11px] font-medium text-slate-500">Bedrooms</span>
                <select
                  value={bedrooms}
                  onChange={(e) => {
                    setBedrooms(e.target.value);
                    applyFilters({ bedrooms: e.target.value, page: undefined });
                  }}
                  className={selectCls}
                >
                  <option value="">Any</option>
                  <option value="1">1 BHK</option>
                  <option value="2">2 BHK</option>
                  <option value="3">3 BHK</option>
                  <option value="4">4+ BHK</option>
                </select>
              </span>
            </label>

            <label className="flex items-center gap-3 rounded-[18px] px-3 py-2 hover:bg-white transition-colors">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white text-slate-700 shadow-sm">
                <ArrowUpDown className="size-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[11px] font-medium text-slate-500">Sort by</span>
                <select
                  value={sort}
                  onChange={(e) => {
                    setSort(e.target.value);
                    applyFilters({ sort: e.target.value, page: undefined });
                  }}
                  className={selectCls}
                >
                  <option value="featured">Featured</option>
                  <option value="price_asc">Price: low to high</option>
                  <option value="price_desc">Price: high to low</option>
                  <option value="newest">Newest</option>
                </select>
              </span>
            </label>

            <div className="flex gap-1.5 sm:col-span-2 lg:col-span-1">
              <button
                type="submit"
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-[18px] bg-slate-950 px-6 py-3.5 text-sm font-semibold text-white hover:bg-ink-green transition-colors cursor-pointer"
              >
                <SlidersHorizontal className="size-4" />
                Search
              </button>
              <button
                type="button"
                onClick={handleReset}
                title="Reset filters"
                aria-label="Reset filters"
                className="grid w-12 place-items-center rounded-[18px] bg-white border border-slate-200 text-slate-600 hover:text-slate-900 hover:border-slate-400 transition-colors cursor-pointer"
              >
                <RotateCcw className="size-4" />
              </button>
            </div>
          </form>
        </div>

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
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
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
              No properties match your filters
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              Try a different city, type or transaction filter.
            </p>
            <button
              type="button"
              onClick={handleReset}
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-ink-green cursor-pointer"
            >
              <RotateCcw className="size-4" /> Reset all filters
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
