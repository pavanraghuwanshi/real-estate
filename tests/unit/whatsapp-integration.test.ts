import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { NextRequest } from "next/server";
import mongoose from "mongoose";
import crypto from "crypto";

const {
  mockGetAuthenticatedContext,
  mockSocialFindOne,
  mockSocialCreate,
  mockSocialUpdateOne,
  mockRecordAuditEvent,
  mockProcessWebhook,
  nullLean,
  mockSendLeadAlertTest,
  mockVerifySmtp,
} = vi.hoisted(() => ({
  mockSendLeadAlertTest: vi.fn(),
  mockVerifySmtp: vi.fn(),
  mockProcessWebhook: vi.fn(),
  nullLean: () => ({ lean: () => Promise.resolve(null) }),
  mockGetAuthenticatedContext: vi.fn(),
  mockSocialFindOne: vi.fn(),
  mockSocialCreate: vi.fn(),
  mockSocialUpdateOne: vi.fn(),
  mockRecordAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/lib/auth/session", () => ({
  getAuthenticatedContext: mockGetAuthenticatedContext,
}));
vi.mock("@/lib/mongodb/db", () => ({
  connectToDatabase: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("@/models/AdminSocialSettings", () => ({
  AdminSocialSettings: Object.assign(
    vi.fn().mockImplementation(function (this: any, init: any) {
      return makeDoc({ ...init, whatsapp: {} });
    }),
    {
      findOne: mockSocialFindOne,
      create: mockSocialCreate,
      updateOne: mockSocialUpdateOne,
    },
  ),
}));
vi.mock("@/models/GoogleCalendarConfig.model", () => ({ default: { findOne: nullLean } }));
vi.mock("@/models/MetaConnection.model", () => ({ default: { findOne: nullLean } }));
vi.mock("@/models/GoogleAdsConfig.model", () => ({ default: { findOne: nullLean } }));
vi.mock("@/models/CustomForm", () => ({ FormAdminAssignment: { findOne: vi.fn() } }));
vi.mock("@/models/Lead", () => ({
  Lead: { countDocuments: vi.fn().mockResolvedValue(0) },
}));
vi.mock("@/services/whatsappWebhookService", () => ({
  processWhatsAppWebhook: mockProcessWebhook,
}));
vi.mock("@/services/leadNotificationService", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/services/leadNotificationService")>()),
  sendLeadAlertTest: mockSendLeadAlertTest,
}));
vi.mock("@/services/emailService", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/services/emailService")>()),
  verifySmtpAccount: mockVerifySmtp,
}));
vi.mock("@/services/auditService", () => ({
  recordAuditEvent: mockRecordAuditEvent,
}));

import { POST as socialSettingsPost } from "@/app/api/social-settings/route";
import {
  GET as webhookGet,
  POST as webhookPost,
} from "@/app/api/whatsapp/webhook/[adminId]/route";
import { getAdminSocialSettingsData } from "@/services/socialSettingsService";

/** Minimal stand-in for a mongoose document supporting dotted `set`. */
function makeDoc(data: any) {
  const doc: any = {
    _id: new mongoose.Types.ObjectId(),
    ...data,
    set(path: string, value: unknown) {
      const [root, key] = path.split(".");
      doc[root] = { ...(doc[root] || {}), [key]: value };
    },
    save: vi.fn().mockResolvedValue(undefined),
  };
  return doc;
}

const adminId = new mongoose.Types.ObjectId().toString();
const adminCtx = {
  user: { _id: adminId, email: "admin@crm.com", name: "Admin" },
  role: { slug: "admin", permissions: [{ module: "integrations", actions: ["view", "create"] }] },
};

function postWhatsApp(config: any) {
  return socialSettingsPost(
    new NextRequest("https://crm.example.com/api/social-settings", {
      method: "POST",
      body: JSON.stringify({ platform: "whatsapp", config }),
    }),
  );
}

