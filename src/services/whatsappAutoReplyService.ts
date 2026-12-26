import mongoose from "mongoose";
import { Lead } from "@/models/Lead";
import { Property } from "@/models/Property";
import { Project } from "@/models/Project";
import { AdminSocialSettings } from "@/models/AdminSocialSettings";
import { WhatsAppMessage } from "@/models/WhatsAppMessage";
import {
  WhatsAppConversation,
  WhatsAppFlowStep,
  WhatsAppIntent,
} from "@/models/WhatsAppConversation";
import { sendWhatsAppMessage } from "@/services/whatsappService";
import type { WebsiteWhatsAppEnquiry } from "@/lib/whatsappContext";
import { formatPrice, formatPropertyListingPrice } from "@/lib/portalUtils";

/**
 * Qualifying auto-reply for incoming WhatsApp chats:
 *   greeting → Buy / Rent / Sell → area → budget → summary + hand-off.
 * Questions already answered by the listing the customer came from are
 * skipped. Answers are written to the lead as they arrive.
 *
 * Every reply answers a message the customer just sent, so it is inside
 * WhatsApp's 24-hour customer-service window and needs no approved template.
 */

export interface ListingInfo {
  kind: "property" | "project";
  title: string;
  url?: string;
  intent?: WhatsAppIntent;
  area?: string;
  /** The price as the website shows it, e.g. "₹ 50,000 / mo" or "₹ 2 Cr". */
  price?: string;
}

const NO_PRICE = "Price on Request";

export interface FlowAnswers {
  intent?: WhatsAppIntent;
  location?: string;
  budget?: string;
}

export interface AutoReplyContext {
  adminId: mongoose.Types.ObjectId;
  phoneNumberId: string;
  accessToken: string;
  businessName: string;
  leadId: mongoose.Types.ObjectId;
  userId?: string;
  waId?: string;
  contactName?: string;
  /** The raw inbound message from the webhook. */
  message: any;
  /** Human-readable summary of the inbound message. */
  text: string;
  listing?: ListingInfo | null;
  /** This message started a new lead (a new enquiry): ask the questions again. */
  newEnquiry?: boolean;
}

export type AutoReplyOutcome =
  | "started"
  | "advanced"
  | "completed"
  | "reprompted"
  | "handed_off"
  | "ignored"
  | "no_recipient";

const MAX_RETRIES = 2;
const NO_REPLY_TYPES = new Set(["reaction", "unsupported", "system", "ephemeral", "errors"]);

export const INTENT_LABEL: Record<WhatsAppIntent, string> = {
  buy: "Buy",
  rent: "Rent",
  sell: "Sell",
};

export const BUDGET_OPTIONS: Record<"buy" | "rent", { id: string; title: string }[]> = {
  buy: [
    { id: "budget_buy_1", title: "Under ₹50 Lakh" },
    { id: "budget_buy_2", title: "₹50 Lakh – ₹1 Crore" },
    { id: "budget_buy_3", title: "₹1 Crore – ₹2 Crore" },
    { id: "budget_buy_4", title: "Above ₹2 Crore" },
  ],
  rent: [
    { id: "budget_rent_1", title: "Under ₹15,000 / month" },
    { id: "budget_rent_2", title: "₹15,000 – ₹30,000 /mo" },
    { id: "budget_rent_3", title: "₹30,000 – ₹60,000 /mo" },
    { id: "budget_rent_4", title: "Above ₹60,000 / month" },
  ],
};

/* ------------------------------------------------------------------ */
/* Pure helpers                                                        */
/* ------------------------------------------------------------------ */

export function nextStep(answers: FlowAnswers): WhatsAppFlowStep {
  if (!answers.intent) return "awaiting_intent";
  if (!answers.location) return "awaiting_location";
  if (answers.intent !== "sell" && !answers.budget) return "awaiting_budget";
  return "completed";
}

export function parseIntent(message: any): WhatsAppIntent | null {
  const id: string = message?.interactive?.button_reply?.id || "";
  if (id.startsWith("intent_")) {
    const v = id.slice("intent_".length);
    if (v === "buy" || v === "rent" || v === "sell") return v;
  }
  const text = (
    message?.text?.body ||
    message?.button?.text ||
    message?.interactive?.button_reply?.title ||
    ""
  ).toLowerCase();
  if (/\b(buy|buying|purchase|purchasing)\b/.test(text)) return "buy";
  if (/\b(rent|renting|rental|lease|leasing)\b/.test(text)) return "rent";
  if (/\b(sell|selling|sale of my)\b/.test(text)) return "sell";
  return null;
}

