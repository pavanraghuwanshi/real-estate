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

export function buildContextualWhatsAppText(agencyName?: string): string {
  const ctx = currentPageContext();
  const hi = agencyName ? `Hi ${agencyName},` : "Hi,";
  if (ctx.kind === "property") {
    return `${hi} I'm interested in this property: ${ctx.name}.\nPlease share more details.\n${ctx.url}`;
  }
  if (ctx.kind === "project") {
    return `${hi} I'm interested in the project ${ctx.name}.\nPlease share the price and availability.\n${ctx.url}`;
  }
  return `${hi} I'm looking for a property. Can you help me?`;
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
