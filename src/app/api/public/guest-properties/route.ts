import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { z } from "zod";
import { connectToDatabase } from "@/lib/mongodb/db";
import { GuestProperty } from "@/models/GuestProperty";
import { generateGuestReferenceId } from "@/services/guestPropertyService";
import {
  checkPublicRateLimit,
  getRequestIp,
  GUEST_LISTING_DISABLED_ERROR,
  isGuestListingEnabled,
  resolvePublicRequestAdminId,
} from "@/lib/publicTenant";
import { GUEST_MAX_IMAGES, guestCategoryHasRooms } from "@/lib/guestProperty";

export const dynamic = "force-dynamic";

const optionalNumber = z.preprocess(
  (v) => (v === "" || v === null || v === undefined ? undefined : Number(v)),
  z.number().finite().nonnegative().optional(),
);
const optionalText = (max = 200) =>
  z.preprocess(
    (v) => (typeof v === "string" ? v.trim() : v),
    z.string().max(max).optional(),
  );

const submissionSchema = z.object({
  adminId: z.string().optional(),
  agencySlug: z.string().optional(),

  ownerName: z.string().trim().min(2, "Your name is required").max(120),
  ownerPhone: z
    .string()
    .trim()
    .regex(/^[+\d][\d\s-]{6,18}$/, "Enter a valid mobile number"),
  ownerEmail: z.preprocess(
    (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
    z.string().trim().email("Enter a valid email").max(160).optional(),
  ),
  ownerWhatsApp: optionalText(25),
  ownerType: z.enum(["Owner", "Builder", "Agent"]).default("Owner"),

  title: z.string().trim().min(3, "Property title is required").max(150),
  propertyCategory: z.enum(["Residential", "Commercial", "Land", "Special Investment"]),
  propertyType: z.string().trim().min(1, "Property type is required").max(60),
  transactionType: z.enum(["Sale", "Rent", "Lease"]),

  price: optionalNumber,
  monthlyRent: optionalNumber,
  securityDeposit: optionalNumber,
  isNegotiable: z.boolean().optional().default(false),

  area: optionalNumber,
  areaUnit: z.string().trim().max(20).default("Sq. Ft."),

  bedrooms: optionalNumber,
  bathrooms: optionalNumber,
  furnishing: optionalText(30),
  floorNumber: optionalNumber,
  totalFloors: optionalNumber,
  facing: optionalText(30),
  parking: optionalText(60),
  ageOfProperty: optionalText(40),
  possessionStatus: optionalText(40),

  address: z.string().trim().min(3, "Address is required").max(300),
  landmark: optionalText(150),
  city: z.string().trim().min(2, "City is required").max(80),
  state: optionalText(80),
  pincode: optionalText(12),

  description: optionalText(3000),
  amenities: z.array(z.string().trim().max(60)).max(40).optional().default([]),
  images: z
    .array(z.string().regex(/^\/api\/files\/[a-f0-9]{24}$/i, "Invalid image reference"))
    .max(GUEST_MAX_IMAGES)
    .optional()
    .default([]),

  // Honeypot: real visitors never fill this hidden field
  website: z.string().optional(),
});

/**
 * POST /api/public/guest-properties
 * Public "Register your property for free" submission from the agency website.
 * Lands in the admin's Guest Property queue as "Pending".
 */
export async function POST(request: NextRequest) {
  try {
    const ip = getRequestIp(request);
    if (!checkPublicRateLimit(`guest-submit:${ip}`, 5, 60 * 60 * 1000)) {
      return NextResponse.json(
        { success: false, error: "Too many submissions. Please try again later." },
        { status: 429 },
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = submissionSchema.safeParse(body);
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      return NextResponse.json(
        { success: false, error: first?.message || "Invalid submission" },
        { status: 400 },
      );
    }
    const data = parsed.data;

    if (data.website) {
      // Silently accept bot submissions without storing them
      return NextResponse.json({ success: true, data: { referenceId: "GP-RECEIVED" } }, { status: 201 });
    }

    const isRent = data.transactionType !== "Sale";
    if (isRent ? !data.monthlyRent : !data.price) {
      return NextResponse.json(
        {
          success: false,
          error: isRent ? "Monthly rent is required." : "Expected price is required.",
        },
        { status: 400 },
      );
    }

    const tenant = await resolvePublicRequestAdminId(request, {
      adminId: data.adminId,
      agencySlug: data.agencySlug,
    });
    if (!tenant.adminId) {
      return NextResponse.json(
        { success: false, error: tenant.error || "Agency could not be identified." },
        { status: 404 },
      );
    }

    if (!(await isGuestListingEnabled(tenant.adminId))) {
      return NextResponse.json(
        { success: false, error: GUEST_LISTING_DISABLED_ERROR },
        { status: 403 },
      );
    }

    await connectToDatabase();
    const adminId = new mongoose.Types.ObjectId(tenant.adminId);
    const hasRooms = guestCategoryHasRooms(data.propertyCategory);

    const record = await GuestProperty.create({
      adminId,
      referenceId: await generateGuestReferenceId(adminId),
      status: "Pending",
      ownerName: data.ownerName,
      ownerPhone: data.ownerPhone,
      ownerEmail: data.ownerEmail,
      ownerWhatsApp: data.ownerWhatsApp || undefined,
      ownerType: data.ownerType,
      title: data.title,
      propertyCategory: data.propertyCategory,
      propertyType: data.propertyType,
      transactionType: data.transactionType,
      price: isRent ? undefined : data.price,
      monthlyRent: isRent ? data.monthlyRent : undefined,
      securityDeposit: isRent ? data.securityDeposit : undefined,
      isNegotiable: data.isNegotiable,
      area: data.area,
      areaUnit: data.areaUnit || "Sq. Ft.",
      bedrooms: hasRooms ? data.bedrooms : undefined,
      bathrooms: hasRooms ? data.bathrooms : undefined,
      furnishing: hasRooms ? data.furnishing : undefined,
      floorNumber: data.floorNumber,
      totalFloors: data.totalFloors,
      facing: data.facing,
      parking: data.parking,
      ageOfProperty: data.ageOfProperty,
      possessionStatus: data.possessionStatus,
      address: data.address,
      landmark: data.landmark,
      city: data.city,
      state: data.state,
      pincode: data.pincode,
      description: data.description || "",
      amenities: hasRooms ? data.amenities : [],
      images: Array.from(new Set(data.images)),
      submitterIp: ip,
    });

    return NextResponse.json(
      { success: true, data: { referenceId: record.referenceId } },
      { status: 201 },
    );
  } catch (error: any) {
    console.error("POST /api/public/guest-properties error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to submit your property. Please try again." },
      { status: 500 },
    );
  }
}
