import { connectToDatabase } from "@/lib/mongodb/db";
import { resolveEffectivePropertyCategory } from "@/lib/propertyFormHelpers";
import {
  normalizePropertyWebsiteSections,
  type PropertyWebsiteSections,
} from "@/lib/propertyWebsiteSections";
import { normalizeSocialMediaUrls } from "@/lib/socialMediaUtils";
import { Property, IPropertyDocument } from "@/models/Property";
import { Project, IProjectDocument } from "@/models/Project";
import { ProjectUnit } from "@/models/ProjectUnit";
import { WebsiteSetting, IWebsiteSeoSettings } from "@/models/WebsiteSetting";
import { resolveTenantByHostname } from "@/services/domainService";
import { normalizeHostname } from "@/lib/domains/normalize";
import mongoose, { FilterQuery } from "mongoose";
import { formatLocationName } from "@/lib/portalUtils";
import {
  filterProjects,
  pickRelatedProjects,
  projectFacets,
  publicPageContent,
  resolveProjectCategory,
  resolveProjectStatus,
  sortProjects,
  type ProjectListFilters,
  type ProjectPageContent,
} from "@/lib/projectContent";

export interface PublicPropertyFilterParams {
  adminId?: string;
  category?: string;
  propertyType?: string;
  transactionType?: string;
  city?: string;
  bedrooms?: number | string;
  minPrice?: number | string;
  maxPrice?: number | string;
  featured?: boolean | string;
  search?: string;
  page?: number | string;
  limit?: number | string;
  sort?: string;
}

export interface SanitizedPublicProperty {
  id: string;
  propertyId: string;
  title: string;
  slug: string;
  propertyCategory: string;
  propertyType: string;
  transactionType: string;
  pricing: {
    price?: number;
    pricePerUnitArea?: number;
    pricingMode?: "overall" | "per_sqft";
    isNegotiable: boolean;
    monthlyRent?: number;
    securityDeposit?: number;
    maintenanceCharges?: number;
  };
  areaDetails: {
    carpetArea?: number;
    builtUpArea?: number;
    superBuiltUpArea?: number;
    plotArea?: number;
    areaUnit: string;
    areaDescription?: string;
  };
  aboutUs?: string;
  location: {
    address: string;
    landmark?: string;
    city: string;
    state?: string;
    pincode?: string;
    lat?: number;
    lng?: number;
    googleMapsEmbedUrl?: string;
  };
  residentialSpecs?: {
    bedrooms: number;
    bathrooms: number;
    balconies?: number;
    furnishing: string;
    facing?: string;
    floorNumber?: number;
    totalFloors?: number;
    parking?: string;
    ageOfProperty?: string;
    possessionStatus?: string;
    showFurnishingOnWebsite?: boolean;
    showBedroomsOnWebsite?: boolean;
    showBathroomsOnWebsite?: boolean;
  };
  commercialSpecs?: {
    ceilingHeight?: number;
    powerLoad?: string;
    washrooms?: number;
    lockInPeriodMonths?: number;
  };
  plotSpecs?: {
    roadWidth?: number;
    cornerPlot?: boolean;
    gatedLayout?: boolean;
    naStatus?: string;
  };
  investmentSpecs?: {
    currentMonthlyRent?: number;
    expectedAnnualRent?: number;
    grossYieldPercent?: number;
    lockInPeriodMonths?: number;
  };
  amenities: string[];
  media: {
    featuredImage?: string;
    images: string[];
    videos?: string[];
    floorPlans?: string[];
    brochureUrl?: string;
    brochureMimeType?: string;
    socialMediaUrl?: string;
    socialMediaUrls?: string[];
    floorPlanMaps?: Array<{
      floorName: string;
      floorNumber?: number;
      planImageUrl: string;
      hotspots?: Array<{
        id?: string;
        xPercent: number;
        yPercent: number;
        title: string;
        subtitle?: string;
        category?: string;
      }>;
    }>;
  };
  websiteSections?: PropertyWebsiteSections;
  featuredProperty: boolean;
  publishedAt?: string;
  project?: {
    id: string;
    name: string;
    developerName: string;
    reraNumber?: string;
  } | null;
  agency?: {
    adminId: string;
    agencySlug: string;
    agencyName: string;
    phone?: string;
    email?: string;
  } | null;
  createdAt: string;
}

export interface SanitizedPublicProject {
  id: string;
  projectId: string;
  name: string;
  slug: string;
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
  furnishing?: string;
  /** Off: no map on the page at all. */
  showMap: boolean;
  constructionStatus: string;
  launchDate?: string;
  possessionDate?: string;
  amenities: string[];
  description?: string;
  media: {
    coverImage?: string;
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
    featureImages?: Array<{ title: string; imageUrl: string }>;
  };
  totalUnits: number;
  availableUnits: number;
  carpetArea?: number;
  areaDescription?: string;
  pricingMode?: "overall" | "per_sqft";
  price?: number;
  pricePerUnitArea?: number;
  featuredOnWebsite: boolean;
  priceNote?: string;
  aboutUs?: string;
  websiteTemplate?: string;
  /** Residential, Commercial, Industrial, Warehousing, Investment (or the agency's own). */
  category: string;
  homepageOrder?: number;
  verifiedAt?: string;
  updatedAt?: string;
  metaTitle?: string;
  metaDescription?: string;
  content: ProjectPageContent;
  agency?: {
    adminId: string;
    agencySlug: string;
    agencyName: string;
    phone?: string;
    email?: string;
  } | null;
  createdAt: string;
}

