import { NextRequest } from "next/server";
import { getAuthenticatedContext } from "@/lib/auth/session";
import { hasPermission } from "@/policies/permissionPolicy";
import { jsonResponse, errorResponse } from "@/lib/apiResponse";
import { updateRequirement } from "@/services/leadIngestionService";

export const dynamic = "force-dynamic";

/**
 * PATCH /api/requirements/:id
 * Staff follow-up on a website requirement: { followUpStatus?: "New" | "Contacted" | "Closed", staffNotes?: string }
 */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const authContext = await getAuthenticatedContext(req);
    if (!authContext) return errorResponse("Unauthorized", 401);
    if (!hasPermission(authContext.role, "enquiries", "edit")) {
      return errorResponse("Forbidden: You lack permission to update enquiries", 403);
    }

    const { id } = await params;
    const body = await req.json().catch(() => ({}));
    const parent = authContext.user.parentAdminId as any;
    const adminId = String(parent ? parent._id ?? parent : authContext.user._id);

    const item = await updateRequirement(adminId, id, {
      followUpStatus: body?.followUpStatus,
      staffNotes: body?.staffNotes,
    });
    if (!item) return errorResponse("Requirement not found", 404);
    return jsonResponse({ item, message: "Requirement updated" });
  } catch (error: any) {
    console.error("PATCH /api/requirements/[id] error:", error);
    return errorResponse(error.message || "Failed to update requirement", 400);
  }
}
