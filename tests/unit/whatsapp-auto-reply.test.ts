import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import mongoose from "mongoose";

const {
  mockConvUpdateOne,
  mockConvFindOne,
  mockLeadUpdateOne,
  mockSettingsUpdateOne,
  mockMsgUpdateOne,
  mockPropertyFindOne,
  mockProjectFindOne,
} = vi.hoisted(() => ({
  mockConvUpdateOne: vi.fn(),
  mockConvFindOne: vi.fn(),
  mockLeadUpdateOne: vi.fn(),
  mockSettingsUpdateOne: vi.fn(),
  mockMsgUpdateOne: vi.fn(),
  mockPropertyFindOne: vi.fn(),
  mockProjectFindOne: vi.fn(),
}));

vi.mock("@/models/WhatsAppConversation", () => ({
  WhatsAppConversation: { updateOne: mockConvUpdateOne, findOne: mockConvFindOne },
}));
vi.mock("@/models/Lead", () => ({ Lead: { updateOne: mockLeadUpdateOne } }));
vi.mock("@/models/AdminSocialSettings", () => ({
  AdminSocialSettings: { updateOne: mockSettingsUpdateOne },
}));
vi.mock("@/models/WhatsAppMessage", () => ({
  WhatsAppMessage: { updateOne: mockMsgUpdateOne },
}));
vi.mock("@/models/Property", () => ({ Property: { findOne: mockPropertyFindOne } }));
vi.mock("@/models/Project", () => ({ Project: { findOne: mockProjectFindOne } }));

import {
  runWhatsAppAutoReply,
  findListingForEnquiry,
  parseIntent,
  parseBudget,
  parseLocation,
  nextStep,
  AutoReplyContext,
} from "@/services/whatsappAutoReplyService";
import { parseWebsiteWhatsAppText } from "@/lib/whatsappContext";

const adminId = new mongoose.Types.ObjectId();
const leadId = new mongoose.Types.ObjectId();
const leanResolving = (v: unknown) => ({ lean: vi.fn().mockResolvedValue(v) });
const selectLean = (v: unknown) => ({ select: vi.fn().mockReturnValue(leanResolving(v)) });

function ctx(message: any, extra: Partial<AutoReplyContext> = {}): AutoReplyContext {
  return {
    adminId,
    phoneNumberId: "106540352242922",
    accessToken: "token",
    businessName: "HB Property",
    leadId,
    userId: "IN.123",
    waId: "919876543210",
    contactName: "Rahul Sharma",
    message,
    text: message?.text?.body || "",
    ...extra,
  };
}
const text = (body: string) => ({ id: "wamid.in", type: "text", text: { body } });
const button = (id: string, title: string) => ({
  id: "wamid.in",
  type: "interactive",
  interactive: { type: "button_reply", button_reply: { id, title } },
});
const listReply = (id: string, title: string) => ({
  id: "wamid.in",
  type: "interactive",
  interactive: { type: "list_reply", list_reply: { id, title } },
});

let fetchMock: ReturnType<typeof vi.fn>;
const sentPayloads = () => fetchMock.mock.calls.map((c) => JSON.parse(c[1].body));
const okSend = () =>
  new Response(JSON.stringify({ messages: [{ id: `wamid.out.${Math.random()}` }] }), { status: 200 });

beforeEach(() => {
  vi.clearAllMocks();
  fetchMock = vi.fn().mockImplementation(async () => okSend());
  vi.stubGlobal("fetch", fetchMock);
  mockLeadUpdateOne.mockResolvedValue({ modifiedCount: 1 });
  mockSettingsUpdateOne.mockResolvedValue({});
  mockMsgUpdateOne.mockResolvedValue({});
});
afterEach(() => vi.unstubAllGlobals());

