import { connectToDatabase } from "@/lib/mongodb/db";
import {
  PublicInquiry,
  IPublicInquiryDocument,
  IPublicInquiryRequirement,
  PublicInquiryType,
  REQUIREMENT_FOLLOW_UP_STATUSES,
  RequirementFollowUpStatus,
} from "@/models/PublicInquiry";
import { Lead } from "@/models/Lead";
import { Property } from "@/models/Property";
import { Project } from "@/models/Project";
import { User } from "@/models/User";
import {
  cleanInterest,
  cleanTracking,
  inquiryTypeLabel,
  interestLines,
  isValidPhone,
  trackingLines,
  type EnquiryInterest,
  type EnquiryTracking,
} from "@/lib/projectEnquiry";
import { Types } from "mongoose";
import { notifyNewLead } from "@/services/leadNotificationService";

/** The same enquiry again within this window is a repeat, not a new lead. */
const REPEAT_ENQUIRY_WINDOW_MS = 24 * 60 * 60 * 1000;

export interface InboundInquiryPayload {
  adminId?: string;
  inquiryType?: PublicInquiryType;
  propertyId?: string;
  projectId?: string;
  name: string;
  phone: string;
  email?: string;
  whatsApp?: string;
  preferredDateTime?: string | Date;
  message?: string;
  /** "Post Your Requirement" form details (saved as inquiryType "Requirement"). */
  requirement?: IPublicInquiryRequirement;
  /** Project form answers (configuration, budget, purpose, contact time). */
  interest?: EnquiryInterest;
  /** Page address and source / campaign of the visit. */
  tracking?: EnquiryTracking;
  /** Visitor ticked "you may contact me". */
  consent?: boolean;
}

const REQUIREMENT_LIMITS: Record<keyof IPublicInquiryRequirement, number> = {
  lookingTo: 20,
  propertyType: 60,
  location: 160,
  budget: 80,
};

/** Keeps only short text values of a submitted requirement; null when nothing is filled. */
export function cleanRequirement(raw: unknown): IPublicInquiryRequirement | null {
  if (!raw || typeof raw !== "object") return null;
  const out: IPublicInquiryRequirement = {};
  for (const key of Object.keys(REQUIREMENT_LIMITS) as Array<keyof IPublicInquiryRequirement>) {
    const v = (raw as Record<string, unknown>)[key];
    if (typeof v === "string" && v.trim()) out[key] = v.trim().slice(0, REQUIREMENT_LIMITS[key]);
  }
  return Object.keys(out).length ? out : null;
}

/** Requirement as readable lines, for the CRM lead notes / timeline. */
function requirementLines(r: IPublicInquiryRequirement): string[] {
  return [
    r.lookingTo ? `Looking to: ${r.lookingTo}` : "",
    r.propertyType ? `Property type: ${r.propertyType}` : "",
    r.location ? `Location: ${r.location}` : "",
    r.budget ? `Budget: ${r.budget}` : "",
  ].filter(Boolean);
}

export interface IngestionResult {
  inquiryId: string;
  status: "Converted_To_Lead" | "Appended_To_Existing_Lead";
  leadId: string;
  leadTitle: string;
  isNewLead: boolean;
  message: string;
}

/**
 * Lead Ingestion & Deduplication Service
 *
 * BUSINESS RULES:
 * 1. Checks if a Lead already exists under the target `adminId` with the same `phone` (or optional `email`).
 * 2. If MATCH FOUND:
 *    - Does NOT create a duplicate Lead.
 *    - Appends a new activity event to the existing Lead's timeline detailing the new inquiry.
 *    - Updates the inquiry status to 'Appended_To_Existing_Lead' and links the `crmLeadId`.
 * 3. If NO MATCH:
 *    - Ingests a new Lead with source='Website', status='Pending' (or 'New').
 *    - Links the Property/Project context.
 *    - Updates the inquiry status to 'Converted_To_Lead' and links the `crmLeadId`.
 */
