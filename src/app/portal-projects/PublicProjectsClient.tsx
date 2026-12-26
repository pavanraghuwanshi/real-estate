"use client";

import { startSiteNavigation } from "@/components/portal/SiteNavLoader";
import React, { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Building, ChevronLeft, ChevronRight, Search } from "lucide-react";
import { GlassStat, PageHero, Reveal } from "@/components/portal/site-ui";
import { SanitizedPublicProject } from "@/services/publicPortalService";
import { ProjectCard } from "@/components/project/ProjectCard";
import { ProjectEnquiryDialog } from "@/components/project/ProjectEnquiry";
import { StyledSelect } from "@/components/portal/StyledSelect";
import { AGENCY_LEGAL_META } from "@/lib/agencyLegal";
import { BUDGET_RANGES, type ProjectFacets } from "@/lib/projectContent";
import { SocialMediaShowcase } from "@/components/portal/SocialMediaShowcase";
import { normalizeSocialMediaUrls } from "@/lib/socialMediaUtils";
import { appendTenantQuery } from "@/lib/portalUtils";
import { menuPageHeading } from "@/lib/siteContent";
import { useSiteText } from "@/components/portal/SiteTextProvider";

interface PublicProjectsClientProps {
  initialProjects: SanitizedPublicProject[];
  pagination: { page: number; total: number; totalPages: number };
  facets: ProjectFacets;
  searchParams: {
    agency?: string;
    adminId?: string;
    projectType?: string;
    category?: string;
    city?: string;
    locality?: string;
    configuration?: string;
    status?: string;
    budget?: string;
    search?: string;
    featured?: string;
    page?: string;
  };
  agencyBranding?: {
    adminId: string;
    agencyName: string;
    agencySlug: string;
    settings?: any;
  } | null;
}