export function resolveUserPublicSlug(admin: any): string {
  if (!admin || typeof admin !== "object") return "";
  if (
    admin.agencySlug &&
    typeof admin.agencySlug === "string" &&
    admin.agencySlug.trim()
  ) {
    return admin.agencySlug.trim();
  }
  if (
    admin.username &&
    typeof admin.username === "string" &&
    admin.username.trim()
  ) {
    return admin.username.trim();
  }
  const baseName = admin.agencyName || admin.name || "";
  if (typeof baseName === "string" && baseName.trim()) {
    return baseName.toLowerCase().replace(/[^a-z0-9]/g, "");
  }
  return "";
}

/**
 * Sanitizes an internal Property document into a safe, public-facing representation.
 * STRICT SECURITY GOVERNANCE:
 * Excludes owner personal identity (name, phone, WhatsApp, email, PAN, KYC docs),
 * internal ownerId, assignedEmployeeId, internal commission/brokerage terms, and internal notes.
 */
export function sanitizePublicProperty(doc: any): SanitizedPublicProperty {
  const property = doc.toObject ? doc.toObject() : doc;
  const vis = normalizePropertyWebsiteSections(
    property.publishing?.websiteSections,
  );
  const isRentOrLease = /rent|lease/i.test(String(property.transactionType || ""));
  const showPrice =
    vis.price && (isRentOrLease ? vis.monthlyRent : vis.salePrice);

  return {
    id: property._id.toString(),
    propertyId: property.propertyId,
    title: property.title,
    slug: property.publishing?.seo?.slug || property.propertyId.toLowerCase(),
    propertyCategory: resolveEffectivePropertyCategory(
      property.propertyType,
      property.propertyCategory,
    ),
    propertyType: property.propertyType,
    transactionType: property.transactionType,
    pricing: {
      price: showPrice ? property.pricing?.price : undefined,
      pricePerUnitArea:
        showPrice && vis.ratePerSqFt
          ? property.pricing?.pricePerUnitArea
          : undefined,
      pricingMode:
        property.pricing?.pricingMode === "per_sqft" ? "per_sqft" : "overall",
      isNegotiable: showPrice ? Boolean(property.pricing?.isNegotiable) : false,
      monthlyRent: showPrice ? property.pricing?.monthlyRent : undefined,
      securityDeposit: showPrice ? property.pricing?.securityDeposit : undefined,
      maintenanceCharges: showPrice
        ? property.pricing?.maintenanceCharges
        : undefined,
    },
    areaDetails: {
      carpetArea:
        vis.overview && vis.carpetArea
          ? property.areaDetails?.carpetArea
          : undefined,
      builtUpArea:
        vis.overview && vis.totalArea
          ? property.areaDetails?.builtUpArea
          : undefined,
      superBuiltUpArea:
        vis.overview && vis.totalArea
          ? property.areaDetails?.superBuiltUpArea
          : undefined,
      plotArea:
        vis.overview && vis.totalArea
          ? property.areaDetails?.plotArea
          : undefined,
      areaUnit: property.areaDetails?.areaUnit || "Sq. Ft.",
      areaDescription:
        vis.areaDescription &&
        typeof property.areaDetails?.areaDescription === "string"
          ? property.areaDetails.areaDescription
          : "",
    },
    aboutUs:
      vis.aboutUs && typeof property.aboutUs === "string"
        ? property.aboutUs
        : "",
    location: {
      address: vis.address ? property.location?.address || "" : "",
      landmark: vis.address ? property.location?.landmark : "",
      city: vis.city ? property.location?.city || "" : "",
      state: vis.city ? property.location?.state : "",
      pincode: vis.address ? property.location?.pincode : undefined,
      lat: vis.googleMaps ? property.location?.lat : undefined,
      lng: vis.googleMaps ? property.location?.lng : undefined,
      googleMapsEmbedUrl: vis.googleMaps
        ? property.location?.googleMapsEmbedUrl
        : undefined,
    },
    residentialSpecs: property.residentialSpecs
      ? {
          bedrooms: property.residentialSpecs.bedrooms,
          bathrooms: property.residentialSpecs.bathrooms,
          balconies: property.residentialSpecs.balconies,
          furnishing: property.residentialSpecs.furnishing,
          facing: property.residentialSpecs.facing,
          floorNumber: property.residentialSpecs.floorNumber,
          totalFloors: property.residentialSpecs.totalFloors,
          parking: property.residentialSpecs.parking,
          ageOfProperty: property.residentialSpecs.ageOfProperty,
          possessionStatus: property.residentialSpecs.possessionStatus,
          showFurnishingOnWebsite: property.residentialSpecs.showFurnishingOnWebsite !== false,
          showBedroomsOnWebsite: property.residentialSpecs.showBedroomsOnWebsite !== false,
          showBathroomsOnWebsite: property.residentialSpecs.showBathroomsOnWebsite !== false,
        }
      : undefined,
    commercialSpecs: property.commercialSpecs
      ? {
          ceilingHeight: property.commercialSpecs.ceilingHeight,
          powerLoad: property.commercialSpecs.powerLoad,
          washrooms: property.commercialSpecs.washrooms,
          lockInPeriodMonths: property.commercialSpecs.lockInPeriodMonths,
        }
      : undefined,
    plotSpecs: property.plotSpecs
      ? {
          roadWidth: property.plotSpecs.roadWidth,
          cornerPlot: property.plotSpecs.cornerPlot,
          gatedLayout: property.plotSpecs.gatedLayout,
          naStatus: property.plotSpecs.naStatus,
        }
      : undefined,
    investmentSpecs: property.investmentSpecs
      ? {
          currentMonthlyRent: property.investmentSpecs.currentMonthlyRent,
          expectedAnnualRent: property.investmentSpecs.expectedAnnualRent,
          grossYieldPercent: property.investmentSpecs.grossYieldPercent,
          lockInPeriodMonths: property.investmentSpecs.lockInPeriodMonths,
        }
      : undefined,
    amenities: property.amenities || [],
    websiteSections: normalizePropertyWebsiteSections(
      property.publishing?.websiteSections,
    ),
    media: (() => {
      const hiddenSet = new Set<string>(
        Array.isArray(property.media?.hiddenWebsiteImages)
          ? property.media.hiddenWebsiteImages
          : [],
      );
      const visibleImages = (
        Array.isArray(property.media?.images) ? property.media.images : []
      ).filter((url: string) => !hiddenSet.has(url));
      const rawFeatured = property.media?.featuredImage || "";
      const visibleFeatured =
        rawFeatured && !hiddenSet.has(rawFeatured)
          ? rawFeatured
          : visibleImages[0] || "";
      return {
        featuredImage: visibleFeatured,
        images: visibleImages,
        videos: property.media?.videos || [],
        floorPlans: property.media?.floorPlans || [],
        brochureUrl: property.media?.brochureUrl || "",
        brochureMimeType: property.media?.brochureMimeType || "",
        socialMediaUrl: property.media?.socialMediaUrl || "",
        socialMediaUrls: normalizeSocialMediaUrls(
          property.media?.socialMediaUrls,
          property.media?.socialMediaUrl,
        ),
        floorPlanMaps: (property.media?.floorPlanMaps || [])
          .filter((fpm: any) => fpm && fpm.showOnWebsite !== false)
          .map((fpm: any) => ({
        floorName: fpm.floorName || "Floor Plan",
        floorNumber: fpm.floorNumber,
        planImageUrl: fpm.planImageUrl,
        hotspots: (fpm.hotspots || []).map((h: any) => ({
          id: h.id || String(Math.random()),
          xPercent: Number(h.xPercent) || 0,
          yPercent: Number(h.yPercent) || 0,
          title: h.title || "",
          subtitle: h.subtitle || "",
          category: h.category || "",
        })),
      })),
      };
    })(),
    featuredProperty: Boolean(property.publishing?.featuredProperty),
    publishedAt: property.publishing?.publishedAt
      ? new Date(property.publishing.publishedAt).toISOString()
      : undefined,
    project: property.projectId
      ? {
          id: property.projectId._id
            ? property.projectId._id.toString()
            : property.projectId.toString(),
          name: property.projectId.name || "Linked Project",
          developerName:
            property.projectId.pageContent?.show?.developerName === false
              ? ""
              : property.projectId.developerName || "",
          reraNumber:
            property.projectId.pageContent?.show?.reraNumber === false
              ? undefined
              : property.projectId.reraNumber,
        }
      : null,
    agency: property.adminId && typeof property.adminId === "object"
      ? {
          adminId: property.adminId._id ? property.adminId._id.toString() : property.adminId.toString(),
          agencySlug: resolveUserPublicSlug(property.adminId),
          agencyName: property.adminId.agencyName || property.adminId.name || "",
          phone: property.adminId.mobile || "",
          email: property.adminId.email || "",
        }
      : property.adminId
      ? {
          adminId: property.adminId.toString(),
          agencySlug: "",
          agencyName: "",
        }
      : null,
    createdAt: property.createdAt
      ? new Date(property.createdAt).toISOString()
      : new Date().toISOString(),
  };
}