describe("parseWebsiteWhatsAppText", () => {
  it("recognises the website's general enquiry", () => {
    expect(
      parseWebsiteWhatsAppText("Hi HB property, I'm looking for a property. Can you help me?"),
    ).toEqual({ kind: "general" });
  });

  it("tolerates the typographic apostrophe some phones insert", () => {
    expect(parseWebsiteWhatsAppText("Hi, I’m looking for a property. Can you help me?")).toEqual({
      kind: "general",
    });
  });

  it("extracts the listing from a property page message, including basePath URLs", () => {
    const msg =
      "Hi HB property, I'm interested in this property: Skyline 4BHK.\nPlease share more details.\n" +
      "https://crm.example.com/realestate/portal-properties/skyline-4bhk?ref=x";
    expect(parseWebsiteWhatsAppText(msg)).toEqual({
      kind: "property",
      slug: "skyline-4bhk",
      url: "https://crm.example.com/realestate/portal-properties/skyline-4bhk?ref=x",
      nameHint: "Skyline 4BHK",
    });
  });

  it("extracts the project from a project page message", () => {
    const msg =
      "Hi, I'm interested in the project Green Valley.\nPlease share the price and availability.\n" +
      "https://agency.in/portal-projects/green-valley";
    expect(parseWebsiteWhatsAppText(msg)).toMatchObject({
      kind: "project",
      slug: "green-valley",
      nameHint: "Green Valley",
    });
  });

  it("recognises the property page button's message by its listing ID", () => {
    expect(parseWebsiteWhatsAppText("Hi, I'm interested in 2bhk (PROP-2026-0009)")).toEqual({
      kind: "property",
      slug: "PROP-2026-0009",
      nameHint: "2bhk",
    });
    // The button text is editable; the ID alone is enough.
    expect(parseWebsiteWhatsAppText("Details please: prj-2026-0001")).toEqual({
      kind: "project",
      slug: "PRJ-2026-0001",
      nameHint: undefined,
    });
  });

  it("returns null for messages the customer typed themselves", () => {
    expect(parseWebsiteWhatsAppText("hello, any 2bhk in baner?")).toBeNull();
    expect(parseWebsiteWhatsAppText("")).toBeNull();
  });
});

describe("answer parsing", () => {
  it("reads intent from buttons and from typed words", () => {
    expect(parseIntent(button("intent_rent", "Rent"))).toBe("rent");
    expect(parseIntent(text("I want to purchase a flat"))).toBe("buy");
    expect(parseIntent(text("planning to sell my house"))).toBe("sell");
    expect(parseIntent(text("hello"))).toBeNull();
  });

  it("reads budget from the list or a typed amount, and rejects non-amounts", () => {
    expect(parseBudget(listReply("budget_buy_2", "₹50 Lakh – ₹1 Crore"))).toBe("₹50 Lakh – ₹1 Crore");
    expect(parseBudget(text("around 80 lakh"))).toBe("around 80 lakh");
    expect(parseBudget(text("not sure yet"))).toBeNull();
  });

  it("rejects greetings and filler words as an area", () => {
    for (const t of ["Hi", "hii", "hello!", "ok", "Thanks", "yes", "Buy", "?"]) {
      expect(parseLocation(text(t))).toBeNull();
    }
    expect(parseLocation(text("Baner, Pune"))).toBe("Baner, Pune");
    expect(parseLocation(text("Hinjewadi"))).toBe("Hinjewadi");
  });

  it("skips the budget question for sellers", () => {
    expect(nextStep({ intent: "sell", location: "Baner" })).toBe("completed");
    expect(nextStep({ intent: "buy", location: "Baner" })).toBe("awaiting_budget");
  });
});

