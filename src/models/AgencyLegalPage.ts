import mongoose, { Document, Model, Schema, Types } from "mongoose";
import { AGENCY_LEGAL_KINDS, type AgencyLegalKind } from "@/lib/agencyLegal";

/**
 * An agency website's Privacy Policy or Terms & Conditions text
 * (Website Management → Legal Pages). One document per agency and kind.
 * Not the CRM's own legal pages (models/LegalPage).
 */
export interface IAgencyLegalPageDocument extends Document {
  _id: Types.ObjectId;
  adminId: Types.ObjectId;
  kind: AgencyLegalKind;
  title: string;
  content: string;
  enabled: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const AgencyLegalPageSchema = new Schema<IAgencyLegalPageDocument>(
  {
    adminId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    kind: { type: String, enum: AGENCY_LEGAL_KINDS, required: true },
    title: { type: String, trim: true, default: "" },
    content: { type: String, default: "" },
    enabled: { type: Boolean, default: true },
  },
  { timestamps: true },
);

AgencyLegalPageSchema.index({ adminId: 1, kind: 1 }, { unique: true });

export const AgencyLegalPage: Model<IAgencyLegalPageDocument> =
  (mongoose.models.AgencyLegalPage as Model<IAgencyLegalPageDocument>) ||
  mongoose.model<IAgencyLegalPageDocument>("AgencyLegalPage", AgencyLegalPageSchema);
