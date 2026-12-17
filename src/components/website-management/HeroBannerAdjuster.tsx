"use client";

/**
 * Website Management → Hero & Banners: frame the uploaded cover banner.
 * Live preview you can drag to move the image, plus sliders for position,
 * zoom, darkness and opacity, a fill / show-whole-image switch and a toggle
 * to hide the headline when the banner already contains its own text.
 */

import React, { useRef } from "react";
import { Move, RotateCcw } from "lucide-react";
import {
  DEFAULT_HERO_COVER_ADJUST,
  getHeroCoverAdjust,
  getHeroCoverRatioOption,
  heroCoverImageStyle,
  heroCoverOverlayStyle,
} from "@/lib/websiteHero";

interface HeroBannerAdjusterProps {
  hero: Record<string, any>;
  accentColor?: string;
  onChange: (field: string, value: unknown) => void;
}

function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  suffix = "%",
  hint,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  hint?: [string, string];
  onChange: (v: number) => void;
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold text-slate-700">{label}</span>
        <span className="font-bold text-blue-700">
          {Math.round(value)}
          {suffix}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full cursor-pointer accent-blue-600"
      />
      {hint && (
        <div className="flex justify-between text-[10px] text-slate-400">
          <span>{hint[0]}</span>
          <span>{hint[1]}</span>
        </div>
      )}
    </div>
  );
}

