import React from "react";
import type { Metadata } from "next";
import { buildPortalMetadata, resolvePortalTenant } from "@/lib/seo/portalMetadata";
import { getSiteContent } from "@/lib/siteContent";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import {
  resolveAdminByHostOrSlug,
  getTopLocationsForTenant,
} from "@/services/publicPortalService";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { PortalAboutClient } from "./PortalAboutClient";
import { SiteShell } from "@/components/portal/site-ui";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  searchParams,
}: PortalAboutPageProps): Promise<Metadata> {
  const sp = await searchParams;
  const tenant = await resolvePortalTenant(sp);
  const settings = tenant.agencyBranding?.settings;
  const extra = getSiteContent(settings).about;
  const company = settings?.branding?.companyName?.trim() || tenant.agencyBranding?.agencyName || "";
  const suffix =
    !tenant.isCustomDomain && sp.agency
      ? `?agency=${encodeURIComponent(sp.agency)}`
      : !tenant.isCustomDomain && sp.adminId
        ? `?adminId=${encodeURIComponent(sp.adminId)}`
        : "";
  return buildPortalMetadata({
    pageType: "custom-page",
    agencyBranding: tenant.agencyBranding,
    origin: tenant.origin,
    pathname: `/portal-about${suffix}`,
    isCustomDomain: tenant.isCustomDomain,
    overrides: {
      title: extra.seoTitle || (company ? `About ${company}` : "About Us | Verified Property Exchange"),
      description:
        extra.seoDescription ||
        extra.storyText.slice(0, 160) ||
        settings?.aboutUs?.story?.trim()?.slice(0, 160) ||
        "Learn about our real estate advisory, RERA compliance standards, mission, and track record.",
    },
  });
}

interface PortalAboutPageProps {
  searchParams: Promise<{
    adminId?: string;
    agency?: string;
  }>;
}

export default async function PortalAboutPage({
  searchParams,
}: PortalAboutPageProps) {
  const resolvedSearchParams = await searchParams;
  const headerList = await headers();
  const host = headerList.get("host") || "";

  // 1. Explicit URL query parameter has HIGHEST priority (?agency=... or ?adminId=...)
  const tenantFromQuery = resolvedSearchParams.agency
    ? await resolveAdminByHostOrSlug(resolvedSearchParams.agency)
    : resolvedSearchParams.adminId
      ? await resolveAdminByHostOrSlug(resolvedSearchParams.adminId)
      : null;

  // 2. Fallback to Host header if no explicit query param was supplied
  const tenantFromHost =
    !tenantFromQuery && host ? await resolveAdminByHostOrSlug(host) : null;

  const agencyBranding = tenantFromQuery || tenantFromHost || null;

  if (
    !resolvedSearchParams.agency &&
    resolvedSearchParams.adminId &&
    agencyBranding?.agencySlug
  ) {
    redirect(`/portal-about?agency=${encodeURIComponent(agencyBranding.agencySlug)}`);
  }

  const targetAdminId =
    agencyBranding?.adminId || resolvedSearchParams.adminId || undefined;
  const topLocations = await getTopLocationsForTenant(targetAdminId);

  return (
    <SiteShell settings={agencyBranding?.settings}>
      <PublicHeader
        agencyName={agencyBranding?.agencyName}
        agencySlug={agencyBranding?.agencySlug || resolvedSearchParams.agency}
        adminId={targetAdminId}
        settings={agencyBranding?.settings}
      />
      <main className="flex-1">
        <PortalAboutClient agencyBranding={agencyBranding} />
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
