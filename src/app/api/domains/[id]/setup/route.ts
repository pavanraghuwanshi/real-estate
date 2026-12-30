import { NextRequest } from "next/server";
import { getAuthenticatedContext } from "@/lib/auth/session";
import { errorResponse, jsonResponse } from "@/lib/apiResponse";
import { DomainServiceError, getDomainById } from "@/services/domainService";
import { requestDomainSetup } from "@/services/domainSetupService";

export const dynamic = "force-dynamic";

/** POST /api/domains/[id]/setup: check DNS and put the domain live with SSL (Super Admin only). */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const authContext = await getAuthenticatedContext(req);
    if (!authContext) return errorResponse("Unauthorized", 401);
    if (authContext.role?.slug !== "super_admin") {
      return errorResponse("Forbidden: Only the Super Admin can set up domains", 403);
    }
    const { id } = await params;
    await requestDomainSetup(id);
    return jsonResponse(await getDomainById(id));
  } catch (error: unknown) {
    if (error instanceof DomainServiceError) return errorResponse(error.message, error.statusCode);
    console.error("POST /api/domains/[id]/setup error:", error);
    return errorResponse("Failed to set up the domain", 500);
  }
}
