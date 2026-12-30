import React from "react";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { headers } from "next/headers";
import {
  getPublicProjects,
  resolveAdminByHostOrSlug,
  getTopLocationsForTenant,
} from "@/services/publicPortalService";
import {
  buildRealEstateAgentJsonLd,
  getPortalPageMetadata,
  serializeJsonLd,
} from "@/lib/seo/portalMetadata";
import { PublicProjectsClient } from "./PublicProjectsClient";
import { isUnknownAgency } from "@/lib/publicTenant";
import { isPlatformHost } from "@/lib/domains/normalize";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { SiteShell } from "@/components/portal/site-ui";

export async function generateMetadata({
  searchParams,
}: PublicProjectsPageProps): Promise<Metadata> {
  const resolvedSearchParams = await searchParams;
  return getPortalPageMetadata({
    pageType: "projects",
    pathname: "/portal-projects",
    searchParams: resolvedSearchParams,
  });
}

interface PublicProjectsPageProps {
  searchParams: Promise<{
    adminId?: string;
    agency?: string;
    projectType?: string;
    category?: string;
    city?: string;
    locality?: string;
    configuration?: string;
    status?: string;
    budget?: string;
    featured?: string;
    search?: string;
    page?: string;
    limit?: string;
  }>;
}

export default async function PublicProjectsPage({
  searchParams,
}: PublicProjectsPageProps) {
  const resolvedSearchParams = await searchParams;
  const headerList = await headers();
  const host = (headerList.get("x-forwarded-host") || headerList.get("host") || "").split(",")[0].trim();
  // a client's own domain only ever shows that client, whatever ?agency= says
  const domainTenant = isPlatformHost(host) ? null : await resolveAdminByHostOrSlug(host);

  // 1. Explicit URL query parameter has HIGHEST priority (?agency=prasad or ?adminId=...)
  const tenantFromQuery = domainTenant
    ? domainTenant
    : resolvedSearchParams.agency
    ? await resolveAdminByHostOrSlug(resolvedSearchParams.agency)
    : resolvedSearchParams.adminId
      ? await resolveAdminByHostOrSlug(resolvedSearchParams.adminId)
      : null;

  // 2. Fallback to Host header only if no explicit agency query param was supplied
  const tenantFromHost = !tenantFromQuery && host
    ? await resolveAdminByHostOrSlug(host)
    : null;

  const agencyBranding = tenantFromQuery || tenantFromHost || null;
  if (isUnknownAgency({ agency: resolvedSearchParams.agency, host, resolved: tenantFromQuery })) notFound();

  if (
    !resolvedSearchParams.agency &&
    resolvedSearchParams.adminId &&
    agencyBranding?.agencySlug
  ) {
    const nextParams = new URLSearchParams();
    for (const [k, v] of Object.entries(resolvedSearchParams)) {
      if (v !== undefined && k !== "adminId" && k !== "agency") {
        nextParams.set(k, v);
      }
    }
    nextParams.set("agency", agencyBranding.agencySlug);
    redirect(`/portal-projects?${nextParams.toString()}`);
  }

  const targetAdminId =
    agencyBranding?.adminId ||
    resolvedSearchParams.adminId ||
    undefined;

  const data = await getPublicProjects({
    adminId: targetAdminId,
    projectType: resolvedSearchParams.projectType,
    category: resolvedSearchParams.category,
    city: resolvedSearchParams.city,
    locality: resolvedSearchParams.locality,
    configuration: resolvedSearchParams.configuration,
    status: resolvedSearchParams.status,
    budget: resolvedSearchParams.budget,
    search: resolvedSearchParams.search,
    featured: resolvedSearchParams.featured,
    page: resolvedSearchParams.page,
    limit: 12,
  });

  const topLocations = await getTopLocationsForTenant(targetAdminId);

  const rawHost = (
    headerList.get("x-forwarded-host") ||
    headerList.get("host") ||
    ""
  )
    .split(",")[0]
    .trim();
  const proto =
    (headerList.get("x-forwarded-proto") || "").split(",")[0].trim() ||
    (rawHost.includes("localhost") || rawHost.startsWith("127.0.0.1")
      ? "http"
      : "https");
  const pageUrl = rawHost ? `${proto}://${rawHost}/portal-projects` : undefined;
  const jsonLd = buildRealEstateAgentJsonLd({
    agencyBranding,
    url: pageUrl,
  });

  return (
    <SiteShell settings={agencyBranding?.settings}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      <PublicHeader
        agencyName={agencyBranding?.agencyName}
        agencySlug={agencyBranding?.agencySlug || resolvedSearchParams.agency}
        adminId={targetAdminId}
        settings={agencyBranding?.settings}
      />
      <main className="flex-1">
        <PublicProjectsClient
          initialProjects={data.projects}
          pagination={data.pagination}
          facets={data.facets}
          searchParams={resolvedSearchParams}
          agencyBranding={agencyBranding}
        />
      </main>
      <PublicFooter
        agencyName={agencyBranding?.agencyName}
        agencySlug={agencyBranding?.agencySlug || resolvedSearchParams.agency}
        adminId={targetAdminId}
        topLocations={topLocations}
        settings={agencyBranding?.settings}
      />
    </SiteShell>
  );
}
