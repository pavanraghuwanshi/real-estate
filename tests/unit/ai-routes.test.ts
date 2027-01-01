import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const h = vi.hoisted(() => ({
  auth: null as any,
  permitted: true,
  saved: null as any,
  generate: vi.fn(),
  save: vi.fn(),
  audit: vi.fn(),
}));
vi.mock("@/lib/auth/session", () => ({ getAuthenticatedContext: async () => h.auth }));
vi.mock("@/policies/permissionPolicy", () => ({
  hasPermission: () => h.permitted,
  isAgencyAdminRole: (r: string) => r === "admin" || r === "sub_admin",
}));
vi.mock("@/lib/mongodb/db", () => ({ connectToDatabase: async () => {} }));
vi.mock("@/models/User", () => ({ User: {} }));
vi.mock("@/models/Role", () => ({ Role: {} }));
vi.mock("@/services/auditService", () => ({ recordAuditEvent: h.audit }));
vi.mock("@/services/aiSettingsService", () => ({
  getAiConnection: async (id: string, provider?: string) =>
    h.saved?.adminId === id && (!provider || h.saved.provider === provider) ? h.saved : null,
  activateAiConnection: async (_id: string, provider: string) => h.saved?.provider === provider,
  getAiConnectionsInfo: async (id: string) => ({
    connection: h.saved?.adminId === id ? { provider: h.saved.provider, model: h.saved.model, keyLast4: "1234" } : null,
    others: [],
  }),
  saveAiConnection: h.save,
  deleteAiConnection: vi.fn(),
  markAiConnectionUsed: async () => {},
}));
vi.mock("@/services/aiClient", async (original) => ({ ...(await original<object>()), generateAiText: h.generate }));

import { AiError } from "@/services/aiClient";
import * as settings from "@/app/api/ai-settings/route";
import * as extract from "@/app/api/projects/ai-extract/route";

const user = (slug: string, id = "a1", parentAdminId?: string) => ({ user: { _id: id, name: "N", email: "e@x.in", parentAdminId }, role: { slug } });
const post = (body: unknown) =>
  settings.POST(new NextRequest("http://localhost/api/ai-settings", { method: "POST", body: JSON.stringify(body) }));
const upload = (parts: { pdf?: string; pages?: number; data?: object }) => {
  const form = new FormData();
  if (parts.pdf) form.append("pdf", new File([parts.pdf], "b.pdf", { type: "application/pdf" }));
  for (let i = 0; i < (parts.pages ?? 0); i++) form.append("page", new File(["x"], "p.jpg", { type: "image/jpeg" }));
  form.append("data", JSON.stringify({ projectTypes: ["Residential"], amenities: [], furnishing: [], ...parts.data }));
  return extract.POST(new NextRequest("http://localhost/api/projects/ai-extract", { method: "POST", body: form }));
};

beforeEach(() => {
  h.auth = user("admin");
  h.permitted = true;
  h.saved = { adminId: "a1", provider: "claude", model: "claude-opus-5-6", apiKey: "saved-key" };
  h.generate.mockReset().mockResolvedValue('{"name":"Green Heights"}');
  h.save.mockReset();
  h.audit.mockReset();
});

describe("/api/ai-settings", () => {
  it("is for administrators only", async () => {
    h.auth = null;
    expect((await post({})).status).toBe(401);
    h.auth = user("agent", "s1", "a1");
    expect((await post({})).status).toBe(403);
  });

  it("tests the connection before saving and never returns or logs the key", async () => {
    const res = await post({ action: "save", provider: "openai", apiKey: " new-key ", model: "gpt-x" });
    expect(res.status).toBe(200);
    expect(h.generate).toHaveBeenCalledOnce();
    expect(h.save).toHaveBeenCalledWith("a1", expect.objectContaining({ apiKey: "new-key", model: "gpt-x" }));
    expect(JSON.stringify([await res.json(), h.audit.mock.calls])).not.toContain("new-key");
  });

  it("saves nothing when the test fails", async () => {
    h.generate.mockRejectedValue(new AiError("no credit", 402));
    expect((await post({ action: "save", provider: "openai", apiKey: "k", model: "m" })).status).toBe(402);
    expect(h.save).not.toHaveBeenCalled();
  });

  it("does not send a saved key to another platform or address", async () => {
    expect((await post({ action: "save", provider: "openai", apiKey: "", model: "m" })).status).toBe(400);
    h.saved = { adminId: "a1", provider: "custom", baseUrl: "https://one.example.com/v1", model: "m", apiKey: "saved-key" };
    expect((await post({ action: "save", provider: "custom", baseUrl: "https://two.example.com/v1", apiKey: "", model: "m" })).status).toBe(400);
    expect(h.generate).not.toHaveBeenCalled();
  });

  it("switches only to a platform that is saved", async () => {
    expect((await post({ action: "use", provider: "claude" })).status).toBe(200);
    expect((await post({ action: "use", provider: "gemini" })).status).toBe(404);
  });

  it("edits a saved platform without pasting the key again", async () => {
    expect((await post({ action: "save", provider: "claude", apiKey: "", model: "claude-sonnet-5-6" })).status).toBe(200);
    expect(h.save).toHaveBeenCalledWith("a1", expect.objectContaining({ apiKey: "saved-key", model: "claude-sonnet-5-6" }));
  });

  it("ignores an agency id sent by an admin", async () => {
    await post({ action: "save", provider: "openai", apiKey: "k", model: "m", adminId: "other" });
    expect(h.save.mock.calls[0][0]).toBe("a1");
  });
});

describe("/api/projects/ai-extract", () => {
  it("lets staff use the agency's connection and returns a draft", async () => {
    h.auth = user("agent", "s1", "a1");
    const res = await upload({ pdf: "%PDF-1.7 x", data: { pageCount: 3 } });
    expect(res.status).toBe(200);
    expect((await res.json()).data.form.name).toBe("Green Heights");
    expect(h.generate.mock.calls[0][1].pdf.base64).toBeTruthy();
  });

  it("passes the auto content fill choice to the AI, off by default", async () => {
    await upload({ pdf: "%PDF-1.7" });
    await upload({ pdf: "%PDF-1.7", data: { autoFill: true } });
    expect(h.generate.mock.calls[0][1].prompt).not.toContain("auto content fill");
    expect(h.generate.mock.calls[1][1].prompt).toContain("auto content fill");
  });

  it("refuses without permission, connection or a real PDF", async () => {
    expect((await upload({ pdf: "not a pdf" })).status).toBe(400);
    expect((await upload({})).status).toBe(400);
    h.saved = null;
    expect((await upload({ pdf: "%PDF-1.7" })).status).toBe(409);
    h.permitted = false;
    expect((await upload({ pdf: "%PDF-1.7" })).status).toBe(403);
    expect(h.generate).not.toHaveBeenCalled();
  });

  it("falls back to text when a model cannot see pictures, and says so", async () => {
    h.saved = { ...h.saved, provider: "deepseek" };
    h.generate.mockRejectedValueOnce(new AiError("no images", 502, 400));
    const res = await upload({ pdf: "%PDF-1.7", pages: 2, data: { pageCount: 9, text: "word ".repeat(100) } });
    const { data } = await res.json();
    expect(h.generate).toHaveBeenCalledTimes(2);
    expect(h.generate.mock.calls[1][1].images).toEqual([]);
    expect(data.checks.join(" ")).toMatch(/first 2 of 9 pages.*cannot see pictures/);
  });

  it("reports an unreadable answer", async () => {
    h.generate.mockResolvedValue("I cannot do that");
    expect((await upload({ pdf: "%PDF-1.7" })).status).toBe(502);
  });
});
