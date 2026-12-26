import React from "react";
import { headers } from "next/headers";
import { resolveAdminByHostOrSlug } from "@/services/publicPortalService";
import { isPlatformHost, normalizeHostname } from "@/lib/domains/normalize";
import { SiteShell } from "@/components/portal/site-ui";
import { getSiteText } from "@/lib/siteText";
import { PostRequirementDirectClient } from "./PostRequirementDirectClient";

export const dynamic = "force-dynamic";

export default async function PortalPostRequirementPage({
  searchParams,
}: {
  searchParams: Promise<{ adminId?: string; agency?: string }>;
}) {
  const sp = await searchParams;
  const headerList = await headers();
  const host = headerList.get("host") || "";
  const normalizedHost = normalizeHostname(host);
  const isCustomDomain =
    Boolean(normalizedHost) && !isPlatformHost(normalizedHost);

  const tenantFromQuery = sp.agency
    ? await resolveAdminByHostOrSlug(sp.agency)
    : sp.adminId
      ? await resolveAdminByHostOrSlug(sp.adminId)
      : null;

  const tenantFromHost =
    !tenantFromQuery && host ? await resolveAdminByHostOrSlug(host) : null;

  const agencyBranding = tenantFromQuery || tenantFromHost || null;
  const settings = agencyBranding?.settings;
  const company = settings?.branding?.companyName || agencyBranding?.agencyName;
  const w = getSiteText(settings, { company });

  return (
    <SiteShell settings={settings}>
      <PostRequirementDirectClient
        adminId={agencyBranding?.adminId || sp.adminId}
        agencySlug={agencyBranding?.agencySlug || sp.agency}
        agencyName={company}
        logoUrl={settings?.branding?.logoUrl}
        isCustomDomain={isCustomDomain}
        title={w("pw_post_req") || "Post Your Requirement"}
      />
    </SiteShell>
  );
}