export function HeroBannerAdjuster({ hero, accentColor, onChange }: HeroBannerAdjusterProps) {
  const adjust = getHeroCoverAdjust(hero);
  const ratio = getHeroCoverRatioOption(hero?.coverAspectRatio);
  // "auto" on the live site is roughly 18:5 on desktop
  const previewAspect = ratio.value === "auto" ? "aspect-[18/5]" : ratio.previewAspectClass;
  const drag = useRef<{ x: number; y: number; posX: number; posY: number; w: number; h: number } | null>(null);
  const src: string = hero?.coverImageUrl || "";
  if (!src) return null;

  const imageOpacityPct = typeof hero?.coverImageOpacity === "number" ? hero.coverImageOpacity : 100;
  const overlayPct = typeof hero?.coverOverlayOpacity === "number" ? hero.coverOverlayOpacity : 60;

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="text-xs font-bold text-slate-900">Adjust banner image</div>
          <p className="text-[11px] text-slate-500">
            Drag the preview to move the image, or use the sliders. This is exactly how the banner will look on your
            website ({ratio.value === "auto" ? "desktop view" : ratio.label}).
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            onChange("coverFit", DEFAULT_HERO_COVER_ADJUST.coverFit);
            onChange("coverPositionX", DEFAULT_HERO_COVER_ADJUST.coverPositionX);
            onChange("coverPositionY", DEFAULT_HERO_COVER_ADJUST.coverPositionY);
            onChange("coverZoom", DEFAULT_HERO_COVER_ADJUST.coverZoom);
            onChange("coverOverlayOpacity", DEFAULT_HERO_COVER_ADJUST.coverOverlayOpacity);
            onChange("coverImageOpacity", 100);
            onChange("showHeroText", true);
          }}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-100"
        >
          <RotateCcw className="size-3.5" /> Reset
        </button>
      </div>

      {/* Live, draggable preview */}
      <div
        className={`relative w-full touch-none select-none overflow-hidden rounded-2xl bg-slate-800 ${previewAspect} ${
          adjust.fit === "cover" ? "cursor-grab active:cursor-grabbing" : ""
        }`}
        onPointerDown={(e) => {
          if (adjust.fit !== "cover" && adjust.zoom === 100) return;
          const r = e.currentTarget.getBoundingClientRect();
          drag.current = { x: e.clientX, y: e.clientY, posX: adjust.posX, posY: adjust.posY, w: r.width, h: r.height };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d) return;
          // dragging right reveals more of the left side of the image
          const nx = Math.min(100, Math.max(0, d.posX - ((e.clientX - d.x) / d.w) * 100));
          const ny = Math.min(100, Math.max(0, d.posY - ((e.clientY - d.y) / d.h) * 100));
          onChange("coverPositionX", Math.round(nx));
          onChange("coverPositionY", Math.round(ny));
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
      >
        {adjust.fit === "contain" && (
          <img
            src={src}
            alt=""
            aria-hidden
            draggable={false}
            className="absolute inset-0 h-full w-full scale-110 object-cover opacity-70 blur-2xl"
          />
        )}
        <img
          src={src}
          alt="Banner preview"
          draggable={false}
          className="pointer-events-none absolute inset-0 h-full w-full"
          style={heroCoverImageStyle(adjust)}
        />
        <div className="pointer-events-none absolute inset-0" style={heroCoverOverlayStyle(adjust)} />

        {adjust.showText && (
          <div className="pointer-events-none absolute inset-y-0 left-0 flex max-w-[60%] flex-col justify-center gap-1 p-4 text-white sm:p-6">
            {hero?.eyebrowText?.trim() && (
              <span className="text-[9px] font-bold uppercase tracking-widest" style={{ color: accentColor || "#b5822c" }}>
                {hero.eyebrowText.trim()}
              </span>
            )}
            <span className="text-base font-semibold leading-tight drop-shadow sm:text-2xl">
              {hero?.headline?.trim() || "Find a place you'll love to live"}
            </span>
            {hero?.subheadline?.trim() && <span className="text-[10px] text-white/80 sm:text-xs">{hero.subheadline.trim()}</span>}
          </div>
        )}

        <span className="pointer-events-none absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-semibold text-white">
          <Move className="size-3" /> Drag to position
        </span>
      </div>

      {/* Fit mode + text toggle */}
      <div className="grid gap-2 sm:grid-cols-2">
        <div className="grid grid-cols-2 gap-1 rounded-lg border border-slate-200 bg-white p-1">
          {(
            [
              { id: "cover", label: "Fill banner", hint: "May crop edges" },
              { id: "contain", label: "Show whole image", hint: "No cropping" },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChange("coverFit", opt.id)}
              className={`rounded-md px-2 py-1.5 text-left transition cursor-pointer ${
                adjust.fit === opt.id ? "bg-blue-600 text-white" : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <div className="text-[11px] font-bold">{opt.label}</div>
              <div className={`text-[10px] ${adjust.fit === opt.id ? "text-white/80" : "text-slate-400"}`}>{opt.hint}</div>
            </button>
          ))}
        </div>
        <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2">
          <input
            type="checkbox"
            checked={adjust.showText}
            onChange={(e) => onChange("showHeroText", e.target.checked)}
            className="mt-0.5 size-4 cursor-pointer accent-blue-600"
          />
          <span>
            <span className="block text-[11px] font-bold text-slate-800">Show headline text on banner</span>
            <span className="block text-[10px] text-slate-500">
              Turn off if your banner image already has its own text or logo.
            </span>
          </span>
        </label>
      </div>

      {/* Sliders */}
      <div className="grid gap-x-5 gap-y-3 sm:grid-cols-2">
        <Slider
          label="Horizontal position"
          value={adjust.posX}
          min={0}
          max={100}
          hint={["Left", "Right"]}
          onChange={(v) => onChange("coverPositionX", v)}
        />
        <Slider
          label="Vertical position"
          value={adjust.posY}
          min={0}
          max={100}
          hint={["Top", "Bottom"]}
          onChange={(v) => onChange("coverPositionY", v)}
        />
        <Slider
          label="Zoom"
          value={adjust.zoom}
          min={100}
          max={250}
          step={5}
          hint={["Original", "2.5×"]}
          onChange={(v) => onChange("coverZoom", v)}
        />
        <Slider
          label="Darkness (text readability)"
          value={overlayPct}
          min={0}
          max={90}
          step={5}
          hint={["None", "Dark"]}
          onChange={(v) => onChange("coverOverlayOpacity", v)}
        />
        <Slider
          label="Image opacity"
          value={imageOpacityPct}
          min={10}
          max={100}
          step={5}
          hint={["Faded", "Solid"]}
          onChange={(v) => onChange("coverImageOpacity", v)}
        />
      </div>
    </div>
  );
}
