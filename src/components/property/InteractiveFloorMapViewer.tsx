"use client";

import React, { useEffect, useState } from "react";
import { useSiteText } from "@/components/portal/SiteTextProvider";
import {
  Bath,
  BedDouble,
  Building,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Layers,
  MapPin,
  Maximize2,
  Sofa,
  X,
} from "lucide-react";
import { formatFloorOrdinal } from "@/lib/portalUtils";
import {
  getPropertyAreaMeta,
  shouldHideResidentialSpecsSection,
} from "@/lib/propertyFormHelpers";

export interface FloorPlanHotspot {
  id?: string;
  xPercent: number;
  yPercent: number;
  title: string;
  subtitle?: string;
  category?: string;
  status?: string;
}

export interface FloorPlanMapItem {
  floorName: string;
  floorNumber?: number;
  planImageUrl: string;
  roomTitle?: string;
  roomType?: string;
  side?: string;
  view?: string;
  sizeSqFt?: number | string;
  status?: string;
  description?: string;
  features?: string[];
  hotspots?: FloorPlanHotspot[];
}

interface InteractiveFloorMapViewerProps {
  floorPlans: FloorPlanMapItem[];
  defaultPropertyTitle?: string;
  propertyCategory?: string;
  propertyType?: string;
  status?: string;
  carpetArea?: number;
  areaUnit?: string;
  bedrooms?: number;
  bathrooms?: number;
  furnishing?: string;
  facing?: string;
  city?: string;
  address?: string;
  amenities?: string[];
  propertyImages?: string[];
}