export function PublicProjectsClient({
  initialProjects,
  pagination,
  facets,
  searchParams,
  agencyBranding,
}: PublicProjectsClientProps) {
  const router = useRouter();
  const [inquiryProject, setInquiryProject] =
    useState<SanitizedPublicProject | null>(null);

  const [pending, startTransition] = useTransition();

  const agencyParam = agencyBranding?.agencySlug || searchParams.agency;
  const adminParam = agencyBranding?.adminId || searchParams.adminId;
  const tenant = { agency: agencyParam, adminId: adminParam };

  /** Address of this page with some filters changed (always back to page 1). */
  const hrefWith = (changes: Partial<PublicProjectsClientProps["searchParams"]>) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...searchParams, page: undefined, ...changes })) {
      if (typeof v === "string" && v) q.set(k, v);
    }
    const text = q.toString();
    return text ? `/portal-projects?${text}` : "/portal-projects";
  };
  const go = (changes: Partial<PublicProjectsClientProps["searchParams"]>) => {
    const href = hrefWith(changes);
    startSiteNavigation(href);
    startTransition(() => router.push(href, { scroll: false }));
  };
  const NO_FILTERS = {
    projectType: "",
    category: "",
    city: "",
    locality: "",
    configuration: "",
    status: "",
    budget: "",
    search: "",
    featured: "",
  };
  const hasFilters = Object.keys(NO_FILTERS).some((k) => searchParams[k as keyof typeof NO_FILTERS]);

  const w = useSiteText();
  const categoryText: Record<string, string> = {
    residential: w("pw_pp_type_res"),
    commercial: w("pw_pp_type_com"),
    industrial: w("pw_pp_type_ind"),
    warehousing: w("pw_pp_type_ware"),
    investment: w("pw_pp_type_inv"),
    "mixed-use": w("pw_pp_type_mixed"),
    plotted: w("pw_pp_type_plot"),
  };
  // only categories that have projects, so no filter leads to an empty page
  const categories = [
    { label: w("pw_pp_type_all"), value: "" },
    ...facets.categories.map((c) => ({ label: categoryText[c.toLowerCase()] ?? c, value: c })),
  ].filter((t) => t.label);
  const activeCategory = (searchParams.category || searchParams.projectType || "").toLowerCase();

  const option = (value: string) => ({ value, label: value });
  const selects = [
    { key: "city" as const, any: w("pw_pp_f_city"), options: facets.cities.map(option) },
    { key: "locality" as const, any: w("pw_pp_f_locality"), options: facets.localities.map(option) },
    { key: "budget" as const, any: w("pw_pp_f_budget"), options: BUDGET_RANGES.map((b) => ({ ...b })) },
    {
      key: "configuration" as const,
      any: w("pw_pp_f_config"),
      options: facets.configurations.map(option),
    },
    { key: "status" as const, any: w("pw_pp_f_status"), options: facets.statuses.map(option) },
  ].filter((s) => s.options.length > 0);

  // own menu: the link that opened this page can set its own heading (Navbar Control)
  const menuHeading = menuPageHeading(agencyBranding?.settings, "/portal-projects", searchParams);
  const defaultSubtitle = agencyBranding?.agencyName
    ? w("pw_pp_subtitle", { company: agencyBranding.agencyName })
    : w("pw_pp_subtitle_plain");
  const heroSubtitle = menuHeading?.text === "-" ? "" : menuHeading?.text || defaultSubtitle;

  const cityCount = facets.cities.length;

  return (
    <div className="pb-10 space-y-12">
      <PageHero
        crumbs={[
          { label: w("pw_crumb_home"), href: appendTenantQuery("/portal-properties", tenant) },
          { label: w("pw_pp_crumb") },
        ]}
        eyebrow={w("pw_pp_eyebrow") || undefined}
        title={
          menuHeading?.title ? (
            menuHeading.title
          ) : (
            <>
              {w("pw_pp_title")} <span className="font-light">{w("pw_pp_title_light")}</span> {w("pw_pp_title_end")}
            </>
          )
        }
        subtitle={heroSubtitle || undefined}
        aside={
          initialProjects.length > 0 ? (
            <div className="flex flex-col items-end gap-3">
              <GlassStat value={pagination.total} label={w("pw_pp_stat_projects")} />
              {cityCount > 0 && <GlassStat value={cityCount} label={w("pw_pp_stat_cities")} />}
            </div>
          ) : undefined
        }
      >
        {w("pw_pp_browse") && (
          <Link
            href={appendTenantQuery("/portal-listings", tenant)}
            className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-slate-900 hover:bg-brass hover:text-white transition-colors"
          >
            {w("pw_pp_browse")} <ChevronRight className="size-4" />
          </Link>
        )}
      </PageHero>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Categories */}
        <nav aria-label={w("pw_pp_type_all")} className="flex items-center gap-2 overflow-x-auto pb-1">
          {categories.map((c) => {
            const active = activeCategory === c.value.toLowerCase();
            return (
              <Link
                key={c.value}
                href={hrefWith({ category: c.value, projectType: "" })}
                scroll={false}
                aria-current={active ? "page" : undefined}
                className={`rounded-full border px-5 py-2.5 text-sm font-semibold whitespace-nowrap transition-colors ${
                  active
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-200 bg-white text-slate-600 hover:border-slate-400"
                }`}
              >
                {c.label}
              </Link>
            );
          })}
        </nav>

        {/* Search and filters */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
          <form
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              go({ search: String(new FormData(e.currentTarget).get("search") || "").trim() });
            }}
            className="relative col-span-2 sm:col-span-3 lg:col-span-6"
          >
            <input
              key={searchParams.search || ""}
              type="search"
              name="search"
              defaultValue={searchParams.search || ""}
              placeholder={w("pw_pp_search")}
              aria-label={w("pw_pp_search")}
              className="h-12 w-full rounded-full border border-slate-200 bg-white pl-5 pr-14 text-sm text-slate-900 placeholder:text-slate-500 focus:border-slate-900 focus:outline-none"
            />
            <button
              type="submit"
              aria-label={w("pw_pp_search")}
              className="absolute right-1.5 top-1.5 grid size-9 place-items-center rounded-full bg-slate-900 text-white hover:bg-ink-green cursor-pointer"
            >
              <Search className="size-4" />
            </button>
          </form>
          {selects.map((s) => (
            <StyledSelect
              key={s.key}
              value={searchParams[s.key] || ""}
              onChange={(value) => go({ [s.key]: value })}
              options={[{ value: "", label: s.any }, ...s.options]}
              ariaLabel={s.any}
            />
          ))}
          {hasFilters && (
            <button
              type="button"
              onClick={() => go(NO_FILTERS)}
              className="text-sm font-semibold text-slate-700 underline underline-offset-4 hover:text-slate-900 cursor-pointer"
            >
              {w("pw_pp_f_clear")}
            </button>
          )}
        </div>

        <p aria-live="polite" className="text-sm text-slate-600">
          {pagination.total === 1 ? w("pw_pp_count_one") : w("pw_pp_count", { n: pagination.total })}
        </p>

        {initialProjects.length > 0 ? (
          <div
            className={`grid grid-cols-1 gap-4 transition-opacity sm:grid-cols-2 sm:gap-6 lg:grid-cols-3 ${
              pending ? "opacity-60" : ""
            }`}
          >
            {initialProjects.map((project, idx) => (
              <Reveal key={project.id} delay={Math.min(idx, 6) * 0.05}>
                <ProjectCard
                  project={project}
                  agencySlug={agencyParam}
                  onEnquireClick={(p) => setInquiryProject(p)}
                />
              </Reveal>
            ))}
          </div>
        ) : (
          <div className="rounded-[32px] border border-dashed border-slate-300 bg-white p-12 text-center">
            <span className="mx-auto grid size-16 place-items-center rounded-full bg-slate-100">
              <Building className="size-7 text-slate-500" strokeWidth={1.5} />
            </span>
            <h3 className="mt-4 text-lg font-semibold text-slate-900">{w("pw_pp_empty_title")}</h3>
            <p className="mt-1 text-sm text-slate-500">{w("pw_pp_empty_text")}</p>
            <button
              type="button"
              onClick={() => go(NO_FILTERS)}
              className="mt-5 rounded-full bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-ink-green cursor-pointer"
            >
              {w("pw_pp_empty_btn")}
            </button>
          </div>
        )}

        {pagination.totalPages > 1 && (
          <nav aria-label={w("pw_pp_crumb")} className="flex items-center justify-center gap-4 text-sm font-semibold">
            {pagination.page > 1 && (
              <Link
                href={hrefWith({ page: String(pagination.page - 1) })}
                rel="prev"
                className="inline-flex items-center gap-1 rounded-full border border-slate-300 bg-white px-4 py-2.5 hover:border-slate-900"
              >
                <ChevronLeft className="size-4" /> {w("pw_pp_prev")}
              </Link>
            )}
            <span className="font-medium text-slate-600">
              {w("pw_pp_page", { page: pagination.page, pages: pagination.totalPages })}
            </span>
            {pagination.page < pagination.totalPages && (
              <Link
                href={hrefWith({ page: String(pagination.page + 1) })}
                rel="next"
                className="inline-flex items-center gap-1 rounded-full border border-slate-300 bg-white px-4 py-2.5 hover:border-slate-900"
              >
                {w("pw_pp_next")} <ChevronRight className="size-4" />
              </Link>
            )}
          </nav>
        )}
      </div>

      {/* Social Media / Video Walkthrough Showcase */}
      <SocialMediaShowcase
        heading={w("pw_pp_videos")}
        items={initialProjects.flatMap((p) =>
          normalizeSocialMediaUrls(
            p.media?.socialMediaUrls,
            p.media?.socialMediaUrl,
          ).map((url, idx) => ({
            id: `${p.id}-social-${idx}`,
            title: p.name,
            subtitle: `${p.location?.city || ""}${p.developerName ? ` • ${p.developerName}` : ""}`,
            socialMediaUrl: url,
            fallbackImageUrl: p.media?.coverImage || p.media?.images?.[0],
          })),
        )}
        channelUrl={agencyBranding?.settings?.socialLinks?.youtube}
      />

      <ProjectEnquiryDialog
        enquiry={
          inquiryProject && {
            type: "Project",
            project: {
              id: inquiryProject.id,
              name: inquiryProject.name,
              city: inquiryProject.location.city,
              configurations: Array.from(new Set(inquiryProject.content.configurations.map((c) => c.name))),
              pageUrl: `${window.location.origin}${appendTenantQuery(
                `/portal-projects/${inquiryProject.slug}`,
                { agency: searchParams.agency },
              )}`,
            },
          }
        }
        context={{
          adminId: adminParam || inquiryProject?.agency?.adminId,
          companyName: agencyBranding?.settings?.branding?.companyName?.trim() || agencyBranding?.agencyName,
          whatsappNumber: agencyBranding?.settings?.contact?.whatsappNumber,
          privacyHref: agencyBranding?.settings?.legalLinks?.privacy
            ? appendTenantQuery(AGENCY_LEGAL_META.privacy.path, { agency: searchParams.agency })
            : undefined,
        }}
        onClose={() => setInquiryProject(null)}
      />
    </div>
  );
}
