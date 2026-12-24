import mongoose, { Document, Model, Schema, Types } from "mongoose";

export type WhatsAppIntent = "buy" | "rent" | "sell";
export type WhatsAppFlowStep =
  | "awaiting_intent"
  | "awaiting_location"
  | "awaiting_budget"
  | "completed"
  | "handoff";

/**
 * Auto-reply state for one WhatsApp contact of one Admin. Steps only move
 * forward through compare-and-set updates, so concurrent webhooks for the
 * same contact cannot skip or repeat a question.
 */
export interface IWhatsAppConversationDocument extends Document {
  _id: Types.ObjectId;
  adminId: Types.ObjectId;
  /** BSUID when known, otherwise the WhatsApp phone number. */
  contactKey: string;
  userId?: string;
  waId?: string;
  leadId?: Types.ObjectId | null;
  step: WhatsAppFlowStep;
  answers: {
    intent?: WhatsAppIntent;
    location?: string;
    budget?: string;
  };
  /** Unrecognised answers to the current question. */
  retries: number;
  listing?: { kind: "property" | "project"; title: string; url?: string };
  completedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const WhatsAppConversationSchema = new Schema<IWhatsAppConversationDocument>(
  {
    adminId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    contactKey: { type: String, required: true },
    userId: { type: String },
    waId: { type: String },
    leadId: { type: Schema.Types.ObjectId, ref: "Lead", default: null },
    step: {
      type: String,
      enum: ["awaiting_intent", "awaiting_location", "awaiting_budget", "completed", "handoff"],
      required: true,
    },
    answers: {
      intent: { type: String, enum: ["buy", "rent", "sell"] },
      location: { type: String, trim: true },
      budget: { type: String, trim: true },
    },
    retries: { type: Number, default: 0 },
    listing: {
      kind: { type: String, enum: ["property", "project"] },
      title: { type: String },
      url: { type: String },
    },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

WhatsAppConversationSchema.index({ adminId: 1, contactKey: 1 }, { unique: true });

export const WhatsAppConversation: Model<IWhatsAppConversationDocument> =
  mongoose.models.WhatsAppConversation ||
  mongoose.model<IWhatsAppConversationDocument>(
    "WhatsAppConversation",
    WhatsAppConversationSchema,
  );
