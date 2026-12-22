"use client";

/**
 * Page wording for every public-site component. SiteShell provides it from
 * the agency's settings, so cards, forms, popups and the contact dock read
 * the agency's own text (Website Management → Template Text) without each
 * page passing it down. Outside a SiteShell the default wording is used.
 */

import React, { createContext, useContext, useMemo } from "react";
import { getSiteText, type SiteText } from "@/lib/siteText";

const defaultText = getSiteText(undefined);
const SiteTextContext = createContext<SiteText>(defaultText);

export function SiteTextProvider({
  settings,
  company,
  children,
}: {
  settings?: any;
  company?: string;
  children: React.ReactNode;
}) {
  const name = settings?.branding?.companyName?.trim() || company || "";
  const value = useMemo(() => getSiteText(settings, { company: name }), [settings, name]);
  return <SiteTextContext.Provider value={value}>{children}</SiteTextContext.Provider>;
}

/** The agency's wording lookup: w("pw_key", { vars }). */
export function useSiteText(): SiteText {
  return useContext(SiteTextContext);
}
