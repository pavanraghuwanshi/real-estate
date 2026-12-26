"use client";

/**
 * Shared design system for the public agency website.
 *
 * - SiteShell: page wrapper that applies agency theme colours, the
 *   `site-modern` skin class (see globals.css) and the 3D context.
 * - Tilt3D / Tower3D / Reveal: interactive 3D building blocks. They switch
 *   themselves off when the agency disables 3D or the visitor prefers
 *   reduced motion.
 * - PageHero, SectionHeading, PillLink, FieldShell: consistent page pieces.
 *
 * Note: tailwind.config overrides rounded-xl/2xl/3xl to 2px, so larger
 * radii are written as arbitrary values (rounded-[28px] etc.).
 */

import { SiteNavLoader } from "@/components/portal/SiteNavLoader";
import React, { Suspense, createContext, useContext } from "react";
import Link from "next/link";
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useSpring,
  useTransform,
} from "motion/react";
import { ArrowUpRight, ChevronRight, Sparkles } from "lucide-react";
import { FloatingContactDock } from "@/components/portal/FloatingContactDock";
import { SiteTextProvider } from "@/components/portal/SiteTextProvider";
import { useReducedMotionSafe } from "@/hooks/useReducedMotionSafe";
import { enhanceWhatsAppClick } from "@/lib/whatsappContext";
import {
  heroCoverImageStyle,
  heroCoverOverlayStyle,
  type HeroCoverAdjust,
} from "@/lib/websiteHero";

/**
 * Banner image honouring the admin's framing settings (position, zoom,
 * fill / show-whole-image, opacity, darkness). "Show whole image" adds a
 * blurred copy behind so the banner never shows empty bars.
 */
