import mongoose, { Document, Model, Schema, Types } from "mongoose";
import type { ProjectPageContent } from "@/lib/projectContent";
import type { ProjectTrackEvent } from "@/lib/projectEnquiry";

export interface IProjectDocument extends Document {
  isDeleted?: boolean;
  deletedAt?: Date | null;
  deletedBy?: mongoose.Types.ObjectId | null;
  _id: Types.ObjectId;
  adminId: Types.ObjectId;
  projectId: string; // e.g. "PRJ-2026-0001"
  name: string;
  developerName: string;
  projectType: string;
  location: {
    address: string;
    city: string;
    landmark?: string;
    pincode?: string;
    lat?: number;
    lng?: number;
    googleMapsEmbedUrl?: string;
  };
  reraNumber?: string;
  constructionStatus: string;
  launchDate?: Date;
  possessionDate?: Date;
  carpetArea?: number;
  areaDescription?: string;
  pricingMode?: "overall" | "per_sqft";
  price?: number;
  pricePerUnitArea?: number;
  priceNote?: string;
  amenities: string[];
  description?: string;
  aboutUs?: string;
  furnishing?: string;
  media: {
    coverImage?: string;
    coverImageShowOnWebsite?: boolean;
    images: string[];
    videos?: string[];
    brochureUrl?: string;
    pdfPublicPages?: number[];
    pdfShowcasePage?: number;
    pdfPageNotes?: Array<{ pageNumber: number; title?: string; description?: string }>;
    masterPlanUrl?: string;
    socialMediaUrl?: string;
    socialMediaUrls?: string[];
    floorPlans?: Array<{ title: string; imageUrl: string }>;
    featureImages?: Array<{ title: string; imageUrl: string; showOnWebsite?: boolean }>;
  };
  totalUnits: number;
  availableUnits: number;
  bookedUnits: number;
  soldUnits: number;
  isPublishedOnWebsite: boolean;
  featuredOnWebsite: boolean;
  /** Public page design for this project; "inherit" = website default. */
  websiteTemplate?: "inherit" | "classic" | "launchpad" | "metro" | "skyline" | "prestige" | "complete" | "pdf";
  /** Project details and "Show on website" ticks (project form); see lib/projectContent. */
  pageContent?: Partial<ProjectPageContent>;
  /** Position among featured projects on the homepage and listing (1 = first). */
  homepageOrder?: number | null;
  isArchived?: boolean;
  /** Staff member who gets this project's website leads. */
  leadOwnerId?: Types.ObjectId | null;
  /** When staff last confirmed prices, availability and possession. */
  verifiedAt?: Date | null;
  /** Page actions by visitors (counts only). */
  engagement?: Partial<Record<ProjectTrackEvent, number>>;
  towers?: string[];
  seo?: {
    metaTitle?: string;
    metaDescription?: string;
    slug: string;
    /** Earlier web addresses: old links keep working. */
    previousSlugs?: string[];
  };
  createdById: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const ProjectSchema = new Schema<IProjectDocument>(
  {
    adminId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    projectId: {
      type: String,
      required: true,
      trim: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    developerName: {
      type: String,
      required: true,
      trim: true,
    },
    projectType: {
      type: String,
      default: "Residential",
    },
    location: {
      address: { type: String, required: true },
      city: { type: String, required: true },
      landmark: { type: String },
      pincode: { type: String },
      lat: { type: Number },
      lng: { type: Number },
      googleMapsEmbedUrl: { type: String, trim: true },
    },
    reraNumber: { type: String, trim: true },
    constructionStatus: {
      type: String,
      default: "Under Construction",
    },
    furnishing: { type: String, trim: true },
    launchDate: { type: Date },
    possessionDate: { type: Date },
    carpetArea: { type: Number },
    areaDescription: { type: String, trim: true, default: "" },
    pricingMode: {
      type: String,
      enum: ["overall", "per_sqft"],
      default: "overall",
    },
    price: { type: Number },
    pricePerUnitArea: { type: Number },
    priceNote: { type: String, trim: true, default: "" },
    amenities: [{ type: String, trim: true }],
    description: { type: String, default: "" },
    aboutUs: { type: String, trim: true, default: "" },
    media: {
      coverImage: { type: String },
      coverImageShowOnWebsite: { type: Boolean, default: true },
      images: [{ type: String }],
      videos: [{ type: String }],
      brochureUrl: { type: String },
      pdfPublicPages: [{ type: Number }],
      pdfShowcasePage: { type: Number },
      pdfPageNotes: [
        {
          pageNumber: { type: Number, required: true },
          title: { type: String, trim: true, default: "" },
          description: { type: String, trim: true, default: "" },
        },
      ],
      masterPlanUrl: { type: String },
      socialMediaUrl: { type: String, trim: true },
      socialMediaUrls: [{ type: String, trim: true }],
      floorPlans: [
        {
          title: { type: String, required: true },
          imageUrl: { type: String, required: true },
        },
      ],
      featureImages: [
        {
          title: { type: String, trim: true, default: "" },
          imageUrl: { type: String, trim: true, default: "" },
          showOnWebsite: { type: Boolean, default: true },
        },
      ],
    },
    totalUnits: { type: Number, default: 0 },
    availableUnits: { type: Number, default: 0 },
    bookedUnits: { type: Number, default: 0 },
    soldUnits: { type: Number, default: 0 },
    isPublishedOnWebsite: { type: Boolean, default: false, index: true },
    featuredOnWebsite: { type: Boolean, default: false },
    websiteTemplate: {
      type: String,
      enum: ["inherit", "classic", "launchpad", "metro", "skyline", "prestige", "complete", "pdf"],
      default: "inherit",
    },
    // cleaned by normalizePageContent() before every save
    pageContent: { type: Schema.Types.Mixed },
    homepageOrder: { type: Number, default: null },
    isArchived: { type: Boolean, default: false, index: true },
    leadOwnerId: { type: Schema.Types.ObjectId, ref: "User", default: null },
    verifiedAt: { type: Date, default: null },
    engagement: {
      view: { type: Number },
      brochure: { type: Number },
      priceList: { type: Number },
      plan: { type: Number },
      whatsapp: { type: Number },
      call: { type: Number },
    },
    towers: [{ type: String, trim: true }],
    seo: {
      metaTitle: { type: String },
      metaDescription: { type: String },
      slug: { type: String, trim: true, lowercase: true },
      previousSlugs: { type: [String], default: undefined },
    },
    createdById: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    isDeleted: { type: Boolean, default: false, index: true },
    deletedAt: { type: Date, default: null },
    deletedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
  },
  {
    timestamps: true,
  },
);

ProjectSchema.index({ adminId: 1, projectId: 1 }, { unique: true });
ProjectSchema.index({
  adminId: 1,
  isPublishedOnWebsite: 1,
  "location.city": 1,
});
ProjectSchema.index({ adminId: 1, "seo.slug": 1 });

if (process.env.NODE_ENV !== "production" && mongoose.models?.Project) {
  delete mongoose.models.Project;
}

export const Project: Model<IProjectDocument> =
  mongoose.models.Project ||
  mongoose.model<IProjectDocument>("Project", ProjectSchema);
