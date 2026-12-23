"use client";

import { startSiteNavigation } from "@/components/portal/SiteNavLoader";
import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Building, ChevronRight } from "lucide-react";
import { GlassStat, PageHero, Reveal } from "@/components/portal/site-ui";
import { SanitizedPublicProject } from "@/services/publicPortalService";
import { ProjectCard } from "@/components/project/ProjectCard";
import { ProjectInquiryModal } from "@/components/project/ProjectInquiryModal";
import { SocialMediaShowcase } from "@/components/portal/SocialMediaShowcase";
import { normalizeSocialMediaUrls } from "@/lib/socialMediaUtils";
import { appendTenantQuery } from "@/lib/portalUtils";
import { menuPageHeading } from "@/lib/siteContent";
import { useSiteText } from "@/components/portal/SiteTextProvider";

interface PublicProjectsClientProps {
  initialProjects: SanitizedPublicProject[];
  searchParams: {
    agency?: string;
    adminId?: string;
    projectType?: string;
    city?: string;
    featured?: string;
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
  searchParams,
  agencyBranding,
}: PublicProjectsClientProps) {
  const router = useRouter();
  const [inquiryProject, setInquiryProject] =
    useState<SanitizedPublicProject | null>(null);

  const [activeType, setActiveType] = useState<string>(
    searchParams.projectType || ""
  );

  const agencyParam = agencyBranding?.agencySlug || searchParams.agency;
  const adminParam = agencyBranding?.adminId || searchParams.adminId;
  const tenant = { agency: agencyParam, adminId: adminParam };

  const handleTypeFilter = (type: string) => {
    setActiveType(type);
    const q = new URLSearchParams();
    if (type) q.set("projectType", type);
    if (agencyParam) q.set("agency", agencyParam);
    if (adminParam) q.set("adminId", adminParam);
    startSiteNavigation(`/portal-projects?${q.toString()}`);
    router.push(`/portal-projects?${q.toString()}`);
  };

  const w = useSiteText();
  const projectTypes = [
    { label: w("pw_pp_type_all"), value: "" },
    { label: w("pw_pp_type_res"), value: "Residential" },
    { label: w("pw_pp_type_com"), value: "Commercial" },
    { label: w("pw_pp_type_mixed"), value: "Mixed-Use" },
    { label: w("pw_pp_type_plot"), value: "Plotted" },
  ].filter((t) => t.label);

  // own menu: the link that opened this page can set its own heading (Navbar Control)
  const menuHeading = menuPageHeading(agencyBranding?.settings, "/portal-projects", searchParams);
  const defaultSubtitle = agencyBranding?.agencyName
    ? w("pw_pp_subtitle", { company: agencyBranding.agencyName })
    : w("pw_pp_subtitle_plain");
  const heroSubtitle = menuHeading?.text === "-" ? "" : menuHeading?.text || defaultSubtitle;

  const cityCount = new Set(
    initialProjects.map((p) => p.location?.city?.trim().toLowerCase()).filter(Boolean),
  ).size;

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
              <GlassStat value={initialProjects.length} label={w("pw_pp_stat_projects")} />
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
        {/* Filter pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {projectTypes.map((tab) => {
            const isActive = activeType === tab.value;
            return (
              <button
                key={tab.value}
                type="button"
                onClick={() => handleTypeFilter(tab.value)}
                className={`rounded-full px-5 py-2.5 text-sm font-semibold whitespace-nowrap transition-all cursor-pointer border ${
                  isActive
                    ? "bg-slate-900 text-white border-slate-900 shadow-md"
                    : "bg-white text-slate-600 border-slate-200 hover:border-slate-400"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <AnimatePresence mode="wait">
          {initialProjects.length > 0 ? (
            <motion.div
              key={activeType}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6"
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
            </motion.div>
          ) : (
            <div className="rounded-[32px] bg-white border border-dashed border-slate-300 p-12 text-center">
              <span className="mx-auto grid size-16 place-items-center rounded-full bg-slate-100">
                <Building className="size-7 text-slate-500" strokeWidth={1.5} />
              </span>
              <h3 className="mt-4 text-lg font-semibold text-slate-900">
                {w("pw_pp_empty_title")}
              </h3>
              <p className="mt-1 text-sm text-slate-500">
                {w("pw_pp_empty_text")}
              </p>
              <button
                type="button"
                onClick={() => handleTypeFilter("")}
                className="mt-5 rounded-full bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-ink-green cursor-pointer"
              >
                {w("pw_pp_empty_btn")}
              </button>
            </div>
          )}
        </AnimatePresence>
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

      {/* Inquiry Modal */}
      <ProjectInquiryModal
        isOpen={Boolean(inquiryProject)}
        onClose={() => setInquiryProject(null)}
        project={
          inquiryProject
            ? {
                id: inquiryProject.id,
                name: inquiryProject.name,
                projectCode: inquiryProject.projectId,
                location: inquiryProject.location,
                brochureUrl: inquiryProject.media?.brochureUrl,
              }
            : null
        }
        adminId={adminParam}
      />
    </div>
  );
}