/**
 * Sanitizes an internal Project document for public consumption.
 */
export function sanitizePublicProject(doc: any): SanitizedPublicProject {
  const project = doc.toObject ? doc.toObject() : doc;
  const content = publicPageContent(project.pageContent);
  // "Show on website" ticks of the project form
  const { show } = content;
  const configPrices = content.configurations
    .map((c) => c.price)
    .filter((n): n is number => Boolean(n));

  return {
    id: project._id.toString(),
    projectId: project.projectId,
    name: project.name,
    slug: project.seo?.slug || project.projectId.toLowerCase(),
    developerName: show.developerName ? project.developerName : "",
    projectType: show.projectType ? project.projectType : "",
    location: {
      address: show.address ? project.location?.address || "" : "",
      city: show.city ? project.location?.city || "" : "",
      landmark: project.location?.landmark,
      pincode: project.location?.pincode,
      lat: show.map ? project.location?.lat : undefined,
      lng: show.map ? project.location?.lng : undefined,
      googleMapsEmbedUrl: show.map ? project.location?.googleMapsEmbedUrl : undefined,
    },
    showMap: show.map,
    reraNumber: show.reraNumber ? project.reraNumber : "",
    furnishing: show.furnishing ? project.furnishing || "" : "",
    constructionStatus: show.status ? resolveProjectStatus(content.status, project.constructionStatus) : "",
    category: show.category ? resolveProjectCategory(content.category, project.projectType) : "",
    launchDate: show.launchDate && project.launchDate
      ? new Date(project.launchDate).toISOString()
      : undefined,
    possessionDate: show.possessionDate && project.possessionDate
      ? new Date(project.possessionDate).toISOString()
      : undefined,
    amenities: show.amenities ? project.amenities || [] : [],
    description: show.description ? project.description : "",
    media: {
      coverImage:
        project.media?.coverImageShowOnWebsite !== false
          ? project.media?.coverImage
          : "",
      images:
        project.media?.coverImageShowOnWebsite !== false
          ? project.media?.images || []
          : [],
      videos: project.media?.videos || [],
      // the PDF design is made from this file, so there it is always needed
      brochureUrl:
        show.brochure || project.websiteTemplate === "pdf" ? project.media?.brochureUrl : "",
      pdfPublicPages: Array.isArray(project.media?.pdfPublicPages)
        ? project.media.pdfPublicPages.filter((n: any) => typeof n === "number" && n > 0)
        : [],
      pdfShowcasePage:
        typeof project.media?.pdfShowcasePage === "number" && project.media.pdfShowcasePage > 0
          ? project.media.pdfShowcasePage
          : 1,
      pdfPageNotes: Array.isArray(project.media?.pdfPageNotes)
        ? project.media.pdfPageNotes
            .filter((n: any) => typeof n?.pageNumber === "number" && n.pageNumber > 0)
            .map((n: any) => ({
              pageNumber: n.pageNumber,
              title: String(n.title || "").trim(),
              description: String(n.description || "").trim(),
            }))
        : [],
      masterPlanUrl: project.media?.masterPlanUrl,
      socialMediaUrl: show.socialMedia ? project.media?.socialMediaUrl || "" : "",
      socialMediaUrls: show.socialMedia
        ? normalizeSocialMediaUrls(project.media?.socialMediaUrls, project.media?.socialMediaUrl)
        : [],
      floorPlans: Array.isArray(project.media?.floorPlans)
        ? project.media.floorPlans.map((fp: any) => ({
            title: String(fp?.title || ""),
            imageUrl: String(fp?.imageUrl || ""),
          }))
        : [],
      featureImages: Array.isArray(project.media?.featureImages)
        ? project.media.featureImages
            .filter((f: any) => f && f.showOnWebsite !== false)
            .slice(0, 6)
            .map((f: any) => ({
              title: String(f?.title || ""),
              imageUrl: String(f?.imageUrl || ""),
              showOnWebsite: f?.showOnWebsite !== false,
            }))
        : [],
    },
    totalUnits: project.totalUnits || 0,
    availableUnits: project.availableUnits || 0,
    carpetArea: show.carpetArea && project.carpetArea ? Number(project.carpetArea) : undefined,
    areaDescription:
      show.areaDescription && typeof project.areaDescription === "string" ? project.areaDescription : "",
    pricingMode: project.pricingMode === "per_sqft" ? "per_sqft" : "overall",
    price: !show.price
      ? undefined
      : project.price
        ? Number(project.price)
        : project.pricingMode !== "per_sqft" && configPrices.length
          ? Math.min(...configPrices)
          : undefined,
    pricePerUnitArea:
      project.pricePerUnitArea && show.price
        ? Number(project.pricePerUnitArea)
        : undefined,
    featuredOnWebsite: Boolean(project.featuredOnWebsite),
    homepageOrder: project.homepageOrder || undefined,
    verifiedAt: show.verifiedAt && project.verifiedAt ? new Date(project.verifiedAt).toISOString() : undefined,
    updatedAt: project.updatedAt ? new Date(project.updatedAt).toISOString() : undefined,
    metaTitle: project.seo?.metaTitle || "",
    metaDescription: project.seo?.metaDescription || "",
    content,
    priceNote: show.priceNote && typeof project.priceNote === "string" ? project.priceNote : "",
    aboutUs: show.aboutUs && typeof project.aboutUs === "string" ? project.aboutUs : "",
    websiteTemplate: project.websiteTemplate || "inherit",
    agency: project.adminId && typeof project.adminId === "object"
      ? {
          adminId: project.adminId._id ? project.adminId._id.toString() : project.adminId.toString(),
          agencySlug: resolveUserPublicSlug(project.adminId),
          agencyName: project.adminId.agencyName || project.adminId.name || "",
          phone: project.adminId.mobile || "",
          email: project.adminId.email || "",
        }
      : project.adminId
      ? {
          adminId: project.adminId.toString(),
          agencySlug: "",
          agencyName: "",
        }
      : null,
    createdAt: project.createdAt
      ? new Date(project.createdAt).toISOString()
      : new Date().toISOString(),
  };
}

