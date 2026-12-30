import { NextRequest } from "next/server";
import { getAuthenticatedContext } from "@/lib/auth/session";
import { hasPermission } from "@/policies/permissionPolicy";
import { DomainServiceError, getDomainById, restoreDomain } from "@/services/domainService";
import { jsonResponse, errorResponse } from "@/lib/apiResponse";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const authContext = await getAuthenticatedContext(req);
    if (!authContext) {
      return errorResponse("Unauthorized", 401);
    }

    if (authContext.role?.slug !== "super_admin") {
      return errorResponse("Forbidden: Only the Super Admin can restore custom domains", 403);
    }

    if (!hasPermission(authContext.role, "website_cms", "create")) {
      return errorResponse("Forbidden: You lack permission to restore custom domains", 403);
    }

    const { id } = await params;
    const existing = await getDomainById(id);
    if (!existing) {
      return errorResponse("Domain not found", 404);
    }

    const restored = await restoreDomain(id);
    return jsonResponse(restored);
  } catch (error: unknown) {
    if (error instanceof DomainServiceError) {
      return errorResponse(error.message, error.statusCode);
    }
    console.error("POST /api/domains/[id]/restore error:", error);
    return errorResponse("Failed to restore domain", 500);
  }
}
