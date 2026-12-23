import { connectToDatabase } from "@/lib/mongodb/db";
import { LegalPage, LEGAL_PAGE_SLUGS, type LegalPageSlug } from "@/models/LegalPage";

export interface LegalPageData {
  slug: LegalPageSlug;
  title: string;
  content: string;
  externalUrl: string;
  updatedAt: string | null;
}

export const LEGAL_PAGE_DEFAULTS: Record<LegalPageSlug, { title: string; path: string }> = {
  "privacy-policy": { title: "Privacy Policy", path: "/privacy-policy" },
  "terms-and-conditions": { title: "Terms & Conditions", path: "/terms-and-conditions" },
};

export function isLegalPageSlug(value: unknown): value is LegalPageSlug {
  return typeof value === "string" && (LEGAL_PAGE_SLUGS as readonly string[]).includes(value);
}

type StoredLegalPage = { title?: string; content?: string; externalUrl?: string; updatedAt?: Date | string | null };

function toData(slug: LegalPageSlug, doc?: StoredLegalPage): LegalPageData {
  return {
    slug,
    title: doc?.title?.trim() || LEGAL_PAGE_DEFAULTS[slug].title,
    content: doc?.content || "",
    externalUrl: doc?.externalUrl || "",
    updatedAt: doc?.updatedAt ? new Date(doc.updatedAt).toISOString() : null,
  };
}

/** One legal page, falling back to an empty page with its default title. */
export async function getLegalPage(slug: LegalPageSlug): Promise<LegalPageData> {
  await connectToDatabase();
  const doc = await LegalPage.findOne({ slug }).lean();
  return toData(slug, doc ?? undefined);
}

/** Every legal page, in a fixed order. */
export async function getAllLegalPages(): Promise<LegalPageData[]> {
  await connectToDatabase();
  const docs = await LegalPage.find({ slug: { $in: LEGAL_PAGE_SLUGS } }).lean();
  return LEGAL_PAGE_SLUGS.map((slug) => toData(slug, docs.find((d) => d.slug === slug)));
}

export async function saveLegalPage(
  slug: LegalPageSlug,
  values: { title: string; content: string; externalUrl: string },
  userId: string
): Promise<{ before: LegalPageData; after: LegalPageData }> {
  await connectToDatabase();
  const before = await getLegalPage(slug);
  const doc = await LegalPage.findOneAndUpdate(
    { slug },
    { $set: { ...values, updatedById: userId } },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  ).lean();
  return { before, after: toData(slug, doc ?? undefined) };
}
