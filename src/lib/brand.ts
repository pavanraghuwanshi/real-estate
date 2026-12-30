import type { Metadata } from "next";

/** Name of the CRM product itself (not of the agencies whose websites it hosts). */
export const CRM_NAME = "B2HCRM";

/**
 * Browser-tab icons for CRM pages. Set these on CRM routes only, never in the
 * root layout: agency websites share that layout and must not show our logo.
 */
export const CRM_ICONS: Metadata["icons"] = {
  icon: { url: "/brand/icon.svg", type: "image/svg+xml" },
  apple: { url: "/brand/apple-icon.png", sizes: "180x180" },
};
