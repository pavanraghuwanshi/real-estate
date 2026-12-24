import { NextRequest } from "next/server";
import { getAuthenticatedContext } from "@/lib/auth/session";
import { hasPermission } from "@/policies/permissionPolicy";
import { connectToDatabase } from "@/lib/mongodb/db";
import { AdminSocialSettings } from "@/models/AdminSocialSettings";
import { jsonResponse, errorResponse } from "@/lib/apiResponse";
import { recordAuditEvent } from "@/services/auditService";
import { getAdminSocialSettingsData } from "@/services/socialSettingsService";
import {
  generateWhatsAppVerifyToken,
  verifyWhatsAppCredentials,
} from "@/services/whatsappService";
import mongoose from "mongoose";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const authContext = await getAuthenticatedContext(req);
    if (!authContext) {
      return errorResponse("Unauthorized", 401);
    }

    if (
      !hasPermission(authContext.role, "campaigns_lead_sources", "view") &&
      !hasPermission(authContext.role, "integrations", "view")
    ) {
      return errorResponse("Forbidden: You lack permission to view social settings", 403);
    }

    const roleSlug = authContext.role?.slug || "";
    let targetAdminId: mongoose.Types.ObjectId;

    if (roleSlug === "admin") {
      targetAdminId = new mongoose.Types.ObjectId(authContext.user._id);
    } else if (roleSlug === "super_admin") {
      const { searchParams } = new URL(req.url);
      const queryAdminId = searchParams.get("adminId")?.trim();
      if (!queryAdminId || !mongoose.Types.ObjectId.isValid(queryAdminId)) {
        return errorResponse(
          "Forbidden: Lead social settings are managed per Admin account.",
          403,
        );
      }
      targetAdminId = new mongoose.Types.ObjectId(queryAdminId);
    } else {
      // Sub-Role
      if (!authContext.user.parentAdminId) {
        return errorResponse(
          "Sub-role has no associated Admin organization",
          403,
        );
      }
      targetAdminId = new mongoose.Types.ObjectId(
        authContext.user.parentAdminId.toString(),
      );
    }

    const payload = await getAdminSocialSettingsData(targetAdminId);
    return jsonResponse(payload);
  } catch (error: any) {
    return errorResponse(
      error.message || "Failed to fetch social settings",
      500,
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const authContext = await getAuthenticatedContext(req);
    if (!authContext) {
      return errorResponse("Unauthorized", 401);
    }

    if (
      !hasPermission(authContext.role, "campaigns_lead_sources", "create") &&
      !hasPermission(authContext.role, "integrations", "create")
    ) {
      return errorResponse("Forbidden: You lack permission to configure social settings", 403);
    }

    const roleSlug = authContext.role?.slug || "";
    if (roleSlug !== "admin") {
      return errorResponse(
        "Forbidden: Only an Admin user can configure social and calendar integrations for their organization.",
        403,
      );
    }

    await connectToDatabase();

    const body = await req.json();
    const { platform, config } = body;

    // Strictly scope updates to the authenticated Admin's own ID
    const targetAdminId = new mongoose.Types.ObjectId(authContext.user._id);

    if (platform === "whatsapp") {
      return await saveWhatsAppConfig(authContext, targetAdminId, config || {});
    }

    let settings = await AdminSocialSettings.findOne({
      adminId: targetAdminId,
    });
    if (!settings) {
      settings = new AdminSocialSettings({ adminId: targetAdminId });
    }

    if (platform === "meta") {
      settings.meta = {
        ...settings.meta,
        ...config,
      };
      // Also update MetaConnection collection
      const MetaConnection = (await import("@/models/MetaConnection.model")).default;
      await MetaConnection.findOneAndUpdate(
        { adminId: targetAdminId },
        { isConnected: Boolean(config.isActive ?? config.isConnected ?? false) },
        { upsert: false }
      );
    } else if (platform === "googleAds") {
      settings.googleAds = {
        ...settings.googleAds,
        ...config,
      };
      // Also update GoogleAdsConfig collection
      const GoogleAdsConfig = (await import("@/models/GoogleAdsConfig.model")).default;
      await GoogleAdsConfig.findOneAndUpdate(
        { adminId: targetAdminId },
        { isConnected: Boolean(config.isActive ?? config.isConnected ?? false) },
        { upsert: false }
      );
    } else if (platform === "linkedIn") {
      settings.linkedIn = {
        ...settings.linkedIn,
        ...config,
      };
    } else if (platform === "googleCalendar") {
      const existingGcal = settings.googleCalendar || {};
      const nextIsConnected =
        config.isConnected !== undefined
          ? Boolean(config.isConnected)
          : config.isActive !== undefined
            ? Boolean(config.isActive)
            : Boolean(existingGcal.isConnected);

      settings.googleCalendar = {
        ...existingGcal,
        ...config,
        isConnected: nextIsConnected,
        ...(nextIsConnected === false
          ? { connectedEmail: "", calendarEmail: "", accessToken: "", refreshToken: "" }
          : {}),
      };

      // Also sync GoogleCalendarConfig collection strictly for this Admin
      const GoogleCalendarConfig = (
        await import("@/models/GoogleCalendarConfig.model")
      ).default;
      const gcalUpdate: Record<string, any> = {
        adminId: targetAdminId,
        isConnected: nextIsConnected,
      };
      if (config.clientId) gcalUpdate.clientId = config.clientId;
      if (config.clientSecret) gcalUpdate.clientSecret = config.clientSecret;
      if (nextIsConnected === false) {
        gcalUpdate.accountEmail = "";
        gcalUpdate.accessToken = "";
        gcalUpdate.refreshToken = "";
      }

      const hasCredentials = Boolean(config.clientId && config.clientSecret);
      await GoogleCalendarConfig.findOneAndUpdate(
        { adminId: targetAdminId },
        { $set: gcalUpdate },
        { upsert: hasCredentials },
      );
    }

    await settings.save();

    await recordAuditEvent({
      actor: {
        userId: authContext.user._id.toString(),
        name: authContext.user.name,
        email: authContext.user.email,
        roleSlug: authContext.role.slug,
        parentAdminId: authContext.user.parentAdminId?.toString(),
      },
      action: "update",
      entity: "admin_social_settings",
      entityId: settings._id.toString(),
      newValues: { platform, targetAdminId: targetAdminId.toString() },
    });

    return jsonResponse({
      message: `${platform} configuration updated successfully`,
      settings,
    });
  } catch (error: any) {
    return errorResponse(
      error.message || "Failed to update social settings",
      500,
    );
  }
}

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/**
 * Saves the Admin's WhatsApp Business (Cloud API) configuration. Credentials
 * are verified against the Graph API before the channel is marked active, and
 * the stored access token / app secret are never returned to the client.
 */
