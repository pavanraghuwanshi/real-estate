import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/mongodb/db";
import {
  GuestProperty,
  GuestPropertyStatus,
  IGuestPropertyDocument,
} from "@/models/GuestProperty";
import { Property } from "@/models/Property";
import { Owner } from "@/models/Owner";
import { User } from "@/models/User";
import { buildUrlSafeSlug } from "@/lib/slug";
import { shouldHideResidentialSpecsSection } from "@/lib/propertyFormHelpers";

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

export interface GuestPropertyListItem {
  _id: string;
  referenceId: string;
  status: GuestPropertyStatus;
  ownerName: string;
  ownerPhone: string;
  ownerEmail?: string;
  ownerWhatsApp?: string;
  ownerType: string;
  title: string;
  propertyCategory: string;
  propertyType: string;
  transactionType: string;
  price?: number;
  monthlyRent?: number;
  securityDeposit?: number;
  isNegotiable: boolean;
  area?: number;
  areaUnit: string;
  bedrooms?: number;
  bathrooms?: number;
  furnishing?: string;
  floorNumber?: number;
  totalFloors?: number;
  facing?: string;
  parking?: string;
  ageOfProperty?: string;
  possessionStatus?: string;
  address: string;
  landmark?: string;
  city: string;
  state?: string;
  pincode?: string;
  description?: string;
  amenities: string[];
  images: string[];
  adminNotes?: string;
  registeredAt?: string | null;
  statusChangedAt?: string | null;
  createdAt: string;
  linkedProperty: {
    _id: string;
    propertyId: string;
    status: string;
    publishOnWebsite: boolean;
    slug?: string;
    isDeleted: boolean;
  } | null;
}

export interface ActorContext {
  userId: string;
  roleSlug: string;
}

/* ------------------------------------------------------------------ */
/* Tenant scope                                                        */
/* ------------------------------------------------------------------ */

/**
 * Resolves which admin's guest queue the user may see.
 * Returns null for super admin (all tenants), otherwise the owning admin id.
 */
export async function resolveGuestScopeAdminId(
  userId: string,
  roleSlug: string,
): Promise<string | null> {
  if (roleSlug === "super_admin") return null;
  if (roleSlug === "admin") return String(userId);

  await connectToDatabase();
  const user = await User.findById(userId).select("parentAdminId").lean();
  const parent: any = user?.parentAdminId;
  if (!parent) return String(userId);
  return String(typeof parent === "object" && "_id" in parent ? parent._id : parent);
}

export function canAccessGuestRecord(
  scopeAdminId: string | null,
  record: Pick<IGuestPropertyDocument, "adminId">,
) {
  return scopeAdminId === null || String(record.adminId) === scopeAdminId;
}

/* ------------------------------------------------------------------ */
/* Listing                                                             */
/* ------------------------------------------------------------------ */

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function serialize(doc: any): GuestPropertyListItem {
  const linked = doc.linkedPropertyId && typeof doc.linkedPropertyId === "object" && "_id" in doc.linkedPropertyId
    ? doc.linkedPropertyId
    : null;

  return {
    _id: String(doc._id),
    referenceId: doc.referenceId,
    status: doc.status,
    ownerName: doc.ownerName,
    ownerPhone: doc.ownerPhone,
    ownerEmail: doc.ownerEmail || "",
    ownerWhatsApp: doc.ownerWhatsApp || "",
    ownerType: doc.ownerType || "Owner",
    title: doc.title,
    propertyCategory: doc.propertyCategory,
    propertyType: doc.propertyType,
    transactionType: doc.transactionType,
    price: doc.price ?? undefined,
    monthlyRent: doc.monthlyRent ?? undefined,
    securityDeposit: doc.securityDeposit ?? undefined,
    isNegotiable: Boolean(doc.isNegotiable),
    area: doc.area ?? undefined,
    areaUnit: doc.areaUnit || "Sq. Ft.",
    bedrooms: doc.bedrooms ?? undefined,
    bathrooms: doc.bathrooms ?? undefined,
    furnishing: doc.furnishing || "",
    floorNumber: doc.floorNumber ?? undefined,
    totalFloors: doc.totalFloors ?? undefined,
    facing: doc.facing || "",
    parking: doc.parking || "",
    ageOfProperty: doc.ageOfProperty || "",
    possessionStatus: doc.possessionStatus || "",
    address: doc.address,
    landmark: doc.landmark || "",
    city: doc.city,
    state: doc.state || "",
    pincode: doc.pincode || "",
    description: doc.description || "",
    amenities: Array.isArray(doc.amenities) ? doc.amenities : [],
    images: Array.isArray(doc.images) ? doc.images : [],
    adminNotes: doc.adminNotes || "",
    registeredAt: doc.registeredAt ? new Date(doc.registeredAt).toISOString() : null,
    statusChangedAt: doc.statusChangedAt ? new Date(doc.statusChangedAt).toISOString() : null,
    createdAt: new Date(doc.createdAt).toISOString(),
    linkedProperty: linked
      ? {
          _id: String(linked._id),
          propertyId: linked.propertyId,
          status: linked.status,
          publishOnWebsite: Boolean(linked.publishing?.publishOnWebsite),
          slug: linked.publishing?.seo?.slug || undefined,
          isDeleted: Boolean(linked.isDeleted),
        }
      : null,
  };
}

