/**
 * RERA / regulatory details of an agency website (Website Management →
 * Regulatory & RERA). Shown in the footer and on the Contact page.
 */

export interface RegulatorySettings {
  badgeText: string;
  registrationNumber: string;
  disclaimerText: string;
}

/**
 * Official RERA website where visitors verify a registration number. It is
 * fixed (not editable) and shown in the footer next to the number.
 */
export const RERA_VERIFICATION_SITE = {
  // MahaRERA agent search, where a visitor can look up the agent registration number
  url: "https://www.maharera.maharashtra.gov.in/agents-search-result",
  label: "maharera.maharashtra.gov.in",
};

const clip = (value: unknown, max: number) =>
  (typeof value === "string" ? value.trim() : "").slice(0, max);

export function normalizeRegulatory(input: unknown): RegulatorySettings {
  const source = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  return {
    badgeText: clip(source.badgeText, 80),
    registrationNumber: clip(source.registrationNumber, 60),
    disclaimerText: clip(source.disclaimerText, 1000),
  };
}