/**
 * SSR Service: Retrieves sanitized public properties matching web search filters.
 * Returns published properties (`publishing.publishOnWebsite === true`) that are not Archived or Deleted.
 */
export async function getPublicProperties(
  params: PublicPropertyFilterParams = {},
) {
  await connectToDatabase();

  const query: FilterQuery<IPropertyDocument> = {
    "publishing.publishOnWebsite": true,
    status: { $nin: ["Archived", "Deleted"] },
  };

  if (params.adminId) {
    query.adminId = params.adminId;
  }
  const toMultiRegex = (raw: string) => {
    const parts = raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length === 0) return null;
    if (parts.length === 1) {
      return new RegExp(`^\\s*${escapeRegExp(parts[0])}\\s*$`, "i");
    }
    return {
      $in: parts.map((p) => new RegExp(`^\\s*${escapeRegExp(p)}\\s*$`, "i")),
    };
  };
  if (params.category) {
    const catFilter = toMultiRegex(String(params.category));
    if (catFilter) query.propertyCategory = catFilter as any;
  }
  if (params.propertyType) {
    const typeFilter = toMultiRegex(String(params.propertyType));
    if (typeFilter) query.propertyType = typeFilter as any;
  }
  if (params.transactionType) {
    query.transactionType = params.transactionType;
  }
  if (params.city) {
    query["location.city"] = { $regex: new RegExp(`^\\s*${escapeRegExp(String(params.city).trim())}\\s*$`, "i") };
  }
  if (params.bedrooms !== undefined && params.bedrooms !== "") {
    query["residentialSpecs.bedrooms"] = Number(params.bedrooms);
  }
  if (params.featured === true || params.featured === "true") {
    query["publishing.featuredProperty"] = true;
  }

  // Price range filters
  if (params.minPrice || params.maxPrice) {
    const min = params.minPrice ? Number(params.minPrice) : 0;
    const max = params.maxPrice
      ? Number(params.maxPrice)
      : Number.MAX_SAFE_INTEGER;

    if (params.transactionType === "Rent") {
      query["pricing.monthlyRent"] = { $gte: min, $lte: max };
    } else {
      query["pricing.price"] = { $gte: min, $lte: max };
    }
  }

  // Text search on title, address, landmark, city
  if (params.search) {
    const s = params.search.trim();
    query.$or = [
      { title: { $regex: s, $options: "i" } },
      { "location.address": { $regex: s, $options: "i" } },
      { "location.landmark": { $regex: s, $options: "i" } },
      { "location.city": { $regex: s, $options: "i" } },
      { propertyType: { $regex: s, $options: "i" } },
    ];
  }

  const page = Math.max(1, Number(params.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(params.limit) || 12));
  const skip = (page - 1) * limit;

  // Sorting
  let sortOption: any = { "publishing.featuredProperty": -1, createdAt: -1 };
  if (params.sort === "price_asc") {
    sortOption = { "pricing.price": 1, "pricing.monthlyRent": 1 };
  } else if (params.sort === "price_desc") {
    sortOption = { "pricing.price": -1, "pricing.monthlyRent": -1 };
  } else if (params.sort === "newest") {
    sortOption = { createdAt: -1 };
  }

  const [docs, total] = await Promise.all([
    Property.find(query)
      .populate("projectId", "name developerName reraNumber pageContent.show")
      .populate("adminId", "name username agencySlug agencyName mobile email")
      .sort(sortOption)
      .skip(skip)
      .limit(limit)
      .lean(),
    Property.countDocuments(query),
  ]);

  // Enrich with official company/branding name from WebsiteSetting if available
  const adminIds = Array.from(
    new Set(
      docs
        .map((d: any) => d.adminId?._id?.toString() || d.adminId?.toString())
        .filter(Boolean),
    ),
  );
  if (adminIds.length > 0) {
    const settings = await WebsiteSetting.find({ adminId: { $in: adminIds } })
      .select("adminId branding.companyName contact.phone contact.email")
      .lean();
    const settingsMap = new Map(
      settings.map((s: any) => [s.adminId.toString(), s]),
    );
    for (const d of docs as any[]) {
      const aId = d.adminId?._id?.toString() || d.adminId?.toString();
      const s = settingsMap.get(aId);
      if (s?.branding?.companyName && d.adminId && typeof d.adminId === "object") {
        d.adminId.agencyName = s.branding.companyName;
      }
      if (s?.contact?.phone && d.adminId && typeof d.adminId === "object") {
        d.adminId.mobile = s.contact.phone;
      }
      if (s?.contact?.email && d.adminId && typeof d.adminId === "object") {
        d.adminId.email = s.contact.email;
      }
    }
  }

  const sanitized = docs.map((doc) => sanitizePublicProperty(doc));

  return {
    properties: sanitized,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
      hasMore: page * limit < total,
    },
  };
}

