import { describe, it, expect, vi, beforeEach } from "vitest";
import mongoose from "mongoose";

const { mockLeadFindOne, mockLeadCreate, mockInquiryCreate, mockPropertyFindById, mockNotify } = vi.hoisted(
  () => ({
    mockLeadFindOne: vi.fn(),
    mockLeadCreate: vi.fn(),
    mockInquiryCreate: vi.fn(),
    mockPropertyFindById: vi.fn(),
    mockNotify: vi.fn(),
  }),
);

vi.mock("@/lib/mongodb/db", () => ({ connectToDatabase: vi.fn() }));
vi.mock("@/models/Lead", () => ({ Lead: { findOne: mockLeadFindOne, create: mockLeadCreate } }));
vi.mock("@/models/PublicInquiry", () => ({
  PublicInquiry: { create: mockInquiryCreate },
  REQUIREMENT_FOLLOW_UP_STATUSES: [],
}));
vi.mock("@/models/Property", () => ({ Property: { findById: mockPropertyFindById } }));
vi.mock("@/models/Project", () => ({ Project: { findById: vi.fn() } }));
vi.mock("@/services/leadNotificationService", () => ({ notifyNewLead: mockNotify }));

import { ingestWebsiteInquiry } from "@/services/leadIngestionService";

const adminId = new mongoose.Types.ObjectId().toString();
const propertyId = new mongoose.Types.ObjectId().toString();
const HOUR = 60 * 60 * 1000;

function existingLead(ageMs: number, preferredProperty?: string) {
  return {
    _id: new mongoose.Types.ObjectId(),
    createdAt: new Date(Date.now() - ageMs),
    preferredProperty,
    activityTimeline: [] as any[],
    save: vi.fn().mockResolvedValue(undefined),
  };
}
const latestLeadIs = (lead: unknown) => mockLeadFindOne.mockReturnValue({ sort: () => Promise.resolve(lead) });

beforeEach(() => {
  vi.clearAllMocks();
  mockInquiryCreate.mockImplementation(async (data: any) => ({
    ...data,
    _id: new mongoose.Types.ObjectId(),
    save: vi.fn(),
  }));
  mockLeadCreate.mockImplementation(async (data: any) => ({ ...data, _id: new mongoose.Types.ObjectId() }));
  mockPropertyFindById.mockReturnValue({
    select: () => Promise.resolve({ title: "King house", propertyId: "PROP-2026-0008", adminId }),
  });
});

const enquiry = (extra: Record<string, unknown> = {}) =>
  ingestWebsiteInquiry({ adminId, name: "Piyush", phone: "+91 95884 25547", ...extra } as any);

describe("website enquiries: one lead per enquiry", () => {
  it("creates a separate lead for a known client's new enquiry", async () => {
    const earlier = existingLead(3 * 24 * HOUR, "Property: 2bhk (PROP-2026-0009)");
    latestLeadIs(earlier);

    const result = await enquiry({ propertyId });

    expect(result.isNewLead).toBe(true);
    expect(earlier.save).not.toHaveBeenCalled();
    const created = mockLeadCreate.mock.calls[0][0];
    expect(created.preferredProperty).toBe("Property: King house (PROP-2026-0008)");
    expect(created.activityTimeline[0]).toMatchObject({
      action: "returning_client",
      metadata: { previousLeadId: earlier._id },
    });
    expect(mockNotify).toHaveBeenCalledTimes(1);
  });

  it("adds a repeat of the same enquiry within a day to the existing lead", async () => {
    const earlier = existingLead(2 * HOUR, "Property: King house (PROP-2026-0008)");
    latestLeadIs(earlier);

    const result = await enquiry({ propertyId });

    expect(result.isNewLead).toBe(false);
    expect(mockLeadCreate).not.toHaveBeenCalled();
    expect(earlier.save).toHaveBeenCalled();
    expect(earlier.activityTimeline[0].action).toBe("Website Enquiry Received");
    expect(mockNotify).not.toHaveBeenCalled();
  });

  it("creates a new lead for the same listing after a day", async () => {
    latestLeadIs(existingLead(30 * HOUR, "Property: King house (PROP-2026-0008)"));
    expect((await enquiry({ propertyId })).isNewLead).toBe(true);
  });

  it("looks up only live leads for this Admin, newest first", async () => {
    latestLeadIs(null);
    await enquiry({ email: "P@Example.com" });
    const filter = mockLeadFindOne.mock.calls[0][0];
    expect(String(filter.adminId)).toBe(adminId);
    expect(filter.isDeleted).toEqual({ $ne: true });
    expect(filter.$or).toEqual([
      { clientPhone: { $regex: /9588425547$/ } },
      { clientEmail: "p@example.com" },
    ]);
    expect(mockLeadCreate.mock.calls[0][0].activityTimeline[0].action).toBe("Lead Created via Website");
  });
});
