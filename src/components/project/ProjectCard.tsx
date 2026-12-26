"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { useSiteText } from "@/components/portal/SiteTextProvider";
import {
  ArrowUpRight,
  Layers,
  MapPin,
  Mail,
  Maximize2,
  ShieldCheck,
  Phone,
  Building2,
  Home,
} from "lucide-react";
import { SanitizedPublicProject } from "@/services/publicPortalService";
import { appendTenantQuery, formatPrice, resolvePortalTenant } from "@/lib/portalUtils";
import { isPlatformHost } from "@/lib/domains/normalize";
import { ShareLinkButton } from "@/components/common/ShareLinkButton";
import { motion } from "motion/react";

interface ProjectCardProps {
  project: SanitizedPublicProject;
  agencySlug?: string;
  isCustomDomain?: boolean;
  onEnquireClick?: (project: SanitizedPublicProject) => void;
}

export function ProjectCard({
  project,
  agencySlug,
  isCustomDomain,
  onEnquireClick,
}: ProjectCardProps) {
  const [onCustomDomain, setOnCustomDomain] = React.useState(
    Boolean(isCustomDomain),
  );

  React.useEffect(() => {
    if (isCustomDomain !== undefined) {
      setOnCustomDomain(isCustomDomain);
      return;
    }
    if (typeof window !== "undefined") {
      setOnCustomDomain(!isPlatformHost(window.location.hostname));
    }
  }, [isCustomDomain]);

  const tenant = resolvePortalTenant({
    isCustomDomain: onCustomDomain,
    agencySlug: agencySlug || project.agency?.agencySlug,
    adminId: project.agency?.adminId,
  });
  const projectUrl = appendTenantQuery(
    `/portal-projects/${project.slug || project.id}`,
    tenant,
  );

  const w = useSiteText();
  const priceDisplay =
    project.pricingMode === "per_sqft" && project.pricePerUnitArea
      ? `₹ ${project.pricePerUnitArea.toLocaleString("en-IN")} / sq.ft`
      : project.price
        ? w("pw_pc_from", { price: formatPrice(project.price) })
        : w("pw_pc_price_na");
  const pretty = (v?: string) => (v || "").replace(/_/g, " ");
  const configurations = Array.from(new Set(project.content.configurations.map((c) => c.name)));
  const city = project.location?.city || "";
  // the full address arrives only when it is ticked "Show on website"
  const area = (project.content.locality || project.location?.landmark || project.location?.address || "").trim();
  const placeLine =
    city && !area.toLowerCase().includes(city.toLowerCase()) ? [area, city].filter(Boolean).join(", ") : area;

  return (
    <div className="h-full">
      <motion.article
        className="group relative h-full flex flex-col overflow-hidden rounded-[28px] bg-white border border-slate-200/70"
      >
        {/* Image with overlay title */}
        <Link
          href={projectUrl}
          className="relative m-2 block aspect-[4/3] overflow-hidden rounded-[22px] bg-deep-green"
        >
          {project.media?.coverImage ? (
            <Image
              src={project.media.coverImage}
              alt={project.name}
              fill
              sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
              className="object-cover"
              unoptimized={!/^\/api\/files\/[\w-]+$/.test(project.media.coverImage)}
            />
          ) : (
            <div className="grid h-full w-full place-items-center">
              <Building2 className="size-14 text-white/30" strokeWidth={1.2} />
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" />

          <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
            <span className="rounded-full bg-white/90 backdrop-blur px-3 py-1 text-[11px] font-semibold capitalize text-slate-900">
              {pretty(project.constructionStatus) || w("pw_pc_status")}
            </span>
            {project.reraNumber && w("pw_pc_rera") && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/90 px-2.5 py-1 text-[10px] font-semibold text-white">
                <ShieldCheck className="size-3" /> {w("pw_pc_rera")}
              </span>
            )}
          </div>
          <div className="absolute right-3 top-3 z-10 flex items-center gap-1.5">
            <ShareLinkButton
              path={projectUrl}
              title={project.name}
              tooltip="Share project"
              className="grid size-9 place-items-center rounded-full bg-white/15 backdrop-blur-md border border-white/30 text-white hover:bg-white/30 transition cursor-pointer"
            />
            <span className="grid size-9 place-items-center rounded-full bg-white/15 backdrop-blur-md border border-white/30 text-white transition-transform group-hover:rotate-45">
              <ArrowUpRight className="size-4" />
            </span>
          </div>

          <div className="absolute inset-x-0 bottom-0 p-4 text-white">
            {project.developerName && (
              <div className="text-[10px] font-medium uppercase tracking-[0.14em] text-white/70">
                {project.developerName}
              </div>
            )}
            <h3 className="text-lg font-semibold leading-snug line-clamp-1">{project.name}</h3>
          </div>
        </Link>

        {/* Body */}
        <div className="flex flex-1 flex-col px-5 pb-5 pt-3">
          {placeLine && (
            <p title={placeLine} className="mb-3 flex items-center gap-1.5 text-sm text-slate-600">
              <MapPin className="size-4 shrink-0 text-[#f04e37]" strokeWidth={1.8} />
              <span className="truncate">{placeLine}</span>
            </p>
          )}
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1.5 font-medium capitalize text-slate-600">
              <Building2 className="size-3.5" /> {pretty(project.category)}
            </span>
            {(configurations.length > 0
              ? [
                  configurations.slice(0, 3).join(", ") +
                    (configurations.length > 3 ? ` +${configurations.length - 3}` : ""),
                ]
              : pretty(project.projectType).toLowerCase() !== pretty(project.category).toLowerCase()
                ? [pretty(project.projectType)]
                : []
            ).map((text) => (
              <span
                key={text}
                title={configurations.join(", ") || undefined}
                className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1.5 font-medium text-slate-600"
              >
                <Home className="size-3.5 shrink-0" /> {text}
              </span>
            ))}
            {project.totalUnits ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1.5 font-medium text-slate-600">
                <Layers className="size-3.5" /> {w("pw_pc_units", { n: project.totalUnits })}
              </span>
            ) : null}
            {project.carpetArea ? (
              <span
                className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1.5 font-medium text-slate-600"
                title={project.areaDescription || undefined}
              >
                <Maximize2 className="size-3.5" /> {w("pw_pc_sqft", { n: project.carpetArea.toLocaleString("en-IN") })}
              </span>
            ) : null}
          </div>

          {(project.agency?.agencyName || project.agency?.phone) && (
            <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
              <span className="flex min-w-0 items-center gap-1.5 truncate">
                <Building2 className="size-3.5 shrink-0" strokeWidth={1.6} />
                <span className="truncate font-medium text-slate-700">
                  {project.agency?.agencyName || w("pw_card_agency")}
                </span>
              </span>
              {project.agency?.phone ? (
                <a
                  href={`tel:${project.agency.phone}`}
                  className="flex shrink-0 items-center gap-1 font-semibold text-slate-700 hover:text-ink-green"
                >
                  <Phone className="size-3.5" strokeWidth={1.8} />
                  {project.agency.phone}
                </a>
              ) : project.agency?.email ? (
                <a
                  href={`mailto:${project.agency.email}`}
                  className="flex shrink-0 items-center gap-1 font-medium text-slate-700 hover:text-ink-green truncate max-w-[140px]"
                >
                  <Mail className="size-3.5 shrink-0" strokeWidth={1.8} />
                  <span className="truncate">{project.agency.email}</span>
                </a>
              ) : null}
            </div>
          )}

          <div className="mt-auto space-y-3 pt-5">
            <div className="text-lg font-semibold tracking-tight text-slate-900 truncate">
              {priceDisplay}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  if (onEnquireClick) {
                    onEnquireClick(project);
                  } else {
                    window.location.href = `${projectUrl}#contact`;
                  }
                }}
                className="rounded-full border border-slate-300 px-3 py-2.5 text-[13px] font-semibold text-slate-700 hover:border-slate-900 hover:text-slate-900 transition-colors cursor-pointer"
              >
                {w("pw_en_Project")}
              </button>
              <Link
                href={projectUrl}
                aria-label={`${w("pw_pc_view")}: ${project.name}`}
                className="rounded-full bg-slate-900 px-3 py-2.5 text-center text-[13px] font-semibold text-white hover:bg-ink-green transition-colors"
              >
                {w("pw_pc_view")}
              </Link>
            </div>
          </div>
        </div>
      </motion.article>
    </div>
  );
}
