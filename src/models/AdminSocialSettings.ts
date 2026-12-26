import mongoose, { Document, Model, Schema, Types } from "mongoose";

export interface IAdminSocialSettingsDocument extends Document {
  _id: Types.ObjectId;
  adminId: Types.ObjectId; // Owning Admin

  meta: {
    pageAccessToken?: string;
    pageId?: string;
    pageName?: string;
    adAccountId?: string;
    leadGenFormIds?: string[];
    appSecret?: string;
    isActive: boolean;
  };

  linkedIn: {
    clientId?: string;
    clientSecret?: string;
    adAccountId?: string;
    formId?: string;
    sponsoredFormId?: string;
    isActive: boolean;
  };

  googleAds: {
    webhookSecretKey?: string;
    customerId?: string;
    isActive: boolean;
  };

  googleCalendar: {
    clientId?: string;
    clientSecret?: string;
    accessToken?: string;
    refreshToken?: string;
    expiryDate?: Date;
    connectedEmail?: string;
    calendarEmail?: string;
    isConnected: boolean;
  };

  whatsapp: {
    phoneNumberId?: string;
    businessAccountId?: string;
    accessToken?: string;
    appSecret?: string;
    webhookVerifyToken?: string;
    /** Last time Meta completed the callback-URL verification handshake. */
    webhookVerifiedAt?: Date;
    displayPhoneNumber?: string;
    verifiedName?: string;
    lastVerifiedAt?: Date;
    /** Qualifying auto-reply to incoming chats (on unless switched off). */
    autoReplyEnabled?: boolean;
    /** Name used in auto-replies; falls back to the website's company name. */
    autoReplyBusinessName?: string;
    /** Most recent failure sending an auto-reply, cleared on the next success. */
    lastSendError?: { message?: string; code?: number; at?: Date };
    isActive: boolean;
  };

  /** Email alerts sent when a new lead is created. */
  leadNotifications?: {
    enabled: boolean;
    recipients: string[];
    /** The Admin's own sending account. The password is stored encrypted. */
    smtp?: {
      host?: string;
      port?: number;
      secure?: boolean;
      user?: string;
      passEncrypted?: string;
      fromName?: string;
      fromEmail?: string;
      verifiedAt?: Date;
    };
    lastSentAt?: Date;
    /** Most recent delivery failure, cleared on the next success. */
    lastError?: { message?: string; at?: Date };
  };

  createdAt: Date;
  updatedAt: Date;
}

const AdminSocialSettingsSchema = new Schema<IAdminSocialSettingsDocument>(
  {
    adminId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
      index: true,
    },
    meta: {
      pageAccessToken: { type: String, select: false },
      pageId: { type: String },
      pageName: { type: String },
      adAccountId: { type: String },
      leadGenFormIds: [{ type: String }],
      appSecret: { type: String, select: false },
      isActive: { type: Boolean, default: false },
    },
    linkedIn: {
      clientId: { type: String },
      clientSecret: { type: String, select: false },
      adAccountId: { type: String },
      formId: { type: String },
      sponsoredFormId: { type: String },
      isActive: { type: Boolean, default: false },
    },
    googleAds: {
      webhookSecretKey: { type: String, select: false },
      customerId: { type: String },
      isActive: { type: Boolean, default: false },
    },
    googleCalendar: {
      clientId: { type: String },
      clientSecret: { type: String, select: false },
      accessToken: { type: String, select: false },
      refreshToken: { type: String, select: false },
      expiryDate: { type: Date },
      connectedEmail: { type: String },
      calendarEmail: { type: String },
      isConnected: { type: Boolean, default: false },
    },
    whatsapp: {
      phoneNumberId: { type: String },
      businessAccountId: { type: String },
      accessToken: { type: String, select: false },
      appSecret: { type: String, select: false },
      webhookVerifyToken: { type: String },
      webhookVerifiedAt: { type: Date },
      displayPhoneNumber: { type: String },
      verifiedName: { type: String },
      lastVerifiedAt: { type: Date },
      autoReplyEnabled: { type: Boolean, default: true },
      autoReplyBusinessName: { type: String, trim: true },
      lastSendError: {
        message: { type: String },
        code: { type: Number },
        at: { type: Date },
      },
      isActive: { type: Boolean, default: false },
    },
    leadNotifications: {
      enabled: { type: Boolean, default: false },
      recipients: { type: [String], default: [] },
      smtp: {
        host: { type: String, trim: true },
        port: { type: Number },
        secure: { type: Boolean },
        user: { type: String, trim: true },
        passEncrypted: { type: String, select: false },
        fromName: { type: String, trim: true },
        fromEmail: { type: String, trim: true },
        verifiedAt: { type: Date },
      },
      lastSentAt: { type: Date },
      lastError: {
        message: { type: String },
        at: { type: Date },
      },
    },
  },
  { timestamps: true },
);

// In development the server keeps running while this file changes. A model
// registered by an older version would silently drop newly added fields, so
// register the current schema again. Production loads it exactly once.
if (process.env.NODE_ENV !== "production" && mongoose.models.AdminSocialSettings) {
  mongoose.deleteModel("AdminSocialSettings");
}

export const AdminSocialSettings: Model<IAdminSocialSettingsDocument> =
  mongoose.models.AdminSocialSettings ||
  mongoose.model<IAdminSocialSettingsDocument>(
    "AdminSocialSettings",
    AdminSocialSettingsSchema,
  );
