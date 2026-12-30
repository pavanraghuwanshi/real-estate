import mongoose, { Document, Model, Schema, Types } from "mongoose";
import "./User";

export type DomainServerStatus = "none" | "dns" | "queued" | "live" | "error" | "removing";

export interface IAgencyDomainDocument extends Document {
  isDeleted?: boolean;
  deletedAt?: Date | null;
  deletedBy?: mongoose.Types.ObjectId | null;
  _id: Types.ObjectId;
  agencyId: Types.ObjectId;
  hostname: string;
  isPrimary: boolean;
  isActive: boolean;
  /** Apache + SSL on our server, see domainSetupService. "dns" = waiting for the client's DNS. */
  serverStatus?: DomainServerStatus;
  serverMessage?: string;
  /** www twin that is redirected to this hostname. */
  serverAlias?: string;
  /** Id of the job the server helper is working on. */
  serverJob?: string;
  serverRequestedAt?: Date;
  serverCheckedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const AgencyDomainSchema = new Schema<IAgencyDomainDocument>(
  {
    agencyId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Agency ID is required"],
      index: true,
    },
    hostname: {
      type: String,
      required: [true, "Hostname is required"],
      lowercase: true,
      trim: true,
    },
    isPrimary: {
      type: Boolean,
      default: false,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    serverStatus: {
      type: String,
      enum: ["none", "dns", "queued", "live", "error", "removing"],
      default: "none",
    },
    serverMessage: { type: String, default: "" },
    serverAlias: { type: String, default: "" },
    serverJob: { type: String },
    serverRequestedAt: { type: Date },
    serverCheckedAt: { type: Date },
    isDeleted: { type: Boolean, default: false, index: true },
    deletedAt: { type: Date, default: null },
    deletedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
  },
  {
    timestamps: true,
  },
);

// Indexes
AgencyDomainSchema.index({ hostname: 1 }, { unique: true });
AgencyDomainSchema.index(
  { agencyId: 1, isPrimary: 1 },
  {
    unique: true,
    partialFilterExpression: { isPrimary: true },
  },
);

if (
  process.env.NODE_ENV !== "production" &&
  mongoose.models &&
  mongoose.models.AgencyDomain
) {
  delete mongoose.models.AgencyDomain;
}

export const AgencyDomain: Model<IAgencyDomainDocument> =
  (mongoose.models.AgencyDomain as Model<IAgencyDomainDocument>) ||
  mongoose.model<IAgencyDomainDocument>("AgencyDomain", AgencyDomainSchema);

export default AgencyDomain;
