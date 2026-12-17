import { isPlatformHost, normalizeHostname } from "@/lib/domains/normalize";
import { getPageLoaderHtmlProps } from "@/lib/pageLoader";

type LoaderHtmlProps = ReturnType<typeof getPageLoaderHtmlProps>;

const CACHE_TTL_MS = 60_000;
const cache = new Map<string, { value: LoaderHtmlProps | null; expiresAt: number }>();

/** Public website paths on the platform host (custom domains are public everywhere). */
export function isPublicSitePath(pathname: string): boolean {
  return /^\/(portal-|forms(\/|$))/.test(pathname);
}

/**
 * Page-loader CSS variables for the agency whose website is being opened:
 * by custom domain, or by the `?agency=` / `?adminId=` query on the platform
 * host. Null when no agency matches. Cached in memory for 60 seconds and
 * never throws, because the root layout calls it on every hard load.
 */
export async function getPageLoaderPropsForRequest({
  host,
  agency,
  adminId,
}: {
  host: string;
  agency?: string | null;
  adminId?: string | null;
}): Promise<LoaderHtmlProps | null> {
  const hostname = normalizeHostname(host);
  const onCustomDomain = Boolean(hostname) && !isPlatformHost(hostname);
  const lookup = onCustomDomain ? hostname : (agency || adminId || "").trim();
  if (!lookup) return null;

  const cacheKey = `${onCustomDomain ? "host" : "agency"}:${lookup.toLowerCase()}`;
  const hit = cache.get(cacheKey);
  if (hit && Date.now() < hit.expiresAt) return hit.value;

  let value: LoaderHtmlProps | null = null;
  try {
    const { resolveAdminByHostOrSlug } = await import("@/services/publicPortalService");
    const tenant = await resolveAdminByHostOrSlug(lookup);
    if (tenant?.settings) {
      // The loader shows the same name as the customizer preview: Branding →
      // Company Name, else the agency name. On a custom domain this replaces
      // the domain-based name (e.g. "9pillars" + ".co.in") from the host script.
      value = getPageLoaderHtmlProps(
        tenant.settings,
        tenant.settings?.branding?.companyName?.trim() || tenant.agencyName,
      );
    }
  } catch (error) {
    console.error("[pageLoader] could not resolve loader for", cacheKey, error);
  }

  cache.set(cacheKey, { value, expiresAt: Date.now() + CACHE_TTL_MS });
  return value;
}

/** Drops cached loader settings (all agencies) after an agency saves changes. */
export function invalidatePageLoaderCache(): void {
  cache.clear();
}