/**
 * Next.js 16 passes dynamic route params to page components URL-encoded
 * (e.g. "a,b" arrives as "a%2Cb"), while generateMetadata receives them
 * decoded. Match both the raw and the decoded value so slugs containing
 * special characters resolve, without changing behaviour for plain slugs.
 */
function slugLookupCandidates(slugOrId: string): string[] {
  const candidates = [slugOrId];
  try {
    const decoded = decodeURIComponent(slugOrId);
    if (decoded !== slugOrId) {
      candidates.push(decoded);
    }
  } catch {
    // Malformed percent-encoding: fall back to the raw value only.
  }
  return candidates;
}

/**
 * SSR Service: Retrieves a single sanitized public property by URL slug or ID.
 */
export async function getPublicPropertyBySlug(
  slugOrId: string,
  adminId?: string,
) {
  await connectToDatabase();

  const candidates = slugLookupCandidates(slugOrId);
  const query: FilterQuery<IPropertyDocument> = {
    "publishing.publishOnWebsite": true,
    // Same rule as the listings (getPublicProperties): every published property
    // that a card can link to (including Rented / Sold) must open.
    status: { $nin: ["Archived", "Deleted"] },
    $or: [
      { "publishing.seo.slug": { $in: candidates } },
      { propertyId: { $in: candidates } },
    ],
  };

  if (/^[0-9a-fA-F]{24}$/.test(slugOrId) && query.$or) {
    query.$or.push({ _id: slugOrId as any });
  }

  if (adminId !== undefined && adminId !== "") {
    if (!mongoose.Types.ObjectId.isValid(adminId)) {
      return null;
    }
    query.adminId = new mongoose.Types.ObjectId(adminId);
  }

  // Ensure User model is loaded for adminId population
  await import("@/models/User");

  const doc = await Property.findOne(query)
    .populate("projectId", "name developerName reraNumber pageContent.show")
    .populate("adminId", "name username agencySlug agencyName mobile email")
    .lean();

  if (!doc) {
    return null;
  }

  return sanitizePublicProperty(doc);
}

