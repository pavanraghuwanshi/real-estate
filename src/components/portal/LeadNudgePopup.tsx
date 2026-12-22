"use client";

/**
 * Eye-catching property-suggestion pop-up that slides in (from the right or
 * left) after a visitor has stayed on a page for a while. It recommends one
 * listing — best match for the visitor's filters, a similar one on property
 * pages, or a random one — and links to that property's page.
 * Shown once per page per visit. Everything (on/off, side, delay, texts,
 * benefits) is managed per agency in Website Management → Suggestion Pop-up.
 * Rendered by <FloatingContactDock> on every public website page.
 */

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useSearchParams } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowRight,
  BadgeCheck,
  CalendarCheck,
  Home,
  KeyRound,
  MapPin,
  Phone,
  ShieldCheck,
  Sparkles,
  Star,
  Wallet,
  X,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { appendTenantQuery, formatPropertyListingPrice, resolvePortalTenant } from "@/lib/portalUtils";
import { isPlatformHost } from "@/lib/domains/normalize";
import { normalizeLeadPopup, type LeadPopupIcon } from "@/lib/leadPopup";
import { useSiteText } from "@/components/portal/SiteTextProvider";

/** The card hides itself after this long unless the visitor is hovering over it. */
const AUTO_HIDE_MS = 10_000;

const BENEFIT_ICONS: Record<LeadPopupIcon, LucideIcon> = {
  calendar: CalendarCheck,
  badge: BadgeCheck,
  phone: Phone,
  home: Home,
  key: KeyRound,
  shield: ShieldCheck,
  wallet: Wallet,
  star: Star,
};

interface LeadNudgePopupProps {
  adminId?: string;
  displayName: string;
  /** raw settings.leadPopup from Website Management */
  config?: unknown;
  /** true while the main contact form is open — the pop-up stays hidden */
  suppressed?: boolean;
  onVisibleChange?: (visible: boolean) => void;
}


/** Phone-sized screens (below Tailwind's `sm`): the pop-up never shows there,
 * since it covers most of the page and interrupts browsing. */
const isMobileViewport = () => {
  try {
    return window.matchMedia("(max-width: 639px)").matches;
  } catch {
    return false;
  }
};

/** Listing filters the visitor may have applied (same names the listing pages use). */
const FILTER_KEYS = [
  "propertyType",
  "category",
  "transactionType",
  "city",
  "bedrooms",
  "minPrice",
  "maxPrice",
  "search",
] as const;

interface SuggestedProperty {
  title: string;
  href: string;
  image?: string;
  location: string;
  price: string;
  /** Badge parts, worded at render time (agency's page wording). */
  bedrooms?: number;
  typeName: string;
  transactionType?: string;
  reason: "match" | "similar" | "random";
}

async function fetchProperties(params: URLSearchParams): Promise<any[]> {
  try {
    const res = await fetch(`/api/public/properties?${params.toString()}`);
    const json = await res.json();
    return res.ok && json.success && Array.isArray(json.data) ? json.data : [];
  } catch {
    return [];
  }
}

/**
 * Picks one property to recommend:
 *  1. visitor applied filters → best (featured / newest) listing matching them
 *  2. on a property page → a similar listing (same type / deal), not the current one
 *  3. otherwise → a random published listing
 */