function freeText(message: any): string {
  const t =
    message?.type === "text"
      ? message.text?.body
      : message?.type === "button"
        ? message.button?.text
        : message?.type === "location"
          ? [message.location?.name, message.location?.address].filter(Boolean).join(", ")
          : "";
  return (t || "").replace(/\s+/g, " ").trim().slice(0, 120);
}

// Replies that are clearly not a place (greetings, acknowledgements, menu words).
const NOT_A_LOCATION =
  /^(h+i+|hey+|hello+|hlo|ok(ay)?|k|yes|yeah|no|nope|thanks?|thank you|ty|hmm+|sure|buy|rent|sell|\?+|\.+)[!.?\s]*$/i;

export function parseLocation(message: any): string | null {
  const t = freeText(message);
  if (t.length < 2 || NOT_A_LOCATION.test(t)) return null;
  return t;
}

export function parseBudget(message: any): string | null {
  const id: string = message?.interactive?.list_reply?.id || "";
  if (id.startsWith("budget_")) {
    const all = [...BUDGET_OPTIONS.buy, ...BUDGET_OPTIONS.rent];
    const hit = all.find((o) => o.id === id);
    if (hit) return hit.title;
  }
  const t = freeText(message);
  // Accept a typed budget only if it looks like an amount ("80 lakh", "1.5 cr", "25000").
  if (/\d/.test(t) || /\b(lakh|lac|crore|cr|k)\b/i.test(t)) return t;
  return null;
}

function firstName(name?: string): string {
  const n = (name || "").trim().split(/\s+/)[0];
  return n || "there";
}

/* ------------------------------------------------------------------ */
/* Messages                                                            */
/* ------------------------------------------------------------------ */

type OutgoingMessage = { payload: Record<string, unknown>; summary: string; type: string };

function textMessage(to: string, body: string): OutgoingMessage {
  return {
    type: "text",
    summary: body,
    payload: { to, type: "text", text: { body, preview_url: false } },
  };
}

function promptFor(
  step: WhatsAppFlowStep,
  to: string,
  answers: FlowAnswers,
  intro: string,
): OutgoingMessage | null {
  const lead = intro ? `${intro}\n\n` : "";
  if (step === "awaiting_intent") {
    const body = `${lead}Are you looking to *buy*, *rent* or *sell* a property?`;
    return {
      type: "interactive",
      summary: `${body} [Buy] [Rent] [Sell]`,
      payload: {
        to,
        type: "interactive",
        interactive: {
          type: "button",
          body: { text: body },
          action: {
            buttons: (["buy", "rent", "sell"] as const).map((i) => ({
              type: "reply",
              reply: { id: `intent_${i}`, title: INTENT_LABEL[i] },
            })),
          },
        },
      },
    };
  }
  if (step === "awaiting_location") {
    const q =
      answers.intent === "sell"
        ? "Where is the property you'd like to sell? Please type the area and city 📍"
        : "Which area or city are you looking in? 📍";
    return textMessage(to, `${lead}${q}`);
  }
  if (step === "awaiting_budget") {
    const options = BUDGET_OPTIONS[answers.intent === "rent" ? "rent" : "buy"];
    const body = `${lead}What's your budget? Pick a range below, or just type it (e.g. 80 lakh).`;
    return {
      type: "interactive",
      summary: `${body} ${options.map((o) => `[${o.title}]`).join(" ")}`,
      payload: {
        to,
        type: "interactive",
        interactive: {
          type: "list",
          body: { text: body },
          action: {
            button: "Select budget",
            sections: [{ title: "Budget", rows: options.map((o) => ({ id: o.id, title: o.title })) }],
          },
        },
      },
    };
  }
  return null;
}

