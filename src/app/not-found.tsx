import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getServerAuthContext } from "@/lib/auth/session";
import { isPlatformHost, normalizeHostname } from "@/lib/domains/normalize";
import { isPublicSitePath } from "@/services/pageLoaderService";

export default async function NotFound() {
  const headerList = await headers();
  const rawHost = (
    headerList.get("x-forwarded-host") ||
    headerList.get("host") ||
    ""
  )
    .split(",")[0]
    .trim();
  const normalizedHost = normalizeHostname(rawHost);
  const isCustomDomain = Boolean(normalizedHost && !isPlatformHost(normalizedHost));
  const requestedPathname = headerList.get("x-pathname") || "";
  let homeHref = "/";

  if (isCustomDomain) {
    // Redirect any non-existent custom-domain path (e.g. /properties1) back to root,
    // while avoiding a redirect loop if `/` itself triggered notFound().
    if (requestedPathname !== "/") {
      redirect("/");
    }
  } else if (isPublicSitePath(requestedPathname)) {
    // A missing page on an agency website (/portal-*, /forms) stays on that
    // website, even for a logged-in CRM user: show the 404 with a link back to
    // the agency home instead of sending them to the dashboard.
    const search = headerList.get("x-search") || "";
    const query = new URLSearchParams(search);
    const tenant = query.get("agency")
      ? `?agency=${encodeURIComponent(query.get("agency")!)}`
      : query.get("adminId")
        ? `?adminId=${encodeURIComponent(query.get("adminId")!)}`
        : "";
    homeHref = `/portal-properties${tenant}`;
  } else {
    const authContext = await getServerAuthContext();
    if (authContext) {
      redirect("/dashboard");
    }
    if (requestedPathname !== "/") {
      redirect("/");
    }
  }

  return (
    <main className="min-h-screen bg-paper text-ink flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md bg-card-white border border-line p-8 sm:p-10 text-center shadow-hard-green">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brass mb-3">
          Error 404
        </p>
        <h1 className="font-serif text-3xl sm:text-4xl font-bold text-ink-green mb-3">
          Page Not Found
        </h1>
        <p className="text-sm sm:text-base text-body-muted mb-8 leading-relaxed">
          The page you are looking for does not exist or may have been moved.
        </p>
        <Link
          href={homeHref}
          className="inline-flex items-center justify-center px-6 py-3 bg-ink-green text-white text-sm font-semibold tracking-wide hover:bg-mid-green transition-colors border border-ink-green shadow-hard-brass-sm"
        >
          Back to Home
        </Link>
      </div>
    </main>
  );
}
