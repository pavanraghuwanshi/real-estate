import { describe, it, expect, beforeEach, vi } from "vitest";
import mongoose from "mongoose";

const {
  mockMsgUpdateOne,
  mockMsgFindOneAndUpdate,
  mockLeadFindOneAndUpdate,
  mockLeadCreate,
  mockFindListing,
  mockRunAutoReply,
  mockLeadUpdateOne,
  mockLeadFindOne,
} = vi.hoisted(() => ({
  mockLeadFindOne: vi.fn(),
  mockLeadUpdateOne: vi.fn().mockResolvedValue({}),
  mockFindListing: vi.fn(),
  mockRunAutoReply: vi.fn(),
  mockMsgUpdateOne: vi.fn(),
  mockMsgFindOneAndUpdate: vi.fn(),
  mockLeadFindOneAndUpdate: vi.fn(),
  mockLeadCreate: vi.fn(),
}));

vi.mock("@/models/WhatsAppMessage", () => ({
  WhatsAppMessage: {
    updateOne: mockMsgUpdateOne,
    findOneAndUpdate: mockMsgFindOneAndUpdate,
  },
}));
vi.mock("@/services/whatsappAutoReplyService", () => ({
  findListingForEnquiry: mockFindListing,
  runWhatsAppAutoReply: mockRunAutoReply,
}));
vi.mock("@/models/Lead", () => ({
  Lead: {
    findOne: mockLeadFindOne,
    findOneAndUpdate: mockLeadFindOneAndUpdate,
    create: mockLeadCreate,
    updateOne: mockLeadUpdateOne,
  },
}));

import {
  processWhatsAppWebhook,
  summarizeWhatsAppMessage,
} from "@/services/whatsappWebhookService";

const adminId = new mongoose.Types.ObjectId().toString();
const PHONE_ID = "106540352242922";
const selectResolving = (value: unknown) => ({ select: vi.fn().mockResolvedValue(value) });
/** Lead.findOne(...).sort(...).select(...).lean(): the contact's latest lead. */
const latestLeadIs = (value: unknown) =>
  mockLeadFindOne.mockReturnValue({
    sort: () => ({ select: () => ({ lean: () => Promise.resolve(value) }) }),
  });
// Meta's example message time (June 2025); lead ages are relative to it.
const MSG_TIME = 1749416383 * 1000;
const leadAged = (ms: number, extra: Record<string, unknown> = {}) => ({
  _id: new mongoose.Types.ObjectId(),
  createdAt: new Date(MSG_TIME - ms),
  updatedAt: new Date(MSG_TIME - ms),
  ...extra,
});
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

function webhook(value: Record<string, unknown>, phoneNumberId = PHONE_ID) {
  return {
    object: "whatsapp_business_account",
    entry: [
      {
        id: "102290129340398",
        changes: [
          {
            field: "messages",
            value: {
              messaging_product: "whatsapp",
              metadata: { display_phone_number: "15550783881", phone_number_id: phoneNumberId },
              ...value,
            },
          },
        ],
      },
    ],
  };
}

// The example payload from Meta's documentation.
const inboundFromSheena = webhook({
  contacts: [
    { profile: { name: "Sheena Nelson" }, wa_id: "16505551234", user_id: "US.13491208655302741918" },
  ],
  messages: [
    {
      from: "16505551234",
      from_user_id: "US.13491208655302741918",
      id: "wamid.HBgLMTY1MDM4Nzk0MzkVAgASGBQzQTRBNjU5OUFFRTAzODEwMTQ0RgA=",
      timestamp: "1749416383",
      type: "text",
      text: { body: "Does it come in another color?" },
    },
  ],
});

