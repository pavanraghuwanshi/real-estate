import { NextRequest, NextResponse } from "next/server";
import { isUnknownAgency } from "@/lib/publicTenant";
import { isPlatformHost } from "@/lib/domains/normalize";
import { getPublicProjects, resolveAdminByHostOrSlug } from "@/services/publicPortalService";

/**
 * GET /api/public/projects
 * Public-facing project listings for website visitors.
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);

    const host = (request.headers.get("x-forwarded-host") || request.headers.get("host") || "")
      .split(",")[0]
      .trim();
    const agency = searchParams.get("agency") || undefined;
    let adminId = searchParams.get("adminId") || undefined;

    // a client's own domain only ever shows that client
    const domainTenant = !host || isPlatformHost(host) ? null : await resolveAdminByHostOrSlug(host);
    if (domainTenant) adminId = domainTenant.adminId;
    if (!adminId) {
      const resolved = agency ? await resolveAdminByHostOrSlug(agency) : null;
      if (isUnknownAgency({ agency, host, resolved })) {
        return NextResponse.json({ success: false, error: "Agency not found", data: [] }, { status: 404 });
      }
      adminId = resolved?.adminId;
    }

    const projectType = searchParams.get("projectType") || undefined;
    const city = searchParams.get("city") || undefined;
    const featured = searchParams.get("featured") || undefined;
    const page = searchParams.get("page") || 1;
    const limit = searchParams.get("limit") || 12;

    const result = await getPublicProjects({
      adminId,
      projectType,
      city,
      category: searchParams.get("category") || undefined,
      locality: searchParams.get("locality") || undefined,
      configuration: searchParams.get("configuration") || undefined,
      status: searchParams.get("status") || undefined,
      budget: searchParams.get("budget") || undefined,
      search: searchParams.get("search") || undefined,
      featured,
      page,
      limit,
    });

    return NextResponse.json({
      success: true,
      data: result.projects,
      pagination: result.pagination,
    });
  } catch (error: any) {
    console.error("GET /api/public/projects Error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch public project listings" },
      { status: 500 }
    );
  }
}

