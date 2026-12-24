import { NextRequest } from "next/server";
import { getAuthenticatedContext } from "@/lib/auth/session";
import { connectToDatabase } from "@/lib/mongodb/db";
import { jsonResponse, errorResponse } from "@/lib/apiResponse";
import { getAgencyAdminId, hasPermission, isAgencyAdminRole } from "@/policies/permissionPolicy";
import { listClientContacts } from "@/services/clientContactsService";

export const dynamic = "force-dynamic";

/** GET ?search=&page=&limit= : the agency's clients (one row per person), Admin only. */
export async function GET(req: NextRequest) {
  try {
    const authContext = await getAuthenticatedContext(req);
    if (!authContext) return errorResponse("Unauthorized", 401);

    const roleSlug = authContext.role?.slug || "";
    if (!isAgencyAdminRole(roleSlug) || !hasPermission(authContext.role, "leads", "view")) {
      return errorResponse("Forbidden: only the agency Admin can view the client list", 403);
    }
    const adminId = getAgencyAdminId(authContext.user, roleSlug);
    if (!adminId) return errorResponse("No agency found for this account", 403);

    await connectToDatabase();
    const { searchParams } = new URL(req.url);
    const data = await listClientContacts(adminId, {
      search: searchParams.get("search") || "",
      page: Number(searchParams.get("page")) || 1,
      limit: Number(searchParams.get("limit")) || 25,
    });
    return jsonResponse(data);
  } catch (error: any) {
    console.error("GET /api/leads/clients error:", error);
    return errorResponse(error.message || "Failed to load clients", 500);
  }
}
