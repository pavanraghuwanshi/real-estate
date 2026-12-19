import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb/db";
import { StoredFile } from "@/models/StoredFile";
import { getAuthenticatedContext } from "@/lib/auth/session";
import { deleteStoredFileByUrl } from "@/lib/storedFileCleanup";
import mongoose from "mongoose";
import fs from "fs";
import path from "path";

export const dynamic = "force-dynamic";

const MIME_TYPES: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".avif": "image/avif",
  ".bmp": "image/bmp",
  ".tiff": "image/tiff",
  ".tif": "image/tiff",
  ".pdf": "application/pdf",
  ".doc": "application/msword",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    if (!id) {
      return new NextResponse("File ID required", { status: 400 });
    }
    const disposition =
      req.nextUrl.searchParams.get("download") === "1" ? "attachment" : "inline";

    await connectToDatabase();
    let stored = null;

    if (mongoose.Types.ObjectId.isValid(id)) {
      stored = await StoredFile.findById(id).lean();
    }
    if (!stored) {
      stored = await StoredFile.findOne({ fileName: id }).lean();
    }

    if (!stored) {
      // Check local disk fallback in public/uploads/invoices or public/uploads
      const diskPaths = [
        path.join(process.cwd(), "public", "uploads", "invoices", id),
        path.join(process.cwd(), "public", "uploads", id),
      ];
      for (const p of diskPaths) {
        if (fs.existsSync(/*turbopackIgnore: true*/ p)) {
          const buffer = fs.readFileSync(/*turbopackIgnore: true*/ p);
          const ext = path.extname(p).toLowerCase();
          const mime = MIME_TYPES[ext] || "application/octet-stream";
          return new NextResponse(buffer, {
            status: 200,
            headers: {
              "Content-Type": mime,
              "Content-Length": buffer.length.toString(),
              "Cache-Control": "public, max-age=31536000, immutable",
              "Content-Disposition": `${disposition}; filename="${id}"`,
            },
          });
        }
      }
      return new NextResponse("File not found", { status: 404 });
    }

    // Convert stored base64 string back into binary buffer
    const base64Data = stored.data.includes(";base64,")
      ? stored.data.split(";base64,")[1]
      : stored.data;
    const buffer = Buffer.from(base64Data, "base64");

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": stored.mimeType || "application/octet-stream",
        "Content-Length": buffer.length.toString(),
        "Cache-Control": "public, max-age=31536000, immutable",
        "Content-Disposition": `${disposition}; filename="${stored.fileName}"`,
      },
    });
  } catch (error: any) {
    console.error("GET /api/files/[id] error:", error);
    return new NextResponse("Internal Server Error", { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const authContext = await getAuthenticatedContext(req);
    if (!authContext) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    if (!id) {
      return NextResponse.json({ success: false, error: "File ID required" }, { status: 400 });
    }

    await connectToDatabase();
    if (mongoose.Types.ObjectId.isValid(id)) {
      const existing = await StoredFile.findById(id).select("uploadedById").lean();
      if (existing) {
        const isOwner = existing.uploadedById?.toString() === authContext.user._id;
        const isAdminRole = ["super_admin", "admin"].includes(authContext.role.slug);
        if (!isOwner && !isAdminRole) {
          return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
        }
      }
    }

    await deleteStoredFileByUrl(`/api/files/${id}`);
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("DELETE /api/files/[id] error:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to delete file" },
      { status: 500 },
    );
  }
}
