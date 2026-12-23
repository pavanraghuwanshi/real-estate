import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedContext } from "@/lib/auth/session";
import { hasPermission } from "@/policies/permissionPolicy";
import { resolveWebsiteTargetAdminId } from "@/lib/auth/websiteTarget";
import { BlogInputError } from "@/services/blogService";

/** Signed-in user with website permission → the agency whose blog is edited. */
export async function blogGuard(
  request: NextRequest,
  action: "view" | "edit",
): Promise<{ adminId: string; error?: undefined } | { error: NextResponse; adminId?: undefined }> {
  const ctx = await getAuthenticatedContext(request);
  if (!ctx) return { error: NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 }) };
  if (!hasPermission(ctx.role, "website_cms", action)) {
    return {
      error: NextResponse.json(
        { success: false, error: `Forbidden: You lack permission to ${action} the website blog` },
        { status: 403 },
      ),
    };
  }
  return { adminId: resolveWebsiteTargetAdminId(request, ctx) };
}

export function blogFail(error: any, label: string) {
  if (error instanceof BlogInputError) {
    return NextResponse.json({ success: false, error: error.message }, { status: 400 });
  }
  console.error(`${label} /api/website-management/blog Error:`, error);
  return NextResponse.json({ success: false, error: error?.message || "Request failed" }, { status: 500 });
}
