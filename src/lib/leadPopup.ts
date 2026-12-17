/**
 * Settings for the website "property suggestion" pop-up (LeadNudgePopup),
 * managed per agency from Website Management → Suggestion Pop-up.
 */

export const LEAD_POPUP_ICONS = [
  "calendar",
  "badge",
  "phone",
  "home",
  "key",
  "shield",
  "wallet",
  "star",
] as const;

export type LeadPopupIcon = (typeof LEAD_POPUP_ICONS)[number];

export interface LeadPopupBenefit {
  label: string;
  icon: LeadPopupIcon;
}

export interface LeadPopupSettings {
  enabled: boolean;
  position: "right" | "left";
  delaySeconds: number;
  badgeText: string;
  headline: string;
  highlightText: string;
  subtitle: string;
  benefits: LeadPopupBenefit[];
}

export const LEAD_POPUP_MAX_BENEFITS = 3;

export const DEFAULT_LEAD_POPUP: LeadPopupSettings = {
  enabled: true,
  position: "right",
  delaySeconds: 10,
  badgeText: "It's the right time",
  headline: "Your dream home is",
  highlightText: "one visit away.",
  subtitle: "Good properties don't wait. Here's one we think you'll love.",
  benefits: [
    { label: "Free site visit", icon: "calendar" },
    { label: "Best price guidance", icon: "badge" },
    { label: "Quick call back", icon: "phone" },
  ],
};

const text = (value: unknown, fallback: string, max: number) => {
  if (typeof value !== "string") return fallback;
  return value.trim().slice(0, max);
};

/** Fills defaults and clamps values; safe to call with anything stored in the DB. */
export function normalizeLeadPopup(raw: unknown): LeadPopupSettings {
  const src = (raw && typeof raw === "object" ? raw : {}) as Record<string, any>;
  const delay = Number(src.delaySeconds);

  const benefits = Array.isArray(src.benefits)
    ? src.benefits
        .map((b: any) => ({
          label: text(b?.label, "", 28),
          icon: (LEAD_POPUP_ICONS as readonly string[]).includes(b?.icon)
            ? (b.icon as LeadPopupIcon)
            : "star",
        }))
        .filter((b: LeadPopupBenefit) => b.label)
        .slice(0, LEAD_POPUP_MAX_BENEFITS)
    : DEFAULT_LEAD_POPUP.benefits;

  return {
    enabled: src.enabled !== false,
    position: src.position === "left" ? "left" : "right",
    delaySeconds: Number.isFinite(delay)
      ? Math.min(120, Math.max(3, Math.round(delay)))
      : DEFAULT_LEAD_POPUP.delaySeconds,
    badgeText: text(src.badgeText, DEFAULT_LEAD_POPUP.badgeText, 30),
    headline: text(src.headline, DEFAULT_LEAD_POPUP.headline, 40),
    highlightText: text(src.highlightText, DEFAULT_LEAD_POPUP.highlightText, 30),
    subtitle: text(src.subtitle, DEFAULT_LEAD_POPUP.subtitle, 120),
    benefits,
  };
}
