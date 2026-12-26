import mongoose, { Document, Schema, Types } from "mongoose";

export interface IWebsiteSeoPages {
  homeTitle?: string;
  homeDescription?: string;
  propertiesTitle?: string;
  propertiesDescription?: string;
  projectsTitle?: string;
  projectsDescription?: string;
  contactTitle?: string;
  contactDescription?: string;
}

export interface IWebsiteSeoSettings {
  metaTitle?: string;
  metaDescription?: string;
  keywords?: string;
  ogImageUrl?: string;
  faviconUrl?: string;
  googleSiteVerification?: string;
  robotsIndex?: boolean;
  pages?: IWebsiteSeoPages;
}

export interface IWebsiteTestimonialItem {
  name: string;
  designation?: string;
  company?: string;
  description: string;
  details?: string;
  videoUrl?: string;
  imageUrl?: string;
  cardStyle?: "auto" | "video" | "dark_quote" | "split_accent";
}

export interface IWebsiteNavbarVisibility {
  home?: boolean;
  buy?: boolean;
  rent?: boolean;
  properties?: boolean;
  projects?: boolean;
  about?: boolean;
  testimonials?: boolean;
  /** Blog page link: off unless switched on. */
  blog?: boolean;
  contact?: boolean;
  listProperty?: boolean;
  /** "Post Your Requirement" button in the header. */
  postRequirement?: boolean;
}

