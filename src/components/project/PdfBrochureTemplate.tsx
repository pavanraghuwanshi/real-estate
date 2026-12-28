"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { FaWhatsapp } from "react-icons/fa6";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  BookOpen,
  Building2,
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Layers,
  LayoutGrid,
  Loader2,
  Lock,
  MapPin,
  Maximize2,
  Phone,
  Ruler,
  ScrollText,
  Search,
  Sparkles,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import type { SanitizedPublicProject } from "@/services/publicPortalService";
import { ProjectDetailInquiryForm } from "@/components/project/ProjectDetailInquiryForm";
import { ProjectInquiryModal } from "@/components/project/ProjectInquiryModal";
import { RichText } from "@/components/portal/RichText";
import { SocialMediaShowcase } from "@/components/portal/SocialMediaShowcase";
import { normalizeSocialMediaUrls } from "@/lib/socialMediaUtils";
import { formatPrice } from "@/lib/portalUtils";
import { getPropertyAreaMeta } from "@/lib/propertyFormHelpers";
import { withDownloadQuery } from "@/lib/uploadWithProgress";
import { useSiteText } from "@/components/portal/SiteTextProvider";
import type { SiteText } from "@/lib/siteText";

/** Brochure page names (detected from the PDF) in the agency's wording. */
const PAGE_LABEL_KEYS: Record<string, string> = {
  Cover: "pw_pdf_pl_cover",
  "Floor Plans": "pw_pdf_pl_plans",
  Amenities: "pw_pdf_pl_amenities",
  "Creators & Story": "pw_pdf_pl_story",
  Location: "pw_pdf_pl_location",
  Specifications: "pw_pdf_pl_specs",
  "Project Details": "pw_pdf_pl_details",
  "Project Highlight": "pw_pdf_pl_highlight",
  Brochure: "pw_pdf_pl_brochure",
};
const pageLabel = (w: SiteText, label: string) =>
  (PAGE_LABEL_KEYS[label] && w(PAGE_LABEL_KEYS[label])) || label;

export interface PdfBrochureTemplateProps {
  project: SanitizedPublicProject;
  adminId?: string;
  agencyName?: string;
  officePhone?: string | null;
  whatsappNumber?: string | null;
  backHref: string;
  youtubeChannelUrl?: string;
  /** Ticked information this design has no place for; shown before the form. */
  moreDetails?: React.ReactNode;
}

interface ExtractedTheme {
  primary: string;
  primaryDark: string;
  primarySoft: string;
  primaryBorder: string;
  onPrimary: string;
  accent: string;
}

interface PdfPageData {
  pageNumber: number;
  label: string;
  text: string;
  imageUrl: string | null;
  thumbUrl: string | null;
  width: number;
  height: number;
}

const DEFAULT_THEME: ExtractedTheme = {
  primary: "#9c732b",
  primaryDark: "#705018",
  primarySoft: "#faf6ef",
  primaryBorder: "#e8dcc4",
  onPrimary: "#ffffff",
  accent: "#1e293b",
};

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function rgbStr(r: number, g: number, b: number): string {
  return `rgb(${clampByte(r)}, ${clampByte(g)}, ${clampByte(b)})`;
}

function mixWithWhite(r: number, g: number, b: number, whiteRatio: number): string {
  const k = 1 - whiteRatio;
  return rgbStr(255 * whiteRatio + r * k, 255 * whiteRatio + g * k, 255 * whiteRatio + b * k);
}

function extractThemeFromImageData(imageData: ImageData): ExtractedTheme {
  const { data } = imageData;
  const buckets = new Map<string, { r: number; g: number; b: number; weight: number }>();

  for (let i = 0; i < data.length; i += 16) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const a = data[i + 3];
    if (a < 128) continue;

    // Skip near-white & near-black pixels
    if (r > 240 && g > 240 && b > 240) continue;
    if (r < 20 && g < 20 && b < 20) continue;

    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const sat = max === 0 ? 0 : (max - min) / max;

    const qr = Math.round(r / 20) * 20;
    const qg = Math.round(g / 20) * 20;
    const qb = Math.round(b / 20) * 20;
    const key = `${qr},${qg},${qb}`;

    const weight = 1 + sat * 3;
    const existing = buckets.get(key);
    if (existing) {
      existing.r += r * weight;
      existing.g += g * weight;
      existing.b += b * weight;
      existing.weight += weight;
    } else {
      buckets.set(key, { r: r * weight, g: g * weight, b: b * weight, weight });
    }
  }

  if (buckets.size === 0) return DEFAULT_THEME;

  const sorted = Array.from(buckets.values()).sort((a, b) => b.weight - a.weight);
  const top = sorted[0];
  const pr = top.r / top.weight;
  const pg = top.g / top.weight;
  const pb = top.b / top.weight;

  // Find a distinct secondary accent color
  let accent = "#1e293b";
  for (let i = 1; i < sorted.length; i++) {
    const c = sorted[i];
    const cr = c.r / c.weight;
    const cg = c.g / c.weight;
    const cb = c.b / c.weight;
    const dist = Math.hypot(cr - pr, cg - pg, cb - pb);
    if (dist > 65) {
      accent = rgbStr(cr, cg, cb);
      break;
    }
  }

  const luminance = (0.299 * pr + 0.587 * pg + 0.114 * pb) / 255;

  return {
    primary: rgbStr(pr, pg, pb),
    primaryDark: rgbStr(pr * 0.7, pg * 0.7, pb * 0.7),
    primarySoft: mixWithWhite(pr, pg, pb, 0.93),
    primaryBorder: mixWithWhite(pr, pg, pb, 0.78),
    onPrimary: luminance < 0.62 ? "#ffffff" : "#111827",
    accent,
  };
}

