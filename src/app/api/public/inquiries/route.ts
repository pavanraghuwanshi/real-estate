import { NextRequest, NextResponse } from "next/server";
import { ingestWebsiteInquiry } from "@/services/leadIngestionService";
import { isPlatformHost, normalizeHostname } from "@/lib/domains/normalize";
import { resolveTenantByHostname } from "@/services/domainService";
import { resolveAdminByHostOrSlug } from "@/services/publicPortalService";
import { checkPublicRateLimit, getRequestIp } from "@/lib/publicTenant";
import { PROJECT_ENQUIRY_TYPES, isValidPhone } from "@/lib/projectEnquiry";

const INQUIRY_TYPES: string[] = ["General", "Property", "Requirement", ...PROJECT_ENQUIRY_TYPES];

/**
 * POST /api/public/inquiries
 * Public lead ingestion webhook & form endpoint.
 *
 * Accepts JSON or Form-URLencoded data from website contact forms,
 * visit schedule widgets, and brochure download popups.
 *
 * Automatically deduplicates against existing CRM leads by phone/email.
 */
export async function POST(request: NextRequest) {
  try {
    let payload: any = {};

    const contentType = request.headers.get("content-type") || "";

    if (contentType.includes("application/json")) {
      payload = await request.json();
    } else if (contentType.includes("application/x-www-form-urlencoded") || contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      formData.forEach((value, key) => {
        payload[key] = value.toString();
      });
    } else {
      // Fallback try JSON
      try {
        payload = await request.json();
      } catch {
        payload = {};
      }
    }

    // Honeypot (hidden "website" field): bots fill it, people never see it
    if (typeof payload.website === "string" && payload.website.trim()) {
      return NextResponse.json({ success: true, data: null }, { status: 201 });
    }

    if (!payload.name || !payload.phone) {
      return NextResponse.json(
        {
          success: false,
          error: "Full name and phone number are required to submit an enquiry.",
        },
        { status: 400 }
      );
    }

    if (typeof payload.name !== "string" || !isValidPhone(payload.phone)) {
      return NextResponse.json(
        { success: false, error: "Please enter your name and a valid mobile number." },
        { status: 400 }
      );
    }

    // Spam protection: at most 20 enquiries in 10 minutes from one connection
    if (!checkPublicRateLimit(`inquiry:${getRequestIp(request)}`, 20, 10 * 60_000)) {
      return NextResponse.json(
        { success: false, error: "Too many enquiries were sent. Please try again in a few minutes or call us." },
        { status: 429 }
      );
    }

    const rawHost =
      request.headers.get("x-forwarded-host") ||
      request.headers.get("host") ||
      "";
    const requestHost = normalizeHostname(rawHost.split(",")[0]?.trim() || "");

    let lockedAdminId: string | undefined;

    if (requestHost && !isPlatformHost(requestHost)) {
      const tenant = await resolveTenantByHostname(requestHost);
      if (!tenant) {
        return NextResponse.json(
          {
            success: false,
            error: "Unknown or inactive custom domain.",
          },
          { status: 404 }
        );
      }
      // Lock tenant strictly to the resolved custom domain; ignore visitor-supplied body.adminId
      lockedAdminId = tenant.adminId;
    }

    // Platform domain with only ?agency=<slug> known (no adminId on the page)
    if (!lockedAdminId && !payload.adminId && typeof payload.agencySlug === "string" && payload.agencySlug.trim()) {
      const agency = await resolveAdminByHostOrSlug(payload.agencySlug.trim());
      if (agency?.adminId) lockedAdminId = String(agency.adminId);
    }

    const result = await ingestWebsiteInquiry({
      adminId: lockedAdminId ?? payload.adminId,
      inquiryType: INQUIRY_TYPES.includes(payload.inquiryType) ? payload.inquiryType : "General",
      propertyId: payload.propertyId,
      projectId: payload.projectId,
      name: payload.name,
      phone: payload.phone,
      email: payload.email,
      whatsApp: payload.whatsApp,
      preferredDateTime: payload.preferredDateTime,
      message: payload.message,
      requirement: payload.inquiryType === "Requirement" ? payload.requirement : undefined,
      interest: payload.interest,
      tracking: payload.tracking,
      consent: payload.consent === true,
    });

    return NextResponse.json(
      {
        success: true,
        data: result,
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error("POST /api/public/inquiries Error:", error);
    return NextResponse.json(
      {
        success: false,
        error: error.message || "Failed to process enquiry submission.",
      },
      { status: 500 }
    );
  }
}

