import React from "react";
import { redirect } from "next/navigation";
import { getServerAuthContext } from "@/lib/auth/session";
import { hasPermission } from "@/policies/permissionPolicy";
import { getRequirements } from "@/services/leadIngestionService";
import RequirementsClient from "./RequirementsClient";

export const metadata = {
  title: "Requirements | B2HCRM",
  description: "Property requirements visitors posted from your website.",
};

export const dynamic = "force-dynamic";

export default async function RequirementsPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | undefined }>;
}) {
  const authContext = await getServerAuthContext();
  if (!authContext) redirect("/login");
  if (!hasPermission(authContext.role, "enquiries", "view")) redirect("/dashboard");

  const params = await searchParams;
  const parent = authContext.user.parentAdminId as any;
  const adminId = String(parent ? parent._id ?? parent : authContext.user._id);

  const data = await getRequirements({
    adminId,
    status: params.status,
    search: params.search,
    page: parseInt(params.page || "1", 10) || 1,
    limit: parseInt(params.limit || "20", 10) || 20,
  });

  return (
    <div className="space-y-6">
      <div className="border-b border-gray-200 pb-5">
        <h1 className="text-2xl font-bold leading-7 text-gray-900 sm:text-3xl">Requirements</h1>
        <p className="mt-1 text-sm text-gray-500">
          What visitors are looking for, posted with &quot;Post Your Requirement&quot; on your
          website. Each one is also added to your CRM leads. Call them, then mark them Contacted or
          Closed.
        </p>
      </div>

      <RequirementsClient
        initialItems={JSON.parse(JSON.stringify(data.items))}
        counts={data.counts}
        pagination={data.pagination}
      />
    </div>
  );
}
