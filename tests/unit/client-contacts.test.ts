import { describe, it, expect, vi, beforeEach } from "vitest";
import mongoose from "mongoose";

const { mockAggregate, mockDistinct, mockGetAuthenticatedContext } = vi.hoisted(
  () => ({
    mockAggregate: vi.fn(),
    mockDistinct: vi.fn(),
    mockGetAuthenticatedContext: vi.fn(),
  }),
);

vi.mock("@/lib/auth/session", () => ({
  getAuthenticatedContext: mockGetAuthenticatedContext,
}));
vi.mock("@/lib/mongodb/db", () => ({ connectToDatabase: vi.fn() }));
vi.mock("@/models/Lead", () => ({ Lead: { aggregate: mockAggregate } }));
vi.mock("@/models/WhatsAppMessage", () => ({
  WhatsAppMessage: { distinct: mockDistinct },
}));

import { GET } from "@/app/api/leads/clients/route";
import { listClientContacts } from "@/services/clientContactsService";

const adminId = new mongoose.Types.ObjectId().toString();
const role = (slug: string) => ({
  slug,
  permissions: [{ module: "leads", actions: ["view"] }],
});
const req = (qs = "") =>
  new Request(`http://localhost/api/leads/clients${qs}`) as any;

beforeEach(() => {
  vi.clearAllMocks();
  mockDistinct.mockResolvedValue([]);
  mockAggregate.mockResolvedValue([
    {
      items: [
        {
          key: "9588425547",
          name: "Piyush Harde",
          phone: "+919588425547",
          emails: ["p@x.com"],
          sources: ["WhatsApp", "Website"],
          enquiries: 2,
          firstEnquiryAt: new Date("2026-12-20"),
          lastEnquiryAt: new Date("2026-12-24"),
          latestLeadId: new mongoose.Types.ObjectId(),
        },
      ],
      total: [{ n: 1 }],
    },
  ]);
});

describe("listClientContacts", () => {
  it("groups this agency's live leads into one row per client", async () => {
    const page = await listClientContacts(adminId, { page: 2, limit: 10 });

    const pipeline = mockAggregate.mock.calls[0][0];
    expect(String(pipeline[0].$match.adminId)).toBe(adminId);
    expect(pipeline[0].$match.isDeleted).toEqual({ $ne: true });
    expect(pipeline.find((s: any) => s.$group).$group._id).toBe("$_key");
    expect(pipeline.at(-1).$facet.items).toEqual([
      { $skip: 10 },
      { $limit: 10 },
    ]);
    expect(page).toMatchObject({ total: 1, page: 2, limit: 10 });
    expect(page.items[0]).toMatchObject({
      name: "Piyush Harde",
      phone: "+919588425547",
      emails: ["p@x.com"],
      enquiries: 2,
      sources: ["Website", "WhatsApp"],
    });
  });

  it("searches name, email and phone digits, treating input as text", async () => {
    await listClientContacts(adminId, { search: "+91 9588 (a.*" });
    const match = mockAggregate.mock.calls[0][0].find((s: any) => s.$match?.$or)
      .$match.$or;
    expect(match[0].name.source).toBe("\\+91 9588 \\(a\\.\\*");
    expect(match[2].key.source).toBe("919588");
  });

  it("offers WhatsApp only for numbers the client has messaged us from", async () => {
    const row = (key: string, sources: string[]) => ({
      key,
      name: key,
      phone: key,
      emails: [],
      sources,
      enquiries: 1,
      firstEnquiryAt: new Date(),
      lastEnquiryAt: new Date(),
      latestLeadId: new mongoose.Types.ObjectId(),
    });
    mockAggregate.mockResolvedValue([
      {
        items: [
          row("9588425547", ["WhatsApp"]),
          row("6543217890", ["Website"]),
          row("9921693947", ["Website"]),
        ],
        total: [{ n: 3 }],
      },
    ]);
    mockDistinct.mockResolvedValue(["919921693947"]);

    const { items } = await listClientContacts(adminId);
    expect(items.map((c) => c.whatsapp)).toEqual([true, false, true]);
    expect(mockDistinct.mock.calls[0][1]).toMatchObject({
      direction: "inbound",
    });
  });

  it("caps the page size", async () => {
    await listClientContacts(adminId, { limit: 5000 });
    expect(mockAggregate.mock.calls[0][0].at(-1).$facet.items[1]).toEqual({
      $limit: 100,
    });
  });
});

describe("GET /api/leads/clients", () => {
  it("is only for the agency Admin", async () => {
    mockGetAuthenticatedContext.mockResolvedValue(null);
    expect((await GET(req())).status).toBe(401);

    mockGetAuthenticatedContext.mockResolvedValue({
      user: { _id: adminId },
      role: role("sales_executive"),
    });
    expect((await GET(req())).status).toBe(403);
    expect(mockAggregate).not.toHaveBeenCalled();
  });

  it("lists the Admin's own clients; a Sub Admin sees their agency's", async () => {
    mockGetAuthenticatedContext.mockResolvedValue({
      user: { _id: adminId },
      role: role("admin"),
    });
    const res = await GET(req("?search=piyush&page=1"));
    expect(res.status).toBe(200);
    expect((await res.json()).data.items[0].name).toBe("Piyush Harde");
    expect(String(mockAggregate.mock.calls[0][0][0].$match.adminId)).toBe(
      adminId,
    );

    const subAdmin = new mongoose.Types.ObjectId().toString();
    mockGetAuthenticatedContext.mockResolvedValue({
      user: { _id: subAdmin, parentAdminId: adminId },
      role: role("sub_admin"),
    });
    await GET(req());
    expect(String(mockAggregate.mock.calls[1][0][0].$match.adminId)).toBe(
      adminId,
    );
  });
});

describe("client contacts export", () => {
  it("writes one row per client with name, phone, all emails and WhatsApp status", async () => {
    const { buildClientContactsCsvBytes } = await import("@/lib/export/clientContactsExport");
    const csv = new TextDecoder().decode(
      buildClientContactsCsvBytes([
        {
          key: "9588425547",
          name: "Piyush Harde",
          phone: "+919588425547",
          emails: ["a@x.com", "b@x.com"],
          sources: ["Website", "WhatsApp"],
          whatsapp: true,
          enquiries: 2,
          firstEnquiryAt: "2026-12-20T00:00:00.000Z",
          lastEnquiryAt: "2026-12-24T00:00:00.000Z",
          latestLeadId: "x",
        },
      ]),
    );
    expect(csv).toContain("Client Name");
    expect(csv).toContain("Piyush Harde");
    expect(csv).toContain("+919588425547");
    expect(csv).toContain("a@x.com, b@x.com");
    expect(csv).toContain("Yes");
  });
});
