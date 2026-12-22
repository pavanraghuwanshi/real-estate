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
    const target = new URL(path, request.url);
    if (agency) target.searchParams.set("agency", agency);
    const res = NextResponse.redirect(target);
    res.cookies.delete(DRAFT_PREVIEW_COOKIE);
    return res;
  }

  const ctx = await getAuthenticatedContext(request);
  if (!ctx) return NextResponse.redirect(new URL("/login", request.url));
  if (!hasPermission(ctx.role, "website_cms", "view")) {
    return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
  }

  const adminId = resolveWebsiteTargetAdminId(request, ctx);
  await connectToDatabase();
  const admin = await User.findById(adminId).select("_id name username email agencyName agencySlug").lean();
  const slug = admin ? resolveUserPublicSlug(admin) : "";

  const target = new URL(path, request.url);
  target.searchParams.set(slug ? "agency" : "adminId", slug || adminId);
  const res = NextResponse.redirect(target);
  res.cookies.set(DRAFT_PREVIEW_COOKIE, createDraftPreviewToken(adminId), {
    httpOnly: true,
    sameSite: "lax",
    secure: url.protocol === "https:",
    path: "/",
    maxAge: DRAFT_PREVIEW_MAX_AGE,
  });
  return res;
}