export async function ingestWebsiteInquiry(payload: InboundInquiryPayload): Promise<IngestionResult> {
  await connectToDatabase();

  const phone = payload.phone?.trim();
  const name = payload.name?.trim();

  if (!phone || !name) {
    throw new Error("Name and Phone number are required fields for enquiry submission.");
  }
  // also protects the phone-based lead matching below from empty / junk numbers
  if (!isValidPhone(phone)) {
    throw new Error("Please enter a valid phone number.");
  }

  // 1. Resolve Target adminId
  let targetAdminId: Types.ObjectId | null = null;

  if (payload.adminId && Types.ObjectId.isValid(payload.adminId)) {
    targetAdminId = new Types.ObjectId(payload.adminId);
  } else if (payload.propertyId && Types.ObjectId.isValid(payload.propertyId)) {
    const property = await Property.findById(payload.propertyId).select("adminId title");
    if (property) {
      targetAdminId = property.adminId;
    }
  } else if (payload.projectId && Types.ObjectId.isValid(payload.projectId)) {
    const project = await Project.findById(payload.projectId).select("adminId name");
    if (project) {
      targetAdminId = project.adminId;
    }
  }

  if (!targetAdminId) {
    throw new Error("Unable to determine target organization (adminId) for enquiry.");
  }

  // Fetch contextual title if property or project linked
  let contextTitle = "";
  let leadOwner: { _id: Types.ObjectId; name: string } | null = null;
  if (payload.propertyId && Types.ObjectId.isValid(payload.propertyId)) {
    const p = await Property.findById(payload.propertyId).select("title propertyId");
    if (p) contextTitle = `Property: ${p.title} (${p.propertyId})`;
  } else if (payload.projectId && Types.ObjectId.isValid(payload.projectId)) {
    // a project of another agency is never linked to this agency's lead
    const prj = await Project.findOne({ _id: payload.projectId, adminId: targetAdminId }).select(
      "name projectId leadOwnerId",
    );
    if (prj) {
      contextTitle = `Project: ${prj.name} (${prj.projectId})`;
      if (prj.leadOwnerId) {
        leadOwner = await User.findOne({
          _id: prj.leadOwnerId,
          parentAdminId: targetAdminId,
          status: "active",
          isDeleted: { $ne: true },
        } as any)
          .select("name")
          .lean<{ _id: Types.ObjectId; name: string }>();
      }
    } else {
      payload = { ...payload, projectId: undefined };
    }
  }

  const requirement = cleanRequirement(payload.requirement);
  const details = payload.message?.trim() || "";
  // message as seen in Website Inquiries and the CRM lead: structured details first
  const interest = cleanInterest(payload.interest);
  const tracking = cleanTracking(payload.tracking);
  const answers = [...(requirement ? requirementLines(requirement) : []), ...interestLines(interest)];
  const fullMessage = answers.length
    ? [...answers, details ? `\n${details}` : ""].filter(Boolean).join("\n")
    : details;
  const typeLabel = inquiryTypeLabel(payload.inquiryType);
  const sourceText = trackingLines(tracking).join(" · ");
  payload = { ...payload, message: fullMessage };

  // 2. Save Raw Public Inquiry Record
  const inquiry = await PublicInquiry.create({
    adminId: targetAdminId,
    inquiryType: payload.inquiryType || "General",
    propertyId: payload.propertyId && Types.ObjectId.isValid(payload.propertyId) ? payload.propertyId : undefined,
    projectId: payload.projectId && Types.ObjectId.isValid(payload.projectId) ? payload.projectId : undefined,
    name,
    phone,
    email: payload.email?.trim().toLowerCase() || undefined,
    whatsApp: payload.whatsApp?.trim() || undefined,
    preferredDateTime: payload.preferredDateTime ? new Date(payload.preferredDateTime) : undefined,
    message: payload.message?.trim() || undefined,
    ...(requirement ? { requirement } : {}),
    ...(interest ? { interest } : {}),
    ...(tracking ? { tracking } : {}),
    ...(payload.consent === true ? { consentAt: new Date() } : {}),
    ...((payload.inquiryType || "General") === "Requirement" ? { followUpStatus: "New" } : {}),
    status: "Pending",
  });

  // 3. Deduplication Check against existing Leads for targetAdminId
  const sanitizedPhone = phone.replace(/\D/g, "").slice(-10); // Standardize last 10 digits
  const phoneRegex = new RegExp(`${sanitizedPhone}$`);

  // The client's most recent lead (same phone or email), if any.
  const latestLead = await Lead.findOne({
    adminId: targetAdminId,
    isDeleted: { $ne: true },
    $or: [
      { clientPhone: { $regex: phoneRegex } },
      ...(payload.email ? [{ clientEmail: payload.email.trim().toLowerCase() }] : []),
    ],
  }).sort({ createdAt: -1 });

  // Each new enquiry gets its own lead. Only a repeat of the same enquiry
  // (same listing, or both general) within 24 hours is added to the latest lead.
  const isRepeatEnquiry =
    latestLead &&
    Date.now() - new Date(latestLead.createdAt).getTime() < REPEAT_ENQUIRY_WINDOW_MS &&
    (contextTitle || null) === (latestLead.preferredProperty || null);
  const existingLead = isRepeatEnquiry ? latestLead : null;

  if (existingLead) {
    // Same enquiry again: append to the timeline instead of creating a duplicate lead
    const activityEvent = {
      action: "Website Enquiry Received",
      description: `Visitor enquired via Website (${typeLabel})${
        contextTitle ? ` for ${contextTitle}` : ""
      }. Message: ${payload.message || "No message provided."}${sourceText ? ` · ${sourceText}` : ""}`,
      timestamp: new Date(),
      metadata: {
        inquiryId: inquiry._id,
        propertyId: payload.propertyId,
        projectId: payload.projectId,
        inquiryType: payload.inquiryType,
        ...(tracking || {}),
      },
    };

    if (!existingLead.activityTimeline) {
      existingLead.activityTimeline = [];
    }
    existingLead.activityTimeline.push(activityEvent);

    if (contextTitle && !existingLead.preferredProperty) {
      existingLead.preferredProperty = contextTitle;
    }

    // an unassigned lead goes to the project's team member; an assigned one stays put
    if (leadOwner && !existingLead.assignedSubRoleId) {
      existingLead.assignedSubRoleId = leadOwner._id;
      existingLead.assignedSubRoleName = leadOwner.name;
      if (existingLead.status === "Pending") existingLead.status = "Assigned";
    }

    await existingLead.save();

    inquiry.status = "Appended_To_Existing_Lead";
    inquiry.crmLeadId = existingLead._id;
    await inquiry.save();

    return {
      inquiryId: inquiry._id.toString(),
      status: "Appended_To_Existing_Lead",
      leadId: existingLead._id.toString(),
      leadTitle: existingLead.leadTitle,
      isNewLead: false,
      message: `Enquiry successfully matched and appended to existing lead '${existingLead.clientName}'.`,
    };
  }

  // 4. New enquiry: create a fresh lead (a returning client gets one per enquiry)
  const newLeadTitle = contextTitle
    ? `Web Lead: ${name} (${contextTitle})`
    : `Web Enquiry: ${name}`;

  const newLead = await Lead.create({
    leadTitle: newLeadTitle,
    clientName: name,
    clientPhone: phone,
    clientEmail: payload.email?.trim().toLowerCase(),
    source: "Website",
    status: leadOwner ? "Assigned" : "Pending",
    adminId: targetAdminId,
    ...(leadOwner ? { assignedSubRoleId: leadOwner._id, assignedSubRoleName: leadOwner.name } : {}),
    campaignName: tracking?.campaign,
    preferredProperty: contextTitle || undefined,
    notes:
      [payload.message, sourceText].filter(Boolean).join("\n\n") ||
      "Inbound enquiry submitted via public portal.",
    rawSubmissionData: {
      inquiryId: inquiry._id,
      inquiryType: payload.inquiryType || "General",
      preferredDateTime: payload.preferredDateTime,
      ...(interest || {}),
      ...(tracking || {}),
    },
    activityTimeline: [
      ...(latestLead
        ? [
            {
              action: "returning_client",
              description: `Returning client: earlier enquiry on ${new Date(latestLead.createdAt).toLocaleDateString(
                "en-IN",
                { day: "numeric", month: "short", year: "numeric" },
              )}.`,
              timestamp: new Date(),
              metadata: { previousLeadId: latestLead._id },
            },
          ]
        : []),
      {
        action: "Lead Created via Website",
        description: `New lead created from inbound web enquiry (${typeLabel})${
          contextTitle ? ` for ${contextTitle}` : ""
        }.${leadOwner ? ` Assigned to ${leadOwner.name}.` : ""}`,
        timestamp: new Date(),
        metadata: {
          inquiryId: inquiry._id,
        },
      },
    ],
    createdById: targetAdminId, // Scoped to organization admin
  });

  inquiry.status = "Converted_To_Lead";
  inquiry.crmLeadId = newLead._id;
  await inquiry.save();
  notifyNewLead(newLead);

  return {
    inquiryId: inquiry._id.toString(),
    status: "Converted_To_Lead",
    leadId: newLead._id.toString(),
    leadTitle: newLead.leadTitle,
    isNewLead: true,
    message: `New Lead successfully created in CRM for visitor '${name}'.`,
  };
}

