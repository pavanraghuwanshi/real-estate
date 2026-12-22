import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedContext } from "@/lib/auth/session";
import { hasPermission } from "@/policies/permissionPolicy";
import { resolveWebsiteTargetAdminId } from "@/lib/auth/websiteTarget";
import { connectToDatabase } from "@/lib/mongodb/db";
import { User } from "@/models/User";
import { resolveUserPublicSlug } from "@/services/publicPortalService";
import {
  DRAFT_PREVIEW_COOKIE,
  DRAFT_PREVIEW_MAX_AGE,
  createDraftPreviewToken,
} from "@/services/siteDraftService";

export const dynamic = "force-dynamic";

/**
 * Redirect with a relative Location (path + query only). Behind the hosting
 * proxy request.url carries the server's internal address (e.g.
 * localhost:3000), so an absolute redirect would send the browser there.
 */
function redirectTo(path: string, query: Record<string, string>) {
  const qs = new URLSearchParams(query).toString();
  return new NextResponse(null, { status: 307, headers: { Location: qs ? `${path}?${qs}` : path } });
}

/** Only website pages may be opened (no open redirect). */
function safeSitePath(raw: string | null) {
  const path = (raw || "").trim();
  if (/^\/portal-[a-z-]+(\/[a-z0-9-]+)?$/i.test(path)) return path;
  return "/portal-properties";
}

/**
 * GET ?path=/portal-page/services → this browser previews the agency's draft
 * custom pages / menu (2 hours), then opens that page.
 * GET ?exit=1&path=… → stop previewing and open the live page.
 */
export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const path = safeSitePath(url.searchParams.get("path"));
  const agency = (url.searchParams.get("agency") || "").replace(/[^a-z0-9-_]/gi, "");

  if (url.searchParams.get("exit") === "1") {
    const res = redirectTo(path, agency ? { agency } : {});
    res.cookies.delete(DRAFT_PREVIEW_COOKIE);
    return res;
  }

  const ctx = await getAuthenticatedContext(request);
  if (!ctx) return redirectTo("/login", {});
  if (!hasPermission(ctx.role, "website_cms", "view")) {
    return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
  }

  const adminId = resolveWebsiteTargetAdminId(request, ctx);
  await connectToDatabase();
  const admin = await User.findById(adminId).select("_id name username email agencyName agencySlug").lean();
  const slug = admin ? resolveUserPublicSlug(admin) : "";

  const res = redirectTo(path, slug ? { agency: slug } : { adminId });
  // Behind the proxy the server sees http; the browser's scheme comes from x-forwarded-proto.
  const proto = (request.headers.get("x-forwarded-proto") || url.protocol.replace(":", "")).split(",")[0].trim();
  res.cookies.set(DRAFT_PREVIEW_COOKIE, createDraftPreviewToken(adminId), {
    httpOnly: true,
    sameSite: "lax",
    secure: proto === "https",
    path: "/",
    maxAge: DRAFT_PREVIEW_MAX_AGE,
  });
  return res;
}