function summaryLines(answers: FlowAnswers, listing?: ListingInfo | null): string {
  return [
    listing ? `• Interested in: ${listing.title}` : "",
    answers.intent ? `• Looking to: ${INTENT_LABEL[answers.intent]}` : "",
    answers.location ? `• Area: ${answers.location}` : "",
    answers.budget ? `• Budget: ${answers.budget}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

/* ------------------------------------------------------------------ */
/* Listing lookup                                                      */
/* ------------------------------------------------------------------ */

/** Resolves the property / project a website message links to, for this Admin. */
export async function findListingForEnquiry(
  adminId: mongoose.Types.ObjectId,
  enquiry: WebsiteWhatsAppEnquiry | null,
): Promise<ListingInfo | null> {
  if (!enquiry || enquiry.kind === "general") return null;
  const isObjectId = /^[0-9a-fA-F]{24}$/.test(enquiry.slug);
  const slug = enquiry.slug.toLowerCase();

  try {
    if (enquiry.kind === "property") {
      const p: any = await Property.findOne({
        adminId,
        $or: [
          { "publishing.seo.slug": slug },
          { propertyId: enquiry.slug },
          ...(isObjectId ? [{ _id: enquiry.slug }] : []),
        ],
      })
        .select("title transactionType location.city pricing")
        .lean();
      if (p) {
        // The shared formatter reads monthlyRent only for "Rent"; leases have one too.
        const price = formatPropertyListingPrice({
          transactionType: p.transactionType === "Lease" ? "Rent" : p.transactionType,
          pricing: p.pricing,
        });
        return {
          kind: "property",
          title: p.title,
          url: enquiry.url,
          intent: p.transactionType === "Sale" ? "buy" : p.transactionType ? "rent" : undefined,
          area: p.location?.city || undefined,
          ...(price !== NO_PRICE ? { price } : {}),
        };
      }
    } else {
      const p: any = await Project.findOne({
        adminId,
        $or: [
          { "seo.slug": slug },
          { projectId: enquiry.slug },
          ...(isObjectId ? [{ _id: enquiry.slug }] : []),
        ],
      })
        .select("name location.city price pricePerUnitArea pricingMode")
        .lean();
      if (p) {
        // Same rule as the project page.
        const price =
          p.pricingMode === "per_sqft" && p.pricePerUnitArea
            ? `₹${p.pricePerUnitArea.toLocaleString("en-IN")} / sq.ft`
            : p.price
              ? formatPrice(p.price)
              : undefined;
        return {
          kind: "project",
          title: p.name,
          url: enquiry.url,
          intent: "buy",
          area: p.location?.city || undefined,
          ...(price ? { price } : {}),
        };
      }
    }
  } catch (err) {
    console.error("[WhatsApp] listing lookup failed:", err);
  }

  // Unknown slug (deleted listing, other agency): keep the name from the message.
  return enquiry.nameHint ? { kind: enquiry.kind, title: enquiry.nameHint, url: enquiry.url } : null;
}

/* ------------------------------------------------------------------ */
/* Side effects                                                        */
/* ------------------------------------------------------------------ */

async function send(ctx: AutoReplyContext, msg: OutgoingMessage): Promise<boolean> {
  const result = await sendWhatsAppMessage(ctx.phoneNumberId, ctx.accessToken, msg.payload);
  if (!result.ok) {
    console.error("[WhatsApp] auto-reply failed:", result.error);
    await AdminSocialSettings.updateOne(
      { adminId: ctx.adminId },
      {
        $set: {
          "whatsapp.lastSendError": { message: result.error, code: result.code, at: new Date() },
        },
      },
    );
    return false;
  }

  const now = new Date();
  // Status webhooks may race this write, so upsert without touching status fields.
  await WhatsAppMessage.updateOne(
    { adminId: ctx.adminId, waMessageId: result.messageId },
    {
      $set: { text: msg.summary, type: msg.type, leadId: ctx.leadId },
      $setOnInsert: {
        direction: "outbound",
        phoneNumberId: ctx.phoneNumberId,
        userId: ctx.userId,
        waId: ctx.waId,
        eventAt: now,
      },
    },
    { upsert: true },
  );
  await AdminSocialSettings.updateOne(
    { adminId: ctx.adminId, "whatsapp.lastSendError": { $exists: true } },
    { $unset: { "whatsapp.lastSendError": "" } },
  );
  return true;
}

/** Writes the answers onto the lead, so agents see them in the CRM. */
async function saveAnswersToLead(
  ctx: AutoReplyContext,
  answers: FlowAnswers,
  event: "answer" | "completed" | "handoff",
) {
  const set: Record<string, unknown> = {};
  if (answers.intent) set["rawSubmissionData.Looking to"] = INTENT_LABEL[answers.intent];
  if (answers.location) set["rawSubmissionData.Preferred area"] = answers.location;
  if (answers.budget) set["rawSubmissionData.Budget"] = answers.budget;

  const update: Record<string, unknown> = {};
  if (Object.keys(set).length) update.$set = set;
  if (event !== "answer") {
    const summary = summaryLines(answers, ctx.listing).replace(/\n/g, " ").replace(/• /g, "");
    update.$push = {
      activityTimeline: {
        action: event === "completed" ? "whatsapp_qualified" : "whatsapp_handoff",
        description:
          event === "completed"
            ? `WhatsApp auto-reply completed. ${summary}`
            : `WhatsApp auto-reply handed over to an agent.${summary ? ` ${summary}` : ""}`,
        timestamp: new Date(),
        metadata: {
          ...(ctx.listing ? { listing: ctx.listing.title } : {}),
          ...(answers.intent ? { lookingTo: INTENT_LABEL[answers.intent] } : {}),
          ...(answers.location ? { area: answers.location } : {}),
          ...(answers.budget ? { budget: answers.budget } : {}),
        },
      },
    };
  }
  if (Object.keys(update).length) {
    await Lead.updateOne({ _id: ctx.leadId }, update);
  }

  // Give auto-named leads a descriptive title, unless an agent renamed it.
  if (event === "completed" && !ctx.listing && answers.intent && answers.location) {
    const name = ctx.contactName || "WhatsApp User";
    await Lead.updateOne(
      { _id: ctx.leadId, source: "WhatsApp", leadTitle: `WhatsApp: ${name}` },
      {
        $set: {
          leadTitle: `WhatsApp: ${name} · ${INTENT_LABEL[answers.intent]} · ${answers.location}`,
        },
      },
    );
  }
}

/* ------------------------------------------------------------------ */
/* Flow                                                                */
/* ------------------------------------------------------------------ */

export async function runWhatsAppAutoReply(ctx: AutoReplyContext): Promise<AutoReplyOutcome> {
  if (NO_REPLY_TYPES.has(ctx.message?.type)) return "ignored";
  // Replies are addressed by phone number; usernames-only contacts get none.
  if (!ctx.waId) return "no_recipient";
  const to = ctx.waId;
  const contactKey = ctx.userId || ctx.waId;

  const seeded: FlowAnswers = {
    ...(ctx.listing?.intent ? { intent: ctx.listing.intent } : {}),
    ...(ctx.listing?.area ? { location: ctx.listing.area } : {}),
    // The listing's price stands in for the budget: no need to ask.
    ...(ctx.listing?.price && ctx.listing.intent !== "sell" ? { budget: ctx.listing.price } : {}),
  };
  const startStep = nextStep(seeded);
  const listingDoc = ctx.listing
    ? { kind: ctx.listing.kind, title: ctx.listing.title, url: ctx.listing.url }
    : undefined;

  // Start the conversation exactly once per contact.
  let created = false;
  try {
    const res = await WhatsAppConversation.updateOne(
      { adminId: ctx.adminId, contactKey },
      {
        $setOnInsert: {
          userId: ctx.userId,
          waId: ctx.waId,
          leadId: ctx.leadId,
          step: startStep,
          answers: seeded,
          retries: 0,
          ...(listingDoc ? { listing: listingDoc } : {}),
          ...(startStep === "completed" ? { completedAt: new Date() } : {}),
        },
      },
      { upsert: true },
    );
    created = Boolean(res.upsertedCount);
  } catch (err: any) {
    if (err?.code !== 11000) throw err; // a concurrent webhook created it first
  }

  const start = async (): Promise<AutoReplyOutcome> => {
    const intro = ctx.listing
      ? `Hi ${firstName(ctx.contactName)}! 👋 Thanks for your interest in *${ctx.listing.title}*.`
      : `Hi ${firstName(ctx.contactName)}! 👋 Thanks for contacting ${ctx.businessName}.`;
    if (Object.keys(seeded).length) await saveAnswersToLead(ctx, seeded, "answer");
    const prompt = promptFor(startStep, to, seeded, intro);
    if (prompt) {
      await send(ctx, prompt);
      return "started";
    }
    await send(
      ctx,
      ctx.listing
        ? textMessage(
            to,
            `Hi ${firstName(ctx.contactName)}! 👋 Thanks for your interest in *${ctx.listing.title}*` +
              `${ctx.listing.price ? ` (${ctx.listing.price})` : ""}.\n\n` +
              `One of our property advisors from ${ctx.businessName} will contact you shortly with the details.`,
          )
        : closingMessage(ctx, to, seeded),
    );
    await saveAnswersToLead(ctx, seeded, "completed");
    return "completed";
  };

  if (created) return start();

  const conv: any = await WhatsAppConversation.findOne({ adminId: ctx.adminId, contactKey }).lean();
  if (!conv) return "ignored";
  const finished = conv.step === "completed" || conv.step === "handoff";
  // A finished chat stays quiet (an advisor takes over). A website enquiry is
  // never read as an answer: a new listing restarts the questions, the same
  // listing again just repeats the current question.
  if (finished && !listingDoc && !ctx.newEnquiry) return "ignored";
  if (!ctx.newEnquiry && listingDoc && conv.listing?.title === listingDoc.title) {
    if (finished) return "ignored";
    const prompt = promptFor(conv.step, to, conv.answers || {}, "");
    if (prompt) await send(ctx, prompt);
    return "reprompted";
  }
  if (listingDoc || ctx.newEnquiry) {
    const restarted = await WhatsAppConversation.updateOne(
      { _id: conv._id, step: conv.step },
      {
        $set: {
          step: startStep,
          answers: seeded,
          retries: 0,
          leadId: ctx.leadId,
          ...(listingDoc ? { listing: listingDoc } : {}),
          ...(startStep === "completed" ? { completedAt: new Date() } : {}),
        },
        ...(listingDoc && startStep === "completed"
          ? {}
          : {
              $unset: {
                ...(listingDoc ? {} : { listing: "" }),
                ...(startStep === "completed" ? {} : { completedAt: "" }),
              },
            }),
      },
    );
    if (!restarted.modifiedCount) return "ignored";
    return start();
  }

  const answers: FlowAnswers = { ...(conv.answers || {}) };
  let field: keyof FlowAnswers | null = null;
  let value: string | null = null;
  if (conv.step === "awaiting_intent") {
    field = "intent";
    value = parseIntent(ctx.message);
  } else if (conv.step === "awaiting_location") {
    field = "location";
    value = parseLocation(ctx.message);
  } else if (conv.step === "awaiting_budget") {
    field = "budget";
    value = parseBudget(ctx.message);
  }
  if (!field) return "ignored";

  if (!value) {
    const retries = (conv.retries || 0) + 1;
    if (retries >= MAX_RETRIES) {
      const moved = await WhatsAppConversation.updateOne(
        { _id: conv._id, step: conv.step },
        { $set: { step: "handoff", leadId: ctx.leadId } },
      );
      if (!moved.modifiedCount) return "ignored";
      await send(
        ctx,
        textMessage(
          to,
          `No problem — one of our property advisors from ${ctx.businessName} will contact you shortly. 🙏`,
        ),
      );
      await saveAnswersToLead(ctx, answers, "handoff");
      return "handed_off";
    }
    const bumped = await WhatsAppConversation.updateOne(
      { _id: conv._id, step: conv.step, retries: conv.retries || 0 },
      { $set: { retries } },
    );
    if (!bumped.modifiedCount) return "ignored";
    const prompt = promptFor(conv.step, to, answers, "Sorry, I didn't catch that.");
    if (prompt) await send(ctx, prompt);
    return "reprompted";
  }

  (answers as any)[field] = value;
  const step = nextStep(answers);
  const advanced = await WhatsAppConversation.updateOne(
    { _id: conv._id, step: conv.step },
    {
      $set: {
        [`answers.${field}`]: value,
        step,
        retries: 0,
        leadId: ctx.leadId,
        ...(step === "completed" ? { completedAt: new Date() } : {}),
      },
    },
  );
  // Another webhook for this contact already moved the conversation on.
  if (!advanced.modifiedCount) return "ignored";

  if (step === "completed") {
    await saveAnswersToLead(ctx, answers, "completed");
    await send(ctx, closingMessage(ctx, to, answers));
    return "completed";
  }
  await saveAnswersToLead(ctx, answers, "answer");
  const prompt = promptFor(step, to, answers, step === "awaiting_location" ? "Great!" : "");
  if (prompt) await send(ctx, prompt);
  return "advanced";
}

function closingMessage(ctx: AutoReplyContext, to: string, answers: FlowAnswers): OutgoingMessage {
  const lines = summaryLines(answers, ctx.listing);
  return textMessage(
    to,
    `Thank you, ${firstName(ctx.contactName)}! 🙏${lines ? ` Here's what we've noted:\n${lines}` : ""}\n\n` +
      `One of our property advisors from ${ctx.businessName} will contact you shortly.`,
  );
}
