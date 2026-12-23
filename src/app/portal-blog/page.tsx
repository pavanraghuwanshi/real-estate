import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTopLocationsForTenant } from "@/services/publicPortalService";
import { buildPortalMetadata, resolvePortalTenant } from "@/lib/seo/portalMetadata";
import { listPublicBlogPosts } from "@/services/blogService";
import { getSiteText } from "@/lib/siteText";
import { resolveBlogPage } from "@/lib/blogPage";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { SiteShell } from "@/components/portal/site-ui";
import { PortalBlogClient } from "./PortalBlogClient";

export const dynamic = "force-dynamic";

interface PortalBlogPageProps {
  searchParams: Promise<{ agency?: string; adminId?: string }>;
}

const tenantSuffix = (isCustomDomain: boolean, sp: { agency?: string; adminId?: string }) =>
  !isCustomDomain && sp.agency
    ? `?agency=${encodeURIComponent(sp.agency)}`
    : !isCustomDomain && sp.adminId
      ? `?adminId=${encodeURIComponent(sp.adminId)}`
      : "";

export async function generateMetadata({ searchParams }: PortalBlogPageProps): Promise<Metadata> {
  const sp = await searchParams;
  const tenant = await resolvePortalTenant(sp);
  const settings = tenant.agencyBranding?.settings;
  const w = getSiteText(settings);
  const company = settings?.branding?.companyName?.trim() || tenant.agencyBranding?.agencyName || "";
  return buildPortalMetadata({
    pageType: "custom-page",
    agencyBranding: tenant.agencyBranding,
    origin: tenant.origin,
    pathname: `/portal-blog${tenantSuffix(tenant.isCustomDomain, sp)}`,
    isCustomDomain: tenant.isCustomDomain,
    overrides: {
      title: `${w("pw_blog_crumb") || "Blog"}${company ? ` | ${company}` : ""}`,
      description: resolveBlogPage(settings).subtitle || undefined,
    },
  });
}

/** Agency blog: posts written in Website Management → Blog. */
export default async function PortalBlogPage({ searchParams }: PortalBlogPageProps) {
  const sp = await searchParams;
  const tenant = await resolvePortalTenant(sp);
  const agencyBranding = tenant.agencyBranding;
  if (tenant.isCustomDomain && !agencyBranding) notFound();

  const targetAdminId = agencyBranding?.adminId || sp.adminId || undefined;
  // the customizer's preview frame also shows posts that are not published yet
  const preview = agencyBranding?.settings?.draftPreview === true;
  const [posts, topLocations] = await Promise.all([
    listPublicBlogPosts(agencyBranding?.adminId, { includeUnpublished: preview }),
    getTopLocationsForTenant(targetAdminId),
  ]);

  return (
    <SiteShell settings={agencyBranding?.settings}>
      <PublicHeader
        agencyName={agencyBranding?.agencyName}
        agencySlug={agencyBranding?.agencySlug || sp.agency}
        adminId={targetAdminId}
        settings={agencyBranding?.settings}
      />
      <main className="flex-1">
        <PortalBlogClient
          posts={posts}
          settings={agencyBranding?.settings}
          agencySlug={agencyBranding?.agencySlug}
          adminId={agencyBranding?.adminId}
          isCustomDomain={tenant.isCustomDomain}
        />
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
