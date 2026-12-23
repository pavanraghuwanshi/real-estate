/**
 * Agency website Privacy Policy / Terms & Conditions (see lib/agencyLegal).
 * Saving also updates settings.legalLinks on the live settings, which tells
 * the footer which links to show. Saves go live straight away (not part of
 * the website draft).
 */
import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/mongodb/db";
import { AgencyLegalPage } from "@/models/AgencyLegalPage";
import { WebsiteSetting } from "@/models/WebsiteSetting";
import { invalidateDomainCache } from "@/services/domainService";
import {
  AGENCY_LEGAL_KINDS,
  AGENCY_LEGAL_LIMITS,
  AGENCY_LEGAL_META,
  type AgencyLegalKind,
  type AgencyLegalPageData,
} from "@/lib/agencyLegal";

const oid = (id: string) => new mongoose.Types.ObjectId(id);

function toData(kind: AgencyLegalKind, doc: any): AgencyLegalPageData {
  return {
    kind,
    title: doc?.title || AGENCY_LEGAL_META[kind].title,
    content: doc?.content || "",
    enabled: doc ? doc.enabled !== false : true,
    updatedAt: doc?.updatedAt ? new Date(doc.updatedAt).toISOString() : null,
  };
}

/** Both pages for the customizer (empty ones when never saved). */
export async function getAgencyLegalPages(adminId: string): Promise<AgencyLegalPageData[]> {
  await connectToDatabase();
  const docs = await AgencyLegalPage.find({ adminId: oid(adminId) }).lean();
  return AGENCY_LEGAL_KINDS.map((kind) => toData(kind, docs.find((d: any) => d.kind === kind)));
}

export async function saveAgencyLegalPage(
  adminId: string,
  kind: AgencyLegalKind,
  raw: { title?: unknown; content?: unknown; enabled?: unknown },
): Promise<AgencyLegalPageData> {
  await connectToDatabase();
  const title = String(raw?.title ?? "").trim().slice(0, AGENCY_LEGAL_LIMITS.title);
  const content = String(raw?.content ?? "").replace(/\r\n/g, "\n").slice(0, AGENCY_LEGAL_LIMITS.content);
  const enabled = raw?.enabled !== false;
  const doc = await AgencyLegalPage.findOneAndUpdate(
    { adminId: oid(adminId), kind },
    { $set: { title, content, enabled } },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  ).lean();
  // footer link: shown when switched on and there is text
  await WebsiteSetting.updateOne(
    { adminId: oid(adminId) },
    {
      $set: {
        [`legalLinks.${kind}`]: enabled && content.trim().length > 0,
        // the footer link uses the page title
        [`legalLinks.${kind}Label`]: title,
      },
    },
    { upsert: true, setDefaultsOnInsert: true },
  );
  invalidateDomainCache();
  return toData(kind, doc);
}

/** The page for the website, or null when it has no text or is switched off. */
export async function getPublicAgencyLegalPage(
  adminId: string | undefined,
  kind: AgencyLegalKind,
): Promise<AgencyLegalPageData | null> {
  if (!adminId || !mongoose.isValidObjectId(adminId)) return null;
  try {
    await connectToDatabase();
    const doc: any = await AgencyLegalPage.findOne({ adminId: oid(adminId), kind }).lean();
    if (!doc || doc.enabled === false || !String(doc.content || "").trim()) return null;
    return toData(kind, doc);
  } catch (err) {
    console.error("getPublicAgencyLegalPage failed:", err);
    return null;
  }
}
