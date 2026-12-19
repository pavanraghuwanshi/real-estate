import mongoose from "mongoose";
import fs from "fs";
import path from "path";
import { StoredFile } from "@/models/StoredFile";

export function extractStoredFileId(url?: string | null): string | null {
  if (!url || typeof url !== "string") return null;
  const match = url.match(/\/api\/files\/([a-zA-Z0-9_-]+)/);
  return match ? match[1] : null;
}

/**
 * Deletes a file from MongoDB StoredFile and local disk (if present) by its
 * `/api/files/<id>` URL or raw ID. Safe to call on non-StoredFile URLs (no-op).
 */
export async function deleteStoredFileByUrl(url?: string | null): Promise<void> {
  const id = extractStoredFileId(url);
  if (!id) return;

  try {
    let stored: { _id: any; fileName?: string } | null = null;
    if (mongoose.Types.ObjectId.isValid(id)) {
      stored = await StoredFile.findByIdAndDelete(id).select("_id fileName").lean();
    } else {
      stored = await StoredFile.findOneAndDelete({ fileName: id }).select("_id fileName").lean();
    }

    const diskName = stored?.fileName || (!mongoose.Types.ObjectId.isValid(id) ? id : "");
    if (diskName) {
      const diskPaths = [
        path.join(process.cwd(), "public", "uploads", "invoices", diskName),
        path.join(process.cwd(), "public", "uploads", diskName),
      ];
      for (const p of diskPaths) {
        if (fs.existsSync(/*turbopackIgnore: true*/ p)) {
          fs.unlinkSync(/*turbopackIgnore: true*/ p);
        }
      }
    }
  } catch (err) {
    console.warn("deleteStoredFileByUrl warning:", err);
  }
}
