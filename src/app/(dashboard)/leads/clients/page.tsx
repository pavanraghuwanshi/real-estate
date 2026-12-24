import React from "react";
import { redirect } from "next/navigation";
import { getServerAuthContext } from "@/lib/auth/session";
import { connectToDatabase } from "@/lib/mongodb/db";
import {
  getAgencyAdminId,
  hasPermission,
  isAgencyAdminRole,
} from "@/policies/permissionPolicy";
import { listClientContacts } from "@/services/clientContactsService";
import { ClientContactsClient } from "./ClientContactsClient";

export const dynamic = "force-dynamic";

export default async function ClientContactsPage() {
  const authContext = await getServerAuthContext();
  if (!authContext) redirect("/login");

  // Only the agency Admin sees the full client list.
  const roleSlug = authContext.role?.slug || "";
  if (
    !isAgencyAdminRole(roleSlug) ||
    !hasPermission(authContext.role, "leads", "view")
  ) {
    redirect("/leads");
  }
  const adminId = getAgencyAdminId(authContext.user, roleSlug);
  if (!adminId) redirect("/leads");

  await connectToDatabase();
  const initial = await listClientContacts(adminId, { page: 1, limit: 25 });

  return (
    <ClientContactsClient
      initial={initial}
      canExport={hasPermission(authContext.role, "leads", "export")}
      generatedBy={authContext.user?.name || authContext.user?.email || ""}
    />
  );
}
