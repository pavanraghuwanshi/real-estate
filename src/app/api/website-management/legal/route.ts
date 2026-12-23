import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedContext } from "@/lib/auth/session";
import { hasPermission } from "@/policies/permissionPolicy";
import { resolveWebsiteTargetAdminId } from "@/lib/auth/websiteTarget";
import { isAgencyLegalKind } from "@/lib/agencyLegal";
import { getAgencyLegalPages, saveAgencyLegalPage } from "@/services/agencyLegalService";

export const dynamic = "force-dynamic";

/**
 * Agency website Privacy Policy and Terms & Conditions (Website Management → Legal Pages).
 *  GET ?adminId=…                                   → both pages
 *  PUT ?adminId=… { kind, title, content, enabled } → save one (live straight away)
 */
async function guard(request: NextRequest, action: "view" | "edit") {
  const ctx = await getAuthenticatedContext(request);
  if (!ctx) return { error: NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 }) };
  if (!hasPermission(ctx.role, "website_cms", action)) {
    return {
      error: NextResponse.json(
        { success: false, error: `Forbidden: You lack permission to ${action} website settings` },
        { status: 403 },
      ),
    };
  }
  return { adminId: resolveWebsiteTargetAdminId(request, ctx) };
}

export async function GET(request: NextRequest) {
  try {
    const g = await guard(request, "view");
    if (g.error) return g.error;
    return NextResponse.json({ success: true, data: await getAgencyLegalPages(g.adminId) });
  } catch (error: any) {
    console.error("GET /api/website-management/legal Error:", error);
    return NextResponse.json({ success: false, error: error?.message || "Request failed" }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const g = await guard(request, "edit");
    if (g.error) return g.error;
    const body = await request.json().catch(() => ({}));
    if (!isAgencyLegalKind(body?.kind)) {
      return NextResponse.json({ success: false, error: "Unknown page" }, { status: 400 });
    }
    const page = await saveAgencyLegalPage(g.adminId, body.kind, body);
    return NextResponse.json({ success: true, data: page, message: "Saved" });
  } catch (error: any) {
    console.error("PUT /api/website-management/legal Error:", error);
    return NextResponse.json({ success: false, error: error?.message || "Request failed" }, { status: 500 });
  }
}