export function InteractiveFloorMapViewer({
  floorPlans,
  defaultPropertyTitle = "Unit Plan",
  propertyCategory,
  propertyType = "Unit",
  status = "AVAILABLE",
  carpetArea,
  areaUnit = "Sq. Ft.",
  bedrooms,
  bathrooms,
  furnishing,
  facing,
  city,
  address,
  amenities = [],
  propertyImages = [],
}: InteractiveFloorMapViewerProps) {
  const w = useSiteText();
  const [activeFloorIndex, setActiveFloorIndex] = useState(0);
  const [selectedHotspot, setSelectedHotspot] = useState<FloorPlanHotspot | null>(null);
  const [activeThumbnailIndex, setActiveThumbnailIndex] = useState<number | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const safeFloor = floorPlans?.[activeFloorIndex] || floorPlans?.[0];
  const seenUrls = new Set<string>();
  const allThumbnails: Array<{ type: string; url: string; label: string }> = [];
  if (safeFloor?.planImageUrl?.trim()) {
    const u = safeFloor.planImageUrl.trim();
    seenUrls.add(u);
    allThumbnails.push({ type: "map", url: u, label: safeFloor.floorName });
  }
  propertyImages.forEach((img, i) => {
    const u = img?.trim();
    if (u && !seenUrls.has(u)) {
      seenUrls.add(u);
      allThumbnails.push({ type: "photo", url: u, label: `Photo ${i + 1}` });
    }
  });
  const thumbCount = allThumbnails.length;
  const hideResidentialSpecs = shouldHideResidentialSpecsSection(propertyType);
  const areaLabel = getPropertyAreaMeta(propertyType).shortLabel;

  useEffect(() => {
    if (!isFullscreen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsFullscreen(false);
      } else if (e.key === "ArrowLeft" && thumbCount > 1) {
        setActiveThumbnailIndex((prev) => {
          const cur = prev ?? 0;
          return cur === 0 ? thumbCount - 1 : cur - 1;
        });
      } else if (e.key === "ArrowRight" && thumbCount > 1) {
        setActiveThumbnailIndex((prev) => {
          const cur = prev ?? 0;
          return cur === thumbCount - 1 ? 0 : cur + 1;
        });
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isFullscreen, thumbCount]);

  if (!floorPlans || floorPlans.length === 0) {
    return null;
  }

  const currentFloor = floorPlans[activeFloorIndex] || floorPlans[0];
  const hotspots = (currentFloor.hotspots || []).filter(
    (s) => !s.title?.includes("IOT TV") && !s.subtitle?.includes("29489")
  );

  const effectiveThumbIndex =
    activeThumbnailIndex !== null && allThumbnails[activeThumbnailIndex]
      ? activeThumbnailIndex
      : 0;
  const activeDisplayUrl = allThumbnails[effectiveThumbIndex]?.url || "";

  const handlePrevSlide = () => {
    setActiveThumbnailIndex((prev) => {
      const cur = prev ?? 0;
      return cur === 0 ? allThumbnails.length - 1 : cur - 1;
    });
  };

  const handleNextSlide = () => {
    setActiveThumbnailIndex((prev) => {
      const cur = prev ?? 0;
      return cur === allThumbnails.length - 1 ? 0 : cur + 1;
    });
  };

  const pretty = (v?: string) => (v || "").replace(/_/g, " ");
  const specTiles = [
    carpetArea ? { Icon: Maximize2, label: areaLabel, value: `${carpetArea.toLocaleString("en-IN")} ${areaUnit}` } : null,
    propertyType ? { Icon: Building, label: w("pw_fp_type"), value: pretty(propertyType) } : null,
    !hideResidentialSpecs && bedrooms !== undefined && bedrooms !== null
      ? { Icon: BedDouble, label: w("pw_s_bedrooms"), value: w("pw_bhk", { n: bedrooms }) }
      : null,
    !hideResidentialSpecs && bathrooms !== undefined && bathrooms !== null
      ? { Icon: Bath, label: w("pw_s_bathrooms"), value: w("pw_baths", { n: bathrooms }) }
      : null,
    !hideResidentialSpecs && furnishing ? { Icon: Sofa, label: w("pw_s_furnishing"), value: pretty(furnishing) } : null,
    facing ? { Icon: Compass, label: w("pw_s_facing"), value: w("pw_s_facing_value", { facing }) } : null,
  ].filter(Boolean) as Array<{ Icon: React.ComponentType<{ className?: string }>; label: string; value: string }>;
  const amenityList = !hideResidentialSpecs ? amenities.filter(Boolean).slice(0, 12) : [];

  return (
    <div className="my-6 overflow-hidden rounded-[32px] bg-white border border-slate-200/70 shadow-[0_30px_70px_-40px_rgba(15,23,42,0.45)]">
      {/* Header + floor switcher */}
      <div className="flex flex-wrap items-center justify-between gap-4 px-5 sm:px-7 pt-6 pb-4">
        <div className="flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-full bg-slate-900 text-white">
            <Layers className="size-5" strokeWidth={1.8} />
          </span>
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-[0.16em]" style={{ color: "var(--brass)" }}>
              {w("pw_fp_label")}
            </span>
            <h3 className="text-lg sm:text-xl font-semibold tracking-tight text-slate-900">
              {w("pw_fp_title")}
            </h3>
          </div>
        </div>

        {floorPlans.length > 1 && (
          <div className="flex items-center gap-1 overflow-x-auto rounded-full bg-slate-100 p-1">
            {floorPlans.map((floor, idx) => {
              const isActive = idx === activeFloorIndex;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setActiveFloorIndex(idx);
                    setSelectedHotspot(null);
                    setActiveThumbnailIndex(null);
                  }}
                  className={`whitespace-nowrap rounded-full px-4 py-2 text-xs font-semibold transition-all cursor-pointer ${
                    isActive
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-500 hover:text-slate-900"
                  }`}
                >
                  {floor.floorName || formatFloorOrdinal(floor.floorNumber || idx)}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 px-3 sm:px-5 pb-5">
        {/* Left: unit summary */}
        <div className="lg:col-span-5 rounded-[26px] bg-slate-50 p-5 sm:p-6 space-y-6">
          <div>
            <div className="text-xs font-medium text-slate-500">
              {currentFloor.floorName ? `${currentFloor.floorName}` : w("pw_fp_unit")}
            </div>
            <h2 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
              {defaultPropertyTitle}
            </h2>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-semibold capitalize text-emerald-700">
                <span className="size-1.5 rounded-full bg-emerald-500" />
                {pretty(status).toLowerCase()}
              </span>
              {propertyType && (
                <span
                  className="rounded-full px-3 py-1 text-[11px] font-semibold capitalize"
                  style={{
                    background: "color-mix(in srgb, var(--brass) 14%, transparent)",
                    color: "var(--brass)",
                  }}
                >
                  {pretty(propertyType)}
                </span>
              )}
            </div>
            {(city || address) && (
              <p className="mt-3 flex items-center gap-1.5 text-sm text-slate-500">
                <MapPin className="size-4 shrink-0" strokeWidth={1.8} />
                <span className="capitalize">
                  {[address, city].filter(Boolean).join(", ")}
                </span>
              </p>
            )}
          </div>

          {specTiles.length > 0 && (
            <div>
              <h4 className="mb-3 text-sm font-semibold text-slate-900">{w("pw_fp_overview")}</h4>
              <dl className="grid grid-cols-2 gap-2.5">
                {specTiles.map(({ Icon, label, value }) => (
                  <div
                    key={label}
                    className="group rounded-[18px] bg-white border border-slate-200/70 p-3.5 transition-all hover:-translate-y-0.5 hover:shadow-[0_16px_30px_-18px_rgba(15,23,42,0.35)]"
                  >
                    <span className="grid size-8 place-items-center rounded-full bg-slate-100 text-slate-700 transition-colors group-hover:bg-slate-900 group-hover:text-white">
                      <Icon className="size-4" />
                    </span>
                    <dt className="mt-2.5 text-[11px] font-medium text-slate-500">{label}</dt>
                    <dd className="text-sm font-semibold capitalize text-slate-900 truncate">{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}

          {amenityList.length > 0 && (
            <div>
              <h4 className="mb-3 text-sm font-semibold text-slate-900">{w("pw_fp_features")}</h4>
              <div className="flex flex-wrap gap-2">
                {amenityList.map((feat, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-2 rounded-full bg-white border border-slate-200 py-1.5 pl-1.5 pr-3.5 text-xs font-medium text-slate-700"
                  >
                    <span className="grid size-5 place-items-center rounded-full bg-slate-900 text-white">
                      <Check className="size-3" strokeWidth={2.6} />
                    </span>
                    {feat}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right: plan canvas */}
        <div className="lg:col-span-7 flex flex-col">
            <div
              className="group relative w-full aspect-[4/3] max-h-[500px] overflow-hidden rounded-[26px] border border-slate-200/70 flex items-center justify-center"
              style={{
                backgroundColor: "#f8fafc",
                backgroundImage:
                  "radial-gradient(circle, rgba(15,23,42,0.08) 1px, transparent 1px)",
                backgroundSize: "18px 18px",
              }}
            >
              {activeDisplayUrl ? (
                <>
                  <img
                    src={activeDisplayUrl}
                    alt={currentFloor.floorName}
                    onClick={() => setIsFullscreen(true)}
                    className="relative z-10 h-full w-full select-none object-contain p-5 cursor-zoom-in"
                  />
                  <button
                    type="button"
                    onClick={() => setIsFullscreen(true)}
                    aria-label="Open fullscreen plan preview"
                    className="absolute top-3 right-3 z-20 inline-flex items-center gap-1.5 rounded-full bg-white/90 backdrop-blur px-3.5 py-2 text-xs font-semibold text-slate-900 shadow-md hover:bg-white transition cursor-pointer"
                  >
                    <Maximize2 className="size-3.5" />
                    {w("pw_fp_fullscreen")}
                  </button>
                </>
              ) : (
                <div className="relative z-10 flex flex-col items-center gap-2 p-8 text-center text-slate-400">
                  <Building className="size-10" strokeWidth={1.4} />
                  <p className="text-sm font-medium">{w("pw_fp_none")}</p>
                </div>
              )}

              {allThumbnails.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={handlePrevSlide}
                    aria-label="Previous image"
                    className="absolute left-3 top-1/2 z-20 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-slate-900 shadow-md opacity-0 group-hover:opacity-100 focus:opacity-100 transition cursor-pointer"
                  >
                    <ChevronLeft className="size-5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleNextSlide}
                    aria-label="Next image"
                    className="absolute right-3 top-1/2 z-20 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-slate-900 shadow-md opacity-0 group-hover:opacity-100 focus:opacity-100 transition cursor-pointer"
                  >
                    <ChevronRight className="size-5" />
                  </button>
                  <span className="absolute bottom-3 left-3 z-20 rounded-full bg-slate-900/80 px-3 py-1 text-[11px] font-semibold text-white">
                    {effectiveThumbIndex + 1} / {allThumbnails.length}
                  </span>
                </>
              )}
            </div>

          {allThumbnails.length > 1 && (
            <div className="mt-3 flex items-center gap-2.5 overflow-x-auto px-0.5 pb-1">
              {allThumbnails.map((thumb, idx) => {
                const isSelected = idx === effectiveThumbIndex;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveThumbnailIndex(idx)}
                    aria-label={`View ${thumb.label}`}
                    className={`relative h-14 w-20 shrink-0 overflow-hidden rounded-[14px] transition-all cursor-pointer ${
                      isSelected
                        ? "ring-2 ring-slate-900 ring-offset-2"
                        : "opacity-60 hover:opacity-100"
                    }`}
                  >
                    <img src={thumb.url} alt={thumb.label} className="h-full w-full object-cover" />
                    {thumb.type === "map" && (
                      <span className="absolute inset-x-0 bottom-0 bg-slate-900/70 py-0.5 text-center text-[9px] font-semibold text-white">
                        {w("pw_fp_plan")}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Full-Screen Blueprint Lightbox */}
      {isFullscreen && (
        <div className="fixed inset-0 z-50 bg-black/95 flex flex-col justify-between p-4 sm:p-6">
          <div className="flex items-center justify-between gap-4 text-white">
            <div className="text-sm font-semibold truncate">
              {defaultPropertyTitle} &mdash; {currentFloor.floorName}
              {allThumbnails.length > 1 && (
                <span className="ml-2 text-xs text-white/70 font-normal">
                  ({effectiveThumbIndex + 1} / {allThumbnails.length})
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => setIsFullscreen(false)}
              aria-label="Close fullscreen blueprint preview"
              className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
            >
              <X className="size-5" />
            </button>
          </div>

          <div
            className="relative flex-1 flex items-center justify-center my-4 min-h-0"
            onClick={() => setIsFullscreen(false)}
          >
            <img
              src={activeDisplayUrl}
              alt={`${currentFloor.floorName} - Fullscreen`}
              onClick={(e) => e.stopPropagation()}
              className="max-w-full max-h-full object-contain rounded-[20px] shadow-2xl bg-white"
            />

            {allThumbnails.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handlePrevSlide();
                  }}
                  aria-label="Previous fullscreen blueprint"
                  className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 size-11 rounded-full bg-white/15 hover:bg-white/30 text-white flex items-center justify-center border border-white/25 transition cursor-pointer"
                >
                  <ChevronLeft className="size-6" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleNextSlide();
                  }}
                  aria-label="Next fullscreen blueprint"
                  className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 size-11 rounded-full bg-white/15 hover:bg-white/30 text-white flex items-center justify-center border border-white/25 transition cursor-pointer"
                >
                  <ChevronRight className="size-6" />
                </button>
              </>
            )}
          </div>

          {allThumbnails.length > 1 && (
            <div className="flex items-center justify-center gap-2 overflow-x-auto pb-1">
              {allThumbnails.map((thumb, idx) => (
                <button
                  key={`fs-fp-${idx}`}
                  type="button"
                  onClick={() => setActiveThumbnailIndex(idx)}
                  className={`shrink-0 size-14 rounded-[12px] overflow-hidden border-2 transition cursor-pointer ${
                    idx === effectiveThumbIndex
                      ? "border-white opacity-100"
                      : "border-white/20 opacity-60 hover:opacity-100"
                  }`}
                >
                  <img
                    src={thumb.url}
                    alt={thumb.label}
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