export async function getGuestProperties({
  scopeAdminId,
  status,
  search,
  page = 1,
  limit = 20,
}: {
  scopeAdminId: string | null;
  status?: string;
  search?: string;
  page?: number;
  limit?: number;
}) {
  await connectToDatabase();

  const base: Record<string, any> = {};
  if (scopeAdminId) base.adminId = new mongoose.Types.ObjectId(scopeAdminId);

  const query: Record<string, any> = { ...base };
  if (status && status !== "ALL") query.status = status;
  if (search?.trim()) {
    const rx = new RegExp(escapeRegex(search.trim()), "i");
    query.$or = [
      { title: rx },
      { referenceId: rx },
      { ownerName: rx },
      { ownerPhone: rx },
      { city: rx },
      { address: rx },
    ];
  }

  const safeLimit = Math.min(Math.max(limit, 1), 100);
  const safePage = Math.max(page, 1);

  const [docs, total, statusCounts] = await Promise.all([
    GuestProperty.find(query)
      .sort({ createdAt: -1 })
      .skip((safePage - 1) * safeLimit)
      .limit(safeLimit)
      .populate("linkedPropertyId", "propertyId status publishing isDeleted")
      .lean(),
    GuestProperty.countDocuments(query),
    GuestProperty.aggregate([
      { $match: base },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]),
  ]);

  const counts: Record<string, number> = { ALL: 0, Pending: 0, Registered: 0, Sold: 0, Inactive: 0 };
  for (const row of statusCounts) {
    counts[row._id] = row.count;
    counts.ALL += row.count;
  }

  return {
    items: docs.map(serialize),
    counts,
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.max(1, Math.ceil(total / safeLimit)),
    },
  };
}

export async function getGuestPropertyItem(id: string) {
  await connectToDatabase();
  const doc = await GuestProperty.findById(id)
    .populate("linkedPropertyId", "propertyId status publishing isDeleted")
    .lean();
  return doc ? serialize(doc) : null;
}

/* ------------------------------------------------------------------ */
/* Public submission                                                   */
/* ------------------------------------------------------------------ */

export async function generateGuestReferenceId(adminId: mongoose.Types.ObjectId) {
  const year = new Date().getFullYear();
  let n = (await GuestProperty.countDocuments({ adminId })) + 1;
  // Guard against gaps left by deletions
  for (let attempt = 0; attempt < 20; attempt++) {
    const referenceId = `GP-${year}-${String(n).padStart(4, "0")}`;
    const exists = await GuestProperty.exists({ adminId, referenceId });
    if (!exists) return referenceId;
    n++;
  }
  return `GP-${year}-${Date.now().toString().slice(-6)}`;
}

/* ------------------------------------------------------------------ */
/* Registration into the Properties Inventory                          */
/* ------------------------------------------------------------------ */

async function nextOwnerId(adminId: mongoose.Types.ObjectId) {
  const year = new Date().getFullYear();
  let n = (await Owner.countDocuments({ adminId })) + 1;
  for (let attempt = 0; attempt < 20; attempt++) {
    const ownerId = `OWN-${year}-${String(n).padStart(4, "0")}`;
    if (!(await Owner.exists({ adminId, ownerId }))) return ownerId;
    n++;
  }
  return `OWN-${year}-${Date.now().toString().slice(-6)}`;
}

