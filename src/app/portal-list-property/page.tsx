import React from "react";
import { headers } from "next/headers";
import { resolveAdminByHostOrSlug } from "@/services/publicPortalService";
import { isPlatformHost, normalizeHostname } from "@/lib/domains/normalize";
import { SiteShell } from "@/components/portal/site-ui";
import { ListPropertyDirectClient } from "./ListPropertyDirectClient";

export const dynamic = "force-dynamic";

export default async function PortalListPropertyPage({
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

  return (
    <SiteShell settings={settings}>
      <ListPropertyDirectClient
        adminId={agencyBranding?.adminId || sp.adminId}
        agencySlug={agencyBranding?.agencySlug || sp.agency}
        agencyName={settings?.branding?.companyName || agencyBranding?.agencyName}
        logoUrl={settings?.branding?.logoUrl}
        isCustomDomain={isCustomDomain}
        enabled={settings?.enableGuestPropertyListing === true}
      />
    </SiteShell>
  );
}
