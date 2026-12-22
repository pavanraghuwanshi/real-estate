import { NextRequest, NextResponse } from "next/server";
import { normalizeRegulatory } from "@/lib/regulatory";
import mongoose from "mongoose";
import { getAuthenticatedContext } from "@/lib/auth/session";
import { getAgencyAdminId, hasPermission, isAgencyAdminRole } from "@/policies/permissionPolicy";
import { connectToDatabase } from "@/lib/mongodb/db";
import { WebsiteSetting } from "@/models/WebsiteSetting";
import { DEFAULT_SEO, normalizeSeo } from "@/lib/websiteSeo";
import {
  getWebsiteSettingsByAdminId,
  upsertWebsiteSettings,
} from "@/services/websiteSettingService";
import { normalizeTemplateContent } from "@/lib/templateContent";
import { normalizePageLoader } from "@/lib/pageLoader";
import { normalizeOfficeBranches } from "@/lib/officeBranches";
import { invalidateDomainCache } from "@/services/domainService";
import { invalidatePageLoaderCache } from "@/services/pageLoaderService";

/** Custom-domain pages read settings through in-memory caches; refresh them after a save. */
function refreshPublicSiteCaches() {
  invalidateDomainCache();
  invalidatePageLoaderCache();
}

export const dynamic = "force-dynamic";

function withSeoDefaults<T extends Record<string, any>>(settings: T): T & { seo: ReturnType<typeof normalizeSeo> } {
  return {
    ...settings,
    seo: normalizeSeo(settings?.seo ?? DEFAULT_SEO),
  };
}

export async function GET(request: NextRequest) {
  try {
    const authContext = await getAuthenticatedContext(request);
    if (!authContext) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    if (!hasPermission(authContext.role, "website_cms", "view")) {
      return NextResponse.json(
        { success: false, error: "Forbidden: You lack permission to view website settings" },
        { status: 403 },
      );
    }

    const { searchParams } = new URL(request.url);
    const requestedAdminId = searchParams.get("adminId");

    // SuperAdmin can query any admin's settings; Admin/Sub Admin queries their agency
    let targetAdminId =
      getAgencyAdminId(authContext.user, authContext.role.slug) ||
      authContext.user._id.toString();
    if (
      requestedAdminId &&
      (authContext.role.slug === "super_admin" || isAgencyAdminRole(authContext.role.slug))
    ) {
      targetAdminId = requestedAdminId;
    }

    const settings = await getWebsiteSettingsByAdminId(targetAdminId, { withDraft: true });
    return NextResponse.json({ success: true, data: withSeoDefaults(settings) });
  } catch (error: any) {
    console.error("GET /api/website-management/settings Error:", error);
    return NextResponse.json(
      {
        success: false,
        error: error.message || "Failed to fetch website settings",
      },
      { status: 500 },
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const authContext = await getAuthenticatedContext(request);
    if (!authContext) {
      return NextResponse.json(
        { success: false, error: "Unauthorized: Missing administrative session" },
        { status: 401 },
      );
    }

    if (!hasPermission(authContext.role, "website_cms", "edit")) {
      return NextResponse.json(
        { success: false, error: "Forbidden: You lack permission to edit website settings" },
        { status: 403 },
      );
    }

    const body = await request.json();
    const { searchParams } = new URL(request.url);
    const requestedAdminId = searchParams.get("adminId");

    // Resolve target admin ID from session or requested admin query
    let targetAdminId = requestedAdminId || authContext?.user?._id?.toString();

    if (!targetAdminId) {
      targetAdminId = authContext?.user?._id?.toString();
    }

    let updated = await upsertWebsiteSettings(targetAdminId!, body);

    if (body?.seo && typeof body.seo === "object") {
      await connectToDatabase();
      updated = await WebsiteSetting.findOneAndUpdate(
        { adminId: new mongoose.Types.ObjectId(targetAdminId!) },
        { $set: { seo: normalizeSeo(body.seo) } },
        { new: true, upsert: true, setDefaultsOnInsert: true },
      ).lean();
    }
    refreshPublicSiteCaches();

    return NextResponse.json({
      success: true,
      data: withSeoDefaults(updated || {}),
    });
  } catch (error: any) {
    console.error("PUT /api/website-management/settings Error:", error);
    return NextResponse.json(
      {
        success: false,
        error: error.message || "Failed to update website settings",
      },
      { status: 500 },
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const authContext = await getAuthenticatedContext(request);
    if (!authContext) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    if (!hasPermission(authContext.role, "website_cms", "edit")) {
      return NextResponse.json(
        { success: false, error: "Forbidden: You lack permission to edit website settings" },
        { status: 403 },
      );
    }

    const body = await request.json();
    const { searchParams } = new URL(request.url);
    const requestedAdminId = searchParams.get("adminId");

    let targetAdminId =
      getAgencyAdminId(authContext.user, authContext.role.slug) ||
      authContext.user._id.toString();
    if (
      requestedAdminId &&
      (authContext.role.slug === "super_admin" ||
        authContext.role.slug === "super-admin" ||
        isAgencyAdminRole(authContext.role.slug))
    ) {
      targetAdminId = requestedAdminId;
    }

    const allowedSections = [
      "branding",
      "hero",
      "contact",
      "socialLinks",
      "theme",
      "regulatory",
      "footer",
    ] as const;

    const updateFields: Record<string, any> = {};
    for (const section of allowedSections) {
      if (body?.[section] !== undefined) {
        updateFields[section] = body[section];
      }
    }
    if (updateFields.contact && typeof updateFields.contact === "object") {
      updateFields.contact = {
        ...updateFields.contact,
        branches: normalizeOfficeBranches(updateFields.contact.branches),
      };
    }
    if (updateFields.regulatory !== undefined) {
      updateFields.regulatory = normalizeRegulatory(updateFields.regulatory);
    }
    if (body?.seo && typeof body.seo === "object") {
      updateFields.seo = normalizeSeo(body.seo);
    }
    if (body?.templateContent && typeof body.templateContent === "object") {
      updateFields.templateContent = normalizeTemplateContent(body.templateContent);
    }
    if (body?.pageLoader && typeof body.pageLoader === "object") {
      updateFields.pageLoader = normalizePageLoader(body.pageLoader);
    }

    await connectToDatabase();
    const updated = await WebsiteSetting.findOneAndUpdate(
      { adminId: new mongoose.Types.ObjectId(targetAdminId) },
      { $set: updateFields },
      { new: true, upsert: true, setDefaultsOnInsert: true },
    ).lean();
    refreshPublicSiteCaches();

    return NextResponse.json({
      success: true,
      data: withSeoDefaults(updated || {}),
    });
  } catch (error: any) {
    console.error("PATCH /api/website-management/settings Error:", error);
    return NextResponse.json(
      {
        success: false,
        error: error.message || "Failed to update website settings",
      },
      { status: 500 },
    );
  }
}
