import React from "react";
import { redirect } from "next/navigation";
import { getServerAuthContext } from "@/lib/auth/session";
import { hasPermission } from "@/policies/permissionPolicy";
import {
  getGuestProperties,
  resolveGuestScopeAdminId,
} from "@/services/guestPropertyService";
import GuestPropertiesClient from "./GuestPropertiesClient";

export const metadata = {
  title: "Guest Properties | B2HCRM",
  description: "Properties submitted by owners from your website's free listing form.",
};

export const dynamic = "force-dynamic";

export default async function GuestPropertiesPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | undefined }>;
}) {
  const authContext = await getServerAuthContext();
  if (!authContext) redirect("/login");
  if (!hasPermission(authContext.role, "properties", "view")) redirect("/dashboard");

  const params = await searchParams;
  const scopeAdminId = await resolveGuestScopeAdminId(
    String(authContext.user._id),
    authContext.role.slug,
  );

  const data = await getGuestProperties({
    scopeAdminId,
    status: params.status,
    search: params.search,
    page: parseInt(params.page || "1", 10) || 1,
    limit: parseInt(params.limit || "20", 10) || 20,
  });

  return (
    <div className="space-y-6">
      <div className="border-b border-gray-200 pb-5">
        <h1 className="text-2xl font-bold leading-7 text-gray-900 sm:text-3xl">Guest Properties</h1>
        <p className="mt-1 text-sm text-gray-500">
          Properties owners registered for free from your website. Review them, add them to your
          inventory, publish them on the website, or mark them Sold / Inactive.
        </p>
      </div>

      <GuestPropertiesClient
        initialItems={JSON.parse(JSON.stringify(data.items))}
        counts={data.counts}
        pagination={data.pagination}
      />
    </div>
  );
}
