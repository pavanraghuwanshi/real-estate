import { NextRequest, NextResponse } from "next/server";
import path from "path";
import sharp from "sharp";
import { connectToDatabase } from "@/lib/mongodb/db";
import { StoredFile } from "@/models/StoredFile";
import {
  checkPublicRateLimit,
  getRequestIp,
  GUEST_LISTING_DISABLED_ERROR,
  isGuestListingEnabled,
  resolvePublicRequestAdminId,
} from "@/lib/publicTenant";

export const dynamic = "force-dynamic";

const IMAGE_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp", ".heic", ".heif", ".avif"]);
const MAX_SIZE = 8 * 1024 * 1024; // 8MB per photo

/**
 * POST /api/public/guest-properties/upload
 * Anonymous photo upload for the public "Register your property" form.
 * Images only; every image is re-encoded to WebP (which also strips any
 * embedded scripts/metadata) and stored in MongoDB, like /api/upload.
 */
export async function POST(request: NextRequest) {
  try {
    const ip = getRequestIp(request);
    if (!checkPublicRateLimit(`guest-upload:${ip}`, 40, 60 * 60 * 1000)) {
      return NextResponse.json(
        { success: false, error: "Upload limit reached. Please try again later." },
        { status: 429 },
      );
    }

    const formData = await request.formData();

    // Only agencies that enabled "Register your property" accept guest photos
    const tenant = await resolvePublicRequestAdminId(request, {
      adminId: formData.get("adminId")?.toString(),
      agencySlug: formData.get("agencySlug")?.toString(),
    });
    if (!tenant.adminId || !(await isGuestListingEnabled(tenant.adminId))) {
      return NextResponse.json(
        { success: false, error: tenant.adminId ? GUEST_LISTING_DISABLED_ERROR : tenant.error },
        { status: tenant.adminId ? 403 : 404 },
      );
    }

    const file = formData.get("file") as File | null;
    if (!file) {
      return NextResponse.json({ success: false, error: "No file provided" }, { status: 400 });
    }

    const ext = path.extname(file.name || "").toLowerCase();
    if (!IMAGE_EXTENSIONS.has(ext) && !(file.type || "").startsWith("image/")) {
      return NextResponse.json(
        { success: false, error: "Only photos (JPG, PNG, WEBP, HEIC) are allowed." },
        { status: 400 },
      );
    }
    if (file.type === "image/svg+xml" || ext === ".svg") {
      return NextResponse.json({ success: false, error: "SVG files are not allowed." }, { status: 400 });
    }
    if (file.size > MAX_SIZE) {
      return NextResponse.json({ success: false, error: "Each photo must be under 8MB." }, { status: 400 });
    }

    let buffer: Buffer;
    try {
      buffer = await sharp(Buffer.from(await file.arrayBuffer()))
        .rotate()
        .resize({ width: 2000, height: 2000, fit: "inside", withoutEnlargement: true })
        .webp({ quality: 82 })
        .toBuffer();
    } catch {
      return NextResponse.json(
        { success: false, error: "This file could not be read as an image." },
        { status: 400 },
      );
    }

    await connectToDatabase();
    const baseName =
      path.basename(file.name || "photo", ext).replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 50) || "photo";

    const stored = await StoredFile.create({
      fileName: `guest_${baseName}_${Date.now()}.webp`,
      mimeType: "image/webp",
      data: buffer.toString("base64"),
      size: buffer.length,
    });

    return NextResponse.json({
      success: true,
      data: { fileUrl: `/api/files/${stored._id.toString()}`, size: buffer.length },
    });
  } catch (error: any) {
    console.error("POST /api/public/guest-properties/upload error:", error);
    return NextResponse.json({ success: false, error: "Failed to upload photo" }, { status: 500 });
  }
}
