"use client";

import React from "react";
import { appendTenantQuery } from "@/lib/portalUtils";
import { PageHero } from "@/components/portal/site-ui";
import {
  SiteBlockView,
  SiteButtons,
  makeToHref,
  type SiteTenant,
} from "@/components/portal/SiteContentBlocks";
import type { SitePage } from "@/lib/siteContent";
import { getSiteText } from "@/lib/siteText";

export function SitePageClient({
  page,
  agencyBranding,
  isCustomDomain,
}: {
  page: SitePage;
  agencyBranding?: { adminId: string; agencyName: string; agencySlug: string; settings?: any } | null;
  isCustomDomain: boolean;
}) {
  const agency = agencyBranding?.agencySlug || undefined;
  const adminId = agencyBranding?.adminId || undefined;
  const tenant: SiteTenant = isCustomDomain ? {} : agency ? { agency } : adminId ? { adminId } : {};
  const toHref = makeToHref(tenant);
  const settings = agencyBranding?.settings;

  return (
    <div className="pb-6 sm:pb-10">
      <PageHero
        crumbs={[
          { label: getSiteText(settings)("pw_crumb_home"), href: appendTenantQuery("/portal-properties", tenant) },
          { label: page.name },
        ]}
        eyebrow={page.badge || undefined}
        title={page.heading || page.name}
        subtitle={
          page.subline || page.heroButtons.length ? (
            <span className="block">
              {page.subline && <span className="block text-base sm:text-lg text-white/80">{page.subline}</span>}
              <SiteButtons links={page.heroButtons} toHref={toHref} tones={["light", "ghost-light"]} className="mt-6" />
            </span>
          ) : undefined
        }
      />
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-14 sm:space-y-20 mt-10 sm:mt-16">
        {page.blocks.map((block) => (
          <SiteBlockView
            key={block.id}
            block={block}
            toHref={toHref}
            tenant={tenant}
            settings={settings}
            agencySlug={agency}
            adminId={adminId}
            pageName={page.name}
          />
        ))}
      </div>
    </div>
  );
}
