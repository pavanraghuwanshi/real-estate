import { describe, it, expect, vi, beforeEach } from "vitest";
import mongoose from "mongoose";

const { mockGetAuthenticatedContext, mockFind, chain } = vi.hoisted(() => {
  const chain: any = {};
  chain.sort = vi.fn(() => chain);
  chain.limit = vi.fn(() => chain);
  chain.select = vi.fn(() => chain);
  chain.lean = vi.fn();
  return { mockGetAuthenticatedContext: vi.fn(), mockFind: vi.fn(() => chain), chain };
});

vi.mock("@/lib/auth/session", () => ({ getAuthenticatedContext: mockGetAuthenticatedContext }));
vi.mock("@/lib/mongodb/db", () => ({ connectToDatabase: vi.fn() }));
vi.mock("@/models/WhatsAppMessage", () => ({ WhatsAppMessage: { find: mockFind } }));
vi.mock("@/models/AdminSocialSettings", () => ({ AdminSocialSettings: {} }));
vi.mock("@/models/Lead", () => ({ Lead: {} }));
vi.mock("@/models/GoogleCalendarConfig.model", () => ({ default: {} }));
vi.mock("@/models/MetaConnection.model", () => ({ default: {} }));
vi.mock("@/models/GoogleAdsConfig.model", () => ({ default: {} }));
vi.mock("@/models/CustomForm", () => ({ FormAdminAssignment: {} }));
vi.mock("@/models/WebsiteSetting", () => ({ WebsiteSetting: {} }));

import { listWhatsAppInboundMessages } from "@/services/socialSettingsService";
import { GET } from "@/app/api/whatsapp/messages/route";

const adminId = new mongoose.Types.ObjectId();

function rows(n: number, startMs = Date.UTC(2026, 11, 24, 12)) {
  return Array.from({ length: n }, (_, i) => ({
    _id: new mongoose.Types.ObjectId(),
    waMessageId: `wamid.${i}`,
    contactName: "Piyush",
    waId: "919588425547",
    type: "text",
    text: `message ${i}`,
    eventAt: new Date(startMs - i * 60_000),
    leadId: i % 2 ? null : new mongoose.Types.ObjectId(),
  }));
}

beforeEach(() => vi.clearAllMocks());

describe("listWhatsAppInboundMessages", () => {
  it("returns the newest page and a cursor when more remain", async () => {
    const data = rows(21);
    chain.lean.mockResolvedValue(data);

    const page = await listWhatsAppInboundMessages(adminId);

    const [filter] = mockFind.mock.calls[0] as any[];
    expect(filter).toEqual({ adminId, direction: "inbound" });
    expect(chain.sort).toHaveBeenCalledWith({ eventAt: -1, _id: -1 });
    expect(chain.limit).toHaveBeenCalledWith(21); // page size + 1 to detect more
    expect(page.items).toHaveLength(20);
    expect(page.items[0]).toMatchObject({ id: "wamid.0", phone: "+919588425547", hasLead: true });
    expect(page.nextCursor).toBe(`${data[19].eventAt.getTime()}_${data[19]._id}`);
  });

  it("continues after the cursor, including messages with the same timestamp", async () => {
    const at = Date.UTC(2026, 11, 24, 10);
    const id = new mongoose.Types.ObjectId();
    chain.lean.mockResolvedValue(rows(3));

    const page = await listWhatsAppInboundMessages(adminId, { cursor: `${at}_${id}` });

    const [filter] = mockFind.mock.calls[0] as any[];
    expect(filter.$or).toEqual([
      { eventAt: { $lt: new Date(at) } },
      { eventAt: new Date(at), _id: { $lt: id } },
    ]);
    expect(page.items).toHaveLength(3);
    expect(page.nextCursor).toBeNull();
  });

  it("ignores a malformed cursor and caps the page size", async () => {
    chain.lean.mockResolvedValue([]);
    await listWhatsAppInboundMessages(adminId, { cursor: "{$gt:1}", limit: 5000 });
    expect((mockFind.mock.calls[0] as any[])[0].$or).toBeUndefined();
    expect(chain.limit).toHaveBeenCalledWith(101);
  });
});

describe("GET /api/whatsapp/messages", () => {
  const req = (qs = "") => new Request(`http://localhost/api/whatsapp/messages${qs}`) as any;
  const adminRole = { slug: "admin", permissions: [{ module: "integrations", actions: ["view"] }] };

  it("requires a signed-in Admin", async () => {
    mockGetAuthenticatedContext.mockResolvedValue(null);
    expect((await GET(req())).status).toBe(401);

    mockGetAuthenticatedContext.mockResolvedValue({ user: { _id: adminId }, role: { slug: "agent" } });
    expect((await GET(req())).status).toBe(403);
    expect(mockFind).not.toHaveBeenCalled();
  });

  it("returns the Admin's own messages, one page at a time", async () => {
    mockGetAuthenticatedContext.mockResolvedValue({ user: { _id: adminId }, role: adminRole });
    chain.lean.mockResolvedValue(rows(2));
    const cursor = `${Date.UTC(2026, 11, 24)}_${new mongoose.Types.ObjectId()}`;

    const res = await GET(req(`?cursor=${encodeURIComponent(cursor)}`));
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.data.items).toHaveLength(2);
    expect(json.data.nextCursor).toBeNull();
    const [filter] = mockFind.mock.calls[0] as any[];
    expect(String(filter.adminId)).toBe(String(adminId));
    expect(filter.$or).toBeDefined();
  });
});
