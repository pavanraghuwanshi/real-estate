"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ChevronLeft, ChevronRight, Maximize2, X } from "lucide-react";

interface GalleryImageSliderProps {
  images: string[];
  title: string;
  badgeText?: string;
}

export function GalleryImageSlider({
  images,
  title,
  badgeText = "Site Overview",
}: GalleryImageSliderProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const count = images?.length || 0;
  const safeIndex = activeIndex >= count ? 0 : activeIndex;
  const hasMultiple = count > 1;

  const handlePrev = () => {
    setActiveIndex((prev) => (prev === 0 ? count - 1 : prev - 1));
  };

  const handleNext = () => {
    setActiveIndex((prev) => (prev === count - 1 ? 0 : prev + 1));
  };

  // Swipe left / right on touch screens
  const [touchStartX, setTouchStartX] = useState<number | null>(null);
  const swipeHandlers = {
    onTouchStart: (e: React.TouchEvent) => setTouchStartX(e.touches[0]?.clientX ?? null),
    onTouchEnd: (e: React.TouchEvent) => {
      if (touchStartX === null || count < 2) return;
      const dx = (e.changedTouches[0]?.clientX ?? touchStartX) - touchStartX;
      setTouchStartX(null);
      if (Math.abs(dx) < 40) return;
      if (dx < 0) handleNext();
      else handlePrev();
    },
  };

  useEffect(() => {
    if (!isFullscreen) return;
    // keep the page behind the fullscreen viewer from scrolling
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const restoreScroll = () => {
      document.body.style.overflow = prevOverflow;
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsFullscreen(false);
      } else if (e.key === "ArrowLeft" && count > 1) {
        setActiveIndex((prev) => (prev === 0 ? count - 1 : prev - 1));
      } else if (e.key === "ArrowRight" && count > 1) {
        setActiveIndex((prev) => (prev === count - 1 ? 0 : prev + 1));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      restoreScroll();
    };
  }, [isFullscreen, count]);

  if (!images || count === 0) return null;

  return (
    <>
      <div className="space-y-3">
          <div {...swipeHandlers} className="aspect-[4/3] sm:aspect-[16/10] w-full overflow-hidden rounded-[24px] sm:rounded-[32px] bg-slate-200 relative group shadow-[0_30px_70px_-30px_rgba(15,23,42,0.45)]">
            <AnimatePresence initial={false} mode="popLayout">
              <motion.img
                key={images[safeIndex]}
                src={images[safeIndex]}
                alt={`${title} - Image ${safeIndex + 1}`}
                onClick={() => setIsFullscreen(true)}
                initial={{ opacity: 0, scale: 1.06 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.5, ease: "easeOut" }}
                className="absolute inset-0 w-full h-full object-cover cursor-zoom-in"
              />
            </AnimatePresence>
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-black/50 to-transparent" />

            <div className="absolute top-4 left-4 rounded-full bg-white/90 backdrop-blur px-3.5 py-1.5 text-[11px] font-semibold text-slate-900 pointer-events-none">
              {badgeText}
            </div>

            <button
              type="button"
              onClick={() => setIsFullscreen(true)}
              aria-label="Open fullscreen image preview"
              title="Full Screen Preview"
              className="absolute bottom-4 right-4 rounded-full bg-white/20 hover:bg-white/35 backdrop-blur-md px-4 py-2 text-white text-xs font-semibold inline-flex items-center gap-1.5 border border-white/30 transition cursor-pointer"
            >
              <Maximize2 className="size-3.5" />
              <span className="hidden sm:inline">View all photos</span>
              <span className="sm:hidden">Photos</span>
            </button>

            {hasMultiple && (
              <>
                <div className="absolute top-4 right-4 rounded-full bg-black/45 backdrop-blur px-3 py-1.5 text-white text-[11px] font-semibold pointer-events-none">
                  {safeIndex + 1} / {count}
                </div>
                <button
                  type="button"
                  onClick={handlePrev}
                  aria-label="Previous image"
                  className="absolute left-3 sm:left-4 top-1/2 -translate-y-1/2 grid size-10 sm:size-11 place-items-center rounded-full bg-white/85 hover:bg-white text-slate-900 shadow-lg backdrop-blur opacity-0 group-hover:opacity-100 focus:opacity-100 [@media(hover:none)]:opacity-100 transition cursor-pointer"
                >
                  <ChevronLeft className="size-5" />
                </button>
                <button
                  type="button"
                  onClick={handleNext}
                  aria-label="Next image"
                  className="absolute right-3 sm:right-4 top-1/2 -translate-y-1/2 grid size-10 sm:size-11 place-items-center rounded-full bg-white/85 hover:bg-white text-slate-900 shadow-lg backdrop-blur opacity-0 group-hover:opacity-100 focus:opacity-100 [@media(hover:none)]:opacity-100 transition cursor-pointer"
                >
                  <ChevronRight className="size-5" />
                </button>
                {/* dots */}
                <div className="absolute bottom-5 left-1/2 -translate-x-1/2 flex gap-1.5">
                  {images.slice(0, 8).map((_, i) => (
                    <span
                      key={i}
                      className={`h-1.5 rounded-full transition-all ${
                        i === safeIndex ? "w-6 bg-white" : "w-1.5 bg-white/50"
                      }`}
                    />
                  ))}
                </div>
              </>
            )}
          </div>

        {hasMultiple && (
          <div className="flex items-center gap-2.5 overflow-x-auto pb-1 px-0.5">
            {images.map((imgUrl, i) => (
              <button
                key={`${imgUrl}-${i}`}
                type="button"
                onClick={() => setActiveIndex(i)}
                aria-label={`View image ${i + 1}`}
                className={`shrink-0 h-16 w-24 overflow-hidden rounded-[16px] transition-all cursor-pointer ${
                  i === safeIndex
                    ? "ring-2 ring-offset-2 ring-slate-900 opacity-100"
                    : "opacity-60 hover:opacity-100"
                }`}
              >
                <img
                  src={imgUrl}
                  alt={`Gallery photo ${i + 1}`}
                  className="w-full h-full object-cover"
                />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Full-Screen Lightbox Preview */}
      {isFullscreen && (
        <div className="fixed inset-0 z-50 bg-black/95 flex flex-col justify-between p-4 sm:p-6">
          <div className="flex items-center justify-between gap-4 text-white">
            <div className="text-sm font-semibold truncate">
              {title}
              {hasMultiple && (
                <span className="ml-2 text-xs text-white/70 font-normal">
                  ({safeIndex + 1} / {count})
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => setIsFullscreen(false)}
              aria-label="Close fullscreen preview"
              className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
            >
              <X className="size-5" />
            </button>
          </div>

          <div
            {...swipeHandlers}
            className="relative flex-1 flex items-center justify-center my-4 min-h-0"
            onClick={() => setIsFullscreen(false)}
          >
            <img
              src={images[safeIndex]}
              alt={`${title} - Fullscreen ${safeIndex + 1}`}
              onClick={(e) => e.stopPropagation()}
              className="max-w-full max-h-full object-contain rounded-[20px] shadow-2xl"
            />

            {hasMultiple && (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handlePrev();
                  }}
                  aria-label="Previous fullscreen image"
                  className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 size-11 rounded-full bg-white/15 hover:bg-white/30 text-white flex items-center justify-center border border-white/25 transition cursor-pointer"
                >
                  <ChevronLeft className="size-6" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleNext();
                  }}
                  aria-label="Next fullscreen image"
                  className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 size-11 rounded-full bg-white/15 hover:bg-white/30 text-white flex items-center justify-center border border-white/25 transition cursor-pointer"
                >
                  <ChevronRight className="size-6" />
                </button>
              </>
            )}
          </div>

          {hasMultiple && (
            <div className="flex items-center justify-center gap-2 overflow-x-auto pb-1">
              {images.map((imgUrl, i) => (
                <button
                  key={`fs-${imgUrl}-${i}`}
                  type="button"
                  onClick={() => setActiveIndex(i)}
                  className={`shrink-0 size-14 rounded-[12px] overflow-hidden border-2 transition cursor-pointer ${
                    i === safeIndex
                      ? "border-white opacity-100"
                      : "border-white/20 opacity-60 hover:opacity-100"
                  }`}
                >
                  <img
                    src={imgUrl}
                    alt={`Thumbnail ${i + 1}`}
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </>
  );
}
