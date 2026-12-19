import { NextRequest } from "next/server";
import mongoose from "mongoose";
import { getAuthenticatedContext } from "@/lib/auth/session";
import { hasPermission } from "@/policies/permissionPolicy";
import { connectToDatabase } from "@/lib/mongodb/db";
import { jsonResponse, errorResponse } from "@/lib/apiResponse";
import { recordAuditEvent } from "@/services/auditService";
import { GuestProperty, GUEST_PROPERTY_STATUSES, GuestPropertyStatus } from "@/models/GuestProperty";
import {
  canAccessGuestRecord,
  getGuestPropertyItem,
  guestHasPublishablePrice,
  registerGuestProperty,
  resolveGuestScopeAdminId,
  setGuestPropertyPublish,
  setGuestPropertyStatus,
} from "@/services/guestPropertyService";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

async function loadForUser(req: NextRequest, context: RouteContext) {
  const authContext = await getAuthenticatedContext(req);
  if (!authContext) return { error: errorResponse("Unauthorized", 401) } as const;

  const { id } = await context.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return { error: errorResponse("Invalid guest property ID", 400) } as const;
  }

  await connectToDatabase();
  const guest = await GuestProperty.findById(id);
  if (!guest) return { error: errorResponse("Guest property not found", 404) } as const;

  const scopeAdminId = await resolveGuestScopeAdminId(
    String(authContext.user._id),
    authContext.role.slug,
  );
  if (!canAccessGuestRecord(scopeAdminId, guest)) {
    return { error: errorResponse("Guest property not found", 404) } as const;
  }

  return { authContext, guest, id } as const;
}

function actorOf(authContext: NonNullable<Awaited<ReturnType<typeof getAuthenticatedContext>>>, adminId: string) {
  return {
    userId: String(authContext.user._id),
    name: authContext.user.name,
    email: authContext.user.email,
    roleSlug: authContext.role.slug,
    parentAdminId: adminId,
  };
}

/** GET /api/guest-properties/[id] */
export async function GET(req: NextRequest, context: RouteContext) {
  try {
    const loaded = await loadForUser(req, context);
    if ("error" in loaded) return loaded.error;
    if (!hasPermission(loaded.authContext.role, "properties", "view")) {
      return errorResponse("Forbidden", 403);
    }
    return jsonResponse(await getGuestPropertyItem(loaded.id));
  } catch (error: any) {
    console.error("GET /api/guest-properties/[id] error:", error);
    return errorResponse(error.message || "Failed to load guest property", 500);
  }
}

/**
 * PATCH /api/guest-properties/[id]
 * body.action:
 *  - "register" { publish?: boolean }   add to Properties Inventory (optionally live on website)
 *  - "publish"  { publish: boolean }    put the registered property on / off the website
 *  - "status"   { status }              Pending | Registered | Sold | Inactive
 *  - "notes"    { adminNotes }          internal notes
 */
