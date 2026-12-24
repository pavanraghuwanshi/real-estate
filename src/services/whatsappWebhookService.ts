import mongoose from "mongoose";
import { Lead } from "@/models/Lead";
import {
  WhatsAppMessage,
  WhatsAppDeliveryStatus,
} from "@/models/WhatsAppMessage";
import { parseWebsiteWhatsAppText } from "@/lib/whatsappContext";
import {
  findListingForEnquiry,
  runWhatsAppAutoReply,
  ListingInfo,
} from "@/services/whatsappAutoReplyService";
import { notifyNewLead } from "@/services/leadNotificationService";

/**
 * Processes WhatsApp Cloud API `messages` webhooks for one Admin.
 *
 * Follows Meta's delivery rules:
 *  - Meta retries until it gets a 200, for up to 7 days, so the same event can
 *    arrive more than once: messages are deduplicated on their wamid.
 *  - Users are identified by their business-scoped user ID (BSUID). Phone
 *    number fields (`wa_id`, `from`) may be missing for users with usernames.
 *  - Event time is Meta's `timestamp`, not the time the webhook arrived.
 *  - Webhooks can arrive out of order: a message's status only moves forward
 *    (sent → delivered → read → played) and `failed` is never overwritten by
 *    a late `sent`.
 */

export interface WhatsAppWebhookResult {
  messagesStored: number;
  duplicatesIgnored: number;
  leadsCreated: number;
  leadsUpdated: number;
  statusesApplied: number;
  statusesIgnored: number;
  skippedChanges: number;
  autoReplies: number;
}

export interface WhatsAppWebhookOptions {
  /** Present when auto-reply is switched on for this Admin. */
  autoReply?: { accessToken: string; businessName: string };
}

const WEBSITE_CAMPAIGN = "Website WhatsApp button";
/** Name used when WhatsApp didn't send the contact's profile name. */
const PLACEHOLDER_NAME = "WhatsApp User";
/** The same website enquiry again within this window is a repeat, not a new lead. */
const REPEAT_ENQUIRY_WINDOW_MS = 24 * 60 * 60 * 1000;
/** A contact writing again after this much silence starts a new enquiry (a new lead). */
const RETURNING_CLIENT_AFTER_MS = 7 * 24 * 60 * 60 * 1000;

// For each status, the statuses it may replace (null = no status yet).
const ALLOWED_PREVIOUS: Record<WhatsAppDeliveryStatus, (WhatsAppDeliveryStatus | null)[]> = {
  sent: [null],
  delivered: [null, "sent"],
  read: [null, "sent", "delivered"],
  played: [null, "sent", "delivered", "read"],
  failed: [null, "sent"],
};

const LEAD_CLAIM_TTL_MS = 60_000;

function eventTime(timestamp: unknown): Date {
  const seconds = Number(timestamp);
  return Number.isFinite(seconds) && seconds > 0 ? new Date(seconds * 1000) : new Date();
}

/** One-line, human-readable summary of any inbound message type. */
export function summarizeWhatsAppMessage(msg: any): string {
  const type: string = msg?.type || "unknown";
  switch (type) {
    case "text":
      return msg.text?.body || "";
    case "image":
    case "video":
    case "audio":
    case "sticker":
    case "document": {
      const media = msg[type] || {};
      const detail = media.caption || media.filename || "";
      return `[${type}]${detail ? ` ${detail}` : ""}`;
    }
    case "location": {
      const loc = msg.location || {};
      const label = [loc.name, loc.address].filter(Boolean).join(", ");
      const coords =
        loc.latitude !== undefined ? `${loc.latitude},${loc.longitude}` : "";
      return `[location] ${[label, coords].filter(Boolean).join(" ")}`.trim();
    }
    case "contacts":
      return `[contact] ${msg.contacts?.[0]?.name?.formatted_name || ""}`.trim();
    case "interactive": {
      const i = msg.interactive || {};
      return i.button_reply?.title || i.list_reply?.title || "[interactive reply]";
    }
    case "button":
      return msg.button?.text || "[button reply]";
    case "reaction":
      return `[reaction] ${msg.reaction?.emoji || "removed"}`;
    default:
      return `[${type}]`;
  }
}

function isDuplicateKeyError(err: any): boolean {
  return err?.code === 11000;
}