async function nextPropertyId(adminId: mongoose.Types.ObjectId) {
  const year = new Date().getFullYear();
  let n = (await Property.countDocuments({ adminId })) + 1;
  for (let attempt = 0; attempt < 20; attempt++) {
    const propertyId = `PROP-${year}-${String(n).padStart(4, "0")}`;
    if (!(await Property.exists({ adminId, propertyId }))) return propertyId;
    n++;
  }
  return `PROP-${year}-${Date.now().toString().slice(-6)}`;
}

export function guestHasPublishablePrice(guest: Pick<IGuestPropertyDocument, "price" | "monthlyRent">) {
  return (guest.price ?? 0) > 0 || (guest.monthlyRent ?? 0) > 0;
}

function normalizeFurnishing(value?: string) {
  if (!value) return undefined;
  if (/^fully/i.test(value)) return "Fully-Furnished";
  if (/^semi/i.test(value)) return "Semi-Furnished";
  if (/^un/i.test(value)) return "Unfurnished";
  return undefined;
}

/**
 * Creates (or reuses) an Owner for the submitter and a Property record from the
 * guest submission, then links them. `publish` puts it live on the website.
 */
export async function registerGuestProperty(
  guest: IGuestPropertyDocument,
  actor: ActorContext,
  publish: boolean,
) {
  await connectToDatabase();
  const adminId = new mongoose.Types.ObjectId(String(guest.adminId));
  const actorId = new mongoose.Types.ObjectId(actor.userId);

  // 1. Owner: reuse by mobile within the same agency, else create
  let owner = await Owner.findOne({
    adminId,
    mobile: guest.ownerPhone,
    isDeleted: { $ne: true },
  });
  if (!owner) {
    owner = await Owner.create({
      adminId,
      ownerId: await nextOwnerId(adminId),
      name: guest.ownerName,
      mobile: guest.ownerPhone,
      whatsApp: guest.ownerWhatsApp || guest.ownerPhone,
      email: guest.ownerEmail || undefined,
      ownershipType: guest.ownerType === "Builder" ? "Builder" : "Individual",
      preferredContactMethod: "Call",
      notes: `Created from Guest Property submission ${guest.referenceId}`,
      documents: [],
      createdById: actorId,
    });
  }

  // 2. Property
  const hideResidential = shouldHideResidentialSpecsSection(guest.propertyType);
  const isRent = guest.transactionType !== "Sale";
  const isPlot = guest.propertyCategory === "Land";
  const images = Array.isArray(guest.images) ? guest.images : [];
  const finalPublish = publish && guestHasPublishablePrice(guest);

  const property = await Property.create({
    adminId,
    propertyId: await nextPropertyId(adminId),
    title: guest.title,
    propertyCategory: guest.propertyCategory,
    propertyType: guest.propertyType,
    transactionType: guest.transactionType,
    listingType: "Direct",
    status: "Available",
    ownerId: owner._id,
    pricing: {
      price: isRent ? undefined : guest.price,
      monthlyRent: isRent ? guest.monthlyRent : undefined,
      securityDeposit: isRent ? guest.securityDeposit : undefined,
      pricingMode: "overall",
      isNegotiable: Boolean(guest.isNegotiable),
    },
    areaDetails: {
      areaUnit: guest.areaUnit || "Sq. Ft.",
      ...(isPlot ? { plotArea: guest.area } : { builtUpArea: guest.area }),
    },
    location: {
      address: guest.address,
      landmark: guest.landmark || "",
      city: guest.city,
      state: guest.state || "",
      pincode: guest.pincode || "",
    },
    residentialSpecs: hideResidential
      ? undefined
      : {
          bedrooms: guest.bedrooms,
          bathrooms: guest.bathrooms,
          furnishing: normalizeFurnishing(guest.furnishing),
          facing: guest.facing || undefined,
          floorNumber: guest.floorNumber,
          totalFloors: guest.totalFloors,
          parking: guest.parking || undefined,
          ageOfProperty: guest.ageOfProperty || undefined,
          possessionStatus: guest.possessionStatus || undefined,
        },
    amenities: hideResidential ? [] : guest.amenities || [],
    aboutUs: guest.description || "",
    media: {
      featuredImage: images[0],
      images,
      videos: [],
      floorPlans: [],
    },
    publishing: {
      publishOnWebsite: finalPublish,
      featuredProperty: false,
      publishedAt: finalPublish ? new Date() : undefined,
      seo: { slug: buildUrlSafeSlug(guest.title).slice(0, 60) },
    },
    createdById: actorId,
  });

  const ownerPropCount = await Property.countDocuments({ ownerId: owner._id });
  await Owner.findByIdAndUpdate(owner._id, { totalPropertiesOwned: ownerPropCount });

  guest.status = "Registered";
  guest.linkedPropertyId = property._id;
  guest.linkedOwnerId = owner._id;
  guest.registeredAt = new Date();
  guest.registeredById = actorId;
  guest.statusChangedAt = new Date();
  await guest.save();

  return { property, owner, published: finalPublish };
}

