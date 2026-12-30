import type { NextRequest } from "next/server";
import { isPlatformHost, normalizeHostname } from "@/lib/domains/normalize";
import { resolveTenantByHostname } from "@/services/domainService";
import { resolveAdminByHostOrSlug } from "@/services/publicPortalService";
import { getWebsiteSettingsByAdminId } from "@/services/websiteSettingService";

/** Agency switched on "Register your property for free" (Website Management → Templates). */
export async function isGuestListingEnabled(adminId: string) {
  const settings = await getWebsiteSettingsByAdminId(adminId);
  return settings?.enableGuestPropertyListing === true;
}

export const GUEST_LISTING_DISABLED_ERROR =
  "Property registration is not available on this website.";

/**
 * Resolves the agency (admin) a public website request belongs to.
 * - Custom domain: locked to the domain's tenant (visitor-supplied ids ignored).
 * - Platform host: resolved from the agency slug / adminId the page passes along.
 */
export async function resolvePublicRequestAdminId(
  request: NextRequest,
  hint?: { adminId?: string | null; agencySlug?: string | null },
): Promise<{ adminId: string | null; error?: string }> {
  const rawHost =
    request.headers.get("x-forwarded-host") || request.headers.get("host") || "";
  const requestHost = normalizeHostname(rawHost.split(",")[0]?.trim() || "");

  if (requestHost && !isPlatformHost(requestHost)) {
    const tenant = await resolveTenantByHostname(requestHost);
    if (!tenant) return { adminId: null, error: "Unknown or inactive custom domain." };
    return { adminId: tenant.adminId };
  }

  const key = (hint?.agencySlug || hint?.adminId || "").toString().trim();
  if (!key) return { adminId: null, error: "Agency could not be identified." };
  const tenant = await resolveAdminByHostOrSlug(key);
  if (!tenant) return { adminId: null, error: "Agency could not be identified." };
  return { adminId: tenant.adminId };
}

/**
 * A public page must never fall back to every agency's data: true when the
 * link names an agency that does not exist, or the visitor came through a
 * domain that belongs to nobody. The bare platform address stays allowed.
 */
export function isUnknownAgency(options: {
  agency?: string;
  host: string;
  resolved: { adminId: string } | null | undefined;
}): boolean {
  if (options.resolved) return false;
  const host = normalizeHostname(options.host);
  return Boolean(options.agency) || Boolean(host && !isPlatformHost(host));
}

/** Tiny in-memory fixed-window limiter for anonymous public endpoints. */
const buckets = new Map<string, { count: number; resetAt: number }>();

export function checkPublicRateLimit(key: string, max: number, windowMs: number) {
  const now = Date.now();
  const bucket = buckets.get(key);
  if (!bucket || now > bucket.resetAt) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (bucket.count >= max) return false;
  bucket.count += 1;
  return true;
}

export function getRequestIp(request: NextRequest) {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown"
  );
}
