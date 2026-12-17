/**
 * Full-screen page loader on the public website (house mark drawn inside a
 * spinning ring, the agency name and a progress bar), themed per agency from
 * Website Management → Page Loader.
 *
 * The root layout resolves the agency for the request and writes the loader
 * texts, colours and name onto <html> as CSS variables (see
 * getPageLoaderHtmlProps). The loader itself is pure CSS (see `.cdl-*` in
 * globals.css), so it shows on the very first paint, before JavaScript loads.
 */

import type { CSSProperties } from "react";

export interface PageLoaderSettings {
  /** true: use the website Theme Colors; false: use the loader's own colours below. */
  useThemeColors: boolean;
  primaryColor: string;
  accentColor: string;
  backgroundColor: string;
  eyebrow: string;
  message: string;
  tagline: string;
}

export const PAGE_LOADER_TEXT_MAX = 60;

/** Colours of the original loader, used when the agency has no theme colours. */
export const PAGE_LOADER_BASE_COLORS = {
  primaryColor: "#0e3b2e",
  deepColor: "#0b2d22",
  accentColor: "#b5822c",
  backgroundColor: "#f7f5f0",
};

/** No built-in wording: loader texts appear only when the agency writes them. */
export const DEFAULT_PAGE_LOADER: PageLoaderSettings = {
  useThemeColors: true,
  primaryColor: "",
  accentColor: "",
  backgroundColor: "",
  eyebrow: "",
  message: "",
  tagline: "",
};

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;

const color = (value: unknown) =>
  typeof value === "string" && HEX.test(value.trim()) ? value.trim() : "";

/** Validates colours and clamps texts; empty texts stay empty (hidden). */
export function normalizePageLoader(raw: unknown): PageLoaderSettings {
  const src = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const text = (key: "eyebrow" | "message" | "tagline") =>
    typeof src[key] === "string"
      ? (src[key] as string).replace(/\s+/g, " ").trim().slice(0, PAGE_LOADER_TEXT_MAX)
      : "";
  return {
    useThemeColors: src.useThemeColors !== false,
    primaryColor: color(src.primaryColor),
    accentColor: color(src.accentColor),
    backgroundColor: color(src.backgroundColor),
    eyebrow: text("eyebrow"),
    message: text("message"),
    tagline: text("tagline"),
  };
}

/** The colours the loader will actually use for these settings. */
export function resolvePageLoaderColors(settings: any) {
  const loader = normalizePageLoader(settings?.pageLoader);
  const theme = settings?.theme || {};
  const fromTheme = {
    primaryColor: color(theme.primaryColor) || PAGE_LOADER_BASE_COLORS.primaryColor,
    deepColor: color(theme.deepColor) || PAGE_LOADER_BASE_COLORS.deepColor,
    accentColor: color(theme.accentColor) || PAGE_LOADER_BASE_COLORS.accentColor,
    backgroundColor: color(theme.paperColor) || PAGE_LOADER_BASE_COLORS.backgroundColor,
  };
  if (loader.useThemeColors) return fromTheme;
  const primary = loader.primaryColor || fromTheme.primaryColor;
  return {
    primaryColor: primary,
    // custom colours: the tile gradient runs from the primary colour into a darker shade of it
    deepColor: `color-mix(in srgb, ${primary} 70%, #000)`,
    accentColor: loader.accentColor || fromTheme.accentColor,
    backgroundColor: loader.backgroundColor || fromTheme.backgroundColor,
  };
}

/** A CSS string literal for use in `content: var(--x)`. */
function cssString(value: string): string {
  return `"${value.replace(/[\\"]/g, "\\$&").replace(/[\r\n]+/g, " ")}"`;
}

/**
 * CSS variables the root layout puts on <html> for an agency's website (or an
 * editor preview container). `brandName` is shown as the loader title where
 * the domain name is not used (platform host / preview).
 */
export function getPageLoaderHtmlProps(
  settings: any,
  brandName?: string,
): { style: CSSProperties } {
  const loader = normalizePageLoader(settings?.pageLoader);
  const colors = resolvePageLoaderColors(settings);

  const style: Record<string, string> = {
    "--cdl-eyebrow": cssString(loader.eyebrow),
    "--cdl-message": cssString(loader.message),
    "--cdl-tagline": cssString(loader.tagline),
    "--cdl-primary": colors.primaryColor,
    "--cdl-deep": colors.deepColor,
    "--cdl-accent": colors.accentColor,
    "--cdl-paper": colors.backgroundColor,
  };
  if (brandName?.trim()) {
    style["--cd-brand"] = cssString(brandName.trim());
    style["--cd-suffix"] = '""';
  }
  return { style: style as CSSProperties };
}
