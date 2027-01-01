import mongoose, { Document, Model, Schema, Types } from "mongoose";

/** One AI platform an agency connected with its own API key. */
export interface StoredAiConnection {
  provider: string;
  modelId: string;
  /** Only for "custom" platforms. */
  baseUrl?: string;
  apiKeyEncrypted: string;
  keyLast4: string;
  verifiedAt?: Date;
  lastUsedAt?: Date;
}

/** The platform in use is on the document itself; `others` are saved but not in use. */
export interface IAdminAiSettingsDocument extends Document, Partial<StoredAiConnection> {
  _id: Types.ObjectId;
  adminId: Types.ObjectId;
  others?: StoredAiConnection[];
  createdAt: Date;
  updatedAt: Date;
}

const connectionFields = {
  provider: { type: String },
  modelId: { type: String, trim: true },
  baseUrl: { type: String, trim: true },
  apiKeyEncrypted: { type: String, select: false },
  keyLast4: { type: String },
  verifiedAt: { type: Date },
  lastUsedAt: { type: Date },
};

const AdminAiSettingsSchema = new Schema<IAdminAiSettingsDocument>(
  {
    adminId: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    ...connectionFields,
    others: { type: [new Schema(connectionFields, { _id: false })], default: [] },
  },
  { timestamps: true },
);

// In development a model registered by an older version of this file would
// silently drop new fields, so register the current schema again.
if (process.env.NODE_ENV !== "production" && mongoose.models.AdminAiSettings) {
  mongoose.deleteModel("AdminAiSettings");
}

export const AdminAiSettings: Model<IAdminAiSettingsDocument> =
  mongoose.models.AdminAiSettings ||
  mongoose.model<IAdminAiSettingsDocument>("AdminAiSettings", AdminAiSettingsSchema);
