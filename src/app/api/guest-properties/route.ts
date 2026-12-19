import { NextRequest } from "next/server";
import { getAuthenticatedContext } from "@/lib/auth/session";
import { hasPermission } from "@/policies/permissionPolicy";
import { jsonResponse, errorResponse } from "@/lib/apiResponse";
import {
  getGuestProperties,
  resolveGuestScopeAdminId,
} from "@/services/guestPropertyService";

export const dynamic = "force-dynamic";

/**
 * GET /api/guest-properties
 * Lists properties submitted by visitors through the website's
 * "Register your property for free" form, scoped to the caller's agency.
 */
export async function GET(req: NextRequest) {
  try {
    const authContext = await getAuthenticatedContext(req);
    if (!authContext) return errorResponse("Unauthorized", 401);
    if (!hasPermission(authContext.role, "properties", "view")) {
      return errorResponse("Forbidden: You lack permission to view properties", 403);
    }

    const { searchParams } = new URL(req.url);
    const scopeAdminId = await resolveGuestScopeAdminId(
      String(authContext.user._id),
      authContext.role.slug,
    );

    const result = await getGuestProperties({
      scopeAdminId,
      status: searchParams.get("status") || undefined,
      search: searchParams.get("search") || undefined,
      page: parseInt(searchParams.get("page") || "1", 10) || 1,
      limit: parseInt(searchParams.get("limit") || "20", 10) || 20,
    });

    return jsonResponse(result.items, 200, { ...result.pagination, counts: result.counts });
  } catch (error: any) {
    console.error("GET /api/guest-properties error:", error);
    return errorResponse(error.message || "Failed to load guest properties", 500);
  }
}