describe("findListingForEnquiry", () => {
  it("looks up the property for this Admin and infers intent and area", async () => {
    mockPropertyFindOne.mockReturnValue(
      selectLean({ title: "Skyline 4BHK", transactionType: "Rent", location: { city: "Pune" } }),
    );
    const listing = await findListingForEnquiry(adminId, {
      kind: "property",
      slug: "skyline-4bhk",
      url: "https://x/portal-properties/skyline-4bhk",
    });
    expect(mockPropertyFindOne.mock.calls[0][0].adminId).toBe(adminId);
    expect(listing).toEqual({
      kind: "property",
      title: "Skyline 4BHK",
      url: "https://x/portal-properties/skyline-4bhk",
      intent: "rent",
      area: "Pune",
    });
  });

  it("includes the price as the website shows it", async () => {
    mockPropertyFindOne.mockReturnValue(
      selectLean({ title: "2bhk", transactionType: "Rent", pricing: { monthlyRent: 50000 } }),
    );
    expect(
      (await findListingForEnquiry(adminId, { kind: "property", slug: "PROP-2026-0009" }))?.price,
    ).toBe("₹ 50,000 / mo");

    mockPropertyFindOne.mockReturnValue(
      selectLean({ title: "Villa", transactionType: "Sale", pricing: { price: 20000000 } }),
    );
    expect((await findListingForEnquiry(adminId, { kind: "property", slug: "villa" }))?.price).toBe(
      "₹ 2 Cr",
    );

    mockProjectFindOne.mockReturnValue(selectLean({ name: "Green Park", price: 7500000 }));
    expect((await findListingForEnquiry(adminId, { kind: "project", slug: "green-park" }))?.price).toBe(
      "₹ 75 L",
    );

    mockPropertyFindOne.mockReturnValue(
      selectLean({ title: "2bhk", transactionType: "Lease", pricing: { monthlyRent: 10000 } }),
    );
    expect((await findListingForEnquiry(adminId, { kind: "property", slug: "2bhk" }))?.price).toBe(
      "₹ 10,000 / mo",
    );

    // No price set: nothing to stand in for the budget.
    mockPropertyFindOne.mockReturnValue(selectLean({ title: "Plot", transactionType: "Sale", pricing: {} }));
    expect((await findListingForEnquiry(adminId, { kind: "property", slug: "plot" }))?.price).toBeUndefined();
  });

  it("falls back to the name in the message when the listing is unknown", async () => {
    mockProjectFindOne.mockReturnValue(selectLean(null));
    const listing = await findListingForEnquiry(adminId, {
      kind: "project",
      slug: "gone",
      url: "https://x/portal-projects/gone",
      nameHint: "Old Project",
    });
    expect(listing).toEqual({ kind: "project", title: "Old Project", url: "https://x/portal-projects/gone" });
  });

  it("does nothing for general enquiries", async () => {
    expect(await findListingForEnquiry(adminId, { kind: "general" })).toBeNull();
    expect(mockPropertyFindOne).not.toHaveBeenCalled();
  });
});

