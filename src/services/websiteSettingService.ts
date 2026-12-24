import { connectToDatabase } from "@/lib/mongodb/db";
import { normalizeRegulatory } from "@/lib/regulatory";
import {
  WebsiteSetting,
  IWebsiteSettingDocument,
} from "@/models/WebsiteSetting";
import { User } from "@/models/User";
import mongoose from "mongoose";
import { DEFAULT_LEAD_POPUP, normalizeLeadPopup } from "@/lib/leadPopup";
import { isProjectTemplateId } from "@/lib/projectTemplates";
import { normalizeTemplateContent } from "@/lib/templateContent";
import { DEFAULT_PAGE_LOADER, normalizePageLoader } from "@/lib/pageLoader";
import { normalizeOfficeBranches } from "@/lib/officeBranches";
import { normalizeHomeSections } from "@/lib/homeSections";
import { normalizeBlogPage } from "@/lib/blogPage";
import { normalizeSiteContent } from "@/lib/siteContent";

/**
 * `withDraft`: also return the unpublished draft (settingsDraft). Only the
 * website editor asks for it; public pages never get it (an admin preview
 * applies it via siteDraftService.applyDraftPreview).
 */
export async function getWebsiteSettingsByAdminId(adminId: string, opts: { withDraft?: boolean } = {}) {
  await connectToDatabase();
  const setting: any = await WebsiteSetting.findOne({
    adminId: new mongoose.Types.ObjectId(adminId),
  }).lean();

  if (setting) {
    if (!opts.withDraft) delete setting.settingsDraft;
    // Deep clone to a clean plain JSON object with no MongoDB ObjectIds or buffers
    return JSON.parse(
      JSON.stringify(setting, (key, value) => {
        if (value && typeof value === "object" && value._bsontype === "ObjectID") {
          return value.toString();
        }
        return value;
      })
    );
  }

  // Fallback to clean blank defaults (no pre-filled copy text)
  const adminUser = await User.findById(adminId).lean();
  const defaultObj = {
    adminId: adminId.toString(),
    branding: {
      companyName:
        adminUser?.agencyName || adminUser?.name || "",
      tagline: "",
      logoUrl: "",
    },
    hero: {
      eyebrowText: "",
      headline: "",
      subheadline: "",
      bannerType: "default_svg",
      customBannerUrl: "",
      coverImageUrl: "",
      coverAspectRatio: "auto",
      coverImageOpacity: 100,
      coverOverlayOpacity: 60,
      trustBadges: [],
    },
    contact: {
      address: "",
      city: "",
      pincode: "",
      phone: "",
      alternatePhone: "",
      email: "",
      whatsappNumber: "",
      googleMapsEmbedUrl: "",
      workingHours: "",
      latitude: undefined,
      longitude: undefined,
      branches: [],
    },
    socialLinks: {
      facebook: "",
      instagram: "",
      linkedin: "",
      youtube: "",
      twitter: "",
    },
    theme: {
      primaryColor: "#0e3b2e",
      deepColor: "#0b2d22",
      accentColor: "#b5822c",
      paperColor: "#f6f2ea",
    },
    regulatory: {
      badgeText: "",
      registrationNumber: "",
      disclaimerText: "",
    },
    footer: {
      aboutText: "",
      copyrightText: "",
      logoUrl: "",
    },
    aboutUs: {
      eyebrowText: "",
      headline: "",
      story: "",
      missionTitle: "",
      missionDescription: "",
      visionTitle: "",
      visionDescription: "",
      bannerImageUrl: "",
      yearsExperience: "",
      propertiesSoldCount: "",
      happyClientsCount: "",
      teamSizeCount: "",
      highlights: [],
    },
    newsItems: [],
    testimonials: [],
    googleReview: {
      qrImageUrl: "",
      reviewUrl: "",
      heading: "",
      description: "",
    },
    navbarVisibility: {
      home: true,
      buy: true,
      rent: true,
      properties: true,
      projects: true,
      about: true,
      testimonials: true,
      contact: true,
      listProperty: true,
      postRequirement: true,
    },
    homeTemplate: "template2",
    enable3dEffects: true,
    enableGuestPropertyListing: false,
    enableGuestListingBubble: true,
    enableGuestListingBanner: true,
    guestListingBubblePosition: "bottom",
    leadPopup: DEFAULT_LEAD_POPUP,
    greetingBubble: { enabled: true, title: "", text: "", button: "" },
    projectTemplate: "classic",
    templateContent: {},
    homeSections: normalizeHomeSections({}),
    blogPage: normalizeBlogPage({}),
    siteContent: normalizeSiteContent({}),
    pageLoader: DEFAULT_PAGE_LOADER,
  };

  return JSON.parse(JSON.stringify(defaultObj));
}

