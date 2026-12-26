/**
 * Project enquiries from the public website: the actions a visitor can take,
 * the extra form answers, and where the visit came from. Used by the enquiry
 * form (browser) and by lead ingestion (server).
 */

export const PROJECT_ENQUIRY_TYPES = [
  "Project",
  "Callback",
  "Schedule_Visit",
  "Brochure",
  "Latest_Price",
  "WhatsApp",
  "Advisor",
] as const;
export type ProjectEnquiryType = (typeof PROJECT_ENQUIRY_TYPES)[number];

/** Names shown in the CRM. */
export const INQUIRY_TYPE_LABELS: Record<string, string> = {
  General: "General",
  Property: "Property",
  Project: "Project enquiry",
  Schedule_Visit: "Site visit",
  Callback: "Callback",
  Requirement: "Requirement",
  Brochure: "Brochure request",
  Latest_Price: "Latest price request",
  WhatsApp: "WhatsApp enquiry",
  Advisor: "Advisor contact",
};
export const inquiryTypeLabel = (type?: string) => INQUIRY_TYPE_LABELS[type || ""] || type || "General";

export const ENQUIRY_PURPOSES = ["Self-use", "Business use", "Investment"] as const;

/** Page actions counted per project (no personal data). */
export const PROJECT_TRACK_EVENTS = ["view", "brochure", "priceList", "plan", "whatsapp", "call"] as const;
export type ProjectTrackEvent = (typeof PROJECT_TRACK_EVENTS)[number];

export interface EnquiryInterest {
  configuration?: string;
  budget?: string;
  purpose?: string;
  contactTime?: string;
}
export interface EnquiryTracking {
  pageUrl?: string;
  source?: string;
  medium?: string;
  campaign?: string;
  referrer?: string;
}

function cleanText<K extends string>(raw: unknown, limits: Record<K, number>): Partial<Record<K, string>> | null {
  if (!raw || typeof raw !== "object") return null;
  const out: Partial<Record<K, string>> = {};
  for (const key of Object.keys(limits) as K[]) {
    const v = (raw as Record<string, unknown>)[key];
    if (typeof v === "string" && v.trim()) out[key] = v.trim().slice(0, limits[key]);
  }
  return Object.keys(out).length ? out : null;
}

export const cleanInterest = (raw: unknown): EnquiryInterest | null =>
  cleanText(raw, { configuration: 100, budget: 80, purpose: 40, contactTime: 60 });

export function cleanTracking(raw: unknown): EnquiryTracking | null {
  const out = cleanText(raw, { pageUrl: 500, source: 100, medium: 100, campaign: 150, referrer: 300 });
  // shown as links in the CRM: web addresses only
  if (out?.pageUrl && !/^https?:\/\//i.test(out.pageUrl)) delete out.pageUrl;
  return out;
}

/** Answers and source as readable lines for the CRM lead. */
export function interestLines(interest: EnquiryInterest | null): string[] {
  if (!interest) return [];
  return [
    interest.configuration ? `Interested in: ${interest.configuration}` : "",
    interest.budget ? `Budget: ${interest.budget}` : "",
    interest.purpose ? `Purpose: ${interest.purpose}` : "",
    interest.contactTime ? `Preferred contact time: ${interest.contactTime}` : "",
  ].filter(Boolean);
}

export function trackingLines(t: EnquiryTracking | null): string[] {
  if (!t) return [];
  const source = [t.source, t.medium].filter(Boolean).join(" / ");
  return [
    t.pageUrl ? `Page: ${t.pageUrl}` : "",
    source ? `Source: ${source}` : "",
    t.campaign ? `Campaign: ${t.campaign}` : "",
  ].filter(Boolean);
}

/** A real phone number has 7–15 digits. */
export function isValidPhone(phone: unknown): boolean {
  if (typeof phone !== "string" || !/^[+(\d][\d\s().-]*$/.test(phone.trim())) return false;
  const digits = phone.replace(/\D/g, "").length;
  return digits >= 7 && digits <= 15;
}

/* ------------------------------------------------------------------ */
/* Browser only                                                        */
/* ------------------------------------------------------------------ */

const STORAGE_KEY = "site-visit-source";

/** Source of a visit from its first page: ad / campaign tags, else the referring site. */
export function readVisitSource(href: string, referrer: string): EnquiryTracking {
  const url = new URL(href);
  const q = (k: string) => url.searchParams.get(k)?.trim() || "";
  let refHost = "";
  try {
    refHost = referrer ? new URL(referrer).hostname : "";
  } catch {
    refHost = "";
  }
  if (refHost === url.hostname) refHost = "";
  const ad = q("gclid") ? "google" : q("fbclid") ? "facebook" : "";
  return {
    source: q("utm_source") || ad || refHost || "direct",
    medium: q("utm_medium") || (q("gclid") ? "ads" : refHost && !ad ? "referral" : ""),
    campaign: q("utm_campaign"),
    referrer: refHost ? referrer : "",
  };
}

/** Remembers where the visitor came from for this visit; new campaign tags replace it. */
export function rememberVisitSource() {
  try {
    const tagged = /[?&](utm_source|utm_campaign|gclid|fbclid)=/.test(window.location.search);
    if (!tagged && sessionStorage.getItem(STORAGE_KEY)) return;
    sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(readVisitSource(window.location.href, document.referrer)),
    );
  } catch {
    /* private browsing: the enquiry is still sent, without a source */
  }
}

export function getEnquiryTracking(pageUrl?: string): EnquiryTracking {
  let source: EnquiryTracking = {};
  try {
    rememberVisitSource();
    source = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || "{}");
  } catch {
    source = {};
  }
  return { ...source, pageUrl: pageUrl || window.location.href.split("#")[0] };
}

/** Counts a page action; never blocks or fails the visitor's click. */
export function trackProjectEvent(projectId: string, event: ProjectTrackEvent) {
  try {
    const url = `/api/public/projects/${encodeURIComponent(projectId)}/track`;
    const body = JSON.stringify({ event });
    if (!navigator.sendBeacon?.(url, new Blob([body], { type: "application/json" }))) {
      void fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
        keepalive: true,
      }).catch(() => {});
    }
  } catch {
    /* counting is best effort */
  }
}
