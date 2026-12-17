/**
 * Full-screen page loader shown on tenant custom domains, chosen per agency
 * from Website Management → Page Loader.
 *
 * The root layout resolves the agency from the request host and writes the
 * choice onto <html> (see getPageLoaderHtmlProps): `data-loader` picks the
 * variant, and CSS variables carry the texts, logo and colours. The loader
 * itself is pure CSS (see `.cdl-*` in globals.css), so it shows on the very
 * first paint, before JavaScript loads.
 */

import type { CSSProperties } from "react";

export const PAGE_LOADER_STYLES = [
  {
    id: "signature",
    name: "Signature House",
    description: "A house drawn line by line inside a spinning ring, your domain name and a progress bar.",
  },
  {
    id: "minimal",
    name: "Minimal Spinner",
    description: "Clean white screen with a slim spinner and your domain name. Quiet and fast.",
  },
  {
    id: "logo",
    name: "Logo Pulse",
    description: "Your uploaded logo on a card with a soft pulse and a progress bar.",
  },
  {
    id: "midnight",
    name: "Midnight Brand",
    description: "Dark full screen in your theme colours with a large domain name and bouncing bars.",
  },
  {
    id: "none",
    name: "No full-screen loader",
    description: "Pages open straight away; only the thin progress bar at the top of the screen shows.",
  },
] as const;

export type PageLoaderStyle = (typeof PAGE_LOADER_STYLES)[number]["id"];

export interface PageLoaderSettings {
  style: PageLoaderStyle;
  eyebrow: string;
  message: string;
  tagline: string;
}

export const PAGE_LOADER_TEXT_MAX = 60;

export const DEFAULT_PAGE_LOADER: PageLoaderSettings = {
  style: "signature",
  eyebrow: "Verified property exchange",
  message: "Finding your dream home",
  tagline: "Your trusted real estate partner",
};

const STYLE_IDS = new Set<string>(PAGE_LOADER_STYLES.map((s) => s.id));

export function isPageLoaderStyle(value: unknown): value is PageLoaderStyle {
  return typeof value === "string" && STYLE_IDS.has(value);
}

/** Fills defaults and clamps values; empty texts fall back to the defaults. */
export function normalizePageLoader(raw: unknown): PageLoaderSettings {
  const src = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const text = (key: "eyebrow" | "message" | "tagline") => {
    const value = typeof src[key] === "string" ? (src[key] as string).replace(/\s+/g, " ").trim() : "";
    return value.slice(0, PAGE_LOADER_TEXT_MAX) || DEFAULT_PAGE_LOADER[key];
  };
  return {
    style: isPageLoaderStyle(src.style) ? src.style : DEFAULT_PAGE_LOADER.style,
    eyebrow: text("eyebrow"),
    message: text("message"),
    tagline: text("tagline"),
  };
}

/** A CSS string literal for use in `content: var(--x)`. */
function cssString(value: string): string {
  return `"${value.replace(/[\\"]/g, "\\$&").replace(/[\r\n]+/g, " ")}"`;
}

/** Only plain http(s) or same-origin paths are allowed inside url(). */
function cssUrl(value: string): string | null {
  const v = value.trim();
  if (!v || !/^(https?:\/\/|\/)/i.test(v) || /[\s"'()\\]/.test(v)) return null;
  return `url("${v}")`;
}

const HEX = /^#[0-9a-f]{3,8}$/i;

/**
 * Attributes and CSS variables the root layout puts on <html> for a tenant,
 * or for an editor preview container.
 */
export function getPageLoaderHtmlProps(settings: any): {
  attrs: Record<string, string>;
  style: CSSProperties;
} {
  const loader = normalizePageLoader(settings?.pageLoader);
  const theme = settings?.theme || {};
  const logo = cssUrl(settings?.branding?.logoUrl || "");

  const style: Record<string, string> = {
    "--cdl-eyebrow": cssString(loader.eyebrow),
    "--cdl-message": cssString(loader.message),
    "--cdl-tagline": cssString(loader.tagline),
  };
  if (HEX.test(theme.primaryColor || "")) style["--cdl-primary"] = theme.primaryColor;
  if (HEX.test(theme.deepColor || "")) style["--cdl-deep"] = theme.deepColor;
  if (HEX.test(theme.accentColor || "")) style["--cdl-accent"] = theme.accentColor;
  if (HEX.test(theme.paperColor || "")) style["--cdl-paper"] = theme.paperColor;
  if (logo) style["--cdl-logo"] = logo;

  const attrs: Record<string, string> = { "data-loader": loader.style };
  if (logo) attrs["data-loader-logo"] = "";

  return { attrs, style: style as CSSProperties };
}
