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
import { encryptPassword, decryptPassword } from "@/lib/auth/crypto";
import {
  isValidEmail,
  isValidHost,
  verifySmtpAccount,
  type SmtpAccount,
} from "@/services/emailService";
import {
  MAX_LEAD_ALERT_RECIPIENTS,
  publicLeadNotifications,
  sendLeadAlertTest,
} from "@/services/leadNotificationService";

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
    if (platform === "leadNotifications") {
      return await saveLeadNotifications(authContext, targetAdminId, config || {});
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

/** Recipients from the form: trimmed, lower-cased, de-duplicated. */
function parseRecipients(value: unknown): { list: string[] } | { error: string } {
  if (!Array.isArray(value)) return { error: "Recipients must be a list of email addresses" };
  const list = [...new Set(value.map((v) => String(v ?? "").trim().toLowerCase()).filter(Boolean))];
  const bad = list.find((e) => !isValidEmail(e));
  if (bad) return { error: `"${bad}" is not a valid email address` };
  if (list.length > MAX_LEAD_ALERT_RECIPIENTS) {
    return { error: `You can add up to ${MAX_LEAD_ALERT_RECIPIENTS} email addresses` };
  }
  return { list };
}

/**
 * The sending account from the form. A blank password keeps the saved one,
 * as long as the server and username are unchanged.
 */
function parseSmtpAccount(input: any, stored: any): { account: SmtpAccount } | { error: string } {
  const host = String(input?.host ?? "").trim().toLowerCase();
  const user = String(input?.user ?? "").trim();
  const port = Number(input?.port);
  const fromEmail = String(input?.fromEmail ?? "").trim().toLowerCase();
  const fromName = String(input?.fromName ?? "").trim().slice(0, 80);
  if (!isValidHost(host)) return { error: "Enter the mail server name, e.g. smtp.gmail.com" };
  if (!Number.isInteger(port) || port < 1 || port > 65535) return { error: "Enter a valid port (usually 465 or 587)" };
  if (!user || user.length > 254) return { error: "Enter the email account's username (usually the email address)" };
  if (fromEmail && !isValidEmail(fromEmail)) return { error: `"${fromEmail}" is not a valid sender address` };

  let pass = String(input?.pass ?? "");
  if (!pass) {
    const sameAccount = stored?.host === host && stored?.user === user;
    pass = sameAccount && stored?.passEncrypted ? decryptPassword(stored.passEncrypted) : "";
    if (!pass) return { error: "Enter the email account's password (or app password)" };
  }
  // Google shows app passwords as "abcd efgh ijkl mnop"; the spaces are only for
  // display. Gmail accepts nothing but app passwords, which never contain spaces.
  if (host === "smtp.gmail.com") pass = pass.replace(/\s+/g, "");
  if (pass.length > 512) return { error: "That password is too long" };

  return {
    account: {
      host,
      port,
      secure: input?.secure === undefined ? port === 465 : Boolean(input.secure),
      user,
      pass,
      fromName: fromName || undefined,
      fromEmail: fromEmail || undefined,
    },
  };
}

/**
 * New-lead email alerts, per Admin, sent from the Admin's own email account.
 *   { enabled, recipients, smtp? }   save (a new account is logged in to before it is saved)
 *   { action: "test", recipients, smtp? }  send a sample alert (nothing saved)
 *   { action: "disconnect_account" }       remove the sending account
 */
async function saveLeadNotifications(
  authContext: NonNullable<Awaited<ReturnType<typeof getAuthenticatedContext>>>,
  targetAdminId: mongoose.Types.ObjectId,
  config: Record<string, unknown>,
) {
  const existing: any = await AdminSocialSettings.findOne({ adminId: targetAdminId })
    .select("+leadNotifications.smtp.passEncrypted")
    .lean();
  const stored = existing?.leadNotifications || {};

  const audit = (values: Record<string, unknown>) =>
    recordAuditEvent({
      actor: {
        userId: authContext.user._id.toString(),
        name: authContext.user.name,
        email: authContext.user.email,
        roleSlug: authContext.role.slug,
        parentAdminId: authContext.user.parentAdminId?.toString(),
      },
      action: "update",
      entity: "admin_social_settings",
      entityId: String(existing?._id ?? targetAdminId),
      newValues: { platform: "leadNotifications", targetAdminId: targetAdminId.toString(), ...values },
    });

  const respond = async (message: string) => {
    const fresh: any = await AdminSocialSettings.findOne({ adminId: targetAdminId })
      .select("+leadNotifications.smtp.passEncrypted")
      .lean();
    return jsonResponse({ message, leadNotifications: publicLeadNotifications(fresh?.leadNotifications) });
  };

  if (config.action === "disconnect_account") {
    await AdminSocialSettings.updateOne(
      { adminId: targetAdminId },
      {
        $unset: { "leadNotifications.smtp": "", "leadNotifications.lastError": "" },
        // Nothing can be sent without an account.
        $set: { "leadNotifications.enabled": false },
      },
    );
    await audit({ action: "disconnect_account" });
    return respond("Email account removed and alerts switched off");
  }

  const parsed = parseRecipients(config.recipients ?? stored.recipients ?? []);
  if ("error" in parsed) return errorResponse(parsed.error, 400);

  // The account to use: from the form when given, otherwise the saved one.
  let account: SmtpAccount | null = null;
  if (config.smtp) {
    const result = parseSmtpAccount(config.smtp, stored.smtp);
    if ("error" in result) return errorResponse(result.error, 400);
    account = result.account;
  } else if (stored.smtp?.host && stored.smtp?.passEncrypted) {
    const result = parseSmtpAccount({ ...stored.smtp, pass: "" }, stored.smtp);
    account = "account" in result ? result.account : null;
  }

  if (config.action === "test") {
    if (!parsed.list.length) return errorResponse("Add at least one email address to send a test", 400);
    if (!account) return errorResponse("Connect the email account alerts are sent from first", 400);
    const result = await sendLeadAlertTest(account, parsed.list, { businessName: authContext.user.name });
    if (!result.ok) return errorResponse(`The test email could not be sent. ${result.error}`, 502);
    return jsonResponse({ message: `Test email sent to ${parsed.list.join(", ")}` });
  }

  const enabled = config.enabled === undefined ? Boolean(stored.enabled) : config.enabled === true;
  if (enabled && !parsed.list.length) {
    return errorResponse("Add at least one email address to switch on lead alerts", 400);
  }
  if (enabled && !account) {
    return errorResponse("Connect the email account alerts are sent from before switching them on", 400);
  }

  const set: Record<string, unknown> = {
    "leadNotifications.enabled": enabled,
    "leadNotifications.recipients": parsed.list,
  };
  if (config.smtp && account) {
    // Log in before saving, so a wrong password shows up now, not when a lead arrives.
    const check = await verifySmtpAccount(account);
    if (!check.ok) return errorResponse(check.error, 400);
    set["leadNotifications.smtp"] = {
      host: account.host,
      port: account.port,
      secure: account.secure,
      user: account.user,
      passEncrypted: encryptPassword(account.pass),
      fromName: account.fromName,
      fromEmail: account.fromEmail,
      verifiedAt: new Date(),
    };
  }

  await AdminSocialSettings.updateOne(
    { adminId: targetAdminId },
    {
      $set: set,
      // Changed settings get a fresh start; old errors may not apply any more.
      $unset: { "leadNotifications.lastError": "" },
      $setOnInsert: { adminId: targetAdminId },
    },
    { upsert: true },
  );
  await audit({
    enabled,
    recipients: parsed.list.length,
    ...(config.smtp && account ? { smtpHost: account.host, smtpUser: account.user } : {}),
  });

  return respond(enabled ? "Lead email alerts saved and switched on" : "Lead email alerts saved (switched off)");
}
