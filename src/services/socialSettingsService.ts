import crypto from "crypto";
import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/mongodb/db";
import { AdminSocialSettings } from "@/models/AdminSocialSettings";
import { Lead } from "@/models/Lead";
import GoogleCalendarConfig from "@/models/GoogleCalendarConfig.model";
import MetaConnection from "@/models/MetaConnection.model";
import GoogleAdsConfig from "@/models/GoogleAdsConfig.model";
import { FormAdminAssignment } from "@/models/CustomForm";
import { generateWhatsAppVerifyToken } from "@/services/whatsappService";
import { WhatsAppMessage } from "@/models/WhatsAppMessage";
import { WebsiteSetting } from "@/models/WebsiteSetting";
import { publicLeadNotifications } from "@/services/leadNotificationService";

export interface AdminSocialSettingsPayload {
  settings: any;
  leadCounts: {
    meta: number;
    googleAds: number;
    linkedIn: number;
    whatsapp: number;
    calendar: number;
  };
  adminId: string;
}

export async function getAdminSocialSettingsData(
  targetAdminId: mongoose.Types.ObjectId,
): Promise<AdminSocialSettingsPayload> {
  await connectToDatabase();

  let settings: any = await AdminSocialSettings.findOne({
    adminId: targetAdminId,
  })
    .select("+whatsapp.accessToken +whatsapp.appSecret +leadNotifications.smtp.passEncrypted")
    .lean();

  if (!settings) {
    const initialKey = `gads_${crypto.randomBytes(16).toString("hex")}`;
    const created = await AdminSocialSettings.create({
      adminId: targetAdminId,
      meta: { isActive: false, leadGenFormIds: [] },
      linkedIn: { isActive: false },
      googleAds: { isActive: false, webhookSecretKey: initialKey },
      googleCalendar: { isConnected: false },
      whatsapp: {
        isActive: false,
        webhookVerifyToken: generateWhatsAppVerifyToken(),
      },
    });
    settings = created.toObject();
  }

  // Older settings documents predate the WhatsApp integration.
  if (!settings.whatsapp?.webhookVerifyToken) {
    let webhookVerifyToken = generateWhatsAppVerifyToken();
    const result = await AdminSocialSettings.updateOne(
      { adminId: targetAdminId, "whatsapp.webhookVerifyToken": { $in: [null, ""] } },
      { $set: { "whatsapp.webhookVerifyToken": webhookVerifyToken } },
    );
    if (result.modifiedCount === 0) {
      // A concurrent request set it first; use the stored value.
      const fresh: any = await AdminSocialSettings.findOne({ adminId: targetAdminId })
        .select("whatsapp.webhookVerifyToken")
        .lean();
      webhookVerifyToken = fresh?.whatsapp?.webhookVerifyToken || webhookVerifyToken;
    }
    settings.whatsapp = { ...settings.whatsapp, webhookVerifyToken };
  }

  // Never expose stored WhatsApp secrets; the UI only needs to know they exist.
  {
    const { accessToken, appSecret, ...waPublic } = settings.whatsapp || {};
    settings.whatsapp = {
      ...waPublic,
      isActive: Boolean(waPublic.isActive),
      autoReplyEnabled: waPublic.autoReplyEnabled !== false,
      lastSendError: waPublic.lastSendError?.message ? waPublic.lastSendError : null,
      hasAccessToken: Boolean(accessToken),
      hasAppSecret: Boolean(appSecret),
    };
  }

  settings.leadNotifications = publicLeadNotifications(settings.leadNotifications);

  const [gcalConfig, metaConn, gadsConfig]: [any, any, any] = await Promise.all([
    GoogleCalendarConfig.findOne({ adminId: targetAdminId }).lean(),
    MetaConnection.findOne({ adminId: targetAdminId }).lean(),
    GoogleAdsConfig.findOne({ adminId: targetAdminId }).lean(),
  ]);

  const isCalendarConnected = Boolean(
    settings?.googleCalendar?.isConnected || gcalConfig?.isConnected,
  );
  const calendarEmail =
    settings?.googleCalendar?.connectedEmail ||
    settings?.googleCalendar?.calendarEmail ||
    gcalConfig?.accountEmail ||
    "";

  const isMetaActive = Boolean(
    settings?.meta?.isActive || metaConn?.isConnected,
  );

  const isGoogleAdsActive = Boolean(
    settings?.googleAds?.isActive || gadsConfig?.isConnected,
  );

  if (settings) {
    settings.googleCalendar = {
      ...settings.googleCalendar,
      isConnected: isCalendarConnected,
      connectedEmail: calendarEmail,
      calendarEmail,
      clientId: settings?.googleCalendar?.clientId || gcalConfig?.clientId || "",
    };

    settings.meta = {
      ...settings.meta,
      isActive: isMetaActive,
      pageId: settings?.meta?.pageId || metaConn?.pageId || "",
      pageName: settings?.meta?.pageName || metaConn?.pageName || "",
      pageAccessToken:
        settings?.meta?.pageAccessToken || metaConn?.pageToken || "",
    };

    settings.googleAds = {
      ...settings.googleAds,
      isActive: isGoogleAdsActive,
      webhookSecretKey:
        settings?.googleAds?.webhookSecretKey || gadsConfig?.webhookKey || "",
      customerId:
        settings?.googleAds?.customerId || gadsConfig?.customerId || "",
    };
  }

  const [metaLeads, googleLeads, linkedInLeads, whatsappLeads] = await Promise.all([
    Lead.countDocuments({ adminId: targetAdminId, source: "Meta" }),
    Lead.countDocuments({ adminId: targetAdminId, source: "GoogleAds" }),
    Lead.countDocuments({ adminId: targetAdminId, source: "LinkedIn" }),
    Lead.countDocuments({ adminId: targetAdminId, source: "WhatsApp" }),
  ]);

  return {
    settings,
    leadCounts: {
      meta: metaLeads,
      googleAds: googleLeads,
      linkedIn: linkedInLeads,
      whatsapp: whatsappLeads,
      calendar: isCalendarConnected ? 1 : 0,
    },
    adminId: targetAdminId.toString(),
  };
}