/* ------------------------------------------------------------------ */
/* Status + publishing sync                                            */
/* ------------------------------------------------------------------ */

async function getLiveLinkedProperty(guest: IGuestPropertyDocument) {
  if (!guest.linkedPropertyId) return null;
  const property = await Property.findById(guest.linkedPropertyId);
  if (!property || property.isDeleted) return null;
  return property;
}

/**
 * Sold     -> linked property marked Sold and taken off the website.
 * Inactive -> linked property taken off the website (inventory status untouched).
 * Reactivate (Registered / Pending) -> linked property set back to Available.
 */
export async function setGuestPropertyStatus(
  guest: IGuestPropertyDocument,
  status: GuestPropertyStatus,
) {
  await connectToDatabase();
  const property = await getLiveLinkedProperty(guest);

  // Registered requires a live linked property; fall back to Pending otherwise
  let nextStatus: GuestPropertyStatus = status;
  if (status === "Registered" && !property) nextStatus = "Pending";
  if (status === "Pending" && property) nextStatus = "Registered";

  if (property) {
    if (nextStatus === "Sold") {
      property.status = guest.transactionType === "Rent"
        ? "Rented"
        : guest.transactionType === "Lease"
          ? "Leased"
          : "Sold";
      property.publishing.publishOnWebsite = false;
      property.publishing.unpublishReason = "Marked Sold from Guest Property";
    } else if (nextStatus === "Inactive") {
      property.publishing.publishOnWebsite = false;
      property.publishing.unpublishReason = "Marked Inactive from Guest Property";
    } else if (nextStatus === "Registered") {
      if (["Sold", "Rented", "Leased", "Blocked", "Archived"].includes(property.status)) {
        property.status = "Available";
      }
    }
    await property.save();
  }

  guest.status = nextStatus;
  guest.statusChangedAt = new Date();
  await guest.save();
  return { status: nextStatus, property };
}

export async function setGuestPropertyPublish(
  guest: IGuestPropertyDocument,
  publish: boolean,
) {
  await connectToDatabase();
  const property = await getLiveLinkedProperty(guest);
  if (!property) {
    throw new Error("This guest property is not registered in the inventory yet.");
  }

  if (publish) {
    const hasPrice =
      (property.pricing?.price ?? 0) > 0 ||
      (property.pricing?.pricePerUnitArea ?? 0) > 0 ||
      (property.pricing?.monthlyRent ?? 0) > 0;
    if (!hasPrice) {
      throw new Error("Cannot publish without a valid Sale Price or Monthly Rent. Edit the property in Properties Inventory first.");
    }
    if (["Sold", "Rented", "Leased", "Blocked", "Archived"].includes(property.status)) {
      property.status = "Available";
    }
    property.publishing.publishOnWebsite = true;
    property.publishing.publishedAt = new Date();
    property.publishing.unpublishReason = undefined;
    guest.status = "Registered";
    guest.statusChangedAt = new Date();
  } else {
    property.publishing.publishOnWebsite = false;
    property.publishing.unpublishReason = "Unpublished from Guest Property";
  }

  await property.save();
  await guest.save();
  return property;
}