describe("processWhatsAppWebhook: inbound messages", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFindListing.mockResolvedValue(null);
    mockMsgUpdateOne.mockResolvedValue({ upsertedCount: 1, modifiedCount: 0 });
    mockLeadFindOneAndUpdate.mockReturnValue(selectResolving(null));
    latestLeadIs(null);
  });

  it("stores a new message, creates a WhatsApp lead keyed by BSUID, and links it", async () => {
    const leadId = new mongoose.Types.ObjectId();
    mockLeadCreate.mockResolvedValue({ _id: leadId });

    const result = await processWhatsAppWebhook(adminId, PHONE_ID, inboundFromSheena);

    expect(result).toMatchObject({ messagesStored: 1, leadsCreated: 1, duplicatesIgnored: 0 });

    const [filter, update, opts] = mockMsgUpdateOne.mock.calls[0];
    expect(filter.waMessageId).toMatch(/^wamid\./);
    expect(opts).toEqual({ upsert: true });
    expect(update.$setOnInsert).toMatchObject({
      direction: "inbound",
      userId: "US.13491208655302741918",
      waId: "16505551234",
      contactName: "Sheena Nelson",
      text: "Does it come in another color?",
    });
    // Event time is Meta's timestamp, not arrival time.
    expect(update.$setOnInsert.eventAt.toISOString()).toBe(
      new Date(1749416383 * 1000).toISOString(),
    );

    // Lead lookup tries the BSUID and the phone number.
    const leadFilter = mockLeadFindOne.mock.calls[0][0];
    expect(leadFilter.$or).toEqual([
      { "rawSubmissionData.whatsappUserId": "US.13491208655302741918" },
      { clientPhone: { $regex: "6505551234$" } },
    ]);

    const created = mockLeadCreate.mock.calls[0][0];
    expect(created).toMatchObject({
      source: "WhatsApp",
      clientName: "Sheena Nelson",
      clientPhone: "+16505551234",
      rawSubmissionData: { whatsappUserId: "US.13491208655302741918" },
    });

    expect(mockMsgUpdateOne.mock.calls[1][1]).toEqual({
      $set: { leadId, leadClaimedAt: null },
    });
  });

  it("keeps messages of an ongoing conversation on the same lead", async () => {
    const latest = leadAged(10 * MINUTE);
    latestLeadIs(latest);
    mockLeadFindOneAndUpdate.mockReturnValue(selectResolving({ _id: latest._id }));

    const result = await processWhatsAppWebhook(adminId, PHONE_ID, inboundFromSheena);

    expect(result).toMatchObject({ leadsUpdated: 1, leadsCreated: 0 });
    expect(mockLeadCreate).not.toHaveBeenCalled();
    expect(mockLeadFindOneAndUpdate.mock.calls[0][0]).toEqual({ _id: latest._id });
    const update = mockLeadFindOneAndUpdate.mock.calls[0][1];
    expect(update.$push.activityTimeline.description).toContain("Does it come in another color?");
  });

  it("starts a new lead when a client writes again after a week of silence", async () => {
    const latest = leadAged(8 * DAY);
    latestLeadIs(latest);
    mockLeadCreate.mockResolvedValue({ _id: new mongoose.Types.ObjectId() });

    const result = await processWhatsAppWebhook(adminId, PHONE_ID, inboundFromSheena);

    expect(result).toMatchObject({ leadsCreated: 1, leadsUpdated: 0 });
    expect(mockLeadFindOneAndUpdate).not.toHaveBeenCalled();
    const timeline = mockLeadCreate.mock.calls[0][0].activityTimeline;
    expect(timeline[1]).toMatchObject({ action: "returning_client", metadata: { previousLeadId: latest._id } });
  });

  it("fills in the contact's name on a lead created without one", async () => {
    const leadId = new mongoose.Types.ObjectId();
    latestLeadIs(leadAged(MINUTE, { _id: leadId }));
    mockLeadFindOneAndUpdate.mockReturnValue(selectResolving({ _id: leadId }));

    await processWhatsAppWebhook(adminId, PHONE_ID, inboundFromSheena);

    expect(mockLeadUpdateOne.mock.calls[0]).toEqual([
      { _id: leadId, clientName: "WhatsApp User" },
      { $set: { clientName: "Sheena Nelson" } },
    ]);
    const [titleFilter, titlePipeline] = mockLeadUpdateOne.mock.calls[1];
    expect(titleFilter).toEqual({ _id: leadId, leadTitle: { $regex: "^WhatsApp: WhatsApp User" } });
    expect(titlePipeline[0].$set.leadTitle.$replaceOne).toEqual({
      input: "$leadTitle",
      find: "WhatsApp: WhatsApp User",
      replacement: "WhatsApp: Sheena Nelson",
    });
  });

  it("ignores Meta's retries of a message that was already fully processed", async () => {
    mockMsgUpdateOne.mockResolvedValue({ upsertedCount: 0, modifiedCount: 0 });
    mockMsgFindOneAndUpdate.mockReturnValue(selectResolving(null));

    const result = await processWhatsAppWebhook(adminId, PHONE_ID, inboundFromSheena);

    expect(result).toMatchObject({ messagesStored: 0, duplicatesIgnored: 1, leadsCreated: 0 });
    expect(mockLeadCreate).not.toHaveBeenCalled();
    expect(mockLeadFindOneAndUpdate).not.toHaveBeenCalled();
  });

  it("finishes linking a lead on retry when an earlier attempt died midway", async () => {
    mockMsgUpdateOne.mockResolvedValueOnce({ upsertedCount: 0, modifiedCount: 0 });
    mockMsgFindOneAndUpdate.mockReturnValue(selectResolving({ _id: "msg" }));
    mockLeadCreate.mockResolvedValue({ _id: new mongoose.Types.ObjectId() });

    const result = await processWhatsAppWebhook(adminId, PHONE_ID, inboundFromSheena);

    expect(result).toMatchObject({ duplicatesIgnored: 0, leadsCreated: 1 });
    const claimFilter = mockMsgFindOneAndUpdate.mock.calls[0][0];
    expect(claimFilter.leadId).toBeNull();
  });

  it("handles username users with no phone number by falling back to the BSUID", async () => {
    mockLeadCreate.mockResolvedValue({ _id: new mongoose.Types.ObjectId() });
    const body = webhook({
      contacts: [{ profile: { name: "Ana" }, user_id: "BR.999" }],
      messages: [
        { from_user_id: "BR.999", id: "wamid.2", timestamp: "1749416400", type: "text", text: { body: "Oi" } },
      ],
    });

    await processWhatsAppWebhook(adminId, PHONE_ID, body);

    expect(mockLeadFindOne.mock.calls[0][0].$or).toEqual([
      { "rawSubmissionData.whatsappUserId": "BR.999" },
    ]);
    expect(mockLeadCreate.mock.calls[0][0].clientPhone).toBe("BR.999");
  });

  it("skips events for a phone number this Admin did not configure", async () => {
    const messages = (inboundFromSheena.entry[0].changes[0].value as any).messages;
    const result = await processWhatsAppWebhook(adminId, PHONE_ID, webhook({ messages }, "999"));
    expect(result.skippedChanges).toBe(1);
    expect(mockMsgUpdateOne).not.toHaveBeenCalled();
  });

  it("ignores payloads that are not WhatsApp Business Account events", async () => {
    const result = await processWhatsAppWebhook(adminId, PHONE_ID, { object: "page", entry: [] });
    expect(result.messagesStored).toBe(0);
    expect(mockMsgUpdateOne).not.toHaveBeenCalled();
  });
});