export async function upsertWebsiteSettings(
  adminId: string,
  payload: Partial<IWebsiteSettingDocument>,
) {
  await connectToDatabase();
  return WebsiteSetting.findOneAndUpdate(
    { adminId: new mongoose.Types.ObjectId(adminId) },
    { $set: buildWebsiteSettingsFields(payload) },
    { new: true, upsert: true, setDefaultsOnInsert: true, strict: false },
  ).lean();
}

/**
 * The cleaned settings fields a customizer save writes (live save, or the
 * draft that "Go live" publishes later). SEO is cleaned separately (lib/websiteSeo).
 */
export function buildWebsiteSettingsFields(payload: Partial<IWebsiteSettingDocument>): Record<string, any> {
  const existingHero = (payload.hero || {}) as Partial<IWebsiteSettingDocument["hero"]>;
  const clampChars = (val: unknown, max = 30) => {
    const str = String(val ?? "");
    return str.length > max ? str.slice(0, max) : str;
  };

  const clampRange = (val: unknown, min: number, max: number, fallback: number) => {
    const n = Number(val);
    return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : fallback;
  };

  const normalizedHero = {
    eyebrowText: clampChars(existingHero.eyebrowText, 30),
    headline: clampChars(existingHero.headline, 30),
    subheadline: clampChars(existingHero.subheadline, 30),
    bannerType: existingHero.bannerType || "default_svg",
    customBannerUrl: existingHero.customBannerUrl ?? "",
    coverImageUrl: existingHero.coverImageUrl ?? "",
    coverAspectRatio: existingHero.coverAspectRatio || "auto",
    coverImageOpacity:
      typeof existingHero.coverImageOpacity === "number"
        ? existingHero.coverImageOpacity
        : 100,
    coverOverlayOpacity:
      typeof existingHero.coverOverlayOpacity === "number"
        ? existingHero.coverOverlayOpacity
        : 60,
    coverFit: existingHero.coverFit === "contain" ? "contain" : "cover",
    coverPositionX: clampRange(existingHero.coverPositionX, 0, 100, 50),
    coverPositionY: clampRange(existingHero.coverPositionY, 0, 100, 50),
    coverZoom: clampRange(existingHero.coverZoom, 100, 250, 100),
    showHeroText: existingHero.showHeroText !== false,
    trustBadges: Array.isArray(existingHero.trustBadges)
      ? existingHero.trustBadges
          .map((b: any) => ({
            label: String(b?.label ?? "").trim().slice(0, 40),
            show: b?.show === true,
          }))
          .filter((b) => b.label)
          .slice(0, 3)
      : [],
  };

  const existingAbout = (payload.aboutUs || {}) as Partial<
    NonNullable<IWebsiteSettingDocument["aboutUs"]>
  >;
  const normalizedAboutUs = {
    eyebrowText: existingAbout.eyebrowText ?? "",
    headline: existingAbout.headline ?? "",
    story: existingAbout.story ?? "",
    missionTitle: existingAbout.missionTitle ?? "",
    missionDescription: existingAbout.missionDescription ?? "",
    visionTitle: existingAbout.visionTitle ?? "",
    visionDescription: existingAbout.visionDescription ?? "",
    bannerImageUrl: existingAbout.bannerImageUrl ?? "",
    yearsExperience: existingAbout.yearsExperience ?? "",
    propertiesSoldCount: existingAbout.propertiesSoldCount ?? "",
    happyClientsCount: existingAbout.happyClientsCount ?? "",
    teamSizeCount: existingAbout.teamSizeCount ?? "",
    highlights: Array.isArray(existingAbout.highlights)
      ? existingAbout.highlights.map((h) => ({
          title: h?.title ?? "",
          description: h?.description ?? "",
        }))
      : [],
  };

  const normalizedNewsItems = Array.isArray(payload.newsItems)
    ? payload.newsItems
        .map((item) => ({
          title: String(item?.title || "").trim(),
          category: String(item?.category || "").trim(),
          url: String(item?.url || "").trim(),
        }))
        .filter((item) => Boolean(item.url || item.title))
        .slice(0, 5)
    : [];

  const validCardStyles = new Set(["auto", "video", "dark_quote", "split_accent"]);
  const normalizedTestimonials = Array.isArray(payload.testimonials)
    ? payload.testimonials
        .map((item) => ({
          name: String(item?.name || "").trim(),
          designation: String(item?.designation || "").trim(),
          company: String(item?.company || "").trim(),
          description: String(item?.description || "").trim(),
          details: String(item?.details || "").trim(),
          videoUrl: String(item?.videoUrl || "").trim(),
          imageUrl: String(item?.imageUrl || "").trim(),
          cardStyle: validCardStyles.has(String(item?.cardStyle || ""))
            ? (item?.cardStyle as "auto" | "video" | "dark_quote" | "split_accent")
            : ("auto" as const),
        }))
        .filter((item) =>
          Boolean(item.name || item.description || item.videoUrl),
        )
        .slice(0, 10)
    : [];

  const existingNav = (payload.navbarVisibility || {}) as Record<
    string,
    unknown
  >;
  const normalizedNavbarVisibility = {
    home: existingNav.home !== false,
    buy: existingNav.buy !== false,
    rent: existingNav.rent !== false,
    properties: existingNav.properties !== false,
    projects: existingNav.projects !== false,
    about: existingNav.about !== false,
    testimonials: existingNav.testimonials !== false,
    // the Blog link is opt-in
    blog: existingNav.blog === true,
    contact: existingNav.contact !== false,
    listProperty: existingNav.listProperty !== false,
    postRequirement: existingNav.postRequirement !== false,
  };

  // Template Design 2 (3D) is the default when no valid template is chosen
  const normalizedHomeTemplate =
    payload.homeTemplate === "default" || payload.homeTemplate === "template1"
      ? payload.homeTemplate
      : "template2";
  const normalizedEnable3dEffects = payload.enable3dEffects !== false;
  const normalizedGuestListing = payload.enableGuestPropertyListing === true;
  const normalizedGuestListingBubble = payload.enableGuestListingBubble !== false;
  const normalizedGuestListingBanner = (payload as any).enableGuestListingBanner !== false;
  const normalizedGuestBubblePosition =
    payload.guestListingBubblePosition === "top" || payload.guestListingBubblePosition === "middle"
      ? payload.guestListingBubblePosition
      : "bottom";
  const normalizedLeadPopup = normalizeLeadPopup(payload.leadPopup);
  const gb: any = payload.greetingBubble || {};
  const gbText = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const normalizedGreetingBubble = {
    enabled: gb.enabled !== false,
    title: gbText(gb.title, 80),
    text: gbText(gb.text, 300),
    button: gbText(gb.button, 60),
  };
  const normalizedProjectTemplate = isProjectTemplateId(payload.projectTemplate)
    ? payload.projectTemplate
    : "classic";

  return {
    branding: payload.branding,
    hero: normalizedHero,
    contact: payload.contact
      ? { ...payload.contact, branches: normalizeOfficeBranches(payload.contact.branches) }
      : payload.contact,
    socialLinks: payload.socialLinks,
    theme: payload.theme,
    regulatory: normalizeRegulatory(payload.regulatory),
    footer: payload.footer,
    aboutUs: normalizedAboutUs,
    newsItems: normalizedNewsItems,
    testimonials: normalizedTestimonials,
    googleReview: {
      qrImageUrl: String((payload as any).googleReview?.qrImageUrl || "").trim(),
      reviewUrl: String((payload as any).googleReview?.reviewUrl || "").trim(),
      heading: String((payload as any).googleReview?.heading || "").trim(),
      description: String((payload as any).googleReview?.description || "").trim(),
    },
    navbarVisibility: normalizedNavbarVisibility,
    homeTemplate: normalizedHomeTemplate,
    enable3dEffects: normalizedEnable3dEffects,
    enableGuestPropertyListing: normalizedGuestListing,
    enableGuestListingBubble: normalizedGuestListingBubble,
    enableGuestListingBanner: normalizedGuestListingBanner,
    guestListingBubblePosition: normalizedGuestBubblePosition,
    leadPopup: normalizedLeadPopup,
    // left untouched when a save does not include it
    ...(payload.greetingBubble !== undefined ? { greetingBubble: normalizedGreetingBubble } : {}),
    projectTemplate: normalizedProjectTemplate,
    templateContent: normalizeTemplateContent(payload.templateContent),
    blogPage: normalizeBlogPage((payload as any).blogPage),
    // left untouched when a save does not include it
    ...(payload.homeSections !== undefined
      ? { homeSections: normalizeHomeSections(payload.homeSections) }
      : {}),
    ...(payload.siteContent !== undefined
      ? { siteContent: normalizeSiteContent(payload.siteContent, { forSaving: true }) }
      : {}),
    pageLoader: normalizePageLoader(payload.pageLoader),
  };
}
