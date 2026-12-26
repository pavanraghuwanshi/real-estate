import React from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getServerAuthContext } from "@/lib/auth/session";
import { hasPermission } from "@/policies/permissionPolicy";
import { getWhatsAppIntegrationPageData } from "@/services/socialSettingsService";
import { WhatsAppIntegrationClient } from "./WhatsAppIntegrationClient";

export const dynamic = "force-dynamic";

export default async function WhatsAppIntegrationPage() {
  const authContext = await getServerAuthContext();
  if (!authContext) {
    redirect("/login");
  }

  // Same access rules as the Lead & Social Media page.
  if (authContext.role?.slug !== "admin") {
    redirect("/dashboard");
  }
  if (
    !hasPermission(authContext.role, "campaigns_lead_sources", "view") &&
    !hasPermission(authContext.role, "integrations", "view")
  ) {
    redirect("/dashboard");
  }

  const adminId = authContext.user._id.toString();
  const data = await getWhatsAppIntegrationPageData(adminId);

  const headerStore = await headers();
  const host =
    headerStore.get("x-forwarded-host")?.split(",")[0]?.trim() ||
    headerStore.get("host")?.split(",")[0]?.trim() ||
    "localhost:3000";
  const isLocalHost = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host);
  const protocol =
    headerStore.get("x-forwarded-proto")?.split(",")[0]?.trim() ||
    (isLocalHost ? "http" : "https");

  // The app is served under next.config's basePath (e.g. /realestate); Meta must call that path.
  const basePath = (process.env.NEXT_PUBLIC_BASE_PATH || "").replace(/\/$/, "");

  return (
    <WhatsAppIntegrationClient
      initialData={data}
      webhookUrl={`${protocol}://${host}${basePath}/api/whatsapp/webhook/${adminId}`}
      isPubliclyReachable={!isLocalHost && protocol === "https"}
    />
  );
}
