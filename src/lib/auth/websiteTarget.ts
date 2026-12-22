import type { NextRequest } from "next/server";
import { getAgencyAdminId, isAgencyAdminRole } from "@/policies/permissionPolicy";

/**
 * The agency whose website settings a CRM request works on: the user's own
 * agency; a Super Admin or agency admin may pass ?adminId= (same rule as
 * GET /api/website-management/settings).
 */
export function resolveWebsiteTargetAdminId(
  request: NextRequest,
  ctx: { user: any; role: { slug: string } },
): string {
  const requested = new URL(request.url).searchParams.get("adminId");
  const own = getAgencyAdminId(ctx.user, ctx.role.slug) || ctx.user._id.toString();
  if (
    requested &&
    /^[a-f0-9]{24}$/i.test(requested) &&
    (ctx.role.slug === "super_admin" || isAgencyAdminRole(ctx.role.slug))
  ) {
    return requested;
  }
  return own;
}
