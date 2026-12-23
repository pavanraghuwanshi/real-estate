import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTopLocationsForTenant } from "@/services/publicPortalService";
import { buildPortalMetadata, resolvePortalTenant } from "@/lib/seo/portalMetadata";
import { getPublicBlogPost } from "@/services/blogService";
import { blogExcerpt } from "@/lib/blog";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { SiteShell } from "@/components/portal/site-ui";
import { BlogPostClient } from "./BlogPostClient";

export const dynamic = "force-dynamic";

interface BlogPostPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ agency?: string; adminId?: string }>;
}

export async function generateMetadata({ params, searchParams }: BlogPostPageProps): Promise<Metadata> {
  const { slug } = await params;
  const sp = await searchParams;
  const tenant = await resolvePortalTenant(sp);
  const found = await getPublicBlogPost(tenant.agencyBranding?.adminId, slug, {
    includeUnpublished: tenant.agencyBranding?.settings?.draftPreview === true,
  });
  if (!found) return { title: "Article not found" };
  const { post } = found;
  const suffix =
    !tenant.isCustomDomain && sp.agency
      ? `?agency=${encodeURIComponent(sp.agency)}`
      : !tenant.isCustomDomain && sp.adminId
        ? `?adminId=${encodeURIComponent(sp.adminId)}`
        : "";
  const meta = buildPortalMetadata({
    pageType: "custom-page",
    agencyBranding: tenant.agencyBranding,
    origin: tenant.origin,
    pathname: `/portal-blog/${encodeURIComponent(post.slug)}${suffix}`,
    isCustomDomain: tenant.isCustomDomain,
    overrides: {
      title: post.seoTitle || post.title,
      description: post.seoDescription || blogExcerpt(post, 160),
    },
  });
  // the post's cover is the share picture
  return post.coverImageUrl
    ? { ...meta, openGraph: { ...(meta.openGraph || {}), type: "article", images: [{ url: post.coverImageUrl }] } }
    : meta;
}

/** One blog article. */
export default async function BlogPostPage({ params, searchParams }: BlogPostPageProps) {
  const { slug } = await params;
  const sp = await searchParams;
  const tenant = await resolvePortalTenant(sp);
  const agencyBranding = tenant.agencyBranding;
  if (!agencyBranding) notFound();

  const found = await getPublicBlogPost(agencyBranding.adminId, slug, {
    includeUnpublished: agencyBranding.settings?.draftPreview === true,
  });
  if (!found) notFound();

  const targetAdminId = agencyBranding.adminId || sp.adminId || undefined;
  const topLocations = await getTopLocationsForTenant(targetAdminId);

  return (
    <SiteShell settings={agencyBranding.settings}>
      <PublicHeader
        agencyName={agencyBranding.agencyName}
        agencySlug={agencyBranding.agencySlug || sp.agency}
        adminId={targetAdminId}
        settings={agencyBranding.settings}
      />
      <main className="flex-1">
        <BlogPostClient
          post={found.post}
          related={found.related}
          settings={agencyBranding.settings}
          agencySlug={agencyBranding.agencySlug}
          adminId={agencyBranding.adminId}
          isCustomDomain={tenant.isCustomDomain}
        />
      </main>
      <PublicFooter
        agencyName={agencyBranding.agencyName}
        agencySlug={agencyBranding.agencySlug || sp.agency}
        adminId={targetAdminId}
        topLocations={topLocations}
        settings={agencyBranding.settings}
      />
    </SiteShell>
  );
}