/** Upper limit of published projects read for one listing. */
const MAX_LISTED_PROJECTS = 1000;

/** Every published project of an agency (or of all agencies), cleaned for visitors. */
async function loadPublishedProjects(adminId?: string): Promise<SanitizedPublicProject[]> {
  await connectToDatabase();
  await import("@/models/User");

  const query: FilterQuery<IProjectDocument> = {
    isPublishedOnWebsite: true,
    isDeleted: { $ne: true },
    isArchived: { $ne: true },
  };
  if (adminId) query.adminId = adminId;

  const docs = await Project.find(query)
    .populate("adminId", "name username agencySlug agencyName mobile email")
    .sort({ featuredOnWebsite: -1, createdAt: -1 })
    .limit(MAX_LISTED_PROJECTS)
    .lean();

  // Enrich with official company/branding name from WebsiteSetting if available
  const adminIds = Array.from(
    new Set(
      docs
        .map((d: any) => d.adminId?._id?.toString() || d.adminId?.toString())
        .filter(Boolean),
    ),
  );
  if (adminIds.length > 0) {
    const settings = await WebsiteSetting.find({ adminId: { $in: adminIds } })
      .select("adminId branding.companyName contact.phone contact.email")
      .lean();
    const settingsMap = new Map(
      settings.map((s: any) => [s.adminId.toString(), s]),
    );
    for (const d of docs as any[]) {
      const aId = d.adminId?._id?.toString() || d.adminId?.toString();
      const s = settingsMap.get(aId);
      if (s?.branding?.companyName && d.adminId && typeof d.adminId === "object") {
        d.adminId.agencyName = s.branding.companyName;
      }
      if (s?.contact?.phone && d.adminId && typeof d.adminId === "object") {
        d.adminId.mobile = s.contact.phone;
      }
      if (s?.contact?.email && d.adminId && typeof d.adminId === "object") {
        d.adminId.email = s.contact.email;
      }
    }
  }

  return docs.map((doc) => sanitizePublicProject(doc));
}

/**
 * SSR Service: Retrieves sanitized public projects matching web search filters,
 * featured projects first in their homepage order. `facets` lists the filter
 * choices available across all of the agency's published projects.
 */
export async function getPublicProjects(
  params: ProjectListFilters & {
    adminId?: string;
    featured?: boolean | string;
    page?: number | string;
    limit?: number | string;
  } = {},
) {
  const all = await loadPublishedProjects(params.adminId);
  const onlyFeatured = params.featured === true || params.featured === "true";
  const matching = sortProjects(
    filterProjects(onlyFeatured ? all.filter((p) => p.featuredOnWebsite) : all, params),
  );

  const total = matching.length;
  const limit = Math.min(50, Math.max(1, Number(params.limit) || 12));
  const page = Math.max(1, Number(params.page) || 1);

  return {
    projects: matching.slice((page - 1) * limit, page * limit),
    facets: projectFacets(all),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
      hasMore: page * limit < total,
    },
  };
}

