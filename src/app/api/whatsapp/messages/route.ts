import { NextRequest } from "next/server";
import { getAuthenticatedContext } from "@/lib/auth/session";
import { hasPermission } from "@/policies/permissionPolicy";
import { connectToDatabase } from "@/lib/mongodb/db";
import { jsonResponse, errorResponse } from "@/lib/apiResponse";
import { listWhatsAppInboundMessages } from "@/services/socialSettingsService";

export const dynamic = "force-dynamic";

/** GET ?cursor=&limit= : the Admin's received WhatsApp messages, newest first. */
export async function GET(req: NextRequest) {
  try {
    const authContext = await getAuthenticatedContext(req);
    if (!authContext) return errorResponse("Unauthorized", 401);

    // Same access rules as the WhatsApp page.
    if (authContext.role?.slug !== "admin") {
      return errorResponse("Forbidden: only the Admin can view WhatsApp messages", 403);
    }
    if (
      !hasPermission(authContext.role, "campaigns_lead_sources", "view") &&
      !hasPermission(authContext.role, "integrations", "view")
    ) {
      return errorResponse("Forbidden: You lack permission to view social settings", 403);
    }

    await connectToDatabase();
    const { searchParams } = new URL(req.url);
    const page = await listWhatsAppInboundMessages(authContext.user._id.toString(), {
      cursor: searchParams.get("cursor"),
      limit: Number(searchParams.get("limit")) || undefined,
    });
    return jsonResponse(page);
  } catch (error: any) {
    console.error("GET /api/whatsapp/messages error:", error);
    return errorResponse(error.message || "Failed to load WhatsApp messages", 500);
  }
}
