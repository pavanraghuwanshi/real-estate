import { NextRequest } from "next/server";
import { getAuthenticatedContext } from "@/lib/auth/session";
import { hasPermission } from "@/policies/permissionPolicy";
import { connectToDatabase } from "@/lib/mongodb/db";
import { Appointment } from "@/models/Appointment";
import { Lead } from "@/models/Lead";
import { ClientConfirmation } from "@/models/ClientConfirmation";
import { jsonResponse, errorResponse } from "@/lib/apiResponse";
import { recordAuditEvent } from "@/services/auditService";
import {
  buildAppointmentAttendees,
  createGoogleCalendarEvent,
  updateGoogleCalendarEvent,
} from "@/services/googleCalendar.service";
import mongoose from "mongoose";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const authContext = await getAuthenticatedContext(req);
    if (!authContext) {
      return errorResponse("Unauthorized", 401);
    }

    if (
      !hasPermission(authContext.role, "site_visits", "edit") &&
      !hasPermission(authContext.role, "follow_ups", "edit")
    ) {
      return errorResponse("Forbidden: You lack permission to edit appointments", 403);
    }

    await connectToDatabase();

    const { id } = await params;
    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return errorResponse("Invalid appointment ID", 400);
    }

    const appointment = await Appointment.findById(id);
    if (!appointment) {
      return errorResponse("Appointment not found", 404);
    }

    const roleSlug = authContext.role?.slug || "";
    const isSuperAdmin = roleSlug === "super_admin";
    const isAdmin = roleSlug === "admin";

    // Scoping check
    if (
      isAdmin &&
      appointment.adminId.toString() !== authContext.user._id.toString()
    ) {
      return errorResponse("Access denied", 403);
    }

    const body = await req.json();
    const {
      meetingDate,
      meetingType,
      meetingLocation,
      agenda,
      durationMinutes,
      status,
      // Quotation management
      quotationTitle,
      quotationAmount,
      quotationUrl,
      // Invoice management
      invoiceUrl,
      invoiceName,
    } = body;

    if (meetingDate) appointment.meetingDate = new Date(meetingDate);
    if (meetingType) {
      appointment.meetingType = meetingType;
      if (meetingType === "Virtual" && !appointment.googleCalendarLink) {
        const meetCode =
          Math.random().toString(36).substring(2, 5) +
          "-" +
          Math.random().toString(36).substring(2, 6) +
          "-" +
          Math.random().toString(36).substring(2, 5);
        appointment.googleCalendarLink = `https://meet.google.com/${meetCode}`;
      }
    }
    if (meetingLocation !== undefined)
      appointment.meetingLocation = meetingLocation;
    if (agenda !== undefined) appointment.agenda = agenda;
    if (durationMinutes !== undefined)
      appointment.durationMinutes = Number(durationMinutes);
    if (status !== undefined) appointment.status = status;

    if (quotationTitle !== undefined)
      appointment.quotationTitle = quotationTitle;
    if (quotationAmount !== undefined)
      appointment.quotationAmount = Number(quotationAmount) || 0;
    if (quotationUrl !== undefined) appointment.quotationUrl = quotationUrl;

    if (invoiceUrl !== undefined) {
      appointment.invoiceUrl = invoiceUrl;
      appointment.invoiceName = invoiceName || "Invoice Receipt";
      appointment.invoiceUploadedAt = invoiceUrl ? new Date() : undefined;
    }

    await appointment.save();

    // Sync appointment update/reschedule/cancellation to Google Calendar and notify
    // Main Admin (primary), Assigned User, Editor, and Client
    try {
      const adminIdStr = appointment.adminId.toString();
      const { attendees, assignedUser } = await buildAppointmentAttendees({
        adminId: adminIdStr,
        assignedSubRoleId: appointment.assignedSubRoleId?.toString(),
        clientEmail: appointment.clientEmail,
        clientName: appointment.clientName,
        actor: { name: authContext.user.name, email: authContext.user.email },
      });

      const actorLabel = `${authContext.user.name || "User"}${authContext.user.email ? ` (${authContext.user.email})` : ""}`;
      const assignedLabel = assignedUser?.name
        ? `${assignedUser.name}${assignedUser.email ? ` (${assignedUser.email})` : ""}`
        : "Unassigned";

      const startDate = new Date(appointment.meetingDate);
      const durationNum = Number(appointment.durationMinutes) || 30;
      const endDate = new Date(startDate.getTime() + durationNum * 60 * 1000);
      const isCancelled = appointment.status === "Cancelled";

      const descriptionLines = [
        `Appointment with ${appointment.clientName} (${appointment.clientPhone}).`,
        `Status: ${appointment.status}`,
        `Agenda: ${appointment.agenda}`,
        `Meeting Type: ${appointment.meetingType}`,
        appointment.meetingLocation ? `Location: ${appointment.meetingLocation}` : null,
        `Updated By: ${actorLabel}`,
        `Assigned To: ${assignedLabel}`,
        appointment.quotationTitle ? `Quotation: ${appointment.quotationTitle}` : null,
        appointment.quotationAmount ? `Quotation Amount: ${appointment.quotationAmount}` : null,
        appointment.invoiceUrl ? `Invoice: ${appointment.invoiceUrl}` : null,
      ].filter(Boolean);

      const summary = `${isCancelled ? "[CANCELLED] " : ""}${appointment.agenda} - ${appointment.clientName}`;
      const description = descriptionLines.join("\n");

      if (appointment.googleCalendarEventId) {
        await updateGoogleCalendarEvent({
          adminId: adminIdStr,
          eventId: appointment.googleCalendarEventId,
          summary,
          description,
          location: appointment.meetingLocation || "",
          startDateTime: startDate,
          endDateTime: endDate,
          attendees,
          status: isCancelled ? "cancelled" : "confirmed",
        });
      } else if (appointment.meetingDate) {
        const gcalCreated = await createGoogleCalendarEvent({
          adminId: adminIdStr,
          summary,
          description,
          location: appointment.meetingLocation || (appointment.meetingType === "Virtual" ? "Google Meet" : ""),
          startDateTime: startDate,
          endDateTime: endDate,
          attendees,
          isVirtual: appointment.meetingType === "Virtual",
        });
        if (gcalCreated.success && gcalCreated.eventId) {
          appointment.googleCalendarEventId = gcalCreated.eventId;
          if (gcalCreated.hangoutLink && !appointment.googleCalendarLink) {
            appointment.googleCalendarLink = gcalCreated.hangoutLink;
          }
          await appointment.save();
        }
      }
    } catch (gcalErr) {
      console.error("[Appointment update Google Calendar sync failed]:", gcalErr);
    }

    if (appointment.confirmationId && invoiceUrl !== undefined) {
      try {
        await ClientConfirmation.findByIdAndUpdate(appointment.confirmationId, {
          invoiceUrl: invoiceUrl || undefined,
        });
      } catch {}
    }

    await recordAuditEvent({
      actor: {
        userId: authContext.user._id.toString(),
        name: authContext.user.name,
        email: authContext.user.email,
        roleSlug: authContext.role.slug,
        parentAdminId: authContext.user.parentAdminId?.toString(),
      },
      action: "update",
      entity: "appointments",
      entityId: appointment._id.toString(),
      newValues: body,
    });

    return jsonResponse(appointment);
  } catch (error: any) {
    return errorResponse(error.message || "Failed to update appointment", 500);
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const authContext = await getAuthenticatedContext(req);
    if (!authContext) {
      return errorResponse("Unauthorized", 401);
    }

    if (
      !hasPermission(authContext.role, "site_visits", "delete") &&
      !hasPermission(authContext.role, "follow_ups", "delete")
    ) {
      return errorResponse("Forbidden: You lack permission to delete appointments", 403);
    }

    await connectToDatabase();

    const { id } = await params;
    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return errorResponse("Invalid appointment ID", 400);
    }

    const appointment = await Appointment.findById(id);
    if (!appointment) {
      return errorResponse("Appointment not found", 404);
    }

    const roleSlug = authContext.role?.slug || "";
    const isSuperAdmin = roleSlug === "super_admin";
    const isAdmin = roleSlug === "admin";

    if (
      isAdmin &&
      appointment.adminId.toString() !== authContext.user._id.toString()
    ) {
      return errorResponse("Access denied", 403);
    }

    const leadId = appointment.leadId;

    await Appointment.updateOne(
      { _id: id },
      {
        $set: {
          isDeleted: true,
          deletedAt: new Date(),
          deletedBy: authContext.user._id,
        },
      },
    );

    // If lead has no remaining active appointments, revert appointmentScheduled flag
    const remainingCount = await Appointment.countDocuments({
      leadId,
      isDeleted: { $ne: true },
    });
    if (remainingCount === 0) {
      await Lead.findByIdAndUpdate(leadId, {
        appointmentScheduled: false,
        appointmentId: null,
        status: "Pending",
      });
    }

    await recordAuditEvent({
      actor: {
        userId: authContext.user._id.toString(),
        name: authContext.user.name,
        email: authContext.user.email,
        roleSlug: authContext.role.slug,
        parentAdminId: authContext.user.parentAdminId?.toString(),
      },
      action: "delete",
      entity: "appointments",
      entityId: id,
    });

    return jsonResponse({ message: "Appointment deleted successfully" });
  } catch (error: any) {
    return errorResponse(error.message || "Failed to delete appointment", 500);
  }
}
