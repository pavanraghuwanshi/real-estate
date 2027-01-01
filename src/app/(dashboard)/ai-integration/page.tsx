import React from "react";
import { redirect } from "next/navigation";
import { getServerAuthContext } from "@/lib/auth/session";
import { isAgencyAdminRole } from "@/policies/permissionPolicy";
import { AiIntegrationClient } from "./AiIntegrationClient";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "AI Integration | B2HCRM",
  description: "Connect your own AI account to create projects from a brochure.",
};

export default async function AiIntegrationPage() {
  const auth = await getServerAuthContext();
  if (!auth) redirect("/login");
  const roleSlug = auth.role?.slug || "";
  if (roleSlug !== "super_admin" && !isAgencyAdminRole(roleSlug)) redirect("/dashboard");
  return <AiIntegrationClient isSuperAdmin={roleSlug === "super_admin"} />;
}
