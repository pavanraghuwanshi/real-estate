import { isPlatformHost, normalizeHostname } from "@/lib/domains/normalize";
import { getPageLoaderHtmlProps } from "@/lib/pageLoader";

type LoaderHtmlProps = ReturnType<typeof getPageLoaderHtmlProps>;

const CACHE_TTL_MS = 60_000;
const cache = new Map<string, { value: LoaderHtmlProps | null; expiresAt: number }>();

/**
 * Page-loader attributes for the agency that owns a custom-domain host, or
 * null on platform hosts / unknown domains. Cached in memory for 60 seconds
 * and never throws, because the root layout calls it on every hard load.
 */
export async function getPageLoaderPropsForHost(
  rawHost: string,
): Promise<LoaderHtmlProps | null> {
  const hostname = normalizeHostname(rawHost);
  if (!hostname || isPlatformHost(hostname)) return null;

  const hit = cache.get(hostname);
  if (hit && Date.now() < hit.expiresAt) return hit.value;

  let value: LoaderHtmlProps | null = null;
  try {
    const { resolveTenantByHostname } = await import("@/services/domainService");
    let settings: any = (await resolveTenantByHostname(hostname))?.settings;

    if (!settings) {
      // Legacy custom domains stored directly on the agency user
      const { connectToDatabase } = await import("@/lib/mongodb/db");
      const { User } = await import("@/models/User");
      const { getWebsiteSettingsByAdminId } = await import("@/services/websiteSettingService");
      await connectToDatabase();
      const bare = hostname.replace(/^www\./, "");
      const user = await User.findOne({
        customDomain: { $in: [hostname, bare, `www.${bare}`] },
        status: "active",
      })
        .select("_id")
        .lean();
      if (user) settings = await getWebsiteSettingsByAdminId(user._id.toString());
    }

    value = settings ? getPageLoaderHtmlProps(settings) : null;
  } catch (error) {
    console.error("[pageLoader] could not resolve loader for host", hostname, error);
  }

  cache.set(hostname, { value, expiresAt: Date.now() + CACHE_TTL_MS });
  return value;
}

/** Drops cached loader settings (all hosts) after an agency saves changes. */
export function invalidatePageLoaderCache(): void {
  cache.clear();
}
