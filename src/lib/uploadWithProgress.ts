export interface UploadedAssetResult {
  fileUrl: string;
  fileName: string;
  mimeType: string;
  size: number;
}

const COMPRESS_THRESHOLD_BYTES = 2.5 * 1024 * 1024; // 2.5 MB
const MAX_IMAGE_DIMENSION = 2560;

/**
 * Compresses large raster images in the browser using Canvas before uploading
 * (e.g. a 10 MB photo shrinks to ~1-3 MB), keeping SVG/GIF/PDF untouched.
 */
async function compressImageBeforeUpload(file: File): Promise<File> {
  if (typeof window === "undefined" || typeof document === "undefined") return file;
  const type = (file.type || "").toLowerCase();
  const isRasterImage =
    type.startsWith("image/") &&
    !type.includes("svg") &&
    !type.includes("gif");
  if (!isRasterImage || file.size <= COMPRESS_THRESHOLD_BYTES) {
    return file;
  }

  try {
    const objectUrl = URL.createObjectURL(file);
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("Image decode failed"));
      image.src = objectUrl;
    });
    URL.revokeObjectURL(objectUrl);

    let { naturalWidth: w, naturalHeight: h } = img;
    if (!w || !h) return file;

    if (w > MAX_IMAGE_DIMENSION || h > MAX_IMAGE_DIMENSION) {
      const ratio = Math.min(MAX_IMAGE_DIMENSION / w, MAX_IMAGE_DIMENSION / h);
      w = Math.round(w * ratio);
      h = Math.round(h * ratio);
    }

    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, w, h);

    const toBlob = (mime: string, q: number) =>
      new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, mime, q));

    let blob = await toBlob("image/webp", 0.9);
    if (!blob || blob.size > 8 * 1024 * 1024) {
      const retry = await toBlob("image/webp", 0.85);
      if (retry) blob = retry;
    }
    if (!blob || blob.size >= file.size) {
      return file;
    }

    const baseName = file.name.replace(/\.[^.]+$/, "") || "image";
    return new File([blob], `${baseName}.webp`, {
      type: "image/webp",
      lastModified: Date.now(),
    });
  } catch {
    return file;
  }
}

/**
 * Uploads a single file to /api/upload using XMLHttpRequest so callers can
 * render smooth 0% -> 100% progress feedback.
 */
export function uploadFileWithProgress(
  file: File,
  onProgress?: (percent: number) => void,
): Promise<UploadedAssetResult> {
  return new Promise((resolve, reject) => {
    onProgress?.(0);
    compressImageBeforeUpload(file)
      .then((preparedFile) => {
        const xhr = new XMLHttpRequest();
        const formData = new FormData();
        formData.append("file", preparedFile);

        xhr.open("POST", "/api/upload");

        xhr.upload.onprogress = (event) => {
          if (!onProgress) return;
          if (event.lengthComputable && event.total > 0) {
            const pct = Math.min(
              99,
              Math.max(1, Math.round((event.loaded / event.total) * 100)),
            );
            onProgress(pct);
          } else {
            onProgress(50);
          }
        };

        xhr.onload = () => {
          try {
            const json = JSON.parse(xhr.responseText || "{}");
            if (xhr.status >= 200 && xhr.status < 300 && json?.data?.fileUrl) {
              onProgress?.(100);
              resolve({
                fileUrl: json.data.fileUrl,
                fileName: json.data.fileName || preparedFile.name,
                mimeType:
                  json.data.mimeType ||
                  preparedFile.type ||
                  "application/octet-stream",
                size: json.data.size || preparedFile.size,
              });
            } else {
              reject(new Error(json?.error || `Failed to upload ${preparedFile.name}`));
            }
          } catch {
            reject(new Error(`Invalid upload response for ${preparedFile.name}`));
          }
        };

        xhr.onerror = () => {
          reject(new Error(`Network error while uploading ${preparedFile.name}`));
        };

        xhr.send(formData);
      })
      .catch(reject);
  });
}

export function isPdfAsset(url?: string | null, mimeType?: string | null): boolean {
  if (mimeType && mimeType.toLowerCase().includes("pdf")) return true;
  if (!url) return false;
  return /\.pdf(\?|#|$)/i.test(url);
}

export function withDownloadQuery(url: string): string {
  if (!url) return "";
  if (url.startsWith("/api/files/")) {
    return url.includes("?") ? `${url}&download=1` : `${url}?download=1`;
  }
  return url;
}