export async function PATCH(req: NextRequest, context: RouteContext) {
  try {
    const loaded = await loadForUser(req, context);
    if ("error" in loaded) return loaded.error;
    const { authContext, guest, id } = loaded;
    const role = authContext.role;
    const adminId = String(guest.adminId);
    const body = await req.json().catch(() => ({}));
    const action = String(body?.action || "");

    if (action === "register") {
      if (!hasPermission(role, "properties", "create")) {
        return errorResponse("Forbidden: You lack permission to create properties", 403);
      }
      const publish = Boolean(body.publish);
      if (publish && !hasPermission(role, "properties", "publish")) {
        return errorResponse("Forbidden: You lack permission to publish properties", 403);
      }
      if (guest.linkedPropertyId) {
        const existing = await getGuestPropertyItem(id);
        if (existing?.linkedProperty && !existing.linkedProperty.isDeleted) {
          return errorResponse("This property is already registered in the inventory.", 409);
        }
      }
      if (publish && !guestHasPublishablePrice(guest)) {
        return errorResponse("Cannot publish without a valid price or monthly rent.", 400);
      }

      const result = await registerGuestProperty(
        guest,
        { userId: String(authContext.user._id), roleSlug: role.slug },
        publish,
      );

      await recordAuditEvent({
        actor: actorOf(authContext, adminId),
        action: "create",
        entity: "Property",
        entityId: result.property._id.toString(),
        newValues: {
          source: "guest_property",
          guestReferenceId: guest.referenceId,
          propertyId: result.property.propertyId,
          publishOnWebsite: result.published,
        },
        source: "api",
      });

      return jsonResponse({
        item: await getGuestPropertyItem(id),
        message: result.published
          ? `Registered as ${result.property.propertyId} and published on the website.`
          : `Registered as ${result.property.propertyId} in Properties Inventory.`,
      });
    }

    if (action === "publish") {
      if (!hasPermission(role, "properties", "publish")) {
        return errorResponse("Forbidden: You lack permission to publish properties", 403);
      }
      const publish = Boolean(body.publish);
      try {
        await setGuestPropertyPublish(guest, publish);
      } catch (err: any) {
        return errorResponse(err.message, 400);
      }
      await recordAuditEvent({
        actor: actorOf(authContext, adminId),
        action: publish ? "publish" : "unpublish",
        entity: "GuestProperty",
        entityId: id,
        newValues: { referenceId: guest.referenceId, publishOnWebsite: publish },
        source: "api",
      });
      return jsonResponse({
        item: await getGuestPropertyItem(id),
        message: publish ? "Property is now live on the website." : "Property removed from the website.",
      });
    }

    if (action === "status") {
      if (!hasPermission(role, "properties", "edit")) {
        return errorResponse("Forbidden: You lack permission to edit properties", 403);
      }
      const status = body.status as GuestPropertyStatus;
      if (!GUEST_PROPERTY_STATUSES.includes(status)) {
        return errorResponse("Invalid status", 400);
      }
      const oldStatus = guest.status;
      const result = await setGuestPropertyStatus(guest, status);
      await recordAuditEvent({
        actor: actorOf(authContext, adminId),
        action: "status_change",
        entity: "GuestProperty",
        entityId: id,
        oldValues: { status: oldStatus },
        newValues: { status: result.status, referenceId: guest.referenceId },
        source: "api",
      });
      return jsonResponse({
        item: await getGuestPropertyItem(id),
        message: `Marked as ${result.status}.`,
      });
    }

    if (action === "notes") {
      if (!hasPermission(role, "properties", "edit")) {
        return errorResponse("Forbidden: You lack permission to edit properties", 403);
      }
      guest.adminNotes = String(body.adminNotes || "").slice(0, 2000);
      await guest.save();
      return jsonResponse({ item: await getGuestPropertyItem(id), message: "Notes saved." });
    }

    return errorResponse("Unknown action", 400);
  } catch (error: any) {
    console.error("PATCH /api/guest-properties/[id] error:", error);
    return errorResponse(error.message || "Failed to update guest property", 500);
  }
}

/**
 * DELETE /api/guest-properties/[id]
 * Removes the guest submission. A property already registered in the
 * inventory is kept (manage it from Properties Inventory).
 */
export async function DELETE(req: NextRequest, context: RouteContext) {
  try {
    const loaded = await loadForUser(req, context);
    if ("error" in loaded) return loaded.error;
    const { authContext, guest, id } = loaded;
    if (!hasPermission(authContext.role, "properties", "delete")) {
      return errorResponse("Forbidden: You lack permission to delete properties", 403);
    }

    await GuestProperty.deleteOne({ _id: guest._id });
    await recordAuditEvent({
      actor: actorOf(authContext, String(guest.adminId)),
      action: "delete",
      entity: "GuestProperty",
      entityId: id,
      oldValues: { referenceId: guest.referenceId, title: guest.title, status: guest.status },
      source: "api",
    });
    return jsonResponse({ deleted: true });
  } catch (error: any) {
    console.error("DELETE /api/guest-properties/[id] error:", error);
    return errorResponse(error.message || "Failed to delete guest property", 500);
  }
}