async function saveWhatsAppConfig(
  authContext: NonNullable<Awaited<ReturnType<typeof getAuthenticatedContext>>>,
  targetAdminId: mongoose.Types.ObjectId,
  config: Record<string, unknown>,
) {
  let settings = await AdminSocialSettings.findOne({
    adminId: targetAdminId,
  }).select("+whatsapp.accessToken +whatsapp.appSecret");
  if (!settings) {
    settings = new AdminSocialSettings({ adminId: targetAdminId });
  }

  const current: any = settings.whatsapp || {};
  let action: "disconnect" | "regenerate_verify_token" | "auto_reply" | "connect";

  if (config.isActive === false || config.isConnected === false) {
    action = "disconnect";
    settings.set("whatsapp.isActive", false);
    settings.set("whatsapp.accessToken", undefined);
    settings.set("whatsapp.appSecret", undefined);
  } else if (config.regenerateVerifyToken === true) {
    action = "regenerate_verify_token";
    settings.set("whatsapp.webhookVerifyToken", generateWhatsAppVerifyToken());
    // Meta must re-verify the callback URL with the new token.
    settings.set("whatsapp.webhookVerifiedAt", undefined);
  } else if (config.action === "auto_reply") {
    action = "auto_reply";
    if (typeof config.autoReplyEnabled === "boolean") {
      settings.set("whatsapp.autoReplyEnabled", config.autoReplyEnabled);
    }
    if (config.autoReplyBusinessName !== undefined) {
      const name = str(config.autoReplyBusinessName);
      if (name.length > 60) {
        return errorResponse("Business name must be 60 characters or fewer", 400);
      }
      settings.set("whatsapp.autoReplyBusinessName", name || undefined);
    }
  } else {
    action = "connect";
    const phoneNumberId = str(config.phoneNumberId) || current.phoneNumberId || "";
    const businessAccountId =
      config.businessAccountId !== undefined
        ? str(config.businessAccountId)
        : current.businessAccountId || "";
    // A blank token / secret means "keep the one already stored".
    const accessToken = str(config.accessToken) || current.accessToken || "";
    const appSecret = str(config.appSecret) || current.appSecret || "";

    if (!/^\d{5,25}$/.test(phoneNumberId)) {
      return errorResponse("Phone Number ID must be the numeric ID from WhatsApp Manager", 400);
    }
    if (businessAccountId && !/^\d{5,25}$/.test(businessAccountId)) {
      return errorResponse("WhatsApp Business Account ID must be numeric", 400);
    }
    if (!accessToken) {
      return errorResponse("Access token is required", 400);
    }

    const verification = await verifyWhatsAppCredentials(phoneNumberId, accessToken);
    if (!verification.ok) {
      return errorResponse(`WhatsApp verification failed: ${verification.error}`, 400);
    }

    settings.set("whatsapp.phoneNumberId", phoneNumberId);
    settings.set("whatsapp.businessAccountId", businessAccountId);
    settings.set("whatsapp.accessToken", accessToken);
    settings.set("whatsapp.appSecret", appSecret || undefined);
    settings.set("whatsapp.displayPhoneNumber", verification.displayPhoneNumber);
    settings.set("whatsapp.verifiedName", verification.verifiedName);
    settings.set("whatsapp.lastVerifiedAt", new Date());
    settings.set("whatsapp.isActive", true);
    if (!current.webhookVerifyToken) {
      settings.set("whatsapp.webhookVerifyToken", generateWhatsAppVerifyToken());
    }
  }

  await settings.save();

  await recordAuditEvent({
    actor: {
      userId: authContext.user._id.toString(),
      name: authContext.user.name,
      email: authContext.user.email,
      roleSlug: authContext.role.slug,
      parentAdminId: authContext.user.parentAdminId?.toString(),
    },
    action: "update",
    entity: "admin_social_settings",
    entityId: settings._id.toString(),
    newValues: { platform: "whatsapp", action, targetAdminId: targetAdminId.toString() },
  });

  const wa: any = settings.whatsapp || {};
  return jsonResponse({
    message:
      action === "disconnect"
        ? "WhatsApp disconnected"
        : action === "regenerate_verify_token"
          ? "Webhook verify token regenerated"
          : action === "auto_reply"
            ? "Auto-reply settings saved"
            : "WhatsApp configuration verified and saved",
    whatsapp: {
      isActive: Boolean(wa.isActive),
      phoneNumberId: wa.phoneNumberId || "",
      businessAccountId: wa.businessAccountId || "",
      displayPhoneNumber: wa.displayPhoneNumber || "",
      verifiedName: wa.verifiedName || "",
      webhookVerifyToken: wa.webhookVerifyToken || "",
      webhookVerifiedAt: wa.webhookVerifiedAt || null,
      lastVerifiedAt: wa.lastVerifiedAt || null,
      autoReplyEnabled: wa.autoReplyEnabled !== false,
      autoReplyBusinessName: wa.autoReplyBusinessName || "",
      lastSendError: wa.lastSendError?.message ? wa.lastSendError : null,
      hasAccessToken: Boolean(wa.accessToken),
      hasAppSecret: Boolean(wa.appSecret),
    },
  });
}
