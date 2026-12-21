"use client";

/**
 * The property filter bar of the public website (transaction tabs, Keyword,
 * City, Category, Bedrooms, Sort by, Search and Reset, plus a "New projects"
 * link). Used on the Listings page and on every home template, so visitors
 * get the same search everywhere. Searching opens /portal-listings with the
 * chosen filters.
 */

import { startSiteNavigation } from "@/components/portal/SiteNavLoader";
import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpDown,
  BedDouble,
  Building,
  Home,
  MapPin,
  RotateCcw,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { appendTenantQuery, uniqueLocationNames } from "@/lib/portalUtils";
import { StyledSelect } from "@/components/portal/StyledSelect";

const CATEGORY_OPTIONS = [
  { value: "", label: "All types" },
  { value: "Residential", label: "Residential" },
  { value: "Commercial", label: "Commercial" },
  { value: "Plot", label: "Plot / Land" },
];

const BEDROOM_OPTIONS = [
  { value: "", label: "Any" },
  { value: "1", label: "1 BHK" },
  { value: "2", label: "2 BHK" },
  { value: "3", label: "3 BHK" },
  { value: "4", label: "4+ BHK" },
];

const SORT_OPTIONS = [
  { value: "featured", label: "Featured" },
  { value: "price_asc", label: "Price: low to high" },
  { value: "price_desc", label: "Price: high to low" },
  { value: "newest", label: "Newest" },
];

export interface PropertyFilterValues {
  search: string;
  transactionType: string;
  category: string;
  city: string;
  bedrooms: string;
  sort: string;
}

export const EMPTY_PROPERTY_FILTERS: PropertyFilterValues = {
  search: "",
  transactionType: "",
  category: "",
  city: "",
  bedrooms: "",
  sort: "featured",
};

const TRANSACTION_TABS = [
  { label: "All Properties", value: "" },
  { label: "For Sale", value: "Sale" },
  { label: "For Rent", value: "Rent" },
  { label: "For Lease", value: "Lease" },
];

interface PropertyFilterBarProps {
  tenant: { agency?: string; adminId?: string };
  /** Cities offered in the City dropdown (duplicates in any letter case are merged). */
  cities?: Array<string | undefined>;
  initial?: Partial<PropertyFilterValues>;
  /**
   * Listings page: tabs and dropdowns apply immediately. Home page: choices
   * are collected and applied when the visitor presses Search.
   */
  autoApply?: boolean;
  className?: string;
}