/** SSR Service: other projects of the same agency that suit a visitor of this one. */
export async function getRelatedPublicProjects(project: SanitizedPublicProject, limit = 3) {
  if (!project.agency?.adminId) return [];
  return pickRelatedProjects(project, await loadPublishedProjects(project.agency.adminId), limit);
}

/**
 * SSR Service: Retrieves a single sanitized public project by slug or ID.
 */
export async function getPublicProjectBySlug(
  slugOrId: string,
  adminId?: string,
) {
  await connectToDatabase();
  await import("@/models/User");

  const candidates = slugLookupCandidates(slugOrId);
  const query: FilterQuery<IProjectDocument> = {
    isPublishedOnWebsite: true,
    isDeleted: { $ne: true },
    isArchived: { $ne: true },
    $or: [
      { "seo.slug": { $in: candidates } },
      { "seo.previousSlugs": { $in: candidates } },
      { projectId: { $in: candidates } },
    ],
  };

  if (/^[0-9a-fA-F]{24}$/.test(slugOrId) && query.$or) {
    query.$or.push({ _id: slugOrId as any });
  }

  if (adminId !== undefined && adminId !== "") {
    if (!mongoose.Types.ObjectId.isValid(adminId)) {
      return null;
    }
    query.adminId = new mongoose.Types.ObjectId(adminId);
  }

  const doc = await Project.findOne(query)
    .populate("adminId", "name username agencySlug agencyName mobile email")
    .lean();

  if (!doc) {
    return null;
  }

  return sanitizePublicProject(doc);
}

export interface ResolvedAdminTenant {
  adminId: string;
  agencyName: string;
  agencySlug: string;
  customDomain?: string;
  hostname?: string;
  seo?: IWebsiteSeoSettings;
  settings?: any;
}

/**
 * Resolves an Admin tenant identity from host header or agency slug.
 * Matches:
 *  1. Custom domain (e.g. "apexrealty.com" or "properties.apexrealty.in")
 *  2. Subdomain (e.g. "apex.localhost:3000" or "apex.yourportal.com")
 *  3. Explicit agency slug / code
 */
export async function resolveAdminByHostOrSlug(
  hostOrSlug: string,
): Promise<ResolvedAdminTenant | null> {
  // An admin previewing their unpublished pages / menu sees the draft (siteDraftService).
  const { applyDraftPreview } = await import("@/services/siteDraftService");
  return applyDraftPreview(await resolveAdminByHostOrSlugLive(hostOrSlug));
}

