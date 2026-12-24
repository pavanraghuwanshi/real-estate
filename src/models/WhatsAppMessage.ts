import mongoose, { Document, Model, Schema, Types } from "mongoose";

export type WhatsAppDirection = "inbound" | "outbound";
export type WhatsAppDeliveryStatus = "sent" | "delivered" | "read" | "played" | "failed";

export interface IWhatsAppMessageDocument extends Document {
  _id: Types.ObjectId;
  adminId: Types.ObjectId;
  /** Meta's message id (wamid.*). Unique per Admin: webhook retries are deduplicated on it. */
  waMessageId: string;
  direction: WhatsAppDirection;
  phoneNumberId: string;
  /** Business-scoped user ID (BSUID): the stable identifier for the WhatsApp user. */
  userId?: string;
  /** WhatsApp phone number; omitted by Meta when the user has adopted a username. */
  waId?: string;
  contactName?: string;
  type?: string;
  text?: string;
  /** When the event happened (Meta's `timestamp`), not when the webhook arrived. */
  eventAt: Date;
  /** Outbound only: furthest status reached in the sent → delivered → read → played progression. */
  status?: WhatsAppDeliveryStatus;
  statusAt?: Date;
  statusErrors?: Record<string, any>[];
  leadId?: Types.ObjectId | null;
  /** Lease taken while linking an inbound message to a lead (crash-safe retries). */
  leadClaimedAt?: Date | null;
  raw?: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

const WhatsAppMessageSchema = new Schema<IWhatsAppMessageDocument>(
  {
    adminId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    waMessageId: { type: String, required: true },
    direction: { type: String, enum: ["inbound", "outbound"], required: true },
    phoneNumberId: { type: String, required: true },
    userId: { type: String },
    waId: { type: String },
    contactName: { type: String, trim: true },
    type: { type: String },
    text: { type: String },
    eventAt: { type: Date, required: true },
    status: {
      type: String,
      enum: ["sent", "delivered", "read", "played", "failed"],
    },
    statusAt: { type: Date },
    statusErrors: [{ type: Schema.Types.Mixed }],
    leadId: { type: Schema.Types.ObjectId, ref: "Lead", default: null },
    leadClaimedAt: { type: Date, default: null },
    raw: { type: Schema.Types.Mixed },
  },
  { timestamps: true },
);

WhatsAppMessageSchema.index({ adminId: 1, waMessageId: 1 }, { unique: true });
WhatsAppMessageSchema.index({ adminId: 1, userId: 1, eventAt: 1 });
WhatsAppMessageSchema.index({ adminId: 1, leadId: 1, eventAt: 1 });
// "Recent messages" list on the WhatsApp page (paged, newest first).
WhatsAppMessageSchema.index({ adminId: 1, direction: 1, eventAt: -1, _id: -1 });

export const WhatsAppMessage: Model<IWhatsAppMessageDocument> =
  mongoose.models.WhatsAppMessage ||
  mongoose.model<IWhatsAppMessageDocument>("WhatsAppMessage", WhatsAppMessageSchema);