export function PropertyFilterBar({
  tenant,
  cities = [],
  initial,
  autoApply = false,
  className = "",
}: PropertyFilterBarProps) {
  const router = useRouter();
  const [values, setValues] = useState<PropertyFilterValues>({
    ...EMPTY_PROPERTY_FILTERS,
    ...Object.fromEntries(
      Object.entries(initial || {}).filter(([, v]) => v !== undefined && v !== null),
    ),
  });

  const cityOptions = uniqueLocationNames([...cities, values.city]);

  const apply = (next: PropertyFilterValues) => {
    const query = new URLSearchParams();
    if (next.search) query.set("search", next.search);
    if (next.transactionType) query.set("transactionType", next.transactionType);
    if (next.category) query.set("category", next.category);
    if (next.city) query.set("city", next.city);
    if (next.bedrooms) query.set("bedrooms", next.bedrooms);
    if (next.sort) query.set("sort", next.sort);
    if (tenant.agency) query.set("agency", tenant.agency);
    else if (tenant.adminId) query.set("adminId", tenant.adminId);
    startSiteNavigation(`/portal-listings?${query.toString()}`);
    router.push(`/portal-listings?${query.toString()}`);
  };

  /** Update one filter; on the Listings page it applies straight away. */
  const change = (key: keyof PropertyFilterValues, value: string) => {
    const next = { ...values, [key]: value };
    setValues(next);
    if (autoApply) apply(next);
  };

  const reset = () => {
    setValues(EMPTY_PROPERTY_FILTERS);
    if (autoApply) apply(EMPTY_PROPERTY_FILTERS);
  };

  // Phones: compact 2-column grid without the round icon badges, so the whole
  // bar fits on one screen. sm+: the roomier layout with icons.
  const fieldCls =
    "flex min-w-0 items-center gap-3 rounded-[16px] sm:rounded-[18px] bg-white sm:bg-transparent px-3 py-2 transition-all hover:bg-white focus-within:bg-white focus-within:shadow-[0_10px_28px_-14px_rgba(15,23,42,0.4)]";
  const iconCls =
    "hidden sm:grid size-10 shrink-0 place-items-center rounded-full bg-white text-slate-700 shadow-sm";

  return (
    <div
      className={`property-filter-bar rounded-[24px] sm:rounded-[28px] bg-white p-2.5 sm:p-4 shadow-[0_30px_70px_-30px_rgba(15,23,42,0.45)] border border-slate-200/70 text-left ${className}`}
    >
      <div className="flex items-center justify-between gap-2 sm:gap-3 px-0.5 sm:px-1 pb-2.5 sm:pb-3">
        {/* Phones: one swipeable row of tabs instead of wrapping to 2-3 rows */}
        <div className="-mx-0.5 flex min-w-0 gap-1.5 overflow-x-auto px-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:flex-wrap sm:overflow-visible">
          {TRANSACTION_TABS.map((tab) => {
            const isActive =
              values.transactionType.toLowerCase() === tab.value.toLowerCase();
            return (
              <button
                key={tab.label}
                type="button"
                onClick={() => change("transactionType", tab.value)}
                className={`shrink-0 whitespace-nowrap rounded-full px-3.5 sm:px-4 py-2 text-xs font-semibold transition-all cursor-pointer ${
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
          href={appendTenantQuery("/portal-projects", tenant)}
          aria-label="New projects"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-slate-200 px-3 sm:px-4 py-2 text-xs font-semibold text-slate-700 hover:border-slate-900 transition-colors"
        >
          <Building className="size-3.5" />
          <span className="hidden min-[400px]:inline">New projects</span>
        </Link>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          apply(values);
        }}
        className="grid grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr_1fr_auto] items-center gap-1.5 sm:gap-1 rounded-[20px] sm:rounded-[22px] bg-slate-100/80 sm:bg-slate-50 p-1.5"
      >
        <label className={`${fieldCls} col-span-2 lg:col-span-1`}>
          <span className={iconCls}>
            <Search className="size-4" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[11px] font-medium text-slate-500">Keyword</span>
            <input
              type="text"
              value={values.search}
              onChange={(e) => setValues((v) => ({ ...v, search: e.target.value }))}
              placeholder="Title, locality, landmark"
              className="w-full bg-transparent text-base sm:text-sm font-semibold text-slate-900 placeholder:text-slate-400 placeholder:font-medium focus:outline-none"
            />
          </span>
        </label>

        <label className={fieldCls}>
          <span className={iconCls}>
            <MapPin className="size-4" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[11px] font-medium text-slate-500">City</span>
            <StyledSelect
              variant="bare"
              ariaLabel="City"
              value={values.city}
              onChange={(v) => change("city", v)}
              options={[{ value: "", label: "All cities" }, ...cityOptions.map((c) => ({ value: c, label: c }))]}
            />
          </span>
        </label>

        <label className={fieldCls}>
          <span className={iconCls}>
            <Home className="size-4" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[11px] font-medium text-slate-500">Category</span>
            <StyledSelect
              variant="bare"
              ariaLabel="Category"
              value={values.category}
              onChange={(v) => change("category", v)}
              options={CATEGORY_OPTIONS}
            />
          </span>
        </label>

        <label className={fieldCls}>
          <span className={iconCls}>
            <BedDouble className="size-4" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[11px] font-medium text-slate-500">Bedrooms</span>
            <StyledSelect
              variant="bare"
              ariaLabel="Bedrooms"
              value={values.bedrooms}
              onChange={(v) => change("bedrooms", v)}
              options={BEDROOM_OPTIONS}
            />
          </span>
        </label>

        <label className={fieldCls}>
          <span className={iconCls}>
            <ArrowUpDown className="size-4" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[11px] font-medium text-slate-500">Sort by</span>
            <StyledSelect
              variant="bare"
              ariaLabel="Sort by"
              value={values.sort}
              onChange={(v) => change("sort", v)}
              options={SORT_OPTIONS}
            />
          </span>
        </label>

        <div className="col-span-2 flex gap-1.5 lg:col-span-1">
          <button
            type="submit"
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-[16px] sm:rounded-[18px] bg-slate-950 px-6 py-3 sm:py-3.5 text-sm font-semibold text-white hover:bg-ink-green transition-colors cursor-pointer"
          >
            <SlidersHorizontal className="size-4" />
            Search
          </button>
          <button
            type="button"
            onClick={reset}
            title="Reset filters"
            aria-label="Reset filters"
            className="grid w-12 place-items-center rounded-[18px] bg-white border border-slate-200 text-slate-600 hover:text-slate-900 hover:border-slate-400 transition-colors cursor-pointer"
          >
            <RotateCcw className="size-4" />
          </button>
        </div>
      </form>
    </div>
  );
}