/**
 * SSR Service: Fetch inquiries for organization dashboard
 */
export async function getSsrPublicInquiries(
  adminId: string,
  page = 1,
  limit = 20,
  filterType?: string,
  startDate?: string,
  endDate?: string
) {
  await connectToDatabase();

  const query: any = { adminId };
  if (filterType && filterType !== "All") {
    query.inquiryType = filterType;
  }

  if (startDate || endDate) {
    query.createdAt = {};
    if (startDate) {
      query.createdAt.$gte = new Date(startDate);
    }
    if (endDate) {
      const end = new Date(endDate);
      if (endDate.length <= 10) {
        end.setHours(23, 59, 59, 999);
      }
      query.createdAt.$lte = end;
    }
  }

  const skip = (page - 1) * limit;
  const [inquiries, total] = await Promise.all([
    PublicInquiry.find(query)
      .populate("propertyId", "title propertyId")
      .populate("projectId", "name projectId")
      .populate("crmLeadId", "leadTitle status")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    PublicInquiry.countDocuments(query),
  ]);

  return {
    inquiries: inquiries.map((doc: any) => ({
      id: doc._id.toString(),
      inquiryType: doc.inquiryType,
      name: doc.name,
      phone: doc.phone,
      email: doc.email,
      whatsApp: doc.whatsApp,
      preferredDateTime: doc.preferredDateTime ? new Date(doc.preferredDateTime).toISOString() : null,
      message: doc.message,
      interest: doc.interest || null,
      tracking: doc.tracking || null,
      consentAt: doc.consentAt ? new Date(doc.consentAt).toISOString() : null,
      status: doc.status,
      crmLead: doc.crmLeadId
        ? {
            id: doc.crmLeadId._id?.toString() || doc.crmLeadId.toString(),
            title: doc.crmLeadId.leadTitle,
            status: doc.crmLeadId.status,
          }
        : null,
      property: doc.propertyId
        ? {
            id: doc.propertyId._id?.toString() || doc.propertyId.toString(),
            title: doc.propertyId.title,
            propertyId: doc.propertyId.propertyId,
          }
        : null,
      project: doc.projectId
        ? {
            id: doc.projectId._id?.toString() || doc.projectId.toString(),
            name: doc.projectId.name,
            projectId: doc.projectId.projectId,
          }
        : null,
      createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : new Date().toISOString(),
    })),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}


/* ------------------------------------------------------------------ */
/* Requirements page (website "Post Your Requirement" submissions)     */
/* ------------------------------------------------------------------ */

export interface RequirementListItem {
  id: string;
  name: string;
  phone: string;
  email?: string;
  message?: string;
  requirement: IPublicInquiryRequirement | null;
  followUpStatus: RequirementFollowUpStatus;
  staffNotes: string;
  crmLead: { id: string; title: string; status: string } | null;
  createdAt: string;
}

function toRequirementItem(doc: any): RequirementListItem {
  return {
    id: doc._id.toString(),
    name: doc.name,
    phone: doc.phone,
    email: doc.email || undefined,
    message: doc.message || undefined,
    requirement: doc.requirement && Object.keys(doc.requirement).length ? doc.requirement : null,
    followUpStatus: REQUIREMENT_FOLLOW_UP_STATUSES.includes(doc.followUpStatus) ? doc.followUpStatus : "New",
    staffNotes: doc.staffNotes || "",
    crmLead:
      doc.crmLeadId && typeof doc.crmLeadId === "object" && doc.crmLeadId.leadTitle !== undefined
        ? { id: doc.crmLeadId._id.toString(), title: doc.crmLeadId.leadTitle, status: doc.crmLeadId.status }
        : null,
    createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : new Date().toISOString(),
  };
}

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Requirements (inquiryType "Requirement") of one agency, newest first, with
 * counts per follow-up status. Older records without a status count as New.
 */
export async function getRequirements(opts: {
  adminId: string;
  status?: string;
  search?: string;
  page?: number;
  limit?: number;
}) {
  await connectToDatabase();
  const page = Math.max(1, opts.page || 1);
  const limit = Math.min(100, Math.max(1, opts.limit || 20));
  const base: Record<string, any> = {
    adminId: new Types.ObjectId(opts.adminId),
    inquiryType: "Requirement",
  };

  const query: Record<string, any> = { ...base };
  if (opts.status === "New") query.followUpStatus = { $nin: ["Contacted", "Closed"] };
  else if (opts.status === "Contacted" || opts.status === "Closed") query.followUpStatus = opts.status;

  const search = opts.search?.trim().slice(0, 80);
  if (search) {
    const rx = new RegExp(escapeRegex(search), "i");
    query.$or = [
      { name: rx },
      { phone: rx },
      { email: rx },
      { message: rx },
      { "requirement.location": rx },
      { "requirement.propertyType": rx },
    ];
  }

  const [docs, total, grouped] = await Promise.all([
    PublicInquiry.find(query)
      .populate("crmLeadId", "leadTitle status")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    PublicInquiry.countDocuments(query),
    PublicInquiry.aggregate([
      { $match: base },
      { $group: { _id: { $ifNull: ["$followUpStatus", "New"] }, n: { $sum: 1 } } },
    ]),
  ]);

  const counts: Record<string, number> = { ALL: 0, New: 0, Contacted: 0, Closed: 0 };
  for (const g of grouped) {
    const key = g._id === "Contacted" || g._id === "Closed" ? g._id : "New";
    counts[key] += g.n;
    counts.ALL += g.n;
  }

  return {
    items: docs.map(toRequirementItem),
    counts,
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
}

/** Staff update of a requirement's follow-up status / notes (scoped to the agency). */
export async function updateRequirement(
  adminId: string,
  id: string,
  patch: { followUpStatus?: unknown; staffNotes?: unknown },
): Promise<RequirementListItem | null> {
  await connectToDatabase();
  if (!Types.ObjectId.isValid(id)) return null;
  const $set: Record<string, any> = {};
  if (REQUIREMENT_FOLLOW_UP_STATUSES.includes(patch.followUpStatus as RequirementFollowUpStatus)) {
    $set.followUpStatus = patch.followUpStatus;
  }
  if (typeof patch.staffNotes === "string") $set.staffNotes = patch.staffNotes.trim().slice(0, 2000);
  if (!Object.keys($set).length) throw new Error("Nothing to update.");

  const doc = await PublicInquiry.findOneAndUpdate(
    { _id: new Types.ObjectId(id), adminId: new Types.ObjectId(adminId), inquiryType: "Requirement" },
    { $set },
    { new: true },
  )
    .populate("crmLeadId", "leadTitle status")
    .lean();
  return doc ? toRequirementItem(doc) : null;
}