async function pickSuggestion(pathname: string, adminId?: string): Promise<SuggestedProperty | null> {
  const url = new URL(window.location.href);
  const onCustomDomain = !isPlatformHost(window.location.hostname);
  const tenantParams = new URLSearchParams();
  if (!onCustomDomain) {
    const agency = url.searchParams.get("agency");
    const urlAdminId = url.searchParams.get("adminId") || adminId;
    if (agency) tenantParams.set("agency", agency);
    else if (urlAdminId) tenantParams.set("adminId", urlAdminId);
  }

  const filters = new URLSearchParams();
  FILTER_KEYS.forEach((key) => {
    const value = url.searchParams.get(key) || (key === "city" ? url.searchParams.get("locality") : null);
    if (value) filters.set(key, value);
  });

  // On a property detail page, recommend something similar to what they're viewing
  const detailMatch = pathname.match(/^\/portal-properties\/([^/]+)/);
  const currentSlug = detailMatch ? decodeURIComponent(detailMatch[1]) : null;
  let reason: SuggestedProperty["reason"] = filters.toString() ? "match" : "random";
  if (currentSlug && !filters.toString()) {
    try {
      const res = await fetch(`/api/public/properties/${encodeURIComponent(currentSlug)}?${tenantParams}`);
      const json = await res.json();
      const current = json?.data;
      if (current?.propertyType) filters.set("propertyType", current.propertyType);
      if (current?.transactionType) filters.set("transactionType", current.transactionType);
      if (filters.toString()) reason = "similar";
    } catch {
      /* fall back to random */
    }
  }

  const notCurrent = (p: any) => !currentSlug || (p.slug !== currentSlug && p.id !== currentSlug);
  let pick: any = null;

  if (filters.toString()) {
    const params = new URLSearchParams(tenantParams);
    filters.forEach((v, k) => params.set(k, v));
    params.set("limit", "6");
    pick = (await fetchProperties(params)).find(notCurrent) || null; // API sorts featured first
  }

  if (!pick) {
    const params = new URLSearchParams(tenantParams);
    params.set("limit", "24");
    const pool = (await fetchProperties(params)).filter(notCurrent);
    if (!pool.length) return null;
    pick = pool[Math.floor(Math.random() * pool.length)];
    reason = "random";
  }

  const tenant = resolvePortalTenant({
    isCustomDomain: onCustomDomain,
    agencySlug: tenantParams.get("agency") || pick.agency?.agencySlug,
    adminId: pick.agency?.adminId || adminId,
  });
  const bedrooms =
    pick.residentialSpecs?.showBedroomsOnWebsite !== false && pick.residentialSpecs?.bedrooms
      ? Number(pick.residentialSpecs.bedrooms)
      : undefined;

  return {
    title: pick.title || "",
    href: appendTenantQuery(`/portal-properties/${pick.slug || pick.id}`, tenant),
    image: pick.media?.featuredImage || pick.media?.images?.[0] || undefined,
    location: [pick.location?.landmark, pick.location?.city].filter(Boolean).join(", "),
    price: formatPropertyListingPrice({
      transactionType: pick.transactionType,
      pricing: pick.pricing,
      areaUnit: pick.areaDetails?.areaUnit,
    }),
    bedrooms,
    typeName: String(pick.propertyType || "").replace(/_/g, " "),
    transactionType: pick.transactionType || undefined,
    reason,
  };
}

/** Label above the suggested property (Template Text → Suggested property card). */
const REASON_KEY: Record<SuggestedProperty["reason"], string> = {
  match: "pw_ng_match",
  similar: "pw_ng_similar",
  random: "pw_ng_random",
};

