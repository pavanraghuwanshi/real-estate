"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  ImageIcon,
  Loader2,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";

export interface PdfPageNote {
  pageNumber: number;
  title?: string;
  description?: string;
}

interface PdfPageSelectorProps {
  brochureUrl: string;
  selectedPages: number[];
  onChangeSelectedPages: (pages: number[]) => void;
  showcasePage?: number;
  onChangeShowcasePage?: (pageNum: number) => void;
  pageNotes?: PdfPageNote[];
  onChangePageNotes?: (notes: PdfPageNote[]) => void;
  onSetCoverImage: (imageUrl: string) => void;
}

interface ThumbItem {
  pageNumber: number;
  thumbUrl: string | null;
  previewUrl: string | null;
}

export function PdfPageSelector({
  brochureUrl,
  selectedPages,
  onChangeSelectedPages,
  showcasePage = 1,
  onChangeShowcasePage,
  pageNotes = [],
  onChangePageNotes,
  onSetCoverImage,
}: PdfPageSelectorProps) {
  const [thumbs, setThumbs] = useState<ThumbItem[]>([]);
  const [activeSlide, setActiveSlide] = useState<number>(1);
  const [isPdf, setIsPdf] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState<number>(0);
  const [settingCoverPage, setSettingCoverPage] = useState<number | null>(null);
  const pdfDocRef = useRef<any>(null);
  const lastTempCoverUrlRef = useRef<string | null>(null);

  useEffect(() => {
    if (!brochureUrl) {
      setThumbs([]);
      setIsPdf(false);
      setLoading(false);
      return;
    }

    let cancelled = false;

    async function loadPages() {
      setLoading(true);
      setLoadError(null);
      setThumbs([]);
      setIsPdf(false);
      setActiveSlide(1);

      try {
        const res = await fetch(brochureUrl);
        if (!res.ok) {
          throw new Error(`Could not load brochure (${res.status})`);
        }
        const contentType = (res.headers.get("content-type") || "").toLowerCase();
        const buffer = await res.arrayBuffer();
        const bytes = new Uint8Array(buffer);

        const isPdfMagic =
          bytes.length >= 4 &&
          bytes[0] === 0x25 &&
          bytes[1] === 0x50 &&
          bytes[2] === 0x44 &&
          bytes[3] === 0x46;

        if (!isPdfMagic && !contentType.includes("pdf")) {
          setIsPdf(false);
          setLoading(false);
          return;
        }

        if (cancelled) return;
        setIsPdf(true);

        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

        const pdfDoc = await pdfjs.getDocument({ data: bytes }).promise;
        if (cancelled) {
          await pdfDoc.destroy();
          return;
        }
        pdfDocRef.current = pdfDoc;

        const total = pdfDoc.numPages;
        setThumbs(
          Array.from({ length: total }, (_, idx) => ({
            pageNumber: idx + 1,
            thumbUrl: null,
            previewUrl: null,
          })),
        );
        setLoading(false);

        for (let n = 1; n <= total; n++) {
          if (cancelled) break;
          const page = await pdfDoc.getPage(n);
          const vp0 = page.getViewport({ scale: 1 });
          const previewScale = Math.min(1.5, 760 / Math.max(vp0.width, vp0.height));
          const viewport = page.getViewport({ scale: previewScale });
          const canvas = document.createElement("canvas");
          canvas.width = Math.max(1, Math.floor(viewport.width));
          canvas.height = Math.max(1, Math.floor(viewport.height));
          const ctx = canvas.getContext("2d");
          if (!ctx || cancelled) break;
          await page.render({ canvasContext: ctx, viewport, canvas }).promise;
          const previewUrl = canvas.toDataURL("image/webp", 0.85);

          const thumbCanvas = document.createElement("canvas");
          const tScale = Math.min(1, 180 / Math.max(canvas.width, canvas.height));
          thumbCanvas.width = Math.max(1, Math.round(canvas.width * tScale));
          thumbCanvas.height = Math.max(1, Math.round(canvas.height * tScale));
          const tCtx = thumbCanvas.getContext("2d");
          if (tCtx) {
            tCtx.drawImage(canvas, 0, 0, thumbCanvas.width, thumbCanvas.height);
          }
          const thumbUrl = thumbCanvas.toDataURL("image/webp", 0.72);

          if (!cancelled) {
            setThumbs((prev) =>
              prev.map((item) =>
                item.pageNumber === n ? { ...item, thumbUrl, previewUrl } : item,
              ),
            );
          }
        }
      } catch (err: any) {
        console.warn("PdfPageSelector load error:", err);
        if (!cancelled) {
          setLoadError(err?.message || "Unable to read PDF pages.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadPages();

    return () => {
      cancelled = true;
      if (pdfDocRef.current) {
        pdfDocRef.current.destroy?.().catch(() => {});
        pdfDocRef.current = null;
      }
    };
  }, [brochureUrl, retryKey]);

  const MAX_PUBLIC_PAGES = 5;

  const togglePage = (pageNum: number) => {
    const exists = selectedPages.includes(pageNum);
    if (!exists && selectedPages.length >= MAX_PUBLIC_PAGES) {
      toast.error(`You can select up to ${MAX_PUBLIC_PAGES} pages for the public gallery.`);
      return;
    }
    const next = exists
      ? selectedPages.filter((p) => p !== pageNum)
      : [...selectedPages, pageNum].sort((a, b) => a - b);
    onChangeSelectedPages(next);
  };

  const getPageNote = (pageNum: number): PdfPageNote => {
    return (
      pageNotes.find((n) => n.pageNumber === pageNum) || {
        pageNumber: pageNum,
        title: "",
        description: "",
      }
    );
  };

  const updatePageNote = (pageNum: number, patch: { title?: string; description?: string }) => {
    if (!onChangePageNotes) return;
    const existing = pageNotes.find((n) => n.pageNumber === pageNum);
    const merged: PdfPageNote = {
      pageNumber: pageNum,
      title: patch.title !== undefined ? patch.title : existing?.title || "",
      description:
        patch.description !== undefined ? patch.description : existing?.description || "",
    };
    const without = pageNotes.filter((n) => n.pageNumber !== pageNum);
    if (!merged.title?.trim() && !merged.description?.trim()) {
      onChangePageNotes(without);
    } else {
      onChangePageNotes([...without, merged].sort((a, b) => a.pageNumber - b.pageNumber));
    }
  };

  const handleSetAsCover = async (pageNum: number) => {
    if (!pdfDocRef.current) return;
    try {
      setSettingCoverPage(pageNum);
      const page = await pdfDocRef.current.getPage(pageNum);
      const viewport = page.getViewport({ scale: 1.8 });
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.floor(viewport.width));
      canvas.height = Math.max(1, Math.floor(viewport.height));
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas context unavailable");

      await page.render({ canvasContext: ctx, viewport, canvas }).promise;

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/webp", 0.9),
      );
      if (!blob) throw new Error("Failed to render cover image");

      const file = new File([blob], `pdf-cover-page-${pageNum}.webp`, {
        type: "image/webp",
      });
      const fd = new FormData();
      fd.append("file", file);

      const uploadRes = await fetch("/api/upload", {
        method: "POST",
        body: fd,
      });
      const json = await uploadRes.json();
      if (!uploadRes.ok || !json?.data?.fileUrl) {
        throw new Error(json?.error || "Cover upload failed");
      }

      const prevTempUrl = lastTempCoverUrlRef.current;
      if (prevTempUrl && prevTempUrl.startsWith("/api/files/") && prevTempUrl !== json.data.fileUrl) {
        fetch(prevTempUrl, { method: "DELETE" }).catch(() => {});
      }
      lastTempCoverUrlRef.current = json.data.fileUrl;

      onSetCoverImage(json.data.fileUrl);
      toast.success(`Page ${pageNum} set as project cover / banner image`);
    } catch (err: any) {
      toast.error(err?.message || "Failed to set cover image from PDF page");
    } finally {
      setSettingCoverPage(null);
    }
  };

  if (!brochureUrl) return null;

  if (!loading && loadError) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3 flex items-center justify-between gap-2">
        <span className="text-xs text-rose-700">{loadError}</span>
        <button
          type="button"
          onClick={() => setRetryKey((k) => k + 1)}
          className="rounded-md border border-rose-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-50 cursor-pointer"
        >
          Retry
        </button>
      </div>
    );
  }

  if (!loading && !isPdf) {
    return (
      <div className="rounded-xl border border-amber-200 bg-white p-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src={brochureUrl}
            alt="Attached brochure"
            className="size-10 rounded-lg border border-slate-200 object-cover shrink-0"
          />
          <div className="min-w-0">
            <span className="block text-xs font-bold text-slate-800">
              Image Brochure Attached
            </span>
            <span className="block text-[10px] text-slate-500">
              You can use this image as the project&apos;s cover / banner image.
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            onSetCoverImage(brochureUrl);
            toast.success("Brochure image set as project cover image");
          }}
          className="inline-flex items-center gap-1 rounded-lg bg-amber-100 px-2.5 py-1.5 text-[11px] font-bold text-amber-800 hover:bg-amber-200 shrink-0 cursor-pointer"
        >
          <ImageIcon className="size-3.5" />
          Set as Cover
        </button>
      </div>
    );
  }

  const total = thumbs.length;
  const currentThumb = thumbs.find((t) => t.pageNumber === activeSlide) || thumbs[0];
  const currentSelected = currentThumb ? selectedPages.includes(currentThumb.pageNumber) : false;
  const currentNote = currentThumb ? getPageNote(currentThumb.pageNumber) : null;
  const isSettingCurrentCover = currentThumb ? settingCoverPage === currentThumb.pageNumber : false;

  return (
    <div className="rounded-xl border border-amber-200 bg-white p-3.5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="block text-xs font-bold text-slate-800">
            PDF Pages Slide &amp; Website Selection
          </span>
          <span className="block text-[10px] text-slate-500">
            Slide through pages: set any page as Cover, select up to 5 pages for the public Gallery, and add optional title/notes.
          </span>
        </div>
        {total > 0 && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                onChangeSelectedPages(thumbs.slice(0, MAX_PUBLIC_PAGES).map((t) => t.pageNumber))
              }
              className="rounded-md border border-slate-200 px-2 py-1 text-[10px] font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Select First 5
            </button>
            <button
              type="button"
              onClick={() => onChangeSelectedPages([])}
              className="rounded-md border border-slate-200 px-2 py-1 text-[10px] font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Clear
            </button>
          </div>
        )}
      </div>

      {loading ? (
        <div className="flex items-center gap-2 py-6 justify-center text-xs text-slate-500">
          <Loader2 className="size-4 animate-spin text-amber-600" />
          Loading PDF pages…
        </div>
      ) : (
        currentThumb && (
          <>
            {/* One-by-One Slide Preview */}
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                  Page {currentThumb.pageNumber} of {total}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={activeSlide <= 1}
                    onClick={() => setActiveSlide((p) => Math.max(1, p - 1))}
                    className="inline-flex items-center gap-0.5 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="size-3.5" /> Prev
                  </button>
                  <button
                    type="button"
                    disabled={activeSlide >= total}
                    onClick={() => setActiveSlide((p) => Math.min(total, p + 1))}
                    className="inline-flex items-center gap-0.5 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                  >
                    Next <ChevronRight className="size-3.5" />
                  </button>
                </div>
              </div>

              <div className="flex h-52 items-center justify-center overflow-hidden rounded-lg bg-white border border-slate-200/80 p-1.5">
                {currentThumb.previewUrl ? (
                  <img
                    src={currentThumb.previewUrl}
                    alt={`PDF Page ${currentThumb.pageNumber}`}
                    className="max-h-full w-auto object-contain rounded"
                  />
                ) : (
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <Loader2 className="size-4 animate-spin" /> Rendering page…
                  </div>
                )}
              </div>

              {/* Per-Page Controls Row (like Project Features) */}
              <div className="rounded-lg border border-slate-200 bg-white p-2.5 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    maxLength={24}
                    value={currentNote?.title || ""}
                    onChange={(e) =>
                      updatePageNote(currentThumb.pageNumber, {
                        title: e.target.value.slice(0, 24),
                      })
                    }
                    placeholder={`Short label (max 24 chars, e.g. Wine Corner)`}
                    className="flex-1 min-w-[180px] rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-800 focus:border-amber-500 focus:outline-none"
                  />

                  <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={currentSelected}
                      onChange={() => togglePage(currentThumb.pageNumber)}
                      className="size-3.5 rounded text-emerald-600 focus:ring-emerald-500"
                    />
                    <span>Website</span>
                  </label>

                  <button
                    type="button"
                    disabled={isSettingCurrentCover}
                    onClick={() => handleSetAsCover(currentThumb.pageNumber)}
                    className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-amber-700 disabled:opacity-50 cursor-pointer"
                  >
                    {isSettingCurrentCover ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <ImageIcon className="size-3.5" />
                    )}
                    Set as Cover
                  </button>

                  {onChangeShowcasePage && (
                    <button
                      type="button"
                      onClick={() => {
                        onChangeShowcasePage(currentThumb.pageNumber);
                        toast.success(`Page ${currentThumb.pageNumber} set as Overview section image`);
                      }}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                        showcasePage === currentThumb.pageNumber
                          ? "border-indigo-600 bg-indigo-600 text-white"
                          : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                      }`}
                      title="Show this PDF page in the Overview showcase section"
                    >
                      {showcasePage === currentThumb.pageNumber ? "Overview ✓" : "Set Overview"}
                    </button>
                  )}
                </div>

                <input
                  type="text"
                  value={currentNote?.description || ""}
                  onChange={(e) =>
                    updatePageNote(currentThumb.pageNumber, { description: e.target.value })
                  }
                  placeholder="Optional description or note to display with this page on the website..."
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-700 focus:border-amber-500 focus:outline-none"
                />
              </div>
            </div>

            {/* Horizontal Thumbnail Strip */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px] font-medium text-slate-600">
                <span>
                  <strong className="text-emerald-700">{selectedPages.length} / {MAX_PUBLIC_PAGES}</strong> gallery pages selected for Website
                </span>
                {selectedPages.length > 0 && (
                  <span className="text-[10px] text-slate-500">
                    Selected: {selectedPages.map((n) => `P.${n}`).join(", ")}
                  </span>
                )}
              </div>

              <div className="flex gap-2 overflow-x-auto pb-1.5">
                {thumbs.map((item) => {
                  const isActive = item.pageNumber === currentThumb.pageNumber;
                  const isSelected = selectedPages.includes(item.pageNumber);
                  return (
                    <button
                      key={item.pageNumber}
                      type="button"
                      onClick={() => setActiveSlide(item.pageNumber)}
                      className={`relative flex w-20 shrink-0 flex-col rounded-lg border-2 p-1 transition cursor-pointer ${
                        isActive
                          ? "border-amber-600 bg-amber-50/50 shadow-xs"
                          : isSelected
                            ? "border-emerald-400 bg-emerald-50/30"
                            : "border-slate-200 bg-white opacity-80 hover:opacity-100"
                      }`}
                    >
                      <div className="flex h-12 w-full items-center justify-center overflow-hidden rounded bg-slate-100">
                        {item.thumbUrl ? (
                          <img
                            src={item.thumbUrl}
                            alt={`Page ${item.pageNumber}`}
                            className="h-full w-full object-contain"
                          />
                        ) : (
                          <Loader2 className="size-3 animate-spin text-slate-400" />
                        )}
                      </div>
                      <span className="mt-1 text-center text-[10px] font-bold text-slate-700">
                        P.{item.pageNumber}
                      </span>
                      {isSelected && (
                        <span
                          className="absolute -top-1 -right-1 flex size-4 items-center justify-center rounded-full bg-emerald-600 text-white shadow-2xs"
                          title="Shown on Website"
                        >
                          <Check className="size-2.5" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <p className="flex items-center gap-1 text-[10px] text-slate-500">
              <Sparkles className="size-3 text-amber-600 shrink-0" />
              Unselected pages stay inside the PDF brochure and unlock only after the visitor submits the enquiry form.
            </p>
          </>
        )
      )}
    </div>
  );
}
