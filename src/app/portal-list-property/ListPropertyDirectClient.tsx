"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { Building2, Home } from "lucide-react";
import { RegisterPropertyModal } from "@/components/portal/RegisterPropertyCTA";
import { appendTenantQuery } from "@/lib/portalUtils";

interface ListPropertyDirectClientProps {
  adminId?: string;
  agencySlug?: string;
  agencyName?: string;
  logoUrl?: string;
  isCustomDomain?: boolean;
  enabled: boolean;
}

export function ListPropertyDirectClient({
  adminId,
  agencySlug,
  agencyName,
  logoUrl,
  isCustomDomain,
  enabled,
}: ListPropertyDirectClientProps) {
  const router = useRouter();
  const homeHref = isCustomDomain
    ? "/"
    : appendTenantQuery("/portal-properties", { agency: agencySlug, adminId });

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="border-b border-slate-200 bg-white px-4 py-3">
        <div className="mx-auto max-w-4xl flex items-center justify-between gap-3">
          <a href={homeHref} className="flex items-center gap-2.5 min-w-0">
            {logoUrl ? (
              <img src={logoUrl} alt={agencyName || "Agency"} className="h-9 w-auto object-contain" />
            ) : (
              <div className="grid size-9 place-items-center rounded-full bg-slate-900 text-white shrink-0">
                <Building2 className="size-4" />
              </div>
            )}
            <span className="truncate font-semibold text-slate-900 text-sm sm:text-base">
              {agencyName || "Real Estate Portal"}
            </span>
          </a>
          <a
            href={homeHref}
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Home className="size-3.5" />
            Visit Website
          </a>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-4">
        {!enabled ? (
          <div className="max-w-md w-full rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
            <h1 className="text-lg font-bold text-slate-900">Property Registration Unavailable</h1>
            <p className="mt-2 text-sm text-slate-600">
              Free property registration is currently disabled on this agency&apos;s website.
            </p>
            <a
              href={homeHref}
              className="mt-4 inline-flex items-center justify-center rounded-full bg-slate-900 px-5 py-2.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              Go to Website
            </a>
          </div>
        ) : (
          <RegisterPropertyModal
            open={true}
            onClose={() => router.push(homeHref)}
            adminId={adminId}
            agencySlug={agencySlug}
          />
        )}
      </main>
    </div>
  );
}
