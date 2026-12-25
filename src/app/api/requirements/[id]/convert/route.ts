import { NextRequest } from "next/server";
import mongoose from "mongoose";
import { getAuthenticatedContext } from "@/lib/auth/session";
import { hasPermission } from "@/policies/permissionPolicy";
import { connectToDatabase } from "@/lib/mongodb/db";
import { PublicInquiry } from "@/models/PublicInquiry";
import { Lead } from "@/models/Lead";
import { jsonResponse, errorResponse } from "@/lib/apiResponse";
import { recordAuditEvent } from "@/services/auditService";

export const dynamic = "force-dynamic";

/**
 * POST /api/requirements/:id/convert
 * Converts a website Requirement inquiry into a CRM Lead and links crmLeadId
 * so the Convert action button becomes disabled.
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const authContext = await getAuthenticatedContext(req);
    if (!authContext) return errorResponse("Unauthorized", 401);

    if (
      !hasPermission(authContext.role, "enquiries", "edit") &&
      !hasPermission(authContext.role, "leads", "create")
    ) {
      return errorResponse("Forbidden: You lack permission to convert requirements", 403);
    }

    const { id } = await params;
    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return errorResponse("Invalid requirement ID", 400);
    }

    await connectToDatabase();

    const parent = authContext.user.parentAdminId as any;
    const adminId = String(parent ? parent._id ?? parent : authContext.user._id);

    const inquiry = await PublicInquiry.findOne({
      _id: new mongoose.Types.ObjectId(id),
      adminId: new mongoose.Types.ObjectId(adminId),
      inquiryType: "Requirement",
    });

    if (!inquiry) {
      return errorResponse("Requirement not found", 404);
    }

    // If already linked to an active lead, return it idempotently
    if (inquiry.crmLeadId) {
      const existingLead = await Lead.findOne({
        _id: inquiry.crmLeadId,
        isDeleted: { $ne: true },
      })
        .select("leadTitle status")
        .lean();

      if (existingLead) {
        return jsonResponse({
          alreadyConverted: true,
          leadId: existingLead._id.toString(),
          crmLead: {
            id: existingLead._id.toString(),
            title: existingLead.leadTitle,
            status: existingLead.status,
          },
          message: "Requirement is already converted to a Lead",
        });
      }
    }

    const reqInfo = inquiry.requirement || {};
    const titleParts = [
      reqInfo.lookingTo,
      reqInfo.propertyType,
      inquiry.name,
    ]
      .filter(Boolean)
      .join(" ")
      .trim();
    const leadTitle = titleParts
      ? `Requirement: ${titleParts}`
      : `Requirement from ${inquiry.name}`;

    const parsedBudget = reqInfo.budget
      ? Number(String(reqInfo.budget).replace(/[^0-9.]/g, ""))
      : NaN;

    const noteParts = [
      inquiry.message?.trim(),
      inquiry.staffNotes?.trim() ? `Staff Notes: ${inquiry.staffNotes.trim()}` : "",
    ].filter(Boolean);

    const lead = await Lead.create({
      leadTitle,
      clientName: inquiry.name,
      clientPhone: inquiry.phone,
      clientEmail: inquiry.email || undefined,
      clientAddress: reqInfo.location || undefined,
      source: "Website",
      status: "Pending",
      adminId: new mongoose.Types.ObjectId(adminId),
      createdById: new mongoose.Types.ObjectId(authContext.user._id),
      preferredProperty:
        [reqInfo.lookingTo, reqInfo.propertyType, reqInfo.location]
          .filter(Boolean)
          .join(" • ") || undefined,
      budget: Number.isFinite(parsedBudget) && parsedBudget > 0 ? parsedBudget : undefined,
      notes: noteParts.join("\n\n") || undefined,
      activityTimeline: [
        {
          action: "Converted from Requirement",
          description: `Converted from website requirement by ${authContext.user.name || "Staff"}`,
          timestamp: new Date(),
        },
      ],
    });

    inquiry.crmLeadId = lead._id;
    inquiry.status = "Converted_To_Lead";
    await inquiry.save();

    await recordAuditEvent({
      actor: {
        userId: authContext.user._id.toString(),
        name: authContext.user.name,
        email: authContext.user.email,
        roleSlug: authContext.role.slug,
        parentAdminId: authContext.user.parentAdminId?.toString(),
      },
      action: "create",
      entity: "leads",
      entityId: lead._id.toString(),
      newValues: {
        fromRequirementId: inquiry._id.toString(),
        leadTitle: lead.leadTitle,
        clientName: lead.clientName,
      },
    });

    return jsonResponse(
      {
        alreadyConverted: false,
        leadId: lead._id.toString(),
        crmLead: {
          id: lead._id.toString(),
          title: lead.leadTitle,
          status: lead.status,
        },
        message: "Converted to Lead successfully",
      },
      undefined,
      201,
    );
  } catch (error: any) {
    console.error("POST /api/requirements/[id]/convert error:", error);
    return errorResponse(error.message || "Failed to convert requirement to lead", 500);
  }
}