export async function getAdminSocialMediaInitialProps(
  adminId: string,
  baseUrl: string,
) {
  const targetAdminId = new mongoose.Types.ObjectId(adminId);
  const basePayload = await getAdminSocialSettingsData(targetAdminId);

  let gadsConfig: any = await GoogleAdsConfig.findOne({
    adminId: targetAdminId,
  }).lean();
  if (!gadsConfig) {
    const webhookKey = crypto.randomBytes(16).toString("hex");
    const created = await GoogleAdsConfig.create({
      adminId: targetAdminId,
      webhookKey,
      isConnected: false,
    });
    gadsConfig = created.toObject();
  }

  const assignment: any = await FormAdminAssignment.findOne({
    adminId: targetAdminId,
    isActive: true,
  })
    .populate("formId", "name")
    .lean();

  const isGoogleAdsActive =
    basePayload.settings?.googleAds?.isActive !== undefined
      ? Boolean(basePayload.settings.googleAds.isActive)
      : Boolean(gadsConfig?.isConnected);

  return {
    adminId,
    settings: JSON.parse(JSON.stringify(basePayload.settings || {})),
    leadCounts: basePayload.leadCounts,
    googleAdsConfig: {
      isActive: isGoogleAdsActive,
      webhookKey: gadsConfig?.webhookKey || "",
      webhookUrl: `${baseUrl.replace(/\/$/, "")}/api/google/webhook/${adminId}`,
      leadsIngestedCount: gadsConfig?.leadsIngestedCount || 0,
    },
    activeFormName: assignment?.formId?.name || null,
  };
}

export const WHATSAPP_MESSAGES_PAGE_SIZE = 20;

export interface WhatsAppMessagePage {
  items: {
    id: string;
    contactName: string;
    phone: string;
    userId: string;
    type: string;
    text: string;
    eventAt: string;
    hasLead: boolean;
  }[];
  /** Pass back as `cursor` for the next (older) page; null when there is none. */
  nextCursor: string | null;
}

/** Cursor = "<eventAt ms>_<_id>": stable even when messages share a timestamp. */
function decodeMessageCursor(cursor?: string | null) {
  const m = /^(\d+)_([0-9a-f]{24})$/i.exec(cursor || "");
  return m ? { at: new Date(Number(m[1])), id: new mongoose.Types.ObjectId(m[2]) } : null;
}

/** Received WhatsApp messages for an Admin, newest first, one page at a time. */
export async function listWhatsAppInboundMessages(
  adminId: string | mongoose.Types.ObjectId,
  options: { cursor?: string | null; limit?: number } = {},
): Promise<WhatsAppMessagePage> {
  const limit = Math.min(Math.max(Math.trunc(options.limit || WHATSAPP_MESSAGES_PAGE_SIZE), 1), 100);
  const after = decodeMessageCursor(options.cursor);
  const filter: Record<string, unknown> = {
    adminId: new mongoose.Types.ObjectId(String(adminId)),
    direction: "inbound",
  };
  if (after) {
    filter.$or = [
      { eventAt: { $lt: after.at } },
      { eventAt: after.at, _id: { $lt: after.id } },
    ];
  }

  // One extra row tells us whether another page exists.
  const rows: any[] = await WhatsAppMessage.find(filter)
    .sort({ eventAt: -1, _id: -1 })
    .limit(limit + 1)
    .select("waMessageId contactName waId userId type text eventAt leadId")
    .lean();
  const page = rows.slice(0, limit);
  const last = page[page.length - 1];

  return {
    items: page.map((m) => ({
      id: m.waMessageId || String(m._id),
      contactName: m.contactName || "",
      phone: m.waId ? `+${m.waId}` : "",
      userId: m.userId || "",
      type: m.type || "",
      text: m.text || "",
      eventAt: new Date(m.eventAt).toISOString(),
      hasLead: Boolean(m.leadId),
    })),
    nextCursor:
      rows.length > limit && last ? `${new Date(last.eventAt).getTime()}_${String(last._id)}` : null,
  };
}

/** Everything the WhatsApp integration page needs, with secrets removed. */
export async function getWhatsAppIntegrationPageData(adminId: string) {
  const targetAdminId = new mongoose.Types.ObjectId(adminId);
  const base = await getAdminSocialSettingsData(targetAdminId);

  const [messagesReceived, firstPage, site]: [number, WhatsAppMessagePage, any] = await Promise.all([
    WhatsAppMessage.countDocuments({ adminId: targetAdminId, direction: "inbound" }),
    listWhatsAppInboundMessages(targetAdminId),
    WebsiteSetting.findOne({ adminId: targetAdminId }).select("branding.companyName").lean(),
  ]);

  return JSON.parse(
    JSON.stringify({
      adminId,
      whatsapp: base.settings?.whatsapp || {},
      leadsFromWhatsApp: base.leadCounts.whatsapp,
      websiteCompanyName: site?.branding?.companyName?.trim() || "",
      messagesReceived,
      recentMessages: firstPage.items,
      recentMessagesCursor: firstPage.nextCursor,
    }),
  );
}
