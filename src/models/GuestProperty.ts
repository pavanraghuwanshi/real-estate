import mongoose, { Document, Model, Schema, Types } from "mongoose";
import "./Owner";
import "./Property";
import "./User";

/**
 * Guest Property: a listing submitted by a visitor (owner) from the public
 * website's "Register your property for free" form. It sits in the admin's
 * Guest Property queue until the admin registers it into the Properties
 * Inventory (optionally publishing it to the website), or marks it Sold / Inactive.
 */
export type GuestPropertyStatus = "Pending" | "Registered" | "Sold" | "Inactive";

export const GUEST_PROPERTY_STATUSES: GuestPropertyStatus[] = [
  "Pending",
  "Registered",
  "Sold",
  "Inactive",
];

export interface IGuestPropertyDocument extends Document {
  _id: Types.ObjectId;
  adminId: Types.ObjectId;
  referenceId: string; // e.g. "GP-2026-0001"
  status: GuestPropertyStatus;

  // Submitter (owner) contact
  ownerName: string;
  ownerPhone: string;
  ownerEmail?: string;
  ownerWhatsApp?: string;
  ownerType: "Owner" | "Builder" | "Agent";

  // Property basics
  title: string;
  propertyCategory: "Residential" | "Commercial" | "Land" | "Special Investment";
  propertyType: string;
  transactionType: "Sale" | "Rent" | "Lease";

  // Pricing
  price?: number;
  monthlyRent?: number;
  securityDeposit?: number;
  isNegotiable: boolean;

  // Area
  area?: number;
  areaUnit: string;

  // Residential specs
  bedrooms?: number;
  bathrooms?: number;
  furnishing?: string;
  floorNumber?: number;
  totalFloors?: number;
  facing?: string;
  parking?: string;
  ageOfProperty?: string;
  possessionStatus?: string;

  // Location
  address: string;
  landmark?: string;
  city: string;
  state?: string;
  pincode?: string;

  description?: string;
  amenities: string[];
  images: string[];

  // Admin side
  adminNotes?: string;
  linkedPropertyId?: Types.ObjectId | null;
  linkedOwnerId?: Types.ObjectId | null;
  registeredAt?: Date | null;
  registeredById?: Types.ObjectId | null;
  statusChangedAt?: Date | null;

  submitterIp?: string;
  createdAt: Date;
  updatedAt: Date;
}

const GuestPropertySchema = new Schema<IGuestPropertyDocument>(
  {
    adminId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    referenceId: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: GUEST_PROPERTY_STATUSES,
      default: "Pending",
      index: true,
    },

    ownerName: { type: String, required: true, trim: true },
    ownerPhone: { type: String, required: true, trim: true },
    ownerEmail: { type: String, trim: true, lowercase: true },
    ownerWhatsApp: { type: String, trim: true },
    ownerType: {
      type: String,
      enum: ["Owner", "Builder", "Agent"],
      default: "Owner",
    },

    title: { type: String, required: true, trim: true },
    propertyCategory: {
      type: String,
      enum: ["Residential", "Commercial", "Land", "Special Investment"],
      required: true,
    },
    propertyType: { type: String, required: true, trim: true },
    transactionType: {
      type: String,
      enum: ["Sale", "Rent", "Lease"],
      required: true,
    },

    price: { type: Number },
    monthlyRent: { type: Number },
    securityDeposit: { type: Number },
    isNegotiable: { type: Boolean, default: false },

    area: { type: Number },
    areaUnit: { type: String, default: "Sq. Ft." },

    bedrooms: { type: Number },
    bathrooms: { type: Number },
    furnishing: { type: String, trim: true },
    floorNumber: { type: Number },
    totalFloors: { type: Number },
    facing: { type: String, trim: true },
    parking: { type: String, trim: true },
    ageOfProperty: { type: String, trim: true },
    possessionStatus: { type: String, trim: true },

    address: { type: String, required: true, trim: true },
    landmark: { type: String, trim: true },
    city: { type: String, required: true, trim: true, index: true },
    state: { type: String, trim: true },
    pincode: { type: String, trim: true },

    description: { type: String, trim: true, default: "" },
    amenities: [{ type: String, trim: true }],
    images: [{ type: String }],

    adminNotes: { type: String, trim: true, default: "" },
    linkedPropertyId: { type: Schema.Types.ObjectId, ref: "Property", default: null },
    linkedOwnerId: { type: Schema.Types.ObjectId, ref: "Owner", default: null },
    registeredAt: { type: Date, default: null },
    registeredById: { type: Schema.Types.ObjectId, ref: "User", default: null },
    statusChangedAt: { type: Date, default: null },

    submitterIp: { type: String, trim: true },
  },
  { timestamps: true },
);

GuestPropertySchema.index({ adminId: 1, referenceId: 1 }, { unique: true });
GuestPropertySchema.index({ adminId: 1, status: 1, createdAt: -1 });

if (process.env.NODE_ENV !== "production" && mongoose.models && mongoose.models.GuestProperty) {
  delete mongoose.models.GuestProperty;
}

export const GuestProperty: Model<IGuestPropertyDocument> =
  (mongoose.models.GuestProperty as Model<IGuestPropertyDocument>) ||
  mongoose.model<IGuestPropertyDocument>("GuestProperty", GuestPropertySchema);