export function HeroCoverMedia({
  src,
  adjust,
  alt = "",
}: {
  src: string;
  adjust: HeroCoverAdjust;
  alt?: string;
}) {
  return (
    <>
      {adjust.fit === "contain" && (
        <img
          src={src}
          alt=""
          aria-hidden
          className="absolute inset-0 h-full w-full scale-110 object-cover opacity-70 blur-2xl"
        />
      )}
      <img src={src} alt={alt} className="absolute inset-0 h-full w-full" style={heroCoverImageStyle(adjust)} />
      <div className="absolute inset-0" style={heroCoverOverlayStyle(adjust)} />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Context + shell                                                     */
/* ------------------------------------------------------------------ */

const Site3DContext = createContext<boolean>(true);

/** True when 3D effects should render (agency setting + reduced motion). */
export function useSite3D(override?: boolean) {
  const ctx = useContext(Site3DContext);
  const reduce = useReducedMotionSafe();
  const enabled = override ?? ctx;
  return Boolean(enabled) && !reduce;
}

export function buildThemeVars(settings?: any): React.CSSProperties {
  const t = settings?.theme || {};
  return {
    ...(t.primaryColor ? { "--ink-green": t.primaryColor } : {}),
    ...(t.deepColor ? { "--deep-green": t.deepColor } : {}),
    ...(t.accentColor ? { "--brass": t.accentColor } : {}),
    ...(t.paperColor ? { "--paper": t.paperColor } : {}),
  } as React.CSSProperties;
}

export function SiteShell({
  settings,
  children,
  className = "",
}: {
  settings?: any;
  children: React.ReactNode;
  className?: string;
}) {
  const enable3d = settings?.enable3dEffects !== false;
  const agencyName: string | undefined = settings?.branding?.companyName?.trim() || undefined;
  return (
    <Site3DContext.Provider value={enable3d}>
      <SiteTextProvider settings={settings}>
      <div
        className={`site-modern min-h-screen flex flex-col justify-between bg-[#f4f5f2] text-slate-900 ${className}`}
        style={buildThemeVars(settings)}
        // every WhatsApp button: add the property/project name + page link on detail pages
        onClickCapture={(e) => enhanceWhatsAppClick(e, agencyName)}
        onAuxClickCapture={(e) => enhanceWhatsAppClick(e, agencyName)}
      >
        {children}
        <FloatingContactDock settings={settings} />
        <Suspense fallback={null}>
          <SiteNavLoader />
        </Suspense>
      </div>
      </SiteTextProvider>
    </Site3DContext.Provider>
  );
}

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

export const tint = (percent: number, color = "var(--ink-green)") =>
  `color-mix(in srgb, ${color} ${percent}%, transparent)`;

/* ------------------------------------------------------------------ */
/* 3D primitives                                                       */
/* ------------------------------------------------------------------ */

/** Wrapper that tilts toward the pointer with a moving glare highlight. */
export function Tilt3D({
  enabled,
  children,
  className = "",
  max = 7,
}: {
  enabled?: boolean;
  children: React.ReactNode;
  className?: string;
  max?: number;
}) {
  const is3d = useSite3D(enabled);
  const rx = useSpring(0, { stiffness: 180, damping: 18 });
  const ry = useSpring(0, { stiffness: 180, damping: 18 });
  const gx = useMotionValue(50);
  const gy = useMotionValue(50);
  const glareOpacity = useSpring(0, { stiffness: 160, damping: 20 });
  const glare = useMotionTemplate`radial-gradient(circle at ${gx}% ${gy}%, rgba(255,255,255,0.38), transparent 55%)`;

  if (!is3d) return <div className={className}>{children}</div>;

  return (
    <motion.div
      className={`relative ${className}`}
      style={{
        rotateX: rx,
        rotateY: ry,
        transformPerspective: 1100,
        transformStyle: "preserve-3d",
      }}
      onPointerMove={(e) => {
        if (e.pointerType !== "mouse") return;
        const r = e.currentTarget.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width;
        const py = (e.clientY - r.top) / r.height;
        ry.set((px - 0.5) * 2 * max);
        rx.set(-(py - 0.5) * 2 * max);
        gx.set(px * 100);
        gy.set(py * 100);
        glareOpacity.set(1);
      }}
      onPointerLeave={() => {
        rx.set(0);
        ry.set(0);
        glareOpacity.set(0);
      }}
    >
      {children}
      <motion.div
        aria-hidden
        className="pointer-events-none absolute inset-0 z-20 rounded-[inherit]"
        style={{ background: glare, opacity: glareOpacity }}
      />
    </motion.div>
  );
}

/** Scroll entrance: flips up in 3D when enabled, otherwise a soft fade-up. */
export function Reveal({
  children,
  delay = 0,
  className = "",
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  const is3d = useSite3D();
  const reduce = useReducedMotionSafe();
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: reduce ? 0 : 24, rotateX: is3d ? 12 : 0 }}
      whileInView={{ opacity: 1, y: 0, rotateX: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={reduce ? { duration: 0 } : { duration: 0.6, delay, ease: "easeOut" }}
      style={is3d ? { transformPerspective: 1200 } : undefined}
    >
      {children}
    </motion.div>
  );
}

interface BoxProps {
  w: number;
  h: number;
  d: number;
  x?: number;
  z?: number;
  y?: number;
  windows?: boolean;
}

function Box3D({ w, h, d, x = 0, z = 0, y = 0, windows = true }: BoxProps) {
  const glass = windows
    ? `repeating-linear-gradient(90deg, transparent 0 11px, rgba(0,0,0,0.18) 11px 14px), repeating-linear-gradient(0deg, transparent 0 13px, rgba(0,0,0,0.22) 13px 18px)`
    : "none";
  const face: React.CSSProperties = {
    position: "absolute",
    backfaceVisibility: "hidden",
    border: "1px solid rgba(255,255,255,0.18)",
  };
  const front = `${glass}, linear-gradient(160deg, color-mix(in srgb, var(--ink-green) 55%, white), color-mix(in srgb, var(--ink-green) 85%, white))`;
  const side = `${glass}, linear-gradient(160deg, var(--ink-green), var(--deep-green))`;

  return (
    <div
      style={{
        position: "absolute",
        width: w,
        height: h,
        left: -w / 2,
        bottom: y,
        transformStyle: "preserve-3d",
        transform: `translate3d(${x}px, 0, ${z}px)`,
      }}
    >
      <div style={{ ...face, width: w, height: h, background: front, transform: `translateZ(${d / 2}px)` }} />
      <div style={{ ...face, width: w, height: h, background: front, transform: `rotateY(180deg) translateZ(${d / 2}px)` }} />
      <div style={{ ...face, width: d, height: h, left: (w - d) / 2, background: side, transform: `rotateY(90deg) translateZ(${w / 2}px)` }} />
      <div style={{ ...face, width: d, height: h, left: (w - d) / 2, background: side, transform: `rotateY(-90deg) translateZ(${w / 2}px)` }} />
      <div
        style={{
          ...face,
          width: w,
          height: d,
          top: (h - d) / 2,
          background: "linear-gradient(135deg, #ffffff, color-mix(in srgb, var(--brass) 35%, white))",
          transform: `rotateX(90deg) translateZ(${h / 2}px)`,
        }}
      />
    </div>
  );
}

/** Slowly rotating 3D tower cluster rendered purely with CSS transforms. */
export function Tower3D({ scale = 1, className = "" }: { scale?: number; className?: string }) {
  const reduce = useReducedMotionSafe();
  return (
    <div
      aria-hidden
      className={`relative select-none pointer-events-none ${className}`}
      style={{ width: 340 * scale, height: 360 * scale, perspective: 1400 }}
    >
      <div
        className="absolute left-1/2 bottom-[18%]"
        style={{
          width: 0,
          height: 0,
          transformStyle: "preserve-3d",
          transform: `scale(${scale}) rotateX(-16deg)`,
        }}
      >
        <motion.div
          style={{ transformStyle: "preserve-3d", width: 0, height: 0 }}
          initial={{ rotateY: -35 }}
          animate={reduce ? { rotateY: -35 } : { rotateY: [-35, 325] }}
          transition={reduce ? undefined : { duration: 38, repeat: Infinity, ease: "linear" }}
        >
          <div
            style={{
              position: "absolute",
              width: 340,
              height: 340,
              left: -170,
              top: -170,
              borderRadius: "50%",
              transform: "rotateX(90deg)",
              background:
                "radial-gradient(circle, color-mix(in srgb, var(--brass) 55%, transparent), transparent 65%)",
            }}
          />
          <Box3D w={210} h={38} d={160} x={8} z={0} windows={false} />
          <Box3D w={86} h={230} d={86} x={-40} z={-10} y={38} />
          <Box3D w={70} h={150} d={96} x={52} z={18} y={38} />
          <Box3D w={50} h={92} d={50} x={-10} z={58} y={38} />
        </motion.div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Page pieces                                                         */
/* ------------------------------------------------------------------ */

export function Eyebrow({ children, light = false }: { children: React.ReactNode; light?: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] ${
        light ? "bg-white/15 border border-white/25 text-white backdrop-blur-md" : ""
      }`}
      style={light ? undefined : { background: tint(10, "var(--brass)"), color: "var(--brass)" }}
    >
      <Sparkles className="size-3" />
      {children}
    </span>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  subtitle,
  action,
  center = false,
}: {
  eyebrow?: string;
  title: React.ReactNode;
  subtitle?: string;
  action?: React.ReactNode;
  center?: boolean;
}) {
  return (
    <div
      className={`flex flex-col gap-5 mb-8 ${
        center ? "items-center text-center" : "md:flex-row md:items-end justify-between"
      }`}
    >
      <div className="max-w-2xl">
        {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
        <h2 className="mt-3 font-sans text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900">
          {title}
        </h2>
        {subtitle && <p className="mt-2 text-sm sm:text-base text-slate-500">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function PillLink({
  href,
  children,
  dark = false,
}: {
  href: string;
  children: React.ReactNode;
  dark?: boolean;
}) {
  return (
    <Link
      href={href}
      className={`group inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold transition-colors ${
        dark
          ? "bg-slate-900 text-white hover:bg-ink-green"
          : "border border-slate-300 bg-white text-slate-900 hover:bg-slate-900 hover:text-white hover:border-slate-900"
      }`}
    >
      {children}
      <ArrowUpRight className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
    </Link>
  );
}

/** City / category filter pills. */
export function FilterPills({
  options,
  value,
  onChange,
}: {
  options: string[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((c) => {
        const active = value.toLowerCase() === c.toLowerCase();
        return (
          <button
            key={c}
            type="button"
            onClick={() => onChange(c)}
            className={`rounded-full px-4 py-2 text-xs font-semibold transition-all cursor-pointer border ${
              active
                ? "bg-slate-900 text-white border-slate-900 shadow-md"
                : "bg-white text-slate-600 border-slate-200 hover:border-slate-400"
            }`}
          >
            {c}
          </button>
        );
      })}
    </div>
  );
}

export interface Crumb {
  label: string;
  href?: string;
}

/**
 * Rounded banner used at the top of every inner page. Shows a cover image
 * (with depth parallax in 3D mode) or a themed gradient with the 3D tower.
 */
export function PageHero({
  eyebrow,
  title,
  subtitle,
  imageUrl,
  crumbs,
  children,
  aside,
  asideTilt = true,
  compact = false,
  overlapBottom = false,
  coverAdjust,
  aspectClass,
}: {
  eyebrow?: string;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  imageUrl?: string;
  crumbs?: Crumb[];
  children?: React.ReactNode;
  aside?: React.ReactNode;
  /** Set false when the aside is a photo, so it stays still on hover. */
  asideTilt?: boolean;
  compact?: boolean;
  /** leave room at the bottom for a card that overlaps the hero (e.g. a filter bar) */
  overlapBottom?: boolean;
  /** admin framing for the banner image (home page cover) */
  coverAdjust?: HeroCoverAdjust;
  /** e.g. "md:aspect-[21/9]" from the chosen cover ratio */
  aspectClass?: string;
}) {
  const hideText = Boolean(coverAdjust && imageUrl && !coverAdjust.showText);
  const is3d = useSite3D();
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const smx = useSpring(mx, { stiffness: 70, damping: 18 });
  const smy = useSpring(my, { stiffness: 70, damping: 18 });
  const asideRotY = useTransform(smx, (v) => v * 10);
  const asideRotX = useTransform(smy, (v) => v * -8);

  return (
    <section className="px-3 sm:px-5 pt-4 sm:pt-6">
      <div
        className={`relative mx-auto max-w-[1400px] overflow-hidden rounded-[28px] sm:rounded-[40px] bg-deep-green text-white ${
          aspectClass || ""
        }`}
        onPointerMove={(e) => {
          if (!is3d || e.pointerType !== "mouse") return;
          const r = e.currentTarget.getBoundingClientRect();
          mx.set(((e.clientX - r.left) / r.width - 0.5) * 2);
          my.set(((e.clientY - r.top) / r.height - 0.5) * 2);
        }}
        onPointerLeave={() => {
          mx.set(0);
          my.set(0);
        }}
      >
        {imageUrl && coverAdjust ? (
          <HeroCoverMedia src={imageUrl} adjust={coverAdjust} />
        ) : imageUrl ? (
          <>
            <motion.img
              src={imageUrl}
              alt=""
              className="absolute inset-0 h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/40 to-black/10" />
          </>
        ) : (
          <div
            className="absolute inset-0"
            style={{
              background:
                "radial-gradient(ellipse at 80% 20%, color-mix(in srgb, var(--brass) 45%, transparent), transparent 55%), linear-gradient(135deg, var(--deep-green), var(--ink-green))",
            }}
          />
        )}

        <div
          className={`relative z-10 grid lg:grid-cols-12 gap-8 items-center p-6 sm:p-10 lg:p-14 ${
            overlapBottom ? "pb-20 sm:pb-24 lg:pb-24" : ""
          } ${
            compact ? "min-h-[220px]" : "min-h-[320px] lg:min-h-[380px]"
          } ${aspectClass ? "h-full" : ""}`}
        >
          <motion.div
            className="lg:col-span-7"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: "easeOut" }}
          >
            {crumbs && crumbs.length > 0 && (
              <nav className="mb-5 flex flex-wrap items-center gap-1.5 text-xs text-white/70">
                {crumbs.map((c, i) => (
                  <React.Fragment key={`${c.label}-${i}`}>
                    {i > 0 && <ChevronRight className="size-3" />}
                    {c.href ? (
                      <Link href={c.href} className="hover:text-white transition-colors">
                        {c.label}
                      </Link>
                    ) : (
                      <span className="text-white font-medium truncate max-w-[220px]">{c.label}</span>
                    )}
                  </React.Fragment>
                ))}
              </nav>
            )}
            {hideText ? (
              title ? <h1 className="sr-only">{title}</h1> : null
            ) : (
              <>
                {eyebrow && <Eyebrow light>{eyebrow}</Eyebrow>}
                {title && (
                  <h1 className="mt-4 font-sans text-3xl sm:text-5xl lg:text-6xl font-semibold leading-[1.05] tracking-tight">
                    {title}
                  </h1>
                )}
                {subtitle && (
                  <div className="mt-4 max-w-xl text-sm sm:text-base text-white/80">{subtitle}</div>
                )}
              </>
            )}
            {children && <div className="mt-6">{children}</div>}
          </motion.div>

          <div className="hidden lg:flex lg:col-span-5 justify-end">
            {aside ? (
              <motion.div
                style={
                  is3d && asideTilt
                    ? { rotateY: asideRotY, rotateX: asideRotX, transformPerspective: 900 }
                    : undefined
                }
                className="w-full max-w-sm"
              >
                {aside}
              </motion.div>
            ) : (
              is3d && !imageUrl && <Tower3D scale={compact ? 0.7 : 0.95} />
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

/** Glass stat card for use inside PageHero `aside`. */
export function GlassStat({ value, label }: { value: React.ReactNode; label: string }) {
  return (
    <div className="rounded-[24px] bg-white/15 backdrop-blur-xl border border-white/30 px-6 py-4 text-white shadow-[0_20px_60px_rgba(0,0,0,0.25)]">
      <div className="text-3xl font-semibold tracking-tight">{value}</div>
      <div className="text-xs text-white/80">{label}</div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Forms                                                               */
/* ------------------------------------------------------------------ */

export const siteInputClass =
  "w-full bg-transparent text-sm font-medium text-slate-900 placeholder:text-slate-400 placeholder:font-normal focus:outline-none";

/** Rounded input shell with icon + label; highlights on focus. */
export function FieldShell({
  label,
  icon,
  required,
  children,
  className = "",
}: {
  label: string;
  icon?: React.ReactNode;
  required?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label
      className={`group block rounded-[18px] border border-slate-200 bg-slate-50/80 px-4 py-2.5 transition-all focus-within:border-[color:var(--brass)] focus-within:bg-white focus-within:shadow-[0_0_0_4px_color-mix(in_srgb,var(--brass)_15%,transparent)] hover:border-slate-300 ${className}`}
    >
      <span className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 group-focus-within:text-[color:var(--brass)]">
        {icon}
        {label}
        {required && <span className="text-rose-500">*</span>}
      </span>
      <span className="mt-0.5 block">{children}</span>
    </label>
  );
}

export const sitePrimaryButtonClass =
  "inline-flex items-center justify-center gap-2 rounded-full bg-slate-950 px-6 py-3.5 text-sm font-semibold text-white hover:bg-ink-green transition-colors disabled:opacity-50 cursor-pointer shadow-[0_15px_35px_-12px_rgba(15,23,42,0.6)]";

export const siteCardClass =
  "rounded-[28px] bg-white border border-slate-200/70 shadow-[0_1px_2px_rgba(0,0,0,0.04)]";
