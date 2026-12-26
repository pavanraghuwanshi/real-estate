/**
 * Context-aware WhatsApp messages for the public website.
 *
 * <SiteShell> runs `enhanceWhatsAppClick` for every click on a wa.me link:
 *  - on a property / project detail page the message names that listing and
 *    includes a link to the page, so the agent knows exactly what the visitor
 *    is interested in;
 *  - anywhere else the visitor gets a friendly "I'm looking for a property"
 *    greeting (unless the button already carries its own message).
 *
 * Buttons marked `data-wa-auto` (the floating dock) always get the
 * page-aware message; other buttons keep their own text and just get the
 * page link appended on detail pages.
 */

type PageKind = "property" | "project" | "page";

const PREVIEW_PARAMS = ["previewProjectTemplate", "previewTemplate", "preview3d"];

function currentPageContext(): { kind: PageKind; name: string; url: string } {
  const { pathname } = window.location;
  const kind: PageKind = /^\/portal-properties\/[^/]+/.test(pathname)
    ? "property"
    : /^\/portal-projects\/[^/]+/.test(pathname)
      ? "project"
      : "page";

  const url = new URL(window.location.href);
  PREVIEW_PARAMS.forEach((p) => url.searchParams.delete(p));
  url.hash = "";

  const heading = document.querySelector("main h1")?.textContent?.replace(/\s+/g, " ").trim();
  const name = heading || document.title.split("|")[0].trim();
  return { kind, name, url: url.toString() };
}

/**
 * Fixed phrases of the website's pre-filled messages. The CRM's WhatsApp
 * webhook recognises website enquiries by these (see parseWebsiteWhatsAppText),
 * so change them here only.
 */
export const WEBSITE_WA_PHRASES = {
  property: "I'm interested in this property:",
  project: "I'm interested in the project",
  general: "I'm looking for a property. Can you help me?",
} as const;

export function buildContextualWhatsAppText(agencyName?: string): string {
  const ctx = currentPageContext();
  const hi = agencyName ? `Hi ${agencyName},` : "Hi,";
  if (ctx.kind === "property") {
    return `${hi} ${WEBSITE_WA_PHRASES.property} ${ctx.name}.\nPlease share more details.\n${ctx.url}`;
  }
  if (ctx.kind === "project") {
    return `${hi} ${WEBSITE_WA_PHRASES.project} ${ctx.name}.\nPlease share the price and availability.\n${ctx.url}`;
  }
  return `${hi} ${WEBSITE_WA_PHRASES.general}`;
}

export type WebsiteWhatsAppEnquiry =
  | { kind: "general" }
  | { kind: "property" | "project"; slug: string; url?: string; nameHint?: string };

// Listing IDs the CRM generates, e.g. PROP-2026-0009 / PRJ-2026-0001. The
// property page's WhatsApp button text is editable, but includes {id} by default.
const LISTING_ID = /\b(PROP|PRJ)-\d{4}-\d+\b/i;

/**
 * Recognises a WhatsApp message that was pre-filled by the website's WhatsApp
 * buttons. Returns null for messages typed by the customer themselves.
 * Safe to call on the server (no DOM access).
 */
export function parseWebsiteWhatsAppText(text: string): WebsiteWhatsAppEnquiry | null {
  if (!text) return null;
  // WhatsApp clients may turn ' into a typographic apostrophe.
  const normalized = text.replace(/[\u2018\u2019]/g, "'");
  const lower = normalized.toLowerCase();

  const link = normalized.match(/https?:\/\/[^\s]*?\/portal-(properties|projects)\/([^\s/?#]+)[^\s]*/i);
  if (link) {
    let slug = link[2];
    try {
      slug = decodeURIComponent(slug);
    } catch {
      // keep the raw slug
    }
    const kind = link[1].toLowerCase() === "properties" ? "property" : "project";
    const phrase = WEBSITE_WA_PHRASES[kind].toLowerCase();
    const at = lower.indexOf(phrase);
    const nameHint =
      at >= 0
        ? normalized
            .slice(at + phrase.length)
            .split(/\.\s*\n|\n/)[0]
            .replace(/\.$/, "")
            .trim() || undefined
        : undefined;
    return { kind, slug, url: link[0], nameHint };
  }

  const id = normalized.match(LISTING_ID);
  if (id) {
    const listingId = id[0].toUpperCase();
    // "Hi, I'm interested in 2BHK in Baner (PROP-2026-0009)" → "2BHK in Baner"
    const named = normalized.match(/interested in\s+(.+?)\s*\(\s*(?:PROP|PRJ)-/i);
    return {
      kind: id[1].toUpperCase() === "PROP" ? "property" : "project",
      slug: listingId,
      nameHint: named?.[1].trim() || undefined,
    };
  }

  if (lower.includes(WEBSITE_WA_PHRASES.general.toLowerCase())) {
    return { kind: "general" };
  }
  return null;
}

/** Click-capture handler: rewrites the wa.me link's message just before it opens. */
export function enhanceWhatsAppClick(event: { target: EventTarget | null }, agencyName?: string) {
  const target = event.target as HTMLElement | null;
  const anchor = target?.closest?.("a[href]") as HTMLAnchorElement | null;
  if (!anchor) return;

  let link: URL;
  try {
    link = new URL(anchor.href);
  } catch {
    return;
  }
  const isWhatsApp =
    link.hostname === "wa.me" || link.hostname === "api.whatsapp.com" || link.hostname === "web.whatsapp.com";
  if (!isWhatsApp) return;

  const ctx = currentPageContext();
  const existing = link.searchParams.get("text")?.trim() || "";
  let text: string;

  if (anchor.dataset.waAuto !== undefined || !existing) {
    text = buildContextualWhatsAppText(agencyName);
  } else if (ctx.kind !== "page" && !existing.includes(ctx.url)) {
    text = `${existing}\n${ctx.url}`;
  } else {
    return;
  }

  link.searchParams.set("text", text);
  anchor.href = link.toString();
}