describe("WhatsApp integration configuration", () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.clearAllMocks();
    mockGetAuthenticatedContext.mockResolvedValue(adminCtx);
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("verifies credentials with the Graph API, saves them, and never returns the token", async () => {
    const doc = makeDoc({ adminId, whatsapp: {} });
    mockSocialFindOne.mockReturnValue({ select: vi.fn().mockResolvedValue(doc) });
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({ display_phone_number: "+91 98765 43210", verified_name: "Acme Realty" }),
        { status: 200 },
      ),
    );

    const res = await postWhatsApp({
      phoneNumberId: "106540352242922",
      businessAccountId: "102290129340398",
      accessToken: "EAAG-secret-token",
      appSecret: "app-secret",
    });

    expect(res.status).toBe(200);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toContain("/106540352242922?fields=display_phone_number,verified_name");
    expect(init.headers.Authorization).toBe("Bearer EAAG-secret-token");

    expect(doc.save).toHaveBeenCalled();
    expect(doc.whatsapp.isActive).toBe(true);
    expect(doc.whatsapp.accessToken).toBe("EAAG-secret-token");
    expect(doc.whatsapp.webhookVerifyToken).toMatch(/^wa_[0-9a-f]{32}$/);

    const text = await res.clone().text();
    expect(text).not.toContain("EAAG-secret-token");
    expect(text).not.toContain("app-secret");
    const body = await res.json();
    expect(body.data.whatsapp).toMatchObject({
      isActive: true,
      verifiedName: "Acme Realty",
      displayPhoneNumber: "+91 98765 43210",
      hasAccessToken: true,
      hasAppSecret: true,
    });
  });

  it("rejects credentials Meta refuses and saves nothing", async () => {
    const doc = makeDoc({ adminId, whatsapp: {} });
    mockSocialFindOne.mockReturnValue({ select: vi.fn().mockResolvedValue(doc) });
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ error: { message: "Invalid OAuth access token." } }), {
        status: 401,
      }),
    );

    const res = await postWhatsApp({ phoneNumberId: "106540352242922", accessToken: "bad" });
    expect(res.status).toBe(400);
    expect((await res.json()).error).toContain("Invalid OAuth access token.");
    expect(doc.save).not.toHaveBeenCalled();
  });

  it("keeps the stored token when the field is left blank", async () => {
    const doc = makeDoc({
      adminId,
      whatsapp: { phoneNumberId: "106540352242922", accessToken: "stored-token", isActive: true },
    });
    mockSocialFindOne.mockReturnValue({ select: vi.fn().mockResolvedValue(doc) });
    fetchMock.mockResolvedValue(new Response(JSON.stringify({}), { status: 200 }));

    const res = await postWhatsApp({ phoneNumberId: "106540352242922", accessToken: "" });
    expect(res.status).toBe(200);
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe("Bearer stored-token");
  });

  it("validates input before calling Meta", async () => {
    mockSocialFindOne.mockReturnValue({
      select: vi.fn().mockResolvedValue(makeDoc({ adminId, whatsapp: {} })),
    });
    const res = await postWhatsApp({ phoneNumberId: "+91 98765", accessToken: "t" });
    expect(res.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("disconnect deactivates and clears stored secrets", async () => {
    const doc = makeDoc({
      adminId,
      whatsapp: { phoneNumberId: "1065403522", accessToken: "t", appSecret: "s", isActive: true },
    });
    mockSocialFindOne.mockReturnValue({ select: vi.fn().mockResolvedValue(doc) });

    const res = await postWhatsApp({ isActive: false, isConnected: false });
    expect(res.status).toBe(200);
    expect(doc.whatsapp.isActive).toBe(false);
    expect(doc.whatsapp.accessToken).toBeUndefined();
    expect(doc.whatsapp.appSecret).toBeUndefined();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("saves auto-reply settings without re-verifying credentials", async () => {
    const doc = makeDoc({ adminId, whatsapp: { phoneNumberId: "1065403522", isActive: true } });
    mockSocialFindOne.mockReturnValue({ select: vi.fn().mockResolvedValue(doc) });

    const res = await postWhatsApp({
      action: "auto_reply",
      autoReplyEnabled: false,
      autoReplyBusinessName: "  HB Property ",
    });

    expect(res.status).toBe(200);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(doc.whatsapp).toMatchObject({ autoReplyEnabled: false, autoReplyBusinessName: "HB Property" });
    expect((await res.json()).data.whatsapp).toMatchObject({
      autoReplyEnabled: false,
      autoReplyBusinessName: "HB Property",
    });
  });

  it("only Admins can configure WhatsApp", async () => {
    mockGetAuthenticatedContext.mockResolvedValue({
      ...adminCtx,
      role: { ...adminCtx.role, slug: "super_admin" },
    });
    const res = await postWhatsApp({ phoneNumberId: "106540352242922", accessToken: "t" });
    expect(res.status).toBe(403);
  });

  it("settings payload exposes only whether secrets exist", async () => {
    mockSocialFindOne.mockReturnValue({
      select: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue({
          adminId,
          whatsapp: {
            phoneNumberId: "1065403522",
            accessToken: "secret-token",
            appSecret: "secret-app",
            webhookVerifyToken: "wa_existing",
            isActive: true,
          },
        }),
      }),
    });

    const payload = await getAdminSocialSettingsData(new mongoose.Types.ObjectId(adminId));
    expect(payload.settings.whatsapp).toEqual({
      phoneNumberId: "1065403522",
      webhookVerifyToken: "wa_existing",
      isActive: true,
      autoReplyEnabled: true,
      lastSendError: null,
      hasAccessToken: true,
      hasAppSecret: true,
    });
  });
});

describe("WhatsApp webhook endpoint", () => {
  const ctx = { params: Promise.resolve({ adminId }) };

  beforeEach(() => vi.clearAllMocks());

  it("answers Meta's challenge only with the Admin's verify token", async () => {
    mockSocialFindOne.mockReturnValue({
      select: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue({ whatsapp: { webhookVerifyToken: "wa_good" } }),
      }),
    });

    const ok = await webhookGet(
      new NextRequest(
        `https://crm.example.com/api/whatsapp/webhook/${adminId}?hub.mode=subscribe&hub.verify_token=wa_good&hub.challenge=12345`,
      ),
      ctx,
    );
    expect(ok.status).toBe(200);
    expect(await ok.text()).toBe("12345");

    const bad = await webhookGet(
      new NextRequest(
        `https://crm.example.com/api/whatsapp/webhook/${adminId}?hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=12345`,
      ),
      ctx,
    );
    expect(bad.status).toBe(403);
  });

  const settingsWith = (whatsapp: Record<string, unknown>) =>
    mockSocialFindOne.mockReturnValue({
      select: vi.fn().mockReturnValue({ lean: vi.fn().mockResolvedValue({ whatsapp }) }),
    });
  const body = JSON.stringify({ object: "whatsapp_business_account", entry: [] });
  const sign = (secret: string) =>
    "sha256=" + crypto.createHmac("sha256", secret).update(body).digest("hex");
  const post = (headers: Record<string, string> = {}) =>
    webhookPost(
      new NextRequest(`https://crm.example.com/api/whatsapp/webhook/${adminId}`, {
        method: "POST",
        body,
        headers,
      }),
      ctx,
    );

  it("processes signed events for the configured phone number", async () => {
    settingsWith({ appSecret: "shh", isActive: true, phoneNumberId: "106540352242922" });
    mockProcessWebhook.mockResolvedValue({});

    const res = await post({ "x-hub-signature-256": sign("shh") });

    expect(res.status).toBe(200);
    expect(mockProcessWebhook).toHaveBeenCalledWith(adminId, "106540352242922", JSON.parse(body), {});
  });

  it("passes auto-reply settings when it is on, and skips them when switched off", async () => {
    mockProcessWebhook.mockResolvedValue({});
    settingsWith({
      appSecret: "shh",
      accessToken: "tok",
      isActive: true,
      phoneNumberId: "106540352242922",
      autoReplyBusinessName: "HB Property",
    });
    await post({ "x-hub-signature-256": sign("shh") });
    expect(mockProcessWebhook.mock.calls[0][3]).toEqual({
      autoReply: { accessToken: "tok", businessName: "HB Property" },
    });

    settingsWith({
      appSecret: "shh",
      accessToken: "tok",
      isActive: true,
      phoneNumberId: "106540352242922",
      autoReplyEnabled: false,
    });
    await post({ "x-hub-signature-256": sign("shh") });
    expect(mockProcessWebhook.mock.calls[1][3]).toEqual({});
  });

  it("rejects unsigned or badly signed events", async () => {
    settingsWith({ appSecret: "shh", isActive: true, phoneNumberId: "106540352242922" });
    expect((await post({ "x-hub-signature-256": "sha256=deadbeef" })).status).toBe(401);
    expect((await post()).status).toBe(401);
    expect((await post({ "x-hub-signature-256": sign("other") })).status).toBe(401);
    expect(mockProcessWebhook).not.toHaveBeenCalled();
  });

  it("refuses events when no app secret is configured", async () => {
    settingsWith({ isActive: true, phoneNumberId: "106540352242922" });
    expect((await post()).status).toBe(403);
    expect(mockProcessWebhook).not.toHaveBeenCalled();
  });

  it("acknowledges but ignores events while disconnected", async () => {
    settingsWith({ appSecret: "shh", isActive: false, phoneNumberId: "106540352242922" });
    expect((await post({ "x-hub-signature-256": sign("shh") })).status).toBe(200);
    expect(mockProcessWebhook).not.toHaveBeenCalled();
  });

  it("returns 500 when processing fails so Meta retries", async () => {
    settingsWith({ appSecret: "shh", isActive: true, phoneNumberId: "106540352242922" });
    mockProcessWebhook.mockRejectedValue(new Error("db down"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await post({ "x-hub-signature-256": sign("shh") })).status).toBe(500);
  });
});

