import mongoose from "mongoose";
import { Lead } from "@/models/Lead";
import { WhatsAppMessage } from "@/models/WhatsAppMessage";

/**
 * Client contact list for an agency: every person who has enquired, once,
 * built from their leads. A client with several enquiries (several leads)
 * appears as one row, grouped by the last 10 digits of their phone number.
 */

export interface ClientContact {
  /** Grouping key: the phone number's last 10 digits (or the raw value). */
  key: string;
  name: string;
  phone: string;
  emails: string[];
  enquiries: number;
  sources: string[];
  /** True only when the client has actually messaged this agency on WhatsApp. */
  whatsapp: boolean;
  firstEnquiryAt: string;
  lastEnquiryAt: string;
  latestLeadId: string;
}

export interface ClientContactsPage {
  items: ClientContact[];
  total: number;
  page: number;
  limit: number;
}

const PLACEHOLDER_NAMES = ["WhatsApp User", ""];

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function listClientContacts(
  adminId: string,
  options: { search?: string; page?: number; limit?: number } = {},
): Promise<ClientContactsPage> {
  const page = Math.max(1, Math.trunc(options.page || 1));
  const limit = Math.min(100, Math.max(1, Math.trunc(options.limit || 25)));
  const search = (options.search || "").trim().slice(0, 100);

  // Phone without spaces, dashes, brackets or "+", then its last 10 digits.
  const cleanedPhone = ["+", " ", "-", "(", ")", "."].reduce<any>(
    (expr, ch) => ({ $replaceAll: { input: expr, find: ch, replacement: "" } }),
    { $ifNull: ["$clientPhone", ""] },
  );

  const matchSearch: Record<string, unknown>[] = [];
  if (search) {
    const rx = new RegExp(escapeRegex(search), "i");
    const digits = search.replace(/\D/g, "");
    matchSearch.push({ name: rx }, { emails: rx });
    if (digits.length >= 3)
      matchSearch.push({ key: new RegExp(escapeRegex(digits)) });
  }

  const [result] = await Lead.aggregate([
    {
      $match: {
        adminId: new mongoose.Types.ObjectId(adminId),
        isDeleted: { $ne: true },
      },
    },
    { $sort: { createdAt: -1 } },
    {
      $addFields: {
        _clean: cleanedPhone,
      },
    },
    {
      $addFields: {
        _key: {
          $cond: [
            { $gt: [{ $strLenCP: "$_clean" }, 10] },
            {
              $substrCP: [
                "$_clean",
                { $subtract: [{ $strLenCP: "$_clean" }, 10] },
                10,
              ],
            },
            "$_clean",
          ],
        },
        // Prefer a real name over the WhatsApp placeholder.
        _name: {
          $cond: [
            { $in: [{ $ifNull: ["$clientName", ""] }, PLACEHOLDER_NAMES] },
            null,
            "$clientName",
          ],
        },
      },
    },
    {
      $group: {
        _id: "$_key",
        // Leads are sorted newest first, so $first is the latest value.
        names: { $push: "$_name" },
        phone: { $first: "$clientPhone" },
        emails: { $addToSet: { $toLower: { $ifNull: ["$clientEmail", ""] } } },
        sources: { $addToSet: "$source" },
        enquiries: { $sum: 1 },
        firstEnquiryAt: { $min: "$createdAt" },
        lastEnquiryAt: { $max: "$createdAt" },
        latestLeadId: { $first: "$_id" },
      },
    },
    {
      $project: {
        _id: 0,
        key: "$_id",
        name: {
          $ifNull: [
            {
              $first: {
                $filter: { input: "$names", cond: { $ne: ["$$this", null] } },
              },
            },
            "Unknown",
          ],
        },
        phone: 1,
        emails: {
          $filter: { input: "$emails", cond: { $ne: ["$$this", ""] } },
        },
        sources: 1,
        enquiries: 1,
        firstEnquiryAt: 1,
        lastEnquiryAt: 1,
        latestLeadId: 1,
      },
    },
    ...(matchSearch.length ? [{ $match: { $or: matchSearch } }] : []),
    { $sort: { lastEnquiryAt: -1, key: 1 } },
    {
      $facet: {
        items: [{ $skip: (page - 1) * limit }, { $limit: limit }],
        total: [{ $count: "n" }],
      },
    },
  ]);

  const rows: any[] = result?.items || [];

  // A number is only known to be on WhatsApp once the client has written to
  // us from it: a lead that came in over WhatsApp, or an inbound message.
  const keys = rows.map((c) => c.key).filter((k: string) => /^\d{6,}$/.test(k));
  const onWhatsApp = new Set<string>();
  if (keys.length) {
    const waIds: string[] = await WhatsAppMessage.distinct("waId", {
      adminId: new mongoose.Types.ObjectId(adminId),
      direction: "inbound",
      waId: { $in: keys.map((k: string) => new RegExp(`${k}$`)) },
    });
    for (const waId of waIds)
      onWhatsApp.add(String(waId).replace(/\D/g, "").slice(-10));
  }

  return {
    items: rows.map((c: any) => ({
      key: c.key,
      name: c.name,
      phone: c.phone || "",
      emails: (c.emails || []).sort(),
      enquiries: c.enquiries,
      sources: (c.sources || []).filter(Boolean).sort(),
      whatsapp: (c.sources || []).includes("WhatsApp") || onWhatsApp.has(c.key),
      firstEnquiryAt: new Date(c.firstEnquiryAt).toISOString(),
      lastEnquiryAt: new Date(c.lastEnquiryAt).toISOString(),
      latestLeadId: String(c.latestLeadId),
    })),
    total: result?.total?.[0]?.n || 0,
    page,
    limit,
  };
}