async function attachToLead(
  adminId: mongoose.Types.ObjectId,
  params: {
    userId?: string;
    waId?: string;
    contactName?: string;
    text: string;
    eventAt: Date;
    waMessageId: string;
    /** The message was pre-filled by the agency website's WhatsApp button. */
    fromWebsite?: boolean;
    listing?: ListingInfo | null;
  },
): Promise<{ leadId: mongoose.Types.ObjectId; created: boolean }> {
  const { userId, waId, contactName, text, eventAt, waMessageId, fromWebsite, listing } = params;

  const match: any[] = [];
  if (userId) match.push({ "rawSubmissionData.whatsappUserId": userId });
  const digits = (waId || "").replace(/\D/g, "");
  if (digits.length >= 10) match.push({ clientPhone: { $regex: `${digits.slice(-10)}$` } });

  const activity = {
    action: "whatsapp_message",
    description: `WhatsApp message received: ${text.slice(0, 280)}`,
    timestamp: eventAt,
    metadata: { waMessageId },
  };

  // Shown in the Lead 360° view ("Submitted Inbound Answers"), so use readable keys.
  const enquiryFields: Record<string, string> = {
    ...(fromWebsite ? { "Enquiry from": "Website" } : {}),
    ...(listing ? { "Interested in": listing.title } : {}),
    ...(listing?.url ? { "Listing link": listing.url } : {}),
  };

  // The contact's most recent lead, if any.
  const latest: any =
    match.length > 0
      ? await Lead.findOne({ adminId, isDeleted: { $ne: true }, $or: match })
          .sort({ createdAt: -1 })
          .select("_id preferredProperty createdAt updatedAt")
          .lean()
      : null;

  // Each new enquiry gets its own lead. Messages within the same conversation,
  // and a repeat of the same website enquiry, stay on the current lead.
  const now = eventAt.getTime();
  const isRepeatOfLatest =
    latest &&
    now - new Date(latest.createdAt).getTime() < REPEAT_ENQUIRY_WINDOW_MS &&
    (listing?.title || null) === (latest.preferredProperty || null);
  const startsNewEnquiry = latest
    ? fromWebsite
      ? !isRepeatOfLatest
      : now - new Date(latest.updatedAt).getTime() > RETURNING_CLIENT_AFTER_MS
    : true;

  if (latest && !startsNewEnquiry) {
    const set: Record<string, unknown> = {};
    if (userId) set["rawSubmissionData.whatsappUserId"] = userId;
    for (const [k, v] of Object.entries(enquiryFields)) set[`rawSubmissionData.${k}`] = v;
    if (listing) set.preferredProperty = listing.title;

    const existing = await Lead.findOneAndUpdate(
      { _id: latest._id },
      {
        $push: {
          activityTimeline: listing
            ? {
                ...activity,
                description: `Enquired on WhatsApp about ${listing.title}${fromWebsite ? " (from the website)" : ""}`,
              }
            : activity,
        },
        ...(Object.keys(set).length ? { $set: set } : {}),
      },
      { new: true },
    ).select("_id");
    if (existing) {
      // A lead created before we knew the contact's name: fill it in now.
      if (contactName) {
        await Lead.updateOne(
          { _id: existing._id, clientName: PLACEHOLDER_NAME },
          { $set: { clientName: contactName } },
        );
        await Lead.updateOne(
          { _id: existing._id, leadTitle: { $regex: `^WhatsApp: ${PLACEHOLDER_NAME}` } },
          [
            {
              $set: {
                leadTitle: {
                  $replaceOne: {
                    input: "$leadTitle",
                    find: `WhatsApp: ${PLACEHOLDER_NAME}`,
                    replacement: `WhatsApp: ${contactName}`,
                  },
                },
              },
            },
          ],
        );
      }
      return { leadId: existing._id, created: false };
    }
  }

  const name = contactName || PLACEHOLDER_NAME;
  const lead = await Lead.create({
    leadTitle: listing ? `WhatsApp: ${name} · ${listing.title}` : `WhatsApp: ${name}`,
    clientName: name,
    // Users with a username may not share a phone number; fall back to the BSUID.
    clientPhone: digits ? `+${digits}` : userId || "unknown",
    source: "WhatsApp",
    ...(fromWebsite ? { campaignName: WEBSITE_CAMPAIGN } : {}),
    ...(listing ? { preferredProperty: listing.title } : {}),
    status: "Pending",
    rawSubmissionData: {
      whatsappUserId: userId,
      ...(contactName ? { "WhatsApp name": contactName } : {}),
      "First message": text,
      ...enquiryFields,
    },
    activityTimeline: [
      listing
        ? {
            ...activity,
            description: `Enquired on WhatsApp about ${listing.title}${fromWebsite ? " (from the website)" : ""}`,
          }
        : activity,
      ...(latest
        ? [
            {
              action: "returning_client",
              description: `Returning client: earlier enquiry on ${new Date(latest.createdAt).toLocaleDateString("en-IN", {
                day: "numeric",
                month: "short",
                year: "numeric",
              })}.`,
              timestamp: eventAt,
              metadata: { previousLeadId: latest._id },
            },
          ]
        : []),
    ],
    adminId,
    createdById: adminId,
  });
  notifyNewLead(lead);
  return { leadId: lead._id, created: true };
}