export interface IWebsiteSettingDocument extends Document {
  adminId: Types.ObjectId;
  branding: {
    logoUrl?: string;
    companyName?: string;
    tagline?: string;
  };
  hero: {
    eyebrowText?: string;
    headline?: string;
    subheadline?: string;
    bannerType: "default_svg" | "custom_image";
    customBannerUrl?: string;
    coverImageUrl?: string;
    coverAspectRatio?: "auto" | "21:9" | "16:9" | "16:5" | "3:1";
    coverImageOpacity?: number;
    coverOverlayOpacity?: number;
    coverFit?: "cover" | "contain";
    coverPositionX?: number;
    coverPositionY?: number;
    coverZoom?: number;
    showHeroText?: boolean;
    /** A badge is shown on the website only when `show` is true. */
    trustBadges?: Array<{ label: string; show?: boolean }>;
  };
  contact: {
    address?: string;
    city?: string;
    pincode?: string;
    phone?: string;
    alternatePhone?: string;
    email?: string;
    whatsappNumber?: string;
    googleMapsEmbedUrl?: string;
    workingHours?: string;
    latitude?: number;
    longitude?: number;
    /** Branch offices; `address` above is the head office. */
    branches?: Array<{ name: string; address: string; phone?: string; mapUrl?: string }>;
  };
  socialLinks: {
    facebook?: string;
    instagram?: string;
    linkedin?: string;
    youtube?: string;
    twitter?: string;
  };
  theme: {
    primaryColor?: string; // Default #0e3b2e
    deepColor?: string;    // Default #0b2d22
    accentColor?: string;  // Default #b5822c (brass)
    paperColor?: string;   // Default #f6f2ea
  };
  regulatory: {
    badgeText?: string;        // Default "MahaRERA Approved Partner"
    registrationNumber?: string;
    disclaimerText?: string;
  };
  footer: {
    aboutText?: string;
    copyrightText?: string;
    logoUrl?: string;
  };
  aboutUs?: {
    eyebrowText?: string;
    headline?: string;
    story?: string;
    missionTitle?: string;
    missionDescription?: string;
    visionTitle?: string;
    visionDescription?: string;
    bannerImageUrl?: string;
    yearsExperience?: string;
    propertiesSoldCount?: string;
    happyClientsCount?: string;
    teamSizeCount?: string;
    highlights?: Array<{ title: string; description: string }>;
  };
  newsItems?: Array<{
    title: string;
    category?: string;
    url: string;
  }>;
  testimonials?: IWebsiteTestimonialItem[];
  googleReview?: {
    qrImageUrl?: string;
    reviewUrl?: string;
    heading?: string;
    description?: string;
  };
  navbarVisibility?: IWebsiteNavbarVisibility;
  homeTemplate?: "default" | "template1" | "template2";
  /** Interactive 3D effects for template2 (treated as enabled unless false). */
  enable3dEffects?: boolean;
  /** "Register your property for free" banner, bubble and form on the public site (off unless enabled). */
  enableGuestPropertyListing?: boolean;
  /** Floating "Register your property" pop-up card on the left edge (only active when enableGuestPropertyListing is true). */
  enableGuestListingBubble?: boolean;
  /** "Register your property free" banner on the home page (only when enableGuestPropertyListing is true). */
  enableGuestListingBanner?: boolean;
  /** Vertical spot of the "Register your property" bubble on the left edge. */
  guestListingBubblePosition?: "top" | "middle" | "bottom";
  /** Default design for project detail pages (projects may override). */
  projectTemplate?: "classic" | "launchpad" | "metro" | "skyline" | "prestige" | "complete";
  /** "Hi there 👋" greeting bubble above the contact dock (desktop). Empty texts keep the standard wording. */
  greetingBubble?: { enabled?: boolean; title?: string; text?: string; button?: string };
  /** Property-suggestion pop-up shown after a visitor stays on a page. */
  leadPopup?: {
    enabled?: boolean;
    position?: "right" | "left";
    delaySeconds?: number;
    badgeText?: string;
    headline?: string;
    highlightText?: string;
    subtitle?: string;
    benefits?: Array<{ label: string; icon: string }>;
  };
  /** Per-line wording overrides for the home templates (see lib/templateContent). */
  templateContent?: Record<string, string>;
  /** Extra home page sections: Latest Properties, Services, Verticals, Collaborations, Presence, Clients (see lib/homeSections). */
  homeSections?: Record<string, any>;
  /** Blog page heading and picture (see lib/blogPage). */
  blogPage?: Record<string, any>;
  /** Footer links to the agency's own legal pages; set when they are saved (see services/agencyLegalService). */
  legalLinks?: { privacy?: boolean; terms?: boolean; privacyLabel?: string; termsLabel?: string };
  /** Signature Showcase template content: top bar, menu, extra home/about/contact/footer content and custom pages (see lib/siteContent). */
  siteContent?: Record<string, any>;
  /** Unpublished customizer changes ({ fields, updatedAt }); visitors never see it, only an admin preview. Go live copies fields in. */
  settingsDraft?: Record<string, any> | null;
  /** Earlier live versions (newest first, max 5): { id, label, fields, liveFrom, liveUntil }. */
  settingsHistory?: Array<Record<string, any>>;
  /** When the current live version went live, and its optional name (used when it moves to history). */
  liveSince?: Date | string | null;
  liveName?: string;
  /** Full-screen loader on the public website (see lib/pageLoader). */
  pageLoader?: {
    useThemeColors?: boolean;
    primaryColor?: string;
    accentColor?: string;
    backgroundColor?: string;
    eyebrow?: string;
    message?: string;
    tagline?: string;
  };
  seo?: IWebsiteSeoSettings;
  createdAt: Date;
  updatedAt: Date;
}

