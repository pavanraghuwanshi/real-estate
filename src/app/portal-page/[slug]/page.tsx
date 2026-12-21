import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  getTopLocationsForTenant,
} from "@/services/publicPortalService";
import {
  buildPortalMetadata,
  resolvePortalTenant,
} from "@/lib/seo/portalMetadata";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { SiteShell } from "@/components/portal/site-ui";
import { findSitePage, sitePagePath } from "@/lib/siteContent";
import { SitePageClient } from "./SitePageClient";

export const dynamic = "force-dynamic";

interface SitePageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ agency?: string; adminId?: string }>;
}

export async function generateMetadata({ params, searchParams }: SitePageProps): Promise<Metadata> {
  const { slug } = await params;
  const sp = await searchParams;
  const tenant = await resolvePortalTenant(sp);
  const page = findSitePage(tenant.agencyBranding?.settings, slug);
  if (!page) return { title: "Page not found" };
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
    pathname: `${sitePagePath(page.slug)}${suffix}`,
    isCustomDomain: tenant.isCustomDomain,
    overrides: {
      title: page.seoTitle || page.heading || page.name,
      description: page.seoDescription || page.subline,
    },
  });
}

/** Custom pages built in Website Management → Signature Showcase → Custom Pages. */
export default async function SitePage({ params, searchParams }: SitePageProps) {
  const { slug } = await params;
  const sp = await searchParams;
  const tenant = await resolvePortalTenant(sp);
  const agencyBranding = tenant.agencyBranding;
  if (tenant.isCustomDomain && !agencyBranding) notFound();

  const page = findSitePage(agencyBranding?.settings, slug);
  if (!page) notFound();

  const targetAdminId = agencyBranding?.adminId || sp.adminId || undefined;
  const topLocations = await getTopLocationsForTenant(targetAdminId);

  return (
    <SiteShell settings={agencyBranding?.settings}>
      <PublicHeader
        agencyName={agencyBranding?.agencyName}
        agencySlug={agencyBranding?.agencySlug || sp.agency}
        adminId={targetAdminId}
        settings={agencyBranding?.settings}
      />
      <main className="flex-1">
        <SitePageClient page={page} agencyBranding={agencyBranding} isCustomDomain={tenant.isCustomDomain} />
      </main>
      <PublicFooter
        agencyName={agencyBranding?.agencyName}
        agencySlug={agencyBranding?.agencySlug || sp.agency}
        adminId={targetAdminId}
        topLocations={topLocations}
        settings={agencyBranding?.settings}
      />
    </SiteShell>
  );
}