describe("New-lead email alert settings (each Admin's own account)", () => {
  process.env.AUTH_SECRET ||= "test-secret-test-secret-test-secret-123";
  const post = (config: any) =>
    socialSettingsPost(
      new NextRequest("https://crm.example.com/api/social-settings", {
        method: "POST",
        body: JSON.stringify({ platform: "leadNotifications", config }),
      }),
    );
  // findOne(...).select(...).lean()
  const stored = (leadNotifications: unknown) => ({
    select: () => ({ lean: () => Promise.resolve(leadNotifications ? { _id: "s1", leadNotifications } : null) }),
  });
  const zoho = { host: "smtp.zoho.in", port: 465, user: "alerts@hb.in", pass: "app-pass", fromName: "HB" };

  beforeEach(() => {
    vi.clearAllMocks();
    mockGetAuthenticatedContext.mockResolvedValue(adminCtx);
    mockSocialFindOne.mockReturnValue(stored(null));
    mockSocialUpdateOne.mockResolvedValue({});
    mockVerifySmtp.mockResolvedValue({ ok: true });
  });

  it("logs in to the new account, then saves it with the password encrypted", async () => {
    const res = await post({ enabled: true, recipients: [" Sales@HB.in ", "sales@hb.in"], smtp: zoho });
    expect(res.status).toBe(200);

    expect(mockVerifySmtp).toHaveBeenCalledWith(
      expect.objectContaining({ host: "smtp.zoho.in", port: 465, secure: true, user: "alerts@hb.in", pass: "app-pass" }),
    );
    const [filter, update] = mockSocialUpdateOne.mock.calls[0];
    expect(String(filter.adminId)).toBe(adminId);
    expect(update.$set["leadNotifications.recipients"]).toEqual(["sales@hb.in"]);
    const saved = update.$set["leadNotifications.smtp"];
    expect(saved).toMatchObject({ host: "smtp.zoho.in", user: "alerts@hb.in", fromName: "HB" });
    expect(saved.passEncrypted).toBeTruthy();
    expect(saved.passEncrypted).not.toContain("app-pass");
    expect(JSON.stringify(await res.json())).not.toContain("passEncrypted");
  });

  it("removes the display spaces from Gmail app passwords, but not from other passwords", async () => {
    await post({
      enabled: true,
      recipients: ["sales@hb.in"],
      smtp: { host: "smtp.gmail.com", port: 465, user: "hb@gmail.com", pass: "abcd efgh ijkl mnop" },
    });
    expect(mockVerifySmtp.mock.calls[0][0].pass).toBe("abcdefghijklmnop");

    await post({ enabled: true, recipients: ["sales@hb.in"], smtp: { ...zoho, pass: "my pass word" } });
    expect(mockVerifySmtp.mock.calls[1][0].pass).toBe("my pass word");
  });

  it("does not save an account it cannot log in to", async () => {
    mockVerifySmtp.mockResolvedValue({ ok: false, error: "Login failed: check the email and password" });
    const res = await post({ enabled: true, recipients: ["sales@hb.in"], smtp: zoho });
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/Login failed/);
    expect(mockSocialUpdateOne).not.toHaveBeenCalled();
  });

  it("keeps the saved password when the field is left blank for the same account", async () => {
    const { encryptPassword } = await import("@/lib/auth/crypto");
    mockSocialFindOne.mockReturnValue(
      stored({
        enabled: true,
        recipients: ["sales@hb.in"],
        smtp: { host: "smtp.zoho.in", port: 465, secure: true, user: "alerts@hb.in", passEncrypted: encryptPassword("old-pass") },
      }),
    );
    await post({ enabled: true, recipients: ["sales@hb.in"], smtp: { ...zoho, pass: "" } });
    expect(mockVerifySmtp.mock.calls[0][0].pass).toBe("old-pass");

    // A different username needs its own password.
    const res = await post({ enabled: true, recipients: ["sales@hb.in"], smtp: { ...zoho, user: "other@hb.in", pass: "" } });
    expect(res.status).toBe(400);
  });

  it("will not switch alerts on without an account or recipients", async () => {
    expect((await post({ enabled: true, recipients: ["sales@hb.in"] })).status).toBe(400);
    expect((await post({ enabled: true, recipients: [], smtp: zoho })).status).toBe(400);
    expect((await post({ enabled: true, recipients: ["bad"], smtp: zoho })).status).toBe(400);
    expect((await post({ enabled: true, recipients: ["a@b.in"], smtp: { ...zoho, host: "not a host" } })).status).toBe(400);
    expect(mockSocialUpdateOne).not.toHaveBeenCalled();
  });

  it("sends a test from the account in the form without saving anything", async () => {
    mockSendLeadAlertTest.mockResolvedValue({ ok: true });
    const res = await post({ action: "test", recipients: ["sales@hb.in"], smtp: zoho });
    expect(res.status).toBe(200);
    expect(mockSendLeadAlertTest.mock.calls[0][0]).toMatchObject({ host: "smtp.zoho.in", pass: "app-pass" });
    expect(mockSendLeadAlertTest.mock.calls[0][1]).toEqual(["sales@hb.in"]);
    expect(mockSocialUpdateOne).not.toHaveBeenCalled();
  });

  it("removes the account and switches alerts off", async () => {
    const res = await post({ action: "disconnect_account" });
    expect(res.status).toBe(200);
    const update = mockSocialUpdateOne.mock.calls[0][1];
    expect(update.$unset).toHaveProperty("leadNotifications.smtp");
    expect(update.$set).toEqual({ "leadNotifications.enabled": false });
  });

  it("is limited to Admins", async () => {
    mockGetAuthenticatedContext.mockResolvedValue({ ...adminCtx, role: { ...adminCtx.role, slug: "agent" } });
    expect((await post({ enabled: false, recipients: [] })).status).toBe(403);
  });
});