describe("runWhatsAppAutoReply", () => {
  it("greets a new contact and asks buy / rent / sell with buttons", async () => {
    mockConvUpdateOne.mockResolvedValueOnce({ upsertedCount: 1 });

    const outcome = await runWhatsAppAutoReply(
      ctx(text("Hi HB property, I'm looking for a property. Can you help me?")),
    );

    expect(outcome).toBe("started");
    const [payload] = sentPayloads();
    expect(fetchMock.mock.calls[0][0]).toContain("/106540352242922/messages");
    expect(payload).toMatchObject({ messaging_product: "whatsapp", to: "919876543210", type: "interactive" });
    expect(payload.interactive.body.text).toContain("Hi Rahul! 👋 Thanks for contacting HB Property.");
    expect(payload.interactive.action.buttons.map((b: any) => b.reply.id)).toEqual([
      "intent_buy",
      "intent_rent",
      "intent_sell",
    ]);
    // The outgoing message is logged against the lead.
    expect(mockMsgUpdateOne.mock.calls[0][1].$set).toMatchObject({ leadId, type: "interactive" });
  });

  it("starts at the budget question when the listing already answers intent and area", async () => {
    mockConvUpdateOne.mockResolvedValueOnce({ upsertedCount: 1 });

    await runWhatsAppAutoReply(
      ctx(text("Hi, I'm interested in this property: Skyline 4BHK."), {
        listing: { kind: "property", title: "Skyline 4BHK", intent: "rent", area: "Pune" },
      }),
    );

    const seed = mockConvUpdateOne.mock.calls[0][1].$setOnInsert;
    expect(seed).toMatchObject({ step: "awaiting_budget", answers: { intent: "rent", location: "Pune" } });
    const [payload] = sentPayloads();
    expect(payload.interactive.type).toBe("list");
    expect(payload.interactive.body.text).toContain("Thanks for your interest in *Skyline 4BHK*");
    expect(payload.interactive.action.sections[0].rows[0].id).toBe("budget_rent_1");
    expect(mockLeadUpdateOne.mock.calls[0][1].$set).toEqual({
      "rawSubmissionData.Looking to": "Rent",
      "rawSubmissionData.Preferred area": "Pune",
    });
  });

  it("skips the budget when the listing has a price, and finishes straight away", async () => {
    mockConvUpdateOne.mockResolvedValueOnce({ upsertedCount: 1 });

    const outcome = await runWhatsAppAutoReply(
      ctx(text("Hi, I'm interested in 2bhk (PROP-2026-0009)"), {
        listing: { kind: "property", title: "2bhk", intent: "rent", area: "Pune", price: "₹ 50,000 / mo" },
      }),
    );

    expect(outcome).toBe("completed");
    expect(mockConvUpdateOne.mock.calls[0][1].$setOnInsert).toMatchObject({
      step: "completed",
      answers: { intent: "rent", location: "Pune", budget: "₹ 50,000 / mo" },
    });
    const sent = sentPayloads();
    expect(sent).toHaveLength(1);
    expect(sent[0].type).toBe("text");
    expect(sent[0].text.body).toBe(
      "Hi Rahul! 👋 Thanks for your interest in *2bhk* (₹ 50,000 / mo).\n\n" +
        "One of our property advisors from HB Property will contact you shortly with the details.",
    );
    expect(mockLeadUpdateOne.mock.calls[0][1].$set).toMatchObject({
      "rawSubmissionData.Budget": "₹ 50,000 / mo",
    });
    expect(mockLeadUpdateOne.mock.calls[1][1].$push.activityTimeline.action).toBe("whatsapp_qualified");
  });

  it("saves the intent answer on the lead and asks for the area", async () => {
    mockConvUpdateOne.mockResolvedValueOnce({ upsertedCount: 0 }); // already exists
    mockConvFindOne.mockReturnValue(
      leanResolving({ _id: "c1", step: "awaiting_intent", answers: {}, retries: 0 }),
    );
    mockConvUpdateOne.mockResolvedValueOnce({ modifiedCount: 1 });

    const outcome = await runWhatsAppAutoReply(ctx(button("intent_buy", "Buy")));

    expect(outcome).toBe("advanced");
    const [filter, update] = mockConvUpdateOne.mock.calls[1];
    expect(filter).toEqual({ _id: "c1", step: "awaiting_intent" });
    expect(update.$set).toMatchObject({ "answers.intent": "buy", step: "awaiting_location" });
    expect(mockLeadUpdateOne.mock.calls[0][1].$set).toEqual({ "rawSubmissionData.Looking to": "Buy" });
    expect(sentPayloads()[0].text.body).toBe("Great!\n\nWhich area or city are you looking in? 📍");
  });

  it("completes after the budget, sends a summary, and names the lead", async () => {
    mockConvUpdateOne.mockResolvedValueOnce({ upsertedCount: 0 });
    mockConvFindOne.mockReturnValue(
      leanResolving({
        _id: "c1",
        step: "awaiting_budget",
        answers: { intent: "buy", location: "Baner, Pune" },
        retries: 0,
      }),
    );
    mockConvUpdateOne.mockResolvedValueOnce({ modifiedCount: 1 });

    const outcome = await runWhatsAppAutoReply(ctx(listReply("budget_buy_2", "₹50 Lakh – ₹1 Crore")));

    expect(outcome).toBe("completed");
    expect(mockConvUpdateOne.mock.calls[1][1].$set).toMatchObject({ step: "completed" });
    const [, leadUpdate] = mockLeadUpdateOne.mock.calls[0];
    expect(leadUpdate.$set).toEqual({
      "rawSubmissionData.Looking to": "Buy",
      "rawSubmissionData.Preferred area": "Baner, Pune",
      "rawSubmissionData.Budget": "₹50 Lakh – ₹1 Crore",
    });
    expect(leadUpdate.$push.activityTimeline.action).toBe("whatsapp_qualified");
    // Title only changes if it is still the automatic one.
    expect(mockLeadUpdateOne.mock.calls[1]).toEqual([
      { _id: leadId, source: "WhatsApp", leadTitle: "WhatsApp: Rahul Sharma" },
      { $set: { leadTitle: "WhatsApp: Rahul Sharma · Buy · Baner, Pune" } },
    ]);
    const body = sentPayloads()[0].text.body;
    expect(body).toContain("• Budget: ₹50 Lakh – ₹1 Crore");
    expect(body).toContain("advisors from HB Property will contact you shortly");
  });

  it("re-asks once, then hands over to an agent", async () => {
    mockConvUpdateOne.mockResolvedValueOnce({ upsertedCount: 0 });
    mockConvFindOne.mockReturnValue(
      leanResolving({ _id: "c1", step: "awaiting_intent", answers: {}, retries: 0 }),
    );
    mockConvUpdateOne.mockResolvedValueOnce({ modifiedCount: 1 });
    expect(await runWhatsAppAutoReply(ctx(text("hmm")))).toBe("reprompted");
    expect(sentPayloads()[0].interactive.body.text).toContain("Sorry, I didn't catch that.");

    mockConvUpdateOne.mockResolvedValueOnce({ upsertedCount: 0 });
    mockConvFindOne.mockReturnValue(
      leanResolving({ _id: "c1", step: "awaiting_intent", answers: {}, retries: 1 }),
    );
    mockConvUpdateOne.mockResolvedValueOnce({ modifiedCount: 1 });
    expect(await runWhatsAppAutoReply(ctx(text("??")))).toBe("handed_off");
    expect(mockConvUpdateOne.mock.calls[3][1].$set.step).toBe("handoff");
    expect(sentPayloads()[1].text.body).toContain("will contact you shortly");
  });

  it("does not reply when a concurrent webhook already advanced the conversation", async () => {
    mockConvUpdateOne.mockResolvedValueOnce({ upsertedCount: 0 });
    mockConvFindOne.mockReturnValue(
      leanResolving({ _id: "c1", step: "awaiting_intent", answers: {}, retries: 0 }),
    );
    mockConvUpdateOne.mockResolvedValueOnce({ modifiedCount: 0 });

    expect(await runWhatsAppAutoReply(ctx(button("intent_buy", "Buy")))).toBe("ignored");
    expect(fetchMock).not.toHaveBeenCalled();
    expect(mockLeadUpdateOne).not.toHaveBeenCalled();
  });

  it("stays quiet once the conversation is finished", async () => {
    mockConvUpdateOne.mockResolvedValueOnce({ upsertedCount: 0 });
    mockConvFindOne.mockReturnValue(leanResolving({ _id: "c1", step: "completed", answers: {} }));
    expect(await runWhatsAppAutoReply(ctx(text("thanks!")))).toBe("ignored");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("restarts a finished chat when the customer asks about another listing", async () => {
    mockConvUpdateOne.mockResolvedValueOnce({ upsertedCount: 0 });
    mockConvFindOne.mockReturnValue(
      leanResolving({ _id: "c1", step: "completed", answers: { intent: "buy", location: "Nagpur" } }),
    );
    mockConvUpdateOne.mockResolvedValueOnce({ modifiedCount: 1 });

    const outcome = await runWhatsAppAutoReply(
      ctx(text("Hi, I'm interested in 2bhk (PROP-2026-0009)"), {
        listing: { kind: "property", title: "2bhk", intent: "rent", area: "Pune" },
      }),
    );

    expect(outcome).toBe("started");
    const [filter, update] = mockConvUpdateOne.mock.calls[1];
    expect(filter).toEqual({ _id: "c1", step: "completed" });
    expect(update.$set).toMatchObject({
      step: "awaiting_budget",
      answers: { intent: "rent", location: "Pune" },
      listing: { kind: "property", title: "2bhk" },
    });
    expect(sentPayloads()[0].interactive.body.text).toContain("Thanks for your interest in *2bhk*");
  });

  it("never reads a website enquiry as an answer mid-way", async () => {
    // Waiting for a budget for 2bhk; the customer taps 2bhk's button again.
    mockConvUpdateOne.mockResolvedValueOnce({ upsertedCount: 0 });
    mockConvFindOne.mockReturnValue(
      leanResolving({
        _id: "c1",
        step: "awaiting_budget",
        answers: { intent: "rent", location: "Pune" },
        listing: { kind: "property", title: "2bhk" },
      }),
    );
    const outcome = await runWhatsAppAutoReply(
      ctx(text("Hi, I'm interested in 2bhk (PROP-2026-0009)"), {
        listing: { kind: "property", title: "2bhk", intent: "rent", area: "Pune" },
      }),
    );
    expect(outcome).toBe("reprompted");
    expect(mockConvUpdateOne).toHaveBeenCalledTimes(1); // no answer saved
    expect(mockLeadUpdateOne).not.toHaveBeenCalled();
    expect(sentPayloads()[0].interactive.type).toBe("list");
  });

  it("restarts mid-way when the customer switches to another listing", async () => {
    mockConvUpdateOne.mockResolvedValueOnce({ upsertedCount: 0 });
    mockConvFindOne.mockReturnValue(
      leanResolving({ _id: "c1", step: "awaiting_location", answers: { intent: "buy" } }),
    );
    mockConvUpdateOne.mockResolvedValueOnce({ modifiedCount: 1 });
    const outcome = await runWhatsAppAutoReply(
      ctx(text("Hi, I'm interested in Villa (PROP-2026-0010)"), {
        listing: { kind: "property", title: "Villa", intent: "buy", area: "Nagpur", price: "₹ 2 Cr" },
      }),
    );
    expect(outcome).toBe("completed");
    expect(mockConvUpdateOne.mock.calls[1][0]).toEqual({ _id: "c1", step: "awaiting_location" });
    expect(sentPayloads()[0].text.body).toContain("*Villa* (₹ 2 Cr)");
  });

  it("restarts a finished chat when the message started a new lead (a returning client)", async () => {
    mockConvUpdateOne.mockResolvedValueOnce({ upsertedCount: 0 });
    mockConvFindOne.mockReturnValue(
      leanResolving({ _id: "c1", step: "completed", answers: { intent: "buy" }, listing: { kind: "property", title: "Old" } }),
    );
    mockConvUpdateOne.mockResolvedValueOnce({ modifiedCount: 1 });

    const outcome = await runWhatsAppAutoReply(ctx(text("Hi again"), { newEnquiry: true }));

    expect(outcome).toBe("started");
    const update = mockConvUpdateOne.mock.calls[1][1];
    expect(update.$set).toMatchObject({ step: "awaiting_intent", answers: {} });
    // The old listing doesn't belong to the new enquiry.
    expect(update.$unset).toEqual({ listing: "", completedAt: "" });
    expect(sentPayloads()[0].interactive.action.buttons).toHaveLength(3);
  });

  it("does not restart for the same listing it already handled", async () => {
    mockConvUpdateOne.mockResolvedValueOnce({ upsertedCount: 0 });
    mockConvFindOne.mockReturnValue(
      leanResolving({ _id: "c1", step: "completed", answers: {}, listing: { kind: "property", title: "2bhk" } }),
    );
    const outcome = await runWhatsAppAutoReply(
      ctx(text("Hi, I'm interested in 2bhk (PROP-2026-0009)"), {
        listing: { kind: "property", title: "2bhk", intent: "rent", area: "Pune" },
      }),
    );
    expect(outcome).toBe("ignored");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("ignores reactions and contacts without a phone number", async () => {
    expect(await runWhatsAppAutoReply(ctx({ id: "x", type: "reaction", reaction: { emoji: "👍" } }))).toBe(
      "ignored",
    );
    expect(await runWhatsAppAutoReply(ctx(text("hi"), { waId: undefined }))).toBe("no_recipient");
    expect(mockConvUpdateOne).not.toHaveBeenCalled();
  });

  it("records a send failure so the WhatsApp page can show it", async () => {
    mockConvUpdateOne.mockResolvedValueOnce({ upsertedCount: 1 });
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          error: {
            code: 131030,
            message: "(#131030) Recipient phone number not in allowed list",
            error_data: { details: "Add recipient phone number to recipient list and try again." },
          },
        }),
        { status: 400 },
      ),
    );
    vi.spyOn(console, "error").mockImplementation(() => {});

    await runWhatsAppAutoReply(ctx(text("hello")));

    const [, update] = mockSettingsUpdateOne.mock.calls[0];
    expect(update.$set["whatsapp.lastSendError"]).toMatchObject({
      code: 131030,
      message:
        "(#131030) Recipient phone number not in allowed list — Add recipient phone number to recipient list and try again.",
    });
    expect(mockMsgUpdateOne).not.toHaveBeenCalled();
  });
});