async function resolveAdminByHostOrSlugLive(
  hostOrSlug: string,
): Promise<ResolvedAdminTenant | null> {
  if (!hostOrSlug) return null;

  // 0. Check AgencyDomain records first for custom domains
  const cleanHost = normalizeHostname(hostOrSlug) || hostOrSlug.split(":")[0].toLowerCase().trim();
  const domainTenant = await resolveTenantByHostname(cleanHost);
  if (domainTenant) {
    return {
      adminId: domainTenant.adminId,
      agencyName: domainTenant.agencyName,
      agencySlug: domainTenant.agencySlug,
      customDomain: domainTenant.hostname,
      hostname: domainTenant.hostname,
      seo: domainTenant.settings?.seo,
      settings: domainTenant.settings,
    };
  }

  await connectToDatabase();
  const { User } = await import("@/models/User");
  const { getWebsiteSettingsByAdminId } = await import("@/services/websiteSettingService");

  // 1. Direct custom domain match on User.customDomain
  const byCustomDomain = await User.findOne({
    customDomain: cleanHost,
    status: "active",
  })
    .select("_id name username agencyName agencySlug customDomain")
    .lean();

  if (byCustomDomain) {
    const adminId = byCustomDomain._id.toString();
    const settings = await getWebsiteSettingsByAdminId(adminId);
    return {
      adminId,
      agencyName: settings?.branding?.companyName || byCustomDomain.agencyName || byCustomDomain.name,
      agencySlug: resolveUserPublicSlug(byCustomDomain),
      customDomain: byCustomDomain.customDomain,
      hostname: byCustomDomain.customDomain || cleanHost,
      seo: settings?.seo,
      settings,
    };
  }

  // 2. Subdomain check (e.g. "apex.localhost" or "apex.portal.com")
  const parts = cleanHost.split(".");
  if (parts.length > 1) {
    const candidateSubdomain = parts[0];
    if (candidateSubdomain && candidateSubdomain !== "www" && candidateSubdomain !== "localhost") {
      const bySubdomain = await User.findOne({
        $or: [{ agencySlug: candidateSubdomain }, { username: candidateSubdomain }],
        status: "active",
      })
        .select("_id name username agencyName agencySlug customDomain")
        .lean();

      if (bySubdomain) {
        const adminId = bySubdomain._id.toString();
        const settings = await getWebsiteSettingsByAdminId(adminId);
        return {
          adminId,
          agencyName: settings?.branding?.companyName || bySubdomain.agencyName || bySubdomain.name,
          agencySlug: resolveUserPublicSlug(bySubdomain) || candidateSubdomain,
          customDomain: bySubdomain.customDomain,
          hostname: bySubdomain.customDomain || cleanHost,
          seo: settings?.seo,
          settings,
        };
      }
    }
  }

  // 3. Fallback direct match: agencySlug, username, name, email prefix, agencyName, or _id
  const isObjectId = mongoose.Types.ObjectId.isValid(cleanHost);
  let bySlug: any = await User.findOne({
    $or: [
      { agencySlug: cleanHost },
      { username: cleanHost },
      ...(isObjectId ? [{ _id: new mongoose.Types.ObjectId(cleanHost) }] : []),
      { name: { $regex: `^${cleanHost.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" } },
      { email: { $regex: `^${cleanHost.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}@`, $options: "i" } },
      { agencyName: { $regex: `^${cleanHost.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" } },
    ],
    status: "active",
  })
    .select("_id name username email agencyName agencySlug customDomain")
    .lean();

  if (!bySlug && !isObjectId && /^[a-z0-9]+$/.test(cleanHost)) {
    const activeCandidates = await User.find({ status: "active" })
      .select("_id name username email agencyName agencySlug customDomain")
      .lean();
    bySlug = activeCandidates.find(
      (u: any) => resolveUserPublicSlug(u).toLowerCase() === cleanHost,
    );
  }

  if (bySlug) {
    const adminId = bySlug._id.toString();
    const settings = await getWebsiteSettingsByAdminId(adminId);
    return {
      adminId,
      agencyName: settings?.branding?.companyName || bySlug.agencyName || bySlug.name,
      agencySlug: resolveUserPublicSlug(bySlug),
      customDomain: bySlug.customDomain,
      hostname: bySlug.customDomain || undefined,
      seo: settings?.seo,
      settings,
    };
  }

  return null;
}

/**
 * Fetch top 5 active cities/localities for an admin's published properties and projects.
 */
export async function getTopLocationsForTenant(adminId?: string): Promise<string[]> {
  try {
    await connectToDatabase();
    const isObjectId = adminId && mongoose.Types.ObjectId.isValid(adminId);
    const adminMatch = isObjectId ? { adminId: new mongoose.Types.ObjectId(adminId) } : {};

    // 1. Distinct cities from properties
    const propertyLocations = await Property.aggregate([
      {
        $match: {
          ...adminMatch,
          "publishing.publishOnWebsite": true,
          status: "Available",
        },
      },
      {
        $project: {
          city: "$location.city",
          landmark: "$location.landmark",
        },
      },
      {
        $facet: {
          cities: [
            { $match: { city: { $exists: true, $ne: "" } } },
            { $group: { _id: { $toLower: { $trim: { input: "$city" } } }, count: { $sum: 1 } } },
            { $sort: { count: -1 } },
            { $limit: 5 },
          ],
          landmarks: [
            { $match: { landmark: { $exists: true, $ne: "" } } },
            { $group: { _id: { $toLower: { $trim: { input: "$landmark" } } }, count: { $sum: 1 } } },
            { $sort: { count: -1 } },
            { $limit: 5 },
          ],
        },
      },
    ]);

    // 2. Distinct cities from projects
    const projectCities = await Project.aggregate([
      {
        $match: {
          ...adminMatch,
          isPublishedOnWebsite: true,
          // city unticked in the project form
          "pageContent.show.city": { $ne: false },
          "location.city": { $exists: true, $ne: "" },
        },
      },
      { $group: { _id: { $toLower: { $trim: { input: "$location.city" } } }, count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 5 },
    ]);

    // Keyed case-insensitively: "NAGPUR" / "Nagpur" / "NAgpur" show once as "Nagpur"
    const locationMap = new Map<string, string>();
    const locationSet = {
      add: (name: string) => {
        const display = formatLocationName(name);
        if (display && !locationMap.has(display.toLowerCase())) {
          locationMap.set(display.toLowerCase(), display);
        }
      },
      get size() {
        return locationMap.size;
      },
    };

    if (propertyLocations?.[0]?.cities) {
      for (const c of propertyLocations[0].cities) {
        if (c._id && typeof c._id === "string" && c._id.trim()) {
          locationSet.add(c._id.trim());
        }
      }
    }

    if (projectCities) {
      for (const pc of projectCities) {
        if (pc._id && typeof pc._id === "string" && pc._id.trim()) {
          locationSet.add(pc._id.trim());
        }
      }
    }

    // If fewer than 5, add prominent landmarks/localities
    if (locationSet.size < 5 && propertyLocations?.[0]?.landmarks) {
      for (const lm of propertyLocations[0].landmarks) {
        if (lm._id && typeof lm._id === "string" && lm._id.trim()) {
          locationSet.add(lm._id.trim());
          if (locationSet.size >= 5) break;
        }
      }
    }

    return Array.from(locationMap.values()).slice(0, 5);
  } catch (err) {
    console.error("getTopLocationsForTenant error:", err);
    return [];
  }
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
