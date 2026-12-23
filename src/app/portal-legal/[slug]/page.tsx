import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getTopLocationsForTenant } from "@/services/publicPortalService";
import { buildPortalMetadata, resolvePortalTenant } from "@/lib/seo/portalMetadata";
import { getPublicAgencyLegalPage } from "@/services/agencyLegalService";
import { AGENCY_LEGAL_META, legalKindFromSlug } from "@/lib/agencyLegal";
import { appendTenantQuery } from "@/lib/portalUtils";
import { getSiteText } from "@/lib/siteText";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { SiteShell } from "@/components/portal/site-ui";
import { BlogArticleBody } from "@/components/portal/BlogParts";

export const dynamic = "force-dynamic";

interface LegalPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ agency?: string; adminId?: string }>;
}

async function load(props: LegalPageProps) {
  const { slug } = await props.params;
  const sp = await props.searchParams;
  const kind = legalKindFromSlug(slug);
  const tenant = await resolvePortalTenant(sp);
  const page = kind ? await getPublicAgencyLegalPage(tenant.agencyBranding?.adminId, kind) : null;
  return { kind, sp, tenant, page };
}

export async function generateMetadata(props: LegalPageProps): Promise<Metadata> {
  const { kind, sp, tenant, page } = await load(props);
  if (!kind || !page) return { title: "Page not found" };
  const suffix =
    !tenant.isCustomDomain && sp.agency
      ? `?agency=${encodeURIComponent(sp.agency)}`
      : !tenant.isCustomDomain && sp.adminId
        ? `?adminId=${encodeURIComponent(sp.adminId)}`
        : "";
  const company = tenant.agencyBranding?.settings?.branding?.companyName?.trim() || tenant.agencyBranding?.agencyName || "";
  return buildPortalMetadata({
    pageType: "custom-page",
    agencyBranding: tenant.agencyBranding,
    origin: tenant.origin,
    pathname: `${AGENCY_LEGAL_META[kind].path}${suffix}`,
    isCustomDomain: tenant.isCustomDomain,
    overrides: { title: `${page.title}${company ? ` | ${company}` : ""}`, description: `${page.title} of ${company || "this website"}.` },
  });
}

/** An agency website's Privacy Policy or Terms & Conditions (Website Management → Legal Pages). */
export default async function AgencyLegalPageView(props: LegalPageProps) {
  const { kind, sp, tenant, page } = await load(props);
  const agencyBranding = tenant.agencyBranding;
  if (!agencyBranding || !kind || !page) notFound();

  const settings = agencyBranding.settings;
  const company = settings?.branding?.companyName?.trim() || agencyBranding.agencyName || "";
  const w = getSiteText(settings, { company });
  const linkTenant = tenant.isCustomDomain
    ? {}
    : agencyBranding.agencySlug
      ? { agency: agencyBranding.agencySlug }
      : { adminId: agencyBranding.adminId };
  const targetAdminId = agencyBranding.adminId || sp.adminId || undefined;
  const topLocations = await getTopLocationsForTenant(targetAdminId);
  const updated = page.updatedAt
    ? new Date(page.updatedAt).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })
    : "";

  return (
    <SiteShell settings={settings}>
      <PublicHeader
        agencyName={agencyBranding.agencyName}
        agencySlug={agencyBranding.agencySlug || sp.agency}
        adminId={targetAdminId}
        settings={settings}
      />
      <main className="flex-1 pb-16">
        <header className="bg-white border-b border-slate-200/70">
          <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
            <Link
              href={appendTenantQuery("/portal-properties", linkTenant)}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-slate-900"
            >
              <ArrowLeft className="size-4" /> {w("pw_crumb_home") || "Home"}
            </Link>
            <h1 className="mt-5 text-3xl sm:text-5xl font-semibold tracking-tight text-slate-900">{page.title}</h1>
            <p className="mt-3 text-sm text-slate-500">
              {company}
              {company && updated ? " · " : ""}
              {updated && `Last updated ${updated}`}
            </p>
          </div>
        </header>
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <article className="mt-10 rounded-[28px] bg-white border border-slate-200/70 px-5 py-8 sm:px-12 sm:py-12">
            <BlogArticleBody content={page.content} />
          </article>
        </div>
      </main>
      <PublicFooter
        agencyName={agencyBranding.agencyName}
        agencySlug={agencyBranding.agencySlug || sp.agency}
        adminId={targetAdminId}
        topLocations={topLocations}
        settings={settings}
      />
    </SiteShell>
  );
}