export async function processWhatsAppWebhook(
  adminIdInput: string | mongoose.Types.ObjectId,
  configuredPhoneNumberId: string,
  body: any,
  options: WhatsAppWebhookOptions = {},
): Promise<WhatsAppWebhookResult> {
  const adminId = new mongoose.Types.ObjectId(adminIdInput.toString());
  const result: WhatsAppWebhookResult = {
    messagesStored: 0,
    duplicatesIgnored: 0,
    leadsCreated: 0,
    leadsUpdated: 0,
    statusesApplied: 0,
    statusesIgnored: 0,
    skippedChanges: 0,
    autoReplies: 0,
  };

  if (body?.object !== "whatsapp_business_account") return result;

  for (const entry of body.entry || []) {
    for (const change of entry.changes || []) {
      const value = change?.value || {};
      const phoneNumberId: string = value.metadata?.phone_number_id || "";

      // Only "messages" events for the number this Admin configured. Other apps
      // or numbers on the same WhatsApp account can share this subscription.
      if (change?.field !== "messages" || phoneNumberId !== configuredPhoneNumberId) {
        result.skippedChanges++;
        continue;
      }

      const contacts: any[] = value.contacts || [];
      const findContact = (userId?: string, waId?: string) =>
        contacts.find(
          (c) => (userId && c.user_id === userId) || (waId && c.wa_id === waId),
        );

      for (const msg of value.messages || []) {
        if (!msg?.id) continue;
        const userId: string | undefined = msg.from_user_id || undefined;
        const waId: string | undefined = msg.from || undefined;
        const contact = findContact(userId, waId);
        const resolvedUserId = userId || contact?.user_id;
        const resolvedWaId = waId || contact?.wa_id;
        const contactName: string | undefined = contact?.profile?.name;
        const text = summarizeWhatsAppMessage(msg);
        const eventAt = eventTime(msg.timestamp);

        const insert = await WhatsAppMessage.updateOne(
          { adminId, waMessageId: msg.id },
          {
            $setOnInsert: {
              direction: "inbound",
              phoneNumberId,
              userId: resolvedUserId,
              waId: resolvedWaId,
              contactName,
              type: msg.type,
              text,
              eventAt,
              raw: msg,
              leadClaimedAt: new Date(),
            },
          },
          { upsert: true },
        );

        if (insert.upsertedCount) {
          result.messagesStored++;
        } else {
          // Retry of a message we already have. Only continue if an earlier
          // attempt stored it but died before linking a lead, and no other
          // request is linking it right now.
          const reclaimed = await WhatsAppMessage.findOneAndUpdate(
            {
              adminId,
              waMessageId: msg.id,
              direction: "inbound",
              leadId: null,
              $or: [
                { leadClaimedAt: null },
                { leadClaimedAt: { $lt: new Date(Date.now() - LEAD_CLAIM_TTL_MS) } },
              ],
            },
            { $set: { leadClaimedAt: new Date() } },
          ).select("_id");
          if (!reclaimed) {
            result.duplicatesIgnored++;
            continue;
          }
        }

        const enquiry = msg.type === "text" ? parseWebsiteWhatsAppText(msg.text?.body || "") : null;
        const listing = await findListingForEnquiry(adminId, enquiry);

        const { leadId, created } = await attachToLead(adminId, {
          userId: resolvedUserId,
          waId: resolvedWaId,
          contactName,
          text,
          eventAt,
          waMessageId: msg.id,
          fromWebsite: Boolean(enquiry),
          listing,
        });
        if (created) result.leadsCreated++;
        else result.leadsUpdated++;

        await WhatsAppMessage.updateOne(
          { adminId, waMessageId: msg.id },
          { $set: { leadId, leadClaimedAt: null } },
        );

        if (options.autoReply) {
          // The lead is already saved; a failed reply must not make Meta resend
          // the message (and create duplicate work), so errors stop here.
          try {
            const outcome = await runWhatsAppAutoReply({
              adminId,
              phoneNumberId,
              accessToken: options.autoReply.accessToken,
              businessName: options.autoReply.businessName,
              leadId,
              userId: resolvedUserId,
              waId: resolvedWaId,
              contactName,
              message: msg,
              text,
              listing,
              newEnquiry: created,
            });
            if (outcome !== "ignored" && outcome !== "no_recipient") result.autoReplies++;
          } catch (err) {
            console.error("[WhatsApp] auto-reply error:", err);
          }
        }
      }

      for (const st of value.statuses || []) {
        const status = st?.status as WhatsAppDeliveryStatus;
        if (!st?.id || !(status in ALLOWED_PREVIOUS)) {
          result.statusesIgnored++;
          continue;
        }
        const statusAt = eventTime(st.timestamp);
        try {
          const res = await WhatsAppMessage.updateOne(
            {
              adminId,
              waMessageId: st.id,
              status: { $in: ALLOWED_PREVIOUS[status] },
            },
            {
              $set: {
                status,
                statusAt,
                ...(st.errors ? { statusErrors: st.errors } : {}),
              },
              $setOnInsert: {
                direction: "outbound",
                phoneNumberId,
                userId: st.recipient_user_id,
                waId: st.recipient_id,
                eventAt: statusAt,
              },
            },
            { upsert: true },
          );
          if (res.modifiedCount || res.upsertedCount) result.statusesApplied++;
          else result.statusesIgnored++;
        } catch (err) {
          // The message already has a later status: the filter missed and the
          // upsert collided with the existing record. Keep the later status.
          if (isDuplicateKeyError(err)) result.statusesIgnored++;
          else throw err;
        }
      }
    }
  }

  return result;
}
