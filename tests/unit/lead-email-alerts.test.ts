import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import mongoose from "mongoose";

const { mockFindOne, mockUpdateOne, mockSendMail, mockCreateTransport } = vi.hoisted(() => {
  const mockSendMail = vi.fn();
  return {
    mockFindOne: vi.fn(),
    mockUpdateOne: vi.fn().mockResolvedValue({}),
    mockSendMail,
    mockCreateTransport: vi.fn(() => ({ sendMail: mockSendMail, close: vi.fn() })),
  };
});

vi.mock("nodemailer", () => ({ default: { createTransport: mockCreateTransport } }));
vi.mock("@/models/AdminSocialSettings", () => ({
  AdminSocialSettings: { findOne: mockFindOne, updateOne: mockUpdateOne },
}));
// Outside a request, after() throws; the service then runs the task immediately.
vi.mock("next/server", () => ({
  after: () => {
    throw new Error("outside request scope");
  },
}));

import {
  buildNewLeadEmail,
  sendNewLeadEmail,
  notifyLeadsImported,
} from "@/services/leadNotificationService";
import { escapeHtml, isValidEmail, isValidHost } from "@/services/emailService";
import { encryptPassword } from "@/lib/auth/crypto";

const adminId = new mongoose.Types.ObjectId();
const settings = (leadNotifications: unknown) => ({
  select: (projection: string) => {
    // MongoDB rejects selecting a field together with one of its own sub-fields
    // ("Path collision"), so only the hidden password may be named.
    expect(projection).toBe("+leadNotifications.smtp.passEncrypted");
    return { lean: vi.fn().mockResolvedValue({ leadNotifications }) };
  },
});
const lead = {
  _id: new mongoose.Types.ObjectId(),
  adminId,
  leadTitle: "WhatsApp: Piyush · 2bhk",
  clientName: "Piyush",
  clientPhone: "+919588425547",
  clientEmail: "piyush@example.com",
  source: "WhatsApp",
  preferredProperty: "2bhk",
  rawSubmissionData: {
    whatsappUserId: "IN.123",
    "Looking to": "Rent",
    Budget: "₹ 10,000 / mo",
    nested: { a: 1 },
  },
};

process.env.AUTH_SECRET ||= "test-secret-test-secret-test-secret-123";
// Each Admin's own sending account, as stored (password encrypted).
const account = () => ({
  host: "smtp.zoho.in",
  port: 465,
  secure: true,
  user: "alerts@hbproperty.in",
  passEncrypted: encryptPassword("app-pass-1"),
  fromName: "HB Property",
});

beforeEach(() => {
  vi.clearAllMocks();
  process.env.APP_URL = "https://crm.example.com";
  mockSendMail.mockResolvedValue({ messageId: "m1" });
});
afterEach(() => {
  delete process.env.APP_URL;
});

describe("buildNewLeadEmail", () => {
  it("includes the client's details, readable answers and a link to the CRM", () => {
    const email = buildNewLeadEmail(lead);
    expect(email.subject).toBe("New lead: Piyush (WhatsApp)");
    expect(email.text).toContain("Phone: +919588425547");
    expect(email.text).toContain("Interested in: 2bhk");
    expect(email.text).toContain("Looking to: Rent");
    expect(email.text).toContain("https://crm.example.com/leads");
    // Internal IDs and nested objects are left out.
    expect(email.text).not.toContain("IN.123");
    expect(email.text).not.toContain("nested");
    expect(email.html).toContain('href="tel:+919588425547"');
    expect(email.replyTo).toBe("piyush@example.com");
  });

  it("escapes anything a client typed", () => {
    const email = buildNewLeadEmail({ ...lead, clientName: '<img src=x onerror="alert(1)">' });
    expect(email.html).not.toContain("<img src=x");
    expect(email.html).toContain("&lt;img src=x onerror=&quot;alert(1)&quot;&gt;");
  });
});

