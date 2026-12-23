import React from "react";
import { redirect } from "next/navigation";
import { getServerAuthContext } from "@/lib/auth/session";
import { hasPermission } from "@/policies/permissionPolicy";
import { CustomizeWebsiteClient } from "./CustomizeWebsiteClient";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Customize Agency Public Website | Website Management",
  description: "Webmaster customizer for an agency's public website.",
};

interface CustomizeWebsitePageProps {
  searchParams: Promise<{
    adminId?: string;
    agency?: string;
  }>;
}

export default async function CustomizeWebsitePage({ searchParams }: CustomizeWebsitePageProps) {
  const authContext = await getServerAuthContext();
  if (!authContext) {
    redirect("/login");
  }

  if (!hasPermission(authContext.role, "website_cms", "edit")) {
    redirect("/website-management");
  }

  const { adminId, agency } = await searchParams;
  if (!adminId) {
    redirect("/website-management");
  }

  return <CustomizeWebsiteClient adminId={adminId} agencySlug={agency || ""} />;
}
