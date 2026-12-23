import React from "react";
import { redirect } from "next/navigation";
import { getServerAuthContext } from "@/lib/auth/session";
import { getAllLegalPages } from "@/services/legalPageService";
import { LegalPagesClient } from "./LegalPagesClient";

export const dynamic = "force-dynamic";

export default async function LegalPagesPage() {
  const authContext = await getServerAuthContext();
  if (!authContext) redirect("/login");
  // Platform-wide pages linked from the CRM login: super admin only.
  if (authContext.role?.slug !== "super_admin") redirect("/dashboard");

  const pages = await getAllLegalPages();
  return <LegalPagesClient initialPages={pages} />;
}