describe("sendNewLeadEmail", () => {
  it("emails every recipient from the Admin's own account, and records the success", async () => {
    mockFindOne.mockReturnValue(
      settings({ enabled: true, recipients: ["a@x.com", "b@x.com"], smtp: account() }),
    );

    expect(await sendNewLeadEmail(lead)).toBe("sent");

    expect(mockFindOne).toHaveBeenCalledWith({ adminId: String(adminId) });
    // Logs in with that Admin's account (password decrypted only here).
    expect((mockCreateTransport.mock.calls as any[])[0][0]).toMatchObject({
      host: "smtp.zoho.in",
      port: 465,
      secure: true,
      auth: { user: "alerts@hbproperty.in", pass: "app-pass-1" },
    });
    const mail = mockSendMail.mock.calls[0][0];
    expect(mail).toMatchObject({ from: '"HB Property" <alerts@hbproperty.in>', to: ["a@x.com", "b@x.com"] });
    expect(mail.subject).toBe("New lead: Piyush (WhatsApp)");
    expect(mockUpdateOne.mock.calls[0][1].$unset).toEqual({ "leadNotifications.lastError": "" });
  });

  it("sends nothing when alerts are off or have no recipients", async () => {
    mockFindOne.mockReturnValue(settings({ enabled: false, recipients: ["a@x.com"], smtp: account() }));
    expect(await sendNewLeadEmail(lead)).toBe("disabled");
    mockFindOne.mockReturnValue(settings({ enabled: true, recipients: [], smtp: account() }));
    expect(await sendNewLeadEmail(lead)).toBe("no_recipients");
    expect(mockSendMail).not.toHaveBeenCalled();
  });

  it("records a clear error when the Admin hasn't connected a sending account", async () => {
    mockFindOne.mockReturnValue(settings({ enabled: true, recipients: ["a@x.com"] }));
    expect(await sendNewLeadEmail(lead)).toBe("not_configured");
    expect(mockUpdateOne.mock.calls[0][1].$set["leadNotifications.lastError"].message).toMatch(
      /No sending email account/,
    );
    expect(mockSendMail).not.toHaveBeenCalled();
  });

  it("never throws: an SMTP failure is recorded for the settings page", async () => {
    mockFindOne.mockReturnValue(settings({ enabled: true, recipients: ["a@x.com"], smtp: account() }));
    mockSendMail.mockRejectedValue(
      Object.assign(new Error("x"), { code: "EAUTH", response: "535 Authentication failed" }),
    );
    expect(await sendNewLeadEmail(lead)).toBe("failed");
    const message = mockUpdateOne.mock.calls[0][1].$set["leadNotifications.lastError"].message;
    expect(message).toMatch(/^Login failed/);
    expect(message).toContain("535 Authentication failed");
    expect(message).not.toContain("app-pass-1");
  });
});

describe("notifyLeadsImported", () => {
  it("sends one summary email for a bulk import", async () => {
    mockFindOne.mockReturnValue(settings({ enabled: true, recipients: ["a@x.com"], smtp: account() }));
    const leads = Array.from({ length: 30 }, (_, i) => ({ adminId, clientName: `Client ${i}`, clientPhone: `9${i}` }));

    notifyLeadsImported(adminId, leads, "march.xlsx");
    await vi.waitFor(() => expect(mockSendMail).toHaveBeenCalledTimes(1));

    const mail = mockSendMail.mock.calls[0][0];
    expect(mail.subject).toBe("30 new leads imported");
    expect(mail.text).toContain("From march.xlsx");
    expect(mail.text).toContain("…and 5 more");
  });
});

describe("helpers", () => {
  it("validates addresses and escapes HTML", () => {
    expect(isValidEmail("sales@hbproperty.in")).toBe(true);
    expect(isValidEmail("not an email")).toBe(false);
    expect(isValidEmail("a@b")).toBe(false);
    expect(isValidHost("smtp.gmail.com")).toBe(true);
    expect(isValidHost("smtp gmail")).toBe(false);
    expect(isValidHost("localhost")).toBe(false);
    expect(escapeHtml(`<b>"x" & 'y'</b>`)).toBe("&lt;b&gt;&quot;x&quot; &amp; &#39;y&#39;&lt;/b&gt;");
  });
});
