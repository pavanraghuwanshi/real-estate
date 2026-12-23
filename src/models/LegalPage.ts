import mongoose, { Document, Model, Schema, Types } from "mongoose";

export const LEGAL_PAGE_SLUGS = ["privacy-policy", "terms-and-conditions"] as const;
export type LegalPageSlug = (typeof LEGAL_PAGE_SLUGS)[number];

/**
 * Platform-wide legal pages (Privacy Policy, Terms & Conditions) linked from the
 * CRM login page. Edited by the super admin in CRM → Legal Pages.
 */
export interface ILegalPageDocument extends Document {
  _id: Types.ObjectId;
  slug: LegalPageSlug;
  title: string;
  /** Plain text. Blank line = new paragraph, "# " / "## " = heading, "- " = bullet. */
  content: string;
  /** When set, the public page sends visitors to this address instead. */
  externalUrl: string;
  updatedById?: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const LegalPageSchema = new Schema<ILegalPageDocument>(
  {
    slug: { type: String, enum: LEGAL_PAGE_SLUGS, required: true, unique: true },
    title: { type: String, trim: true, default: "" },
    content: { type: String, default: "" },
    externalUrl: { type: String, trim: true, default: "" },
    updatedById: { type: Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true }
);

export const LegalPage: Model<ILegalPageDocument> =
  (mongoose.models.LegalPage as Model<ILegalPageDocument>) ||
  mongoose.model<ILegalPageDocument>("LegalPage", LegalPageSchema);