describe("processWhatsAppWebhook: website enquiries and auto-reply", () => {
  const websiteMessage = (body: string) =>
    webhook({
      contacts: [{ profile: { name: "Rahul Sharma" }, wa_id: "919876543210", user_id: "IN.1" }],
      messages: [
        { from: "919876543210", from_user_id: "IN.1", id: "wamid.W1", timestamp: "1749416383", type: "text", text: { body } },
      ],
    });

  beforeEach(() => {
    vi.clearAllMocks();
    mockMsgUpdateOne.mockResolvedValue({ upsertedCount: 1, modifiedCount: 0 });
    mockLeadFindOneAndUpdate.mockReturnValue(selectResolving(null));
    mockLeadCreate.mockResolvedValue({ _id: new mongoose.Types.ObjectId() });
    mockFindListing.mockResolvedValue(null);
    latestLeadIs(null);
  });

  it("tags the website's general enquiry on the new lead", async () => {
    await processWhatsAppWebhook(
      adminId,
      PHONE_ID,
      websiteMessage("Hi HB property, I'm looking for a property. Can you help me?"),
    );
    const created = mockLeadCreate.mock.calls[0][0];
    expect(created).toMatchObject({
      leadTitle: "WhatsApp: Rahul Sharma",
      campaignName: "Website WhatsApp button",
      rawSubmissionData: {
        "Enquiry from": "Website",
        "WhatsApp name": "Rahul Sharma",
        "First message": "Hi HB property, I'm looking for a property. Can you help me?",
      },
    });
    expect(created.preferredProperty).toBeUndefined();
  });

  it("attaches the listing from a property page to the lead", async () => {
    mockFindListing.mockResolvedValue({
      kind: "property",
      title: "Skyline 4BHK",
      url: "https://agency.in/portal-properties/skyline-4bhk",
      intent: "buy",
      area: "Pune",
    });
    await processWhatsAppWebhook(
      adminId,
      PHONE_ID,
      websiteMessage(
        "Hi, I'm interested in this property: Skyline 4BHK.\nPlease share more details.\nhttps://agency.in/portal-properties/skyline-4bhk",
      ),
    );
    expect(mockFindListing.mock.calls[0][1]).toMatchObject({ kind: "property", slug: "skyline-4bhk" });
    expect(mockLeadCreate.mock.calls[0][0]).toMatchObject({
      leadTitle: "WhatsApp: Rahul Sharma · Skyline 4BHK",
      preferredProperty: "Skyline 4BHK",
      rawSubmissionData: {
        "Interested in": "Skyline 4BHK",
        "Listing link": "https://agency.in/portal-properties/skyline-4bhk",
      },
    });
  });

  it("gives an enquiry about another listing its own lead, even from a known client", async () => {
    const latest = leadAged(30 * MINUTE, { preferredProperty: "Skyline 4BHK" });
    latestLeadIs(latest);
    mockFindListing.mockResolvedValue({ kind: "project", title: "Green Valley", url: "https://a/portal-projects/gv" });

    const result = await processWhatsAppWebhook(
      adminId,
      PHONE_ID,
      websiteMessage("Hi, I'm interested in the project Green Valley.\nhttps://a/portal-projects/gv"),
    );

    expect(result).toMatchObject({ leadsCreated: 1, leadsUpdated: 0 });
    expect(mockLeadFindOneAndUpdate).not.toHaveBeenCalled();
    const created = mockLeadCreate.mock.calls[0][0];
    expect(created).toMatchObject({ leadTitle: "WhatsApp: Rahul Sharma · Green Valley", preferredProperty: "Green Valley" });
    expect(created.activityTimeline[0].description).toBe("Enquired on WhatsApp about Green Valley (from the website)");
    expect(created.activityTimeline[1].action).toBe("returning_client");
  });

  it("treats the same website enquiry again within a day as a repeat, not a new lead", async () => {
    const latest = leadAged(2 * 60 * MINUTE, { preferredProperty: "Green Valley" });
    latestLeadIs(latest);
    mockLeadFindOneAndUpdate.mockReturnValue(selectResolving({ _id: latest._id }));
    mockFindListing.mockResolvedValue({ kind: "project", title: "Green Valley", url: "https://a/portal-projects/gv" });

    const result = await processWhatsAppWebhook(
      adminId,
      PHONE_ID,
      websiteMessage("Hi, I'm interested in the project Green Valley.\nhttps://a/portal-projects/gv"),
    );

    expect(result).toMatchObject({ leadsCreated: 0, leadsUpdated: 1 });
    expect(mockLeadCreate).not.toHaveBeenCalled();
    expect(mockLeadFindOneAndUpdate.mock.calls[0][1].$push.activityTimeline.description).toBe(
      "Enquired on WhatsApp about Green Valley (from the website)",
    );
  });

  it("runs the auto-reply after the lead is saved, only when enabled", async () => {
    mockRunAutoReply.mockResolvedValue("started");
    const result = await processWhatsAppWebhook(adminId, PHONE_ID, websiteMessage("hello"), {
      autoReply: { accessToken: "tok", businessName: "HB Property" },
    });
    expect(result.autoReplies).toBe(1);
    expect(mockRunAutoReply.mock.calls[0][0]).toMatchObject({
      phoneNumberId: PHONE_ID,
      accessToken: "tok",
      businessName: "HB Property",
      waId: "919876543210",
      contactName: "Rahul Sharma",
      // A new lead means a new enquiry: the auto-reply asks its questions again.
      newEnquiry: true,
    });

    mockRunAutoReply.mockClear();
    await processWhatsAppWebhook(adminId, PHONE_ID, websiteMessage("hello"));
    expect(mockRunAutoReply).not.toHaveBeenCalled();
  });

  it("does not fail the webhook (and trigger Meta retries) when the auto-reply throws", async () => {
    mockRunAutoReply.mockRejectedValue(new Error("boom"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    const result = await processWhatsAppWebhook(adminId, PHONE_ID, websiteMessage("hello"), {
      autoReply: { accessToken: "tok", businessName: "HB" },
    });
    expect(result).toMatchObject({ messagesStored: 1, leadsCreated: 1, autoReplies: 0 });
  });

  it("does not auto-reply to retried duplicates", async () => {
    mockMsgUpdateOne.mockResolvedValue({ upsertedCount: 0, modifiedCount: 0 });
    mockMsgFindOneAndUpdate.mockReturnValue(selectResolving(null));
    await processWhatsAppWebhook(adminId, PHONE_ID, websiteMessage("hello"), {
      autoReply: { accessToken: "tok", businessName: "HB" },
    });
    expect(mockRunAutoReply).not.toHaveBeenCalled();
  });
});

describe("processWhatsAppWebhook: status progression", () => {
  beforeEach(() => vi.clearAllMocks());

  const statusWebhook = (status: string, extra: Record<string, unknown> = {}) =>
    webhook({
      statuses: [
        {
          id: "wamid.OUT1",
          status,
          timestamp: "1749416500",
          recipient_id: "16505551234",
          recipient_user_id: "US.1349",
          ...extra,
        },
      ],
    });

  it("only moves a status forward", async () => {
    mockMsgUpdateOne.mockResolvedValue({ modifiedCount: 1, upsertedCount: 0 });
    await processWhatsAppWebhook(adminId, PHONE_ID, statusWebhook("read"));
    const [filter, update] = mockMsgUpdateOne.mock.calls[0];
    expect(filter.status).toEqual({ $in: [null, "sent", "delivered"] });
    expect(update.$set.status).toBe("read");
  });

  it("never lets a late 'sent' overwrite 'failed', and 'failed' only replaces 'sent'", async () => {
    mockMsgUpdateOne.mockResolvedValue({ modifiedCount: 1, upsertedCount: 0 });
    await processWhatsAppWebhook(adminId, PHONE_ID, statusWebhook("sent"));
    expect(mockMsgUpdateOne.mock.calls[0][0].status).toEqual({ $in: [null] });

    await processWhatsAppWebhook(
      adminId,
      PHONE_ID,
      statusWebhook("failed", { errors: [{ code: 131026, title: "Message undeliverable" }] }),
    );
    const [filter, update] = mockMsgUpdateOne.mock.calls[1];
    expect(filter.status).toEqual({ $in: [null, "sent"] });
    expect(update.$set.statusErrors).toEqual([{ code: 131026, title: "Message undeliverable" }]);
  });

  it("keeps the later status when an out-of-order webhook collides with it", async () => {
    mockMsgUpdateOne.mockRejectedValue(Object.assign(new Error("E11000"), { code: 11000 }));
    const result = await processWhatsAppWebhook(adminId, PHONE_ID, statusWebhook("delivered"));
    expect(result).toMatchObject({ statusesApplied: 0, statusesIgnored: 1 });
  });

  it("rethrows real database errors so Meta retries", async () => {
    mockMsgUpdateOne.mockRejectedValue(new Error("connection lost"));
    await expect(
      processWhatsAppWebhook(adminId, PHONE_ID, statusWebhook("delivered")),
    ).rejects.toThrow("connection lost");
  });

  it("ignores unknown statuses", async () => {
    const result = await processWhatsAppWebhook(adminId, PHONE_ID, statusWebhook("deleted"));
    expect(result.statusesIgnored).toBe(1);
    expect(mockMsgUpdateOne).not.toHaveBeenCalled();
  });
});

describe("summarizeWhatsAppMessage", () => {
  it.each([
    [{ type: "text", text: { body: "Hi" } }, "Hi"],
    [{ type: "image", image: { caption: "Living room" } }, "[image] Living room"],
    [{ type: "document", document: { filename: "brochure.pdf" } }, "[document] brochure.pdf"],
    [{ type: "location", location: { name: "Site", latitude: 1.5, longitude: 2.5 } }, "[location] Site 1.5,2.5"],
    [{ type: "interactive", interactive: { button_reply: { title: "Book visit" } } }, "Book visit"],
    [{ type: "button", button: { text: "Yes" } }, "Yes"],
    [{ type: "reaction", reaction: { emoji: "👍" } }, "[reaction] 👍"],
    [{ type: "unsupported" }, "[unsupported]"],
  ])("%j → %s", (msg, expected) => {
    expect(summarizeWhatsAppMessage(msg)).toBe(expected);
  });
});