function detectPageLabel(pageNumber: number, text: string): string {
  if (pageNumber === 1) return "Cover";
  const lower = text.toLowerCase();
  if (/(floor\s*plan|typical\s*floor|unit\s*plan|carpet\s*area|duplex|penthouse|\d\s*bhk)/.test(lower)) {
    return "Floor Plans";
  }
  if (/(amenit|club\s*house|fitness|gym|swimming|garden|recreation|lounge|spa|sauna)/.test(lower)) {
    return "Amenities";
  }
  if (/(creator|about\s*us|promoter|developer|vision|legacy|dream\s*project)/.test(lower)) {
    return "Creators & Story";
  }
  if (/(location|landmark|distance|metro|station|highway|connectivity|google\s*map)/.test(lower)) {
    return "Location";
  }
  if (/(specification|structure|flooring|kitchen|electrical|sanitary|plumbing|lift)/.test(lower)) {
    return "Specifications";
  }
  if (/(disclaimer|architect|structural|vastu|legal|rera|for\s*details\s*contact)/.test(lower)) {
    return "Project Details";
  }
  return "Project Highlight";
}

function formatMonthYear(iso?: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleDateString("en-IN", { month: "short", year: "numeric" });
}

export function PdfBrochureTemplate({
  project,
  adminId,
  agencyName,
  officePhone,
  whatsappNumber,
  backHref,
  youtubeChannelUrl,
  moreDetails,
}: PdfBrochureTemplateProps) {
  const brochureUrl = project.media?.brochureUrl || "";
  const downloadHref = brochureUrl ? withDownloadQuery(brochureUrl) : "";

  const [theme, setTheme] = useState<ExtractedTheme>(DEFAULT_THEME);
  const [pages, setPages] = useState<PdfPageData[]>([]);
  const [isImageBrochure, setIsImageBrochure] = useState(false);
  const [loadingPdf, setLoadingPdf] = useState<boolean>(Boolean(brochureUrl));
  const [pdfError, setPdfError] = useState<string | null>(null);

  const [galleryFilter, setGalleryFilter] = useState<string>("ALL");
  const [lightboxItemIndex, setLightboxItemIndex] = useState<number | null>(null);
  const [lightboxStandalone, setLightboxStandalone] = useState<{
    title: string;
    description?: string;
    imageUrl: string;
    pageNumber?: number;
  } | null>(null);
  const [lightboxHighResUrl, setLightboxHighResUrl] = useState<string | null>(null);
  const [lightboxZoom, setLightboxZoom] = useState<number>(1);
  const [brochureUnlocked, setBrochureUnlocked] = useState<boolean>(false);
  const [inquiryModalOpen, setInquiryModalOpen] = useState<boolean>(false);

  const pdfDocRef = useRef<any>(null);
  const w = useSiteText();

  const priceDisplay = useMemo(() => {
    if (project.pricingMode === "per_sqft" && project.pricePerUnitArea) {
      return `₹${project.pricePerUnitArea.toLocaleString("en-IN")} / sq.ft`;
    }
    return project.price ? formatPrice(project.price) : w("pw_pdf_price_na");
  }, [project.pricingMode, project.pricePerUnitArea, project.price, w]);

  const areaMeta = useMemo(
    () => getPropertyAreaMeta(project.projectType, project.pricingMode),
    [project.projectType, project.pricingMode],
  );

  const whatsappHref = useMemo(() => {
    const clean = (whatsappNumber || officePhone || "").replace(/[^0-9]/g, "");
    if (!clean) return null;
    const msg = encodeURIComponent(
      w("pw_pdf_wa_msg", { name: project.name }),
    );
    return `https://wa.me/${clean}?text=${msg}`;
  }, [whatsappNumber, officePhone, project.name, w]);

  const socialUrls = useMemo(
    () => normalizeSocialMediaUrls(project.media?.socialMediaUrls, project.media?.socialMediaUrl),
    [project.media?.socialMediaUrls, project.media?.socialMediaUrl],
  );

  // Load PDF (or fallback image brochure) and extract theme + pages
  useEffect(() => {
    if (!brochureUrl) {
      setLoadingPdf(false);
      return;
    }

    let cancelled = false;

    async function loadBrochure() {
      setLoadingPdf(true);
      setPdfError(null);
      setPages([]);
      setIsImageBrochure(false);

      try {
        const res = await fetch(brochureUrl);
        if (!res.ok) {
          throw new Error(`Failed to fetch brochure (${res.status})`);
        }
        const contentType = (res.headers.get("content-type") || "").toLowerCase();
        const buffer = await res.arrayBuffer();
        const bytes = new Uint8Array(buffer);

        const isPdfMagic =
          bytes.length >= 4 &&
          bytes[0] === 0x25 && // %
          bytes[1] === 0x50 && // P
          bytes[2] === 0x44 && // D
          bytes[3] === 0x46; // F

        if (!isPdfMagic && !contentType.includes("pdf")) {
          // Treat as single-image brochure
          if (cancelled) return;
          setIsImageBrochure(true);
          const blob = new Blob([bytes], { type: contentType || "image/webp" });
          const objectUrl = URL.createObjectURL(blob);

          const img = new Image();
          img.onload = () => {
            if (cancelled) return;
            try {
              const c = document.createElement("canvas");
              const scale = Math.min(1, 240 / Math.max(img.width, img.height));
              c.width = Math.max(1, Math.round(img.width * scale));
              c.height = Math.max(1, Math.round(img.height * scale));
              const ctx = c.getContext("2d");
              if (ctx) {
                ctx.drawImage(img, 0, 0, c.width, c.height);
                setTheme(extractThemeFromImageData(ctx.getImageData(0, 0, c.width, c.height)));
              }
            } catch {
              // ignore canvas errors
            }
            setPages([
              {
                pageNumber: 1,
                label: "Brochure",
                text: project.description || "",
                imageUrl: objectUrl,
                thumbUrl: objectUrl,
                width: img.width,
                height: img.height,
              },
            ]);
            setLoadingPdf(false);
          };
          img.onerror = () => {
            if (cancelled) return;
            setPdfError(w("pw_pdf_err_image"));
            setLoadingPdf(false);
          };
          img.src = objectUrl;
          return;
        }

        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

        const loadingTask = pdfjs.getDocument({ data: bytes });
        const pdfDoc = await loadingTask.promise;
        if (cancelled) {
          await pdfDoc.destroy();
          return;
        }
        pdfDocRef.current = pdfDoc;

        const totalPages = pdfDoc.numPages;

        // Initialize page placeholders
        const initialPages: PdfPageData[] = Array.from({ length: totalPages }, (_, idx) => ({
          pageNumber: idx + 1,
          label: idx === 0 ? "Cover" : "Project Highlight",
          text: "",
          imageUrl: null,
          thumbUrl: null,
          width: 0,
          height: 0,
        }));
        setPages(initialPages);

        // Render helper for a single page
        const renderPage = async (pageNum: number, scale: number) => {
          const page = await pdfDoc.getPage(pageNum);
          const viewport = page.getViewport({ scale });
          const canvas = document.createElement("canvas");
          canvas.width = Math.max(1, Math.floor(viewport.width));
          canvas.height = Math.max(1, Math.floor(viewport.height));
          const ctx = canvas.getContext("2d");
          if (!ctx) return null;

          await page.render({ canvasContext: ctx, viewport, canvas }).promise;
          return { canvas, ctx, page, width: viewport.width, height: viewport.height };
        };

        // 1. Extract theme quickly from Page 1 at low scale
        const themeSample = await renderPage(1, 0.35);
        if (cancelled) return;
        if (themeSample) {
          const imgData = themeSample.ctx.getImageData(
            0,
            0,
            themeSample.canvas.width,
            themeSample.canvas.height,
          );
          setTheme(extractThemeFromImageData(imgData));
        }

        // 2. Render ONLY the pages actually needed on the public page (showcase + up to 5 gallery pages)
        const targetShowcase =
          typeof project.media?.pdfShowcasePage === "number" && project.media.pdfShowcasePage > 0
            ? Math.min(totalPages, project.media.pdfShowcasePage)
            : 1;
        const targetPublic = Array.isArray(project.media?.pdfPublicPages)
          ? project.media.pdfPublicPages
              .filter((n) => typeof n === "number" && n >= 1 && n <= totalPages)
              .slice(0, 5)
          : [];
        const neededPages = Array.from(new Set([targetShowcase, ...targetPublic]));

        for (const n of neededPages) {
          if (cancelled) break;
          const rendered = await renderPage(n, 1.25);
          if (cancelled || !rendered) break;

          const textContent = await rendered.page.getTextContent();
          const pageText = textContent.items
            .map((item: any) => ("str" in item ? item.str : ""))
            .join(" ")
            .replace(/\s+/g, " ")
            .trim();

          const pageUrl = rendered.canvas.toDataURL("image/webp", 0.85);

          if (!cancelled) {
            setPages((prev) =>
              prev.map((p) =>
                p.pageNumber === n
                  ? {
                      ...p,
                      label: detectPageLabel(n, pageText),
                      text: pageText,
                      imageUrl: pageUrl,
                      thumbUrl: null,
                      width: rendered.width,
                      height: rendered.height,
                    }
                  : p,
              ),
            );
            if (n === targetShowcase) {
              setLoadingPdf(false);
            }
          }
        }
        if (!cancelled) {
          setLoadingPdf(false);
        }
      } catch (err: any) {
        if (!cancelled) {
          console.error("PDF brochure load error:", err);
          setPdfError(err?.message || w("pw_pdf_err_pdf"));
          setLoadingPdf(false);
        }
      }
    }

    loadBrochure();

    return () => {
      cancelled = true;
      if (pdfDocRef.current) {
        pdfDocRef.current.destroy?.().catch(() => {});
        pdfDocRef.current = null;
      }
    };
  }, [brochureUrl, project.description]);

  const totalPages = pages.length;
  const coverPage = pages[0];
  const showcasePageNum =
    typeof project.media?.pdfShowcasePage === "number" && project.media.pdfShowcasePage > 0
      ? project.media.pdfShowcasePage
      : 1;
  const showcasePage =
    pages.find((p) => p.pageNumber === showcasePageNum) || coverPage;

  const configuredPublicPages = useMemo(() => {
    const arr = project.media?.pdfPublicPages;
    return Array.isArray(arr)
      ? arr.filter((n) => typeof n === "number" && n > 0).slice(0, 5)
      : [];
  }, [project.media?.pdfPublicPages]);

  const pageNotesMap = useMemo(() => {
    const map = new Map<number, { title?: string; description?: string }>();
    const notes = project.media?.pdfPageNotes;
    if (Array.isArray(notes)) {
      for (const n of notes) {
        if (typeof n?.pageNumber === "number" && n.pageNumber > 0) {
          map.set(n.pageNumber, { title: n.title, description: n.description });
        }
      }
    }
    return map;
  }, [project.media?.pdfPageNotes]);

  const galleryItems = useMemo(() => {
    const items: Array<{
      id: string;
      title: string;
      category: string;
      description?: string;
      imageUrl: string | null;
      pageNumber?: number;
    }> = [];

    for (const pageNum of configuredPublicPages) {
      const p = pages.find((pg) => pg.pageNumber === pageNum);
      const note = pageNotesMap.get(pageNum);
      const rawLabel = p?.label && !/^page\s+\d+$/i.test(p.label) ? pageLabel(w, p.label) : w("pw_pdf_pl_highlight");
      const displayTitle = note?.title?.trim() || rawLabel;
      const category = displayTitle.slice(0, 24).toUpperCase();
      items.push({
        id: `pdf-page-${pageNum}`,
        title: displayTitle,
        category,
        description: note?.description?.trim() || "",
        imageUrl: p?.imageUrl || null,
        pageNumber: pageNum,
      });
    }

    const directFeatures = Array.isArray(project.media?.featureImages)
      ? project.media.featureImages.filter((f) => Boolean(f?.imageUrl))
      : [];
    for (let idx = 0; idx < directFeatures.length && items.length < 5; idx++) {
      const f = directFeatures[idx];
      const rawTitle = f.title?.trim() || w("pw_pdf_pl_highlight");
      items.push({
        id: `feature-${idx}`,
        title: rawTitle,
        category: rawTitle.slice(0, 24).toUpperCase(),
        description: "",
        imageUrl: f.imageUrl,
      });
    }

    return items.slice(0, 5);
  }, [configuredPublicPages, pages, pageNotesMap, project.media?.featureImages, w]);

  const galleryCategories = useMemo(() => {
    const cats = Array.from(new Set(galleryItems.map((i) => i.category))).filter(Boolean);
    return cats.length > 1 ? ["ALL", ...cats] : [];
  }, [galleryItems]);

  const filteredGalleryItems = useMemo(() => {
    if (galleryFilter === "ALL") return galleryItems;
    return galleryItems.filter((i) => i.category === galleryFilter);
  }, [galleryItems, galleryFilter]);

  const closeLightbox = useCallback(() => {
    setLightboxItemIndex(null);
    setLightboxStandalone(null);
    setGalleryFilter("ALL");
  }, []);

  // Keyboard navigation for lightbox
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (lightboxItemIndex === null && !lightboxStandalone) return;
      if (e.key === "Escape") {
        closeLightbox();
      }
      if (lightboxItemIndex !== null) {
        if (e.key === "ArrowLeft" && lightboxItemIndex > 0) {
          setLightboxItemIndex(lightboxItemIndex - 1);
        }
        if (e.key === "ArrowRight" && lightboxItemIndex < filteredGalleryItems.length - 1) {
          setLightboxItemIndex(lightboxItemIndex + 1);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lightboxItemIndex, lightboxStandalone, filteredGalleryItems.length, closeLightbox]);

  const lightboxItem =
    lightboxItemIndex !== null
      ? filteredGalleryItems[lightboxItemIndex] || null
      : lightboxStandalone;

  // High-res render when lightbox opens on a PDF page
  useEffect(() => {
    const pageNum = lightboxItem?.pageNumber;
    if (!pageNum || !pdfDocRef.current || isImageBrochure) {
      setLightboxHighResUrl(null);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const page = await pdfDocRef.current.getPage(pageNum);
        const viewport = page.getViewport({ scale: 2.2 });
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.floor(viewport.width));
        canvas.height = Math.max(1, Math.floor(viewport.height));
        const ctx = canvas.getContext("2d");
        if (!ctx || cancelled) return;
        await page.render({ canvasContext: ctx, viewport, canvas }).promise;
        if (!cancelled) {
          setLightboxHighResUrl(canvas.toDataURL("image/webp", 0.92));
        }
      } catch {
        if (!cancelled) setLightboxHighResUrl(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [lightboxItem?.pageNumber, isImageBrochure]);

  const possessionStr = formatMonthYear(project.possessionDate);
  const heroBannerImage =
    project.media?.coverImage || project.media?.images?.[0] || coverPage?.imageUrl || "";

  return (
    <div
      className="min-h-screen"
      style={
        {
          "--pdf-primary": theme.primary,
          "--pdf-primary-dark": theme.primaryDark,
          "--pdf-soft": theme.primarySoft,
          "--pdf-border": theme.primaryBorder,
          "--pdf-on-primary": theme.onPrimary,
          "--pdf-accent": theme.accent,
        } as React.CSSProperties
      }
    >
      {/* 1. Full-Bleed Attractive Hero Banner */}
      <section className="mx-auto max-w-7xl px-4 pt-2 pb-6 sm:px-6 lg:px-8">
        <div
          className="relative overflow-hidden rounded-[28px] bg-slate-900 shadow-2xl min-h-[430px] sm:min-h-[490px] flex flex-col justify-between p-5 sm:p-8 lg:p-10"
          style={{ borderColor: theme.primaryBorder }}
        >
          {heroBannerImage ? (
            <img
              src={heroBannerImage}
              alt={project.name}
              className="absolute inset-0 h-full w-full object-cover object-center"
            />
          ) : (
            <div
              className="absolute inset-0"
              style={{
                background: `linear-gradient(135deg, ${theme.primaryDark} 0%, #0f172a 100%)`,
              }}
            />
          )}
          <div
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(180deg, rgba(15,23,42,0.62) 0%, rgba(15,23,42,0.52) 45%, rgba(15,23,42,0.86) 100%)",
            }}
          />

          {/* Top Bar inside Banner */}
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
            <Link
              href={backHref}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-white backdrop-blur-md transition hover:bg-white/20"
            >
              <ArrowLeft className="size-3.5" />
              {w("pw_pdf_all_projects")}
            </Link>

            {project.reraNumber && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-3.5 py-1.5 text-[11px] font-semibold text-white backdrop-blur-md">
                <BadgeCheck className="size-3.5 text-emerald-400" />
                {w("pw_pdf_rera", { rera: project.reraNumber })}
              </span>
            )}
          </div>

          {/* Centered Banner Content */}
          <div className="relative z-10 mx-auto my-auto flex max-w-3xl flex-col items-center py-6 text-center text-white">
            <span
              className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-3.5 py-1 text-[11px] font-bold uppercase tracking-[0.16em] backdrop-blur-md"
              style={{ color: "#fde68a" }}
            >
              <Sparkles className="size-3" />
              {project.developerName
                ? w("pw_pdf_by", { type: project.projectType, developer: project.developerName })
                : project.projectType || project.name}
            </span>

            <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-white sm:text-5xl lg:text-6xl drop-shadow-sm">
              {project.name}
            </h1>

            <p className="mt-2.5 flex items-center justify-center gap-1.5 text-sm font-medium text-white/90">
              <MapPin className="size-4 shrink-0 text-amber-300" />
              <span>
                {[project.location?.city, project.location?.landmark].filter(Boolean).join(" · ")}
              </span>
            </p>

            {/* 3 Glassmorphic Stat Cards */}
            <div className="mt-6 grid w-full max-w-2xl grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-white/20 bg-white/10 px-4 py-3 backdrop-blur-md">
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-white/70">
                  {w("pw_pdf_starting_investment")}
                </span>
                <span className="mt-0.5 block text-base font-extrabold text-amber-300 sm:text-lg">
                  {priceDisplay}
                </span>
              </div>

              <div className="rounded-2xl border border-white/20 bg-white/10 px-4 py-3 backdrop-blur-md">
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-white/70">
                  {project.carpetArea ? areaMeta.shortLabel || w("pw_pdf_area") : w("pw_pdf_project_type")}
                </span>
                <span className="mt-0.5 block text-base font-extrabold text-white sm:text-lg">
                  {project.carpetArea
                    ? `${project.carpetArea.toLocaleString("en-IN")} ${areaMeta.unitLabel || "Sq.Ft"}`
                    : project.projectType || "—"}
                </span>
              </div>

              <div className="rounded-2xl border border-white/20 bg-white/10 px-4 py-3 backdrop-blur-md">
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-white/70">
                  {possessionStr ? w("pw_pdf_possession") : w("pw_pdf_inventory")}
                </span>
                <span className="mt-0.5 block text-base font-extrabold text-white sm:text-lg">
                  {possessionStr ||
                    (project.totalUnits > 0
                      ? w("pw_pdf_units", { n: project.totalUnits })
                      : project.constructionStatus || w("pw_pdf_curated"))}
                </span>
              </div>
            </div>

            {/* Banner CTAs */}
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <a
                href="#pdf-enquiry"
                className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-xs font-bold text-slate-900 shadow-lg transition hover:bg-slate-100 sm:text-sm"
              >
                <CalendarCheck className="size-4" />
                {w("pw_pdf_book_a_free")}
              </a>

              {brochureUrl &&
                (brochureUnlocked ? (
                  <a
                    href={downloadHref}
                    download
                    className="inline-flex items-center gap-2 rounded-full px-6 py-3 text-xs font-bold shadow-lg transition hover:opacity-95 sm:text-sm"
                    style={{
                      backgroundColor: theme.primary,
                      color: theme.onPrimary,
                    }}
                  >
                    <Download className="size-4" />
                    {w("pw_pdf_download_brochure_pdf")}
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => setInquiryModalOpen(true)}
                    className="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/15 px-6 py-3 text-xs font-bold text-white backdrop-blur-md transition hover:bg-white/25 cursor-pointer sm:text-sm"
                  >
                    <Lock className="size-3.5 text-amber-300" />
                    {w("pw_pdf_download_brochure")}
                  </button>
                ))}
            </div>
          </div>

          <div className="relative z-10" />
        </div>
      </section>

      {/* 1B. Themed PDF Overview & Cover Section */}
      <section
        className="relative overflow-hidden border-y"
        style={{
          background: `linear-gradient(135deg, ${theme.primarySoft} 0%, #ffffff 55%, ${theme.primarySoft} 100%)`,
          borderColor: theme.primaryBorder,
        }}
      >
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
          <div className="grid items-center gap-8 lg:grid-cols-12">
            {/* Left: Project Identity & Key Details */}
            <div className="space-y-5 lg:col-span-6">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wider"
                  style={{
                    backgroundColor: theme.primary,
                    color: theme.onPrimary,
                  }}
                >
                  <Sparkles className="size-3" />
                  {project.constructionStatus || w("pw_pdf_featured")}
                </span>
                {project.reraNumber && (
                  <span
                    className="inline-flex items-center gap-1 rounded-full border bg-white px-3 py-1 text-[11px] font-semibold text-slate-700"
                    style={{ borderColor: theme.primaryBorder }}
                  >
                    <BadgeCheck className="size-3.5 text-emerald-600" />
                    {w("pw_pdf_rera", { rera: project.reraNumber })}
                  </span>
                )}
              </div>

              <div>
                <p
                  className="text-xs font-bold uppercase tracking-widest"
                  style={{ color: theme.primaryDark }}
                >
                  {project.developerName}
                </p>
                <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl lg:text-5xl">
                  {project.name}
                </h1>
                <p className="mt-2.5 flex items-center gap-1.5 text-sm font-medium text-slate-600">
                  <MapPin className="size-4 shrink-0" style={{ color: theme.primary }} />
                  <span>
                    {[project.location?.landmark, project.location?.city]
                      .filter(Boolean)
                      .join(", ")}
                  </span>
                </p>
              </div>

              {project.description && (
                <RichText text={project.description} className="max-w-xl text-sm leading-relaxed text-slate-600" />
              )}

              {/* Quick Facts Strip */}
              <div
                className="grid grid-cols-2 gap-3 rounded-2xl border bg-white/90 p-4 shadow-xs sm:grid-cols-3"
                style={{ borderColor: theme.primaryBorder }}
              >
                <div>
                  <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    {w("pw_pdf_starting_price")}
                  </span>
                  <span
                    className="mt-0.5 block text-base font-extrabold"
                    style={{ color: theme.primaryDark }}
                  >
                    {priceDisplay}
                  </span>
                </div>

                {project.carpetArea ? (
                  <div>
                    <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      {areaMeta.shortLabel || w("pw_pdf_area_short")}
                    </span>
                    <span className="mt-0.5 flex items-center gap-1 text-sm font-bold text-slate-800">
                      <Ruler className="size-3.5 text-slate-400" />
                      {project.carpetArea} {areaMeta.unitLabel || "sq.ft"}
                    </span>
                  </div>
                ) : (
                  <div>
                    <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      {w("pw_pdf_project_type")}
                    </span>
                    <span className="mt-0.5 flex items-center gap-1 text-sm font-bold text-slate-800">
                      <Building2 className="size-3.5 text-slate-400" />
                      {project.projectType || "—"}
                    </span>
                  </div>
                )}

                <div>
                  <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    {possessionStr ? w("pw_pdf_possession") : w("pw_pdf_brochure_label")}
                  </span>
                  <span className="mt-0.5 flex items-center gap-1 text-sm font-bold text-slate-800">
                    <Layers className="size-3.5 text-slate-400" />
                    {possessionStr || (totalPages ? w("pw_pdf_pages", { n: totalPages }) : w("pw_pdf_interactive"))}
                  </span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                {whatsappHref && (
                  <a
                    href={whatsappHref}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700"
                  >
                    <FaWhatsapp className="size-4" />
                    {w("pw_pdf_whatsapp_for_price")}
                  </a>
                )}
                {officePhone && (
                  <a
                    href={`tel:${officePhone}`}
                    className="inline-flex items-center gap-2 rounded-xl border bg-white px-5 py-3 text-sm font-bold text-slate-800 shadow-2xs transition hover:bg-slate-50"
                    style={{ borderColor: theme.primaryBorder }}
                  >
                    <Phone className="size-4" style={{ color: theme.primary }} />
                    {officePhone}
                  </a>
                )}
                {totalPages > 0 && (
                  <a
                    href="#brochure-viewer"
                    className="inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-bold shadow-sm transition hover:opacity-95"
                    style={{
                      backgroundColor: theme.primary,
                      color: theme.onPrimary,
                    }}
                  >
                    <BookOpen className="size-4" />
                    {w("pw_pdf_explore_pages", { n: totalPages })}
                  </a>
                )}
              </div>
            </div>

            {/* Right: PDF Cover Page Artwork */}
            <div className="lg:col-span-6">
              <div
                className="relative overflow-hidden rounded-2xl border bg-white p-2.5 shadow-xl"
                style={{ borderColor: theme.primaryBorder }}
              >
                {loadingPdf && !showcasePage?.imageUrl ? (
                  <div className="flex aspect-[16/10] flex-col items-center justify-center gap-2 rounded-xl bg-slate-50 text-slate-500">
                    <Loader2 className="size-7 animate-spin" style={{ color: theme.primary }} />
                    <span className="text-xs font-semibold">
                      {w("pw_pdf_extracting_pdf_theme")}
                    </span>
                  </div>
                ) : showcasePage?.imageUrl ? (
                  <button
                    type="button"
                    onClick={() => {
                      if (showcasePage?.imageUrl) {
                        setLightboxZoom(1);
                        setLightboxItemIndex(null);
                        setLightboxStandalone({
                          title: `${project.name} Overview`,
                          imageUrl: showcasePage.imageUrl,
                          pageNumber: showcasePage.pageNumber,
                        });
                      }
                    }}
                    className="group relative block w-full cursor-pointer overflow-hidden rounded-xl bg-slate-100"
                    aria-label="Open PDF brochure showcase in fullscreen"
                  >
                    <img
                      src={showcasePage.imageUrl}
                      alt={`${project.name} PDF Showcase`}
                      className="max-h-[430px] w-full object-contain transition duration-300 group-hover:scale-[1.01]"
                    />
                    <span className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-slate-900/80 px-3 py-1.5 text-[11px] font-semibold text-white backdrop-blur-xs">
                      <Maximize2 className="size-3.5" />
                      {w("pw_pdf_view_fullscreen")}
                    </span>
                  </button>
                ) : project.media?.coverImage ? (
                  <img
                    src={project.media.coverImage}
                    alt={project.name}
                    className="max-h-[430px] w-full rounded-xl object-cover"
                  />
                ) : (
                  <div className="flex aspect-[16/10] flex-col items-center justify-center gap-2 rounded-xl bg-slate-50 px-6 text-center text-slate-500">
                    <FileText className="size-8 text-slate-400" />
                    <p className="text-sm font-semibold text-slate-700">
                      {w("pw_pdf_no_pdf_brochure")}
                    </p>
                    <p className="text-xs text-slate-500">
                      {w("pw_pdf_upload_a_pdf")}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Bento Gallery Showcase (Selected PDF Pages & Direct Images) */}
      {(galleryItems.length > 0 || brochureUrl) && (
        <section
          id="brochure-viewer"
          className="border-b py-12 sm:py-16"
          style={{
            backgroundColor: "#ffffff",
            borderColor: theme.primaryBorder,
          }}
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            {/* Gallery Header + Filter Pills */}
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
              <div>
                <span
                  className="block text-[11px] font-bold uppercase tracking-[0.18em]"
                  style={{ color: theme.primaryDark }}
                >
                  {w("pw_pdf_gallery")}
                </span>
                <h2 className="mt-1.5 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                  {w("pw_pdf_gallery_title", { name: project.name })}{" "}
                  <span className="font-serif font-normal italic text-slate-500">
                    {w("pw_pdf_real_spaces_real")}
                  </span>
                </h2>
              </div>

              {galleryCategories.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  {galleryCategories.map((cat) => {
                    const active = galleryFilter === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => {
                          setGalleryFilter(cat);
                          if (cat !== "ALL") {
                            const matched = galleryItems.find((i) => i.category === cat);
                            if (matched?.imageUrl) {
                              setLightboxZoom(1);
                              setLightboxStandalone(null);
                              setLightboxItemIndex(0);
                            }
                          }
                        }}
                        className="rounded-full border px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-wider transition cursor-pointer"
                        style={
                          active
                            ? {
                                backgroundColor: theme.primary,
                                borderColor: theme.primary,
                                color: theme.onPrimary,
                              }
                            : {
                                backgroundColor: "#ffffff",
                                borderColor: theme.primaryBorder,
                                color: "#475569",
                              }
                        }
                      >
                        {cat === "ALL" ? w("pw_pdf_all") : cat}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {pdfError && (
              <div className="mb-6 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
                {pdfError}
              </div>
            )}

            {/* Bento Gallery Grid */}
            {filteredGalleryItems.length > 0 && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:auto-rows-[210px]">
                {filteredGalleryItems.map((item, idx) => {
                  const isTall =
                    filteredGalleryItems.length >= 4 &&
                    (idx === 0 || (filteredGalleryItems.length >= 5 && idx === 3));
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setLightboxZoom(1);
                        setLightboxItemIndex(idx);
                      }}
                      className={`group relative overflow-hidden rounded-2xl border bg-slate-100 text-left shadow-xs transition hover:shadow-xl cursor-pointer ${
                        isTall ? "min-h-[260px] lg:row-span-2" : "min-h-[210px]"
                      }`}
                      style={{ borderColor: theme.primaryBorder }}
                    >
                      {item.imageUrl ? (
                        <img
                          src={item.imageUrl}
                          alt={item.title}
                          className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-slate-400">
                          <Loader2 className="size-6 animate-spin" style={{ color: theme.primary }} />
                        </div>
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/15 to-transparent" />
                      <div className="absolute inset-x-0 bottom-0 p-4 text-white">
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-white/85">
                          · {item.title}
                        </span>
                        {item.description && (
                          <p className="mt-1 line-clamp-2 text-xs text-white/85">
                            {item.description}
                          </p>
                        )}
                      </div>
                      <span className="absolute right-3 top-3 rounded-full bg-slate-950/55 p-2 text-white opacity-0 backdrop-blur-xs transition group-hover:opacity-100">
                        <Maximize2 className="size-3.5" />
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Official Brochure Download / Unlock Strip */}
            {brochureUrl && (
              <div
                className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-5"
                style={{
                  backgroundColor: theme.primarySoft,
                  borderColor: theme.primaryBorder,
                }}
              >
                <div className="flex items-center gap-3">
                  <div
                    className="flex size-11 items-center justify-center rounded-xl bg-white shadow-2xs"
                    style={{ color: theme.primaryDark }}
                  >
                    {brochureUnlocked ? <FileText className="size-5" /> : <Lock className="size-5" />}
                  </div>
                  <div>
                    <h3 className="text-sm font-extrabold text-slate-900">
                      {totalPages > 0 ? w("pw_pdf_official_pages", { n: totalPages }) : w("pw_pdf_official")}
                    </h3>
                    <p className="text-xs text-slate-600">
                      {brochureUnlocked
                        ? w("pw_pdf_unlocked")
                        : w("pw_pdf_locked")}
                    </p>
                  </div>
                </div>

                {brochureUnlocked ? (
                  <a
                    href={downloadHref}
                    download
                    className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-bold shadow-sm transition hover:opacity-95"
                    style={{
                      backgroundColor: theme.primary,
                      color: theme.onPrimary,
                    }}
                  >
                    <Download className="size-4" />
                    {w("pw_pdf_download_full_pdf")}
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => setInquiryModalOpen(true)}
                    className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-bold shadow-sm transition hover:opacity-95 cursor-pointer"
                    style={{
                      backgroundColor: theme.primary,
                      color: theme.onPrimary,
                    }}
                  >
                    <Download className="size-4" />
                    {w("pw_pdf_unlock_download_brochure")}
                  </button>
                )}
              </div>
            )}
          </div>
        </section>
      )}

      {/* 3. CRM Amenities & Location (if configured) */}
      {(project.amenities?.length > 0 || project.location?.googleMapsEmbedUrl) && (
        <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid gap-8 lg:grid-cols-12">
            {project.amenities?.length > 0 && (
              <div className={project.location?.googleMapsEmbedUrl ? "lg:col-span-6" : "lg:col-span-12"}>
                <h2 className="text-xl font-extrabold text-slate-900">{w("pw_pdf_key_amenities")}</h2>
                <div className="mt-4 flex flex-wrap gap-2">
                  {project.amenities.map((amenity) => (
                    <span
                      key={amenity}
                      className="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold text-slate-800"
                      style={{
                        backgroundColor: theme.primarySoft,
                        borderColor: theme.primaryBorder,
                      }}
                    >
                      <Sparkles className="size-3.5" style={{ color: theme.primary }} />
                      {amenity}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {project.location?.googleMapsEmbedUrl && (
              <div className={project.amenities?.length > 0 ? "lg:col-span-6" : "lg:col-span-12"}>
                <h2 className="text-xl font-extrabold text-slate-900">{w("pw_pdf_project_location")}</h2>
                <div
                  className="mt-4 overflow-hidden rounded-2xl border shadow-xs"
                  style={{ borderColor: theme.primaryBorder }}
                >
                  <iframe
                    src={project.location.googleMapsEmbedUrl}
                    title={`${project.name} Location Map`}
                    className="h-64 w-full border-0"
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                  />
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* 4. Social Media Showcase (if configured) */}
      {socialUrls.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pb-10 sm:px-6 lg:px-8">
          <SocialMediaShowcase
            compactSingle={socialUrls.length === 1}
            heading={w("pw_pdf_social", { name: project.name })}
            items={socialUrls.map((url, idx) => ({
              id: `${project.id}-pdf-social-${idx}`,
              title: project.name,
              subtitle: [project.location?.city, project.developerName].filter(Boolean).join(" • "),
              socialMediaUrl: url,
              fallbackImageUrl: project.media?.coverImage || project.media?.images?.[0] || "",
            }))}
            channelUrl={youtubeChannelUrl}
          />
        </section>
      )}

      {moreDetails}

      {/* 5. Themed Enquiry & Callback Section */}
      <section
        id="pdf-enquiry"
        className="border-t py-12"
        style={{
          backgroundColor: theme.primarySoft,
          borderColor: theme.primaryBorder,
        }}
      >
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div
            className="rounded-3xl border bg-white p-6 shadow-lg sm:p-8"
            style={{ borderColor: theme.primaryBorder }}
          >
            <div className="mb-6 text-center">
              <span
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wider"
                style={{
                  backgroundColor: theme.primarySoft,
                  color: theme.primaryDark,
                }}
              >
                <ArrowRight className="size-3" />
                {w("pw_pdf_enquire_now")}
              </span>
              <h2 className="mt-2 text-2xl font-extrabold text-slate-900">
                {w("pw_pdf_enq_title", { name: project.name })}
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                {agencyName ? w("pw_pdf_enq_text", { company: agencyName }) : w("pw_pdf_enq_text_plain")}
              </p>
            </div>

            <ProjectDetailInquiryForm
              projectId={project.id}
              projectName={project.name}
              projectCode={project.projectId}
              adminId={adminId}
              brochureUrl={brochureUrl}
              onSuccess={() => setBrochureUnlocked(true)}
            />
          </div>
        </div>
      </section>

      <ProjectInquiryModal
        isOpen={inquiryModalOpen}
        onClose={() => setInquiryModalOpen(false)}
        project={{
          id: project.id,
          name: project.name,
          projectCode: project.projectId,
          location: project.location,
          brochureUrl,
        }}
        adminId={adminId}
        onSuccess={() => setBrochureUnlocked(true)}
      />

      {/* Fullscreen / Zoom Lightbox Modal */}
      {lightboxItem && typeof document !== "undefined" && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex flex-col bg-slate-950/92 backdrop-blur-sm"
          onClick={closeLightbox}
        >
          <div
            className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3 text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="min-w-0">
              <div className="truncate text-xs font-bold sm:text-sm">
                {project.name} — {lightboxItem.title}
              </div>
              {lightboxItem.description && (
                <div className="truncate text-[11px] text-white/70">
                  {lightboxItem.description}
                </div>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setLightboxZoom((z) => Math.max(0.75, +(z - 0.25).toFixed(2)))}
                className="rounded-lg bg-white/10 p-2 hover:bg-white/20 cursor-pointer"
                aria-label="Zoom out"
              >
                <ZoomOut className="size-4" />
              </button>
              <span className="min-w-12 text-center text-xs font-semibold">
                {Math.round(lightboxZoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setLightboxZoom((z) => Math.min(2.5, +(z + 0.25).toFixed(2)))}
                className="rounded-lg bg-white/10 p-2 hover:bg-white/20 cursor-pointer"
                aria-label="Zoom in"
              >
                <ZoomIn className="size-4" />
              </button>
              <button
                type="button"
                onClick={closeLightbox}
                className="ml-2 inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-slate-900 shadow-sm hover:bg-slate-100 cursor-pointer"
                aria-label="Close fullscreen gallery"
              >
                <X className="size-4" />
                <span>{w("pw_pdf_close")}</span>
              </button>
            </div>
          </div>

          <div className="relative flex flex-1 items-center justify-center overflow-auto p-4 sm:p-6">
            {lightboxItemIndex !== null && filteredGalleryItems.length > 1 && (
              <>
                <button
                  type="button"
                  disabled={lightboxItemIndex <= 0}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (lightboxItemIndex > 0) setLightboxItemIndex(lightboxItemIndex - 1);
                  }}
                  className="fixed left-4 top-1/2 z-10 -translate-y-1/2 rounded-full bg-white/15 p-3 text-white backdrop-blur-xs hover:bg-white/25 disabled:opacity-30 cursor-pointer"
                  aria-label="Previous image"
                >
                  <ChevronLeft className="size-5" />
                </button>
                <button
                  type="button"
                  disabled={lightboxItemIndex >= filteredGalleryItems.length - 1}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (lightboxItemIndex < filteredGalleryItems.length - 1) {
                      setLightboxItemIndex(lightboxItemIndex + 1);
                    }
                  }}
                  className="fixed right-4 top-1/2 z-10 -translate-y-1/2 rounded-full bg-white/15 p-3 text-white backdrop-blur-xs hover:bg-white/25 disabled:opacity-30 cursor-pointer"
                  aria-label="Next image"
                >
                  <ChevronRight className="size-5" />
                </button>
              </>
            )}

            <img
              src={lightboxHighResUrl || lightboxItem.imageUrl || ""}
              alt={lightboxItem.title}
              onClick={(e) => e.stopPropagation()}
              style={{ transform: `scale(${lightboxZoom})`, transformOrigin: "center center" }}
              className="max-h-[85vh] max-w-[92vw] w-auto h-auto object-contain rounded-xl shadow-2xl transition-transform duration-150"
            />
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}