const WebsiteSettingSchema = new Schema<IWebsiteSettingDocument>(
  {
    adminId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
      index: true,
    },
    branding: {
      logoUrl: { type: String, trim: true, default: "" },
      companyName: { type: String, trim: true, default: "" },
      tagline: { type: String, trim: true, default: "" },
    },
    hero: {
      eyebrowText: { type: String, trim: true, default: "" },
      headline: { type: String, trim: true, default: "" },
      subheadline: { type: String, trim: true, default: "" },
      bannerType: {
        type: String,
        enum: ["default_svg", "custom_image"],
        default: "default_svg",
      },
      customBannerUrl: { type: String, trim: true, default: "" },
      coverImageUrl: { type: String, trim: true, default: "" },
      coverAspectRatio: {
        type: String,
        enum: ["auto", "21:9", "16:9", "16:5", "3:1"],
        default: "auto",
      },
      coverImageOpacity: { type: Number, min: 0, max: 100, default: 100 },
      coverOverlayOpacity: { type: Number, min: 0, max: 100, default: 60 },
      coverFit: { type: String, enum: ["cover", "contain"], default: "cover" },
      coverPositionX: { type: Number, min: 0, max: 100, default: 50 },
      coverPositionY: { type: Number, min: 0, max: 100, default: 50 },
      coverZoom: { type: Number, min: 100, max: 250, default: 100 },
      showHeroText: { type: Boolean, default: true },
      trustBadges: [
        {
          label: { type: String, trim: true },
          show: { type: Boolean, default: false },
        },
      ],
    },
    contact: {
      address: { type: String, trim: true, default: "" },
      city: { type: String, trim: true, default: "" },
      pincode: { type: String, trim: true, default: "" },
      phone: { type: String, trim: true, default: "" },
      alternatePhone: { type: String, trim: true, default: "" },
      email: { type: String, trim: true, default: "" },
      whatsappNumber: { type: String, trim: true, default: "" },
      googleMapsEmbedUrl: { type: String, trim: true, default: "" },
      workingHours: { type: String, trim: true, default: "" },
      latitude: { type: Number },
      longitude: { type: Number },
      branches: [
        {
          _id: false,
          name: { type: String, trim: true, default: "" },
          address: { type: String, trim: true, default: "" },
          phone: { type: String, trim: true, default: "" },
          mapUrl: { type: String, trim: true, default: "" },
        },
      ],
    },
    socialLinks: {
      facebook: { type: String, trim: true, default: "" },
      instagram: { type: String, trim: true, default: "" },
      linkedin: { type: String, trim: true, default: "" },
      youtube: { type: String, trim: true, default: "" },
      twitter: { type: String, trim: true, default: "" },
    },
    theme: {
      primaryColor: { type: String, trim: true, default: "#0e3b2e" },
      deepColor: { type: String, trim: true, default: "#0b2d22" },
      accentColor: { type: String, trim: true, default: "#b5822c" },
      paperColor: { type: String, trim: true, default: "#f6f2ea" },
    },
    regulatory: {
      badgeText: { type: String, trim: true, default: "" },
      registrationNumber: { type: String, trim: true, default: "" },
      disclaimerText: { type: String, trim: true, default: "" },
    },
    footer: {
      aboutText: { type: String, trim: true, default: "" },
      copyrightText: { type: String, trim: true, default: "" },
      logoUrl: { type: String, trim: true, default: "" },
    },
    aboutUs: {
      eyebrowText: { type: String, trim: true, default: "" },
      headline: { type: String, trim: true, default: "" },
      story: { type: String, trim: true, default: "" },
      missionTitle: { type: String, trim: true, default: "" },
      missionDescription: { type: String, trim: true, default: "" },
      visionTitle: { type: String, trim: true, default: "" },
      visionDescription: { type: String, trim: true, default: "" },
      bannerImageUrl: { type: String, trim: true, default: "" },
      yearsExperience: { type: String, trim: true, default: "" },
      propertiesSoldCount: { type: String, trim: true, default: "" },
      happyClientsCount: { type: String, trim: true, default: "" },
      teamSizeCount: { type: String, trim: true, default: "" },
      highlights: [
        {
          title: { type: String, trim: true, default: "" },
          description: { type: String, trim: true, default: "" },
        },
      ],
    },
    newsItems: [
      {
        title: { type: String, trim: true, default: "" },
        category: { type: String, trim: true, default: "" },
        url: { type: String, trim: true, default: "" },
      },
    ],
    testimonials: [
      {
        name: { type: String, trim: true, default: "" },
        designation: { type: String, trim: true, default: "" },
        company: { type: String, trim: true, default: "" },
        description: { type: String, trim: true, default: "" },
        details: { type: String, trim: true, default: "" },
        videoUrl: { type: String, trim: true, default: "" },
        imageUrl: { type: String, trim: true, default: "" },
        cardStyle: {
          type: String,
          enum: ["auto", "video", "dark_quote", "split_accent"],
          default: "auto",
        },
      },
    ],
    googleReview: {
      qrImageUrl: { type: String, trim: true, default: "" },
      reviewUrl: { type: String, trim: true, default: "" },
      heading: { type: String, trim: true, default: "" },
      description: { type: String, trim: true, default: "" },
    },
    homeTemplate: {
      type: String,
      enum: ["default", "template1", "template2"],
      default: "template2",
    },
    enable3dEffects: { type: Boolean, default: true },
    enableGuestPropertyListing: { type: Boolean, default: false },
    enableGuestListingBubble: { type: Boolean, default: true },
    enableGuestListingBanner: { type: Boolean, default: true },
    guestListingBubblePosition: {
      type: String,
      enum: ["top", "middle", "bottom"],
      default: "bottom",
    },
    projectTemplate: {
      type: String,
      enum: ["classic", "launchpad", "metro", "skyline", "prestige", "complete"],
      default: "classic",
    },
    greetingBubble: {
      enabled: { type: Boolean, default: true },
      title: { type: String, trim: true, maxlength: 80 },
      text: { type: String, trim: true, maxlength: 300 },
      button: { type: String, trim: true, maxlength: 60 },
    },
    leadPopup: {
      enabled: { type: Boolean, default: true },
      position: { type: String, enum: ["right", "left"], default: "right" },
      delaySeconds: { type: Number, default: 10, min: 3, max: 120 },
      badgeText: { type: String, trim: true },
      headline: { type: String, trim: true },
      highlightText: { type: String, trim: true },
      subtitle: { type: String, trim: true },
      benefits: {
        type: [
          {
            _id: false,
            label: { type: String, trim: true },
            icon: { type: String, trim: true },
          },
        ],
        default: undefined,
      },
    },
    templateContent: { type: Schema.Types.Mixed, default: {} },
    homeSections: { type: Schema.Types.Mixed, default: {} },
    blogPage: { type: Schema.Types.Mixed, default: {} },
    legalLinks: {
      privacy: { type: Boolean, default: false },
      terms: { type: Boolean, default: false },
      // footer link names: the page titles written in Legal Pages
      privacyLabel: { type: String, trim: true, default: "" },
      termsLabel: { type: String, trim: true, default: "" },
    },
    siteContent: { type: Schema.Types.Mixed, default: {} },
    settingsDraft: { type: Schema.Types.Mixed, default: null },
    settingsHistory: { type: [Schema.Types.Mixed], default: [] },
    liveSince: { type: Date, default: null },
    liveName: { type: String, default: "" },
    pageLoader: {
      useThemeColors: { type: Boolean, default: true },
      primaryColor: { type: String, trim: true },
      accentColor: { type: String, trim: true },
      backgroundColor: { type: String, trim: true },
      eyebrow: { type: String, trim: true },
      message: { type: String, trim: true },
      tagline: { type: String, trim: true },
    },
    navbarVisibility: {
      home: { type: Boolean, default: true },
      buy: { type: Boolean, default: true },
      rent: { type: Boolean, default: true },
      properties: { type: Boolean, default: true },
      projects: { type: Boolean, default: true },
      about: { type: Boolean, default: true },
      testimonials: { type: Boolean, default: true },
      blog: { type: Boolean, default: false },
      contact: { type: Boolean, default: true },
      listProperty: { type: Boolean, default: true },
      postRequirement: { type: Boolean, default: true },
    },
    seo: {
      metaTitle: { type: String, trim: true, default: "" },
      metaDescription: { type: String, trim: true, default: "" },
      keywords: { type: String, trim: true, default: "" },
      ogImageUrl: { type: String, trim: true, default: "" },
      faviconUrl: { type: String, trim: true, default: "" },
      googleSiteVerification: { type: String, trim: true, default: "" },
      robotsIndex: { type: Boolean, default: true },
      pages: {
        homeTitle: { type: String, trim: true, default: "" },
        homeDescription: { type: String, trim: true, default: "" },
        propertiesTitle: { type: String, trim: true, default: "" },
        propertiesDescription: { type: String, trim: true, default: "" },
        projectsTitle: { type: String, trim: true, default: "" },
        projectsDescription: { type: String, trim: true, default: "" },
        contactTitle: { type: String, trim: true, default: "" },
        contactDescription: { type: String, trim: true, default: "" },
      },
    },
  },
  {
    timestamps: true,
  }
);

if (process.env.NODE_ENV !== "production" && mongoose.models?.WebsiteSetting) {
  delete mongoose.models.WebsiteSetting;
}

export const WebsiteSetting: mongoose.Model<IWebsiteSettingDocument> =
  mongoose.models.WebsiteSetting ||
  mongoose.model<IWebsiteSettingDocument>("WebsiteSetting", WebsiteSettingSchema);