export function LeadNudgePopup({
  adminId,
  displayName,
  config,
  suppressed,
  onVisibleChange,
}: LeadNudgePopupProps) {
  const cfg = normalizeLeadPopup(config);
  const isLeft = cfg.position === "left";
  const delayMs = cfg.delaySeconds * 1000;

  const pathname = usePathname() || "/";
  const searchParams = useSearchParams();
  const searchKey = searchParams?.toString() || "";
  const reduceMotion = useReducedMotion();
  const w = useSiteText();
  const [visible, setVisible] = useState(false);
  const [suggestion, setSuggestion] = useState<SuggestedProperty | null>(null);
  const [paused, setPaused] = useState(false);
  const remainingRef = useRef(AUTO_HIDE_MS);
  const suppressedRef = useRef(suppressed);
  useEffect(() => {
    suppressedRef.current = suppressed;
  }, [suppressed]);

  // Start a fresh timer on every page (and whenever the filters change)
  useEffect(() => {
    if (!cfg.enabled || isMobileViewport()) return;

    let cancelled = false;
    let found: SuggestedProperty | null = null;
    // Prepare the recommendation in the background so it's ready when the card opens
    const prefetch = window.setTimeout(() => {
      pickSuggestion(pathname, adminId)
        .then((s) => {
          if (cancelled) return;
          found = s;
          setSuggestion(s);
        })
        .catch(() => {});
    }, Math.max(0, delayMs - 4000));

    let timer: number;
    let attempts = 0;
    const tryShow = () => {
      attempts += 1;
      if (isMobileViewport()) return; // window shrank to phone size meanwhile
      const active = document.activeElement as HTMLElement | null;
      const typing =
        !!active && ["INPUT", "TEXTAREA", "SELECT"].includes(active.tagName);
      // wait while the visitor is typing, has the contact panel open, the tab is
      // hidden, or the suggestion is still loading
      if (typing || suppressedRef.current || document.visibilityState !== "visible" || !found) {
        if (attempts < 24) timer = window.setTimeout(tryShow, found ? 5000 : 1500);
        return;
      }
      // every appearance gets a fresh 10s before it auto-hides
      remainingRef.current = AUTO_HIDE_MS;
      setPaused(false);
      setVisible(true);
    };
    timer = window.setTimeout(tryShow, delayMs);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      window.clearTimeout(prefetch);
      setSuggestion(null);
      setVisible(false); // leaving the page — hide and restart on the next one
    };
  }, [pathname, adminId, searchKey, cfg.enabled, delayMs]);

  useEffect(() => {
    onVisibleChange?.(visible && !suppressed);
  }, [visible, suppressed, onVisibleChange]);

  // Hide the card (the countdown is reset when it next appears, in tryShow)
  const hideCard = () => setVisible(false);

  // ✕ / "View" only close it for this visit — it comes back on every page visit
  const dismiss = hideCard;

  // Auto-hide after 10s on screen. The countdown pauses while the visitor is
  // hovering/focused on the card or the card is suppressed, then resumes.
  const showing = visible && !suppressed && Boolean(suggestion);

  useEffect(() => {
    if (!showing || paused) return;
    const startedAt = Date.now();
    const timer = window.setTimeout(hideCard, remainingRef.current);
    return () => {
      window.clearTimeout(timer);
      remainingRef.current = Math.max(0, remainingRef.current - (Date.now() - startedAt));
    };
  }, [showing, paused]);

  const float = (delay = 0, distance = 8) =>
    reduceMotion
      ? {}
      : {
          animate: { y: [0, -distance, 0] },
          transition: { duration: 2.6, repeat: Infinity, ease: "easeInOut" as const, delay },
        };

  const slideX = isLeft ? -140 : 140;

  return (
    <AnimatePresence>
      {visible && !suppressed && suggestion && (
        <div
          key="lead-nudge"
          className={`site-floating fixed z-[59] pointer-events-none inset-x-3 bottom-[92px] hidden sm:flex sm:bottom-0 sm:top-0 sm:pb-24 sm:inset-x-auto ${
            isLeft ? "sm:left-6" : "sm:right-6"
          } items-end sm:items-center`}
          style={{ perspective: 1200 }}
        >
          <motion.div
            role="dialog"
            aria-label={`Suggested property from ${displayName}`}
            initial={
              reduceMotion
                ? { opacity: 0 }
                : { opacity: 0, x: slideX, rotateY: isLeft ? 38 : -38, scale: 0.9 }
            }
            animate={{ opacity: 1, x: 0, rotateY: 0, scale: 1 }}
            exit={
              reduceMotion
                ? { opacity: 0 }
                : { opacity: 0, x: slideX, rotateY: isLeft ? 25 : -25, scale: 0.95 }
            }
            transition={{ type: "spring", stiffness: 170, damping: 20 }}
            style={{ transformOrigin: isLeft ? "left center" : "right center" }}
            className="pointer-events-auto relative w-full sm:w-[370px] rounded-[30px] p-[2px] overflow-hidden shadow-[0_50px_120px_-30px_rgba(15,23,42,0.7)]"
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            onFocus={() => setPaused(true)}
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setPaused(false);
            }}
          >
            {/* animated glowing border */}
            <motion.span
              aria-hidden
              className="absolute -inset-[60%] pointer-events-none"
              style={{
                background:
                  "conic-gradient(from 0deg, var(--brass), #25D366, var(--ink-green), #f97316, var(--brass))",
              }}
              animate={reduceMotion ? undefined : { rotate: 360 }}
              transition={reduceMotion ? undefined : { duration: 5, repeat: Infinity, ease: "linear" }}
            />

            <div className="relative rounded-[28px] bg-white overflow-hidden max-h-[calc(100vh-7rem)] overflow-y-auto">
              {/* auto-hide countdown (pauses on hover) */}
              <span
                aria-hidden
                className="lead-nudge-countdown absolute inset-x-0 top-0 z-20 h-[3px] origin-left bg-white/70"
                style={{
                  animationDuration: `${AUTO_HIDE_MS}ms`,
                  animationPlayState: paused ? "paused" : "running",
                }}
              />
              {/* Hero band */}
              <div
                className={`relative px-6 pt-6 ${cfg.benefits.length ? "pb-14" : "pb-6"} text-white overflow-hidden`}
                style={{
                  background:
                    "radial-gradient(ellipse at 100% 0%, color-mix(in srgb, var(--brass) 70%, transparent), transparent 55%), radial-gradient(ellipse at 0% 100%, color-mix(in srgb, #25D366 35%, transparent), transparent 55%), linear-gradient(140deg, var(--deep-green), var(--ink-green))",
                }}
              >
                <button
                  type="button"
                  onClick={dismiss}
                  aria-label="Close"
                  className="absolute right-3 top-3 z-10 grid size-8 place-items-center rounded-full bg-white/15 text-white hover:bg-white/30 backdrop-blur cursor-pointer"
                >
                  <X className="size-4" />
                </button>

                {/* twinkles */}
                {!reduceMotion &&
                  ["left-[62%] top-5", "left-[80%] top-[58%]", "left-[48%] top-[70%]"].map((pos, i) => (
                    <motion.span
                      key={pos}
                      aria-hidden
                      className={`absolute ${pos} text-white/80`}
                      animate={{ opacity: [0, 1, 0], scale: [0.5, 1.15, 0.5], rotate: [0, 90, 180] }}
                      transition={{ duration: 2.2, repeat: Infinity, delay: i * 0.7 }}
                    >
                      <Sparkles className="size-3.5" />
                    </motion.span>
                  ))}

                {cfg.badgeText && (
                  <motion.span
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.25 }}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] backdrop-blur"
                  >
                    <Zap className="size-3.5 text-amber-300" fill="currentColor" />
                    {cfg.badgeText}
                  </motion.span>
                )}

                {(cfg.headline || cfg.highlightText) && (
                  <motion.h3
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.35 }}
                    className="mt-3 pr-16 text-[26px] leading-[1.1] font-semibold tracking-tight"
                  >
                    {cfg.headline}{" "}
                    {cfg.highlightText && <span className="text-amber-300">{cfg.highlightText}</span>}
                  </motion.h3>
                )}
                {cfg.subtitle && (
                  <motion.p
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.45 }}
                    className="mt-2 pr-10 text-[13px] leading-relaxed text-white/80"
                  >
                    {cfg.subtitle}
                  </motion.p>
                )}

                {/* floating 3D-ish house + key */}
                <motion.div
                  aria-hidden
                  className="absolute right-5 top-14 grid size-14 place-items-center rounded-2xl bg-white text-[color:var(--ink-green)] shadow-[0_18px_35px_-10px_rgba(0,0,0,0.5)]"
                  style={{ transform: "rotate(8deg)" }}
                  {...float(0, 8)}
                >
                  <Home className="size-7" />
                </motion.div>
                <motion.div
                  aria-hidden
                  className="absolute right-[70px] top-[104px] grid size-9 place-items-center rounded-xl bg-amber-300 text-slate-900 shadow-[0_12px_25px_-8px_rgba(0,0,0,0.5)]"
                  {...float(0.6, 6)}
                >
                  <KeyRound className="size-4" />
                </motion.div>
              </div>

              {/* Benefits card overlapping the band */}
              {cfg.benefits.length > 0 && (
                <div
                  className="relative -mt-10 mx-4 rounded-[22px] bg-white p-3 shadow-[0_20px_45px_-20px_rgba(15,23,42,0.45)] border border-slate-100 grid gap-2 text-center"
                  style={{ gridTemplateColumns: `repeat(${cfg.benefits.length}, minmax(0, 1fr))` }}
                >
                  {cfg.benefits.map(({ icon, label }, i) => {
                    const Icon = BENEFIT_ICONS[icon] || Star;
                    return (
                      <motion.div
                        key={`${label}-${i}`}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.5 + i * 0.1 }}
                        className="flex flex-col items-center gap-1.5 px-1"
                      >
                        <span
                          className="grid size-9 place-items-center rounded-full"
                          style={{
                            background: "color-mix(in srgb, var(--ink-green) 10%, white)",
                            color: "var(--ink-green)",
                          }}
                        >
                          <Icon className="size-4" />
                        </span>
                        <span className="text-[11px] font-semibold leading-tight text-slate-700">
                          {label}
                        </span>
                      </motion.div>
                    );
                  })}
                </div>
              )}

              {/* Suggested property */}
              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.65 }}
                className="px-4 pt-4 pb-4"
              >
                <div className="mb-2 flex items-center gap-1.5 px-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">
                  <Sparkles className="size-3.5 text-amber-500" />
                  {w(REASON_KEY[suggestion.reason])}
                </div>
                <Link
                  href={suggestion.href}
                  onClick={dismiss}
                  className="block overflow-hidden rounded-[22px] border border-slate-200 bg-white transition-colors hover:border-[color:var(--ink-green)]"
                >
                  <div className="relative h-36 bg-slate-200">
                    {suggestion.image ? (
                      <Image
                        src={suggestion.image}
                        alt={suggestion.title}
                        fill
                        sizes="370px"
                        className="object-cover"
                      />
                    ) : (
                      <div className="grid size-full place-items-center text-slate-400">
                        <Home className="size-10" />
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-slate-950/10 to-transparent" />
                    {(() => {
                      const tag = [
                        suggestion.bedrooms ? w("pw_bhk", { n: suggestion.bedrooms }) : "",
                        suggestion.typeName,
                        suggestion.transactionType ? w("pw_tx_for", { type: suggestion.transactionType }) : "",
                      ]
                        .filter(Boolean)
                        .join(" · ");
                      return tag ? (
                        <span className="absolute left-3 top-3 max-w-[calc(100%-1.5rem)] truncate rounded-full bg-white/90 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-slate-800 backdrop-blur">
                          {tag}
                        </span>
                      ) : null;
                    })()}
                    {suggestion.price && (
                      <span className="absolute bottom-3 left-3 text-lg font-bold text-white drop-shadow">
                        {suggestion.price}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-3 p-3 pl-4">
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold text-slate-900">{suggestion.title || w("pw_ng_untitled")}</div>
                      {suggestion.location && (
                        <div className="mt-0.5 flex items-center gap-1 truncate text-xs text-slate-500">
                          <MapPin className="size-3 shrink-0" />
                          <span className="truncate">{suggestion.location}</span>
                        </div>
                      )}
                    </div>
                    <motion.span
                      className="relative flex shrink-0 items-center gap-1.5 overflow-hidden rounded-full px-4 py-2.5 text-xs font-semibold text-white"
                      style={{
                        background:
                          "linear-gradient(135deg, var(--ink-green), color-mix(in srgb, var(--ink-green) 50%, var(--brass)))",
                      }}
                      animate={reduceMotion ? undefined : { scale: [1, 1.05, 1] }}
                      transition={reduceMotion ? undefined : { duration: 1.4, repeat: Infinity, ease: "easeInOut" }}
                    >
                      {!reduceMotion && (
                        <motion.span
                          aria-hidden
                          className="pointer-events-none absolute inset-y-0 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/45 to-transparent"
                          initial={{ left: "-60%" }}
                          animate={{ left: ["-60%", "130%"] }}
                          transition={{ duration: 1.1, repeat: Infinity, repeatDelay: 1.8 }}
                        />
                      )}
                      <span className="relative">{w("pw_ng_view")}</span>
                      <ArrowRight className="relative size-3.5" />
                    </motion.span>
                  </div>
                </Link>
              </motion.div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
