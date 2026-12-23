"use client";

import { getSiteContent, isExternalHref, resolveSiteHref } from "@/lib/siteContent";
import { getSiteText } from "@/lib/siteText";
import { AGENCY_LEGAL_META } from "@/lib/agencyLegal";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Building,
  ShieldCheck,
  Mail,
  Phone,
  MapPin,
  ArrowUpRight,
} from "lucide-react";
import {
  FaFacebookF,
  FaInstagram,
  FaLinkedinIn,
  FaYoutube,
  FaXTwitter,
} from "react-icons/fa6";
import { appendTenantQuery, resolvePortalTenant } from "@/lib/portalUtils";
import { isPlatformHost } from "@/lib/domains/normalize";
import { RERA_VERIFICATION_SITE } from "@/lib/regulatory";
import { getOfficeBranches, officeBranchMapsLink } from "@/lib/officeBranches";

interface PublicFooterProps {
  agencyName?: string;
  agencySlug?: string;
  adminId?: string;
  topLocations?: string[];
  settings?: any;
  isCustomDomain?: boolean;
}

function parseHexRgb(hex?: string | null): [number, number, number] | null {
  if (!hex || typeof hex !== "string") return null;
  const cleaned = hex.trim().replace(/^#/, "");
  if (cleaned.length === 3) {
    const r = parseInt(cleaned[0] + cleaned[0], 16);
    const g = parseInt(cleaned[1] + cleaned[1], 16);
    const b = parseInt(cleaned[2] + cleaned[2], 16);
    return [r, g, b].some(Number.isNaN) ? null : [r, g, b];
  }
  if (cleaned.length === 6) {
    const r = parseInt(cleaned.slice(0, 2), 16);
    const g = parseInt(cleaned.slice(2, 4), 16);
    const b = parseInt(cleaned.slice(4, 6), 16);
    return [r, g, b].some(Number.isNaN) ? null : [r, g, b];
  }
  return null;
}

function getRelativeLuminance([r, g, b]: [number, number, number]): number {
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

function getContrastRatio(hexA: string, hexB: string): number {
  const rgbA = parseHexRgb(hexA);
  const rgbB = parseHexRgb(hexB);
  if (!rgbA || !rgbB) return 1;
  const lumA = getRelativeLuminance(rgbA);
  const lumB = getRelativeLuminance(rgbB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

export function PublicFooter({
  agencyName,
  agencySlug,
  adminId: adminIdProp,
  topLocations = [],
  settings,
  isCustomDomain,
}: PublicFooterProps) {
  const [onCustomDomain, setOnCustomDomain] = useState(Boolean(isCustomDomain));
  const [clientQuery, setClientQuery] = useState<{
    agency?: string;
    adminId?: string;
  }>({});

  useEffect(() => {
    if (typeof window !== "undefined") {
      if (isCustomDomain === undefined) {
        setOnCustomDomain(!isPlatformHost(window.location.hostname));
      } else {
        setOnCustomDomain(isCustomDomain);
      }
      const params = new URLSearchParams(window.location.search);
      const qAgency = params.get("agency") || undefined;
      const qAdminId = params.get("adminId") || undefined;
      if (qAgency || qAdminId) {
        setClientQuery({ agency: qAgency, adminId: qAdminId });
      }
    }
  }, [isCustomDomain]);

  const tenant = resolvePortalTenant({
    isCustomDomain: onCustomDomain,
    agencySlug,
    adminId: adminIdProp,
    searchAgency: clientQuery.agency,
    searchAdminId: clientQuery.adminId,
    settingsAdminId: settings?.adminId,
  });

  // Signature Showcase → Footer: link columns, localities, closing line
  const extra = getSiteContent(settings).footer;
  const toSiteHref = (href: string) => resolveSiteHref(href, (p) => appendTenantQuery(p, tenant));

  // Fallback locations only if tenant has no active listings
  const locationsToDisplay =
    extra.localities.length > 0
      ? extra.localities
      : topLocations.length > 0
        ? topLocations
        : ["Wardha Road", "Dharampeth", "Besa", "Hingna Road", "Amravati Road"];

  const displayName = settings?.branding?.companyName || agencyName || "Real Estate Agency";
  const aboutText = settings?.footer?.aboutText?.trim() || "";
  const badgeText = settings?.regulatory?.badgeText?.trim() || "";
  const reraNumber = settings?.regulatory?.registrationNumber?.trim() || "";
  const copyrightText = settings?.footer?.copyrightText?.trim() || "";

  const w = getSiteText(settings, { company: displayName });
  // The agency's own legal pages (Website Management → Legal Pages): named after
  // the page title. Skipped when the admin already put that page in the footer links.
  const legal = settings?.legalLinks || {};
  const legalLinks = (["privacy", "terms"] as const)
    .filter((k) => legal[k] === true)
    .filter((k) => !extra.bottomLinks.some((l) => l.href.split(/[?#]/)[0] === AGENCY_LEGAL_META[k].path))
    .map((k) => ({
      href: AGENCY_LEGAL_META[k].path,
      label: String(legal[`${k}Label`] || "").trim() || w(k === "privacy" ? "pw_f_privacy" : "pw_f_terms"),
    }))
    .filter((l) => l.label);
  const contactAddress = settings?.contact?.address?.trim() || "";
  const officeBranches = getOfficeBranches(settings);
  const contactCity = settings?.contact?.city?.trim() || "";
  // "Bhopal Branch" -> "Bhopal": the chip already says it is an office
  const placeName = (name: string) =>
    name.replace(/\s*[-–]?\s*\b(branch|office)\b\s*$/i, "").trim() || name;
  const headLat = settings?.contact?.latitude;
  const headLng = settings?.contact?.longitude;
  const officeLocations = [
    ...(contactAddress
      ? [
          {
            label: contactCity || w("pw_head_office"),
            address: contactAddress,
            phone: settings?.contact?.phone?.trim() || "",
            mapsHref:
              headLat && headLng
                ? `https://www.google.com/maps/search/?api=1&query=${headLat},${headLng}`
                : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(contactAddress)}`,
            isHead: true,
          },
        ]
      : []),
    ...officeBranches.map((b) => ({
      label: placeName(b.name || "Branch"),
      address: b.address,
      phone: b.phone || "",
      mapsHref: officeBranchMapsLink(b),
      isHead: false,
    })),
  ];
  const contactPhone = settings?.contact?.phone?.trim() || "";
  const contactAlternatePhone = settings?.contact?.alternatePhone?.trim() || "";
  const contactEmail = settings?.contact?.email?.trim() || "";
  const socialLinks = settings?.socialLinks || {};
  const footerLogo = settings?.footer?.logoUrl || settings?.branding?.logoUrl;

  const footerBgColor = settings?.theme?.deepColor?.trim() || "#0b2d22";
  const rawPaperColor = settings?.theme?.paperColor?.trim() || "#f6f2ea";
  const rawAccentColor = settings?.theme?.accentColor?.trim() || "#b5822c";
  const bgRgb = parseHexRgb(footerBgColor);
  const isDarkFooter = bgRgb ? getRelativeLuminance(bgRgb) < 0.45 : true;

  const footerTextColor =
    getContrastRatio(footerBgColor, rawPaperColor) >= 4.5
      ? rawPaperColor
      : isDarkFooter
        ? "#f8fafc"
        : "#0f172a";

  const footerHeadingColor =
    getContrastRatio(footerBgColor, rawAccentColor) >= 3.2
      ? rawAccentColor
      : isDarkFooter
        ? "#e2e8f0"
        : "#1e293b";

  const socials = [
    { key: "facebook", href: socialLinks.facebook, label: "Facebook", Icon: FaFacebookF },
    { key: "instagram", href: socialLinks.instagram, label: "Instagram", Icon: FaInstagram },
    { key: "linkedin", href: socialLinks.linkedin, label: "LinkedIn", Icon: FaLinkedinIn },
    { key: "youtube", href: socialLinks.youtube, label: "YouTube", Icon: FaYoutube },
    { key: "twitter", href: socialLinks.twitter, label: "X / Twitter", Icon: FaXTwitter },
  ].filter((s) => Boolean(s.href));

  const exploreLinks = [
    { href: appendTenantQuery("/portal-properties", tenant), label: w("pw_f_home") },
    { href: appendTenantQuery("/portal-listings?transactionType=Sale", tenant), label: w("pw_f_sale") },
    { href: appendTenantQuery("/portal-listings?transactionType=Rent", tenant), label: w("pw_f_rent") },
    { href: appendTenantQuery("/portal-projects", tenant), label: w("pw_f_projects") },
    { href: appendTenantQuery("/portal-listings?category=Commercial", tenant), label: w("pw_f_commercial") },
  ];
  const companyLinks = [
    { href: appendTenantQuery("/portal-about", tenant), label: w("pw_f_about") },
    { href: appendTenantQuery("/portal-testimonials", tenant), label: w("pw_f_stories") },
    { href: appendTenantQuery("/portal-contact", tenant), label: w("pw_f_contact") },
  ];

  const officesHref = `${appendTenantQuery("/portal-contact", tenant)}#offices`;

  const headingClass = "text-xs font-semibold uppercase tracking-[0.16em] mb-4";
  const linkClass = "text-sm opacity-80 hover:opacity-100 hover:translate-x-0.5 inline-block transition-all";

  return (
    <footer id="contact" className="px-3 sm:px-5 pb-4 sm:pb-5 mt-8 sm:mt-16">
      <div
        className="relative mx-auto max-w-[1400px] overflow-hidden rounded-[32px] sm:rounded-[40px]"
        style={
          {
            backgroundColor: footerBgColor,
            color: footerTextColor,
            "--paper": footerTextColor,
            "--brass": footerHeadingColor,
          } as React.CSSProperties
        }
      >
        {/* decorative glow + grid */}
        <div
          aria-hidden
          className="pointer-events-none absolute -right-32 -top-32 size-[420px] rounded-full blur-3xl opacity-30"
          style={{ background: footerHeadingColor }}
        />

        <div className="relative px-5 sm:px-10 lg:px-14 pt-10 sm:pt-12 pb-8">
          {/* Top: brand + big statement */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8 pb-10 border-b border-current/10" style={{ borderColor: "color-mix(in srgb, currentColor 15%, transparent)" }}>
            <div className="max-w-md space-y-4">
              <div className="flex items-center gap-3">
                {footerLogo ? (
                  <div className="h-11 max-w-[160px] flex items-center rounded-[12px] bg-white px-2.5 py-1.5">
                    <img
                      src={footerLogo}
                      alt={displayName}
                      className="max-h-full max-w-full object-contain"
                    />
                  </div>
                ) : (
                  <div className="grid size-11 place-items-center rounded-full bg-white/10 border border-white/20">
                    <Building className="size-5" strokeWidth={1.5} />
                  </div>
                )}
                <div className="text-xl font-semibold tracking-tight">{displayName}</div>
              </div>
              {aboutText && <p className="text-sm leading-relaxed opacity-75">{aboutText}</p>}
            </div>
            <div className="lg:text-right">
              <div className="text-2xl sm:text-4xl font-semibold tracking-tight leading-tight">
                {extra.ctaTitle || (
                  <>
                    Let&apos;s find your
                    <span className="font-light"> next address.</span>
                  </>
                )}
              </div>
              <Link
                href={appendTenantQuery("/portal-contact", tenant)}
                className="mt-5 inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-semibold text-slate-900 hover:scale-[1.03] transition-transform"
              >
                {extra.ctaButton || "Talk to an advisor"} <ArrowUpRight className="size-4" />
              </Link>
            </div>
          </div>

          {/* Columns */}
          <div
            className={`grid grid-cols-2 gap-8 py-10 ${
              extra.columns.length >= 3 ? "lg:grid-cols-5" : extra.columns.length === 1 ? "lg:grid-cols-3" : "lg:grid-cols-4"
            }`}
          >
            {extra.columns.length > 0 ? (
              extra.columns.slice(0, 3).map((col, idx) => (
                <div key={`${col.title}-${idx}`}>
                  {col.title && (
                    <div className={headingClass} style={{ color: footerHeadingColor }}>{col.title}</div>
                  )}
                  <ul className="space-y-2.5">
                    {col.links.map((l, j) => {
                      const href = toSiteHref(l.href);
                      return (
                        <li key={`${l.label}-${j}`}>
                          {!href ? (
                            <span className={linkClass}>{l.label}</span>
                          ) : href.startsWith("/") ? (
                            <Link href={href} className={linkClass}>{l.label}</Link>
                          ) : (
                            <a
                              href={href}
                              className={linkClass}
                              {...(isExternalHref(href) ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                            >
                              {l.label}
                            </a>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))
            ) : (
              <>
            <div>
              <div className={headingClass} style={{ color: footerHeadingColor }}>{w("pw_f_explore")}</div>
              <ul className="space-y-2.5">
                {exploreLinks.map((l) => (
                  <li key={l.label}>
                    <Link href={l.href} className={linkClass}>{l.label}</Link>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <div className={headingClass} style={{ color: footerHeadingColor }}>{w("pw_f_company")}</div>
              <ul className="space-y-2.5">
                {companyLinks.map((l) => (
                  <li key={l.label}>
                    <Link href={l.href} className={linkClass}>{l.label}</Link>
                  </li>
                ))}
              </ul>
            </div>
              </>
            )}
            <div>
              <div className={headingClass} style={{ color: footerHeadingColor }}>{extra.localitiesTitle || "Prime localities"}</div>
              <ul className="space-y-2.5">
                {locationsToDisplay.map((loc) => (
                  <li key={loc}>
                    <Link
                      href={appendTenantQuery(
                        `/portal-listings?city=${encodeURIComponent(loc)}`,
                        tenant,
                      )}
                      className={linkClass}
                    >
                      {loc}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
            <div className="col-span-2 lg:col-span-1">
              <div className={headingClass} style={{ color: footerHeadingColor }}>{w("pw_f_visit")}</div>
              <div className="space-y-3 text-sm">
                {/* With branches, every address (head office included) is in "Our offices" below */}
                {contactAddress && officeBranches.length === 0 && (
                  <div className="flex items-start gap-3 opacity-85">
                    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-white/10">
                      <MapPin className="size-4" strokeWidth={1.6} />
                    </span>
                    <span className="pt-1 whitespace-pre-line">{contactAddress}</span>
                  </div>
                )}
                {(contactPhone || contactAlternatePhone) && (
                  <div className="flex items-start gap-3 opacity-85">
                    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-white/10">
                      <Phone className="size-4" strokeWidth={1.6} />
                    </span>
                    <div className="flex flex-col pt-1">
                      {contactPhone && (
                        <a href={`tel:${contactPhone.replace(/\s+/g, "")}`} className="hover:underline">
                          {contactPhone}
                        </a>
                      )}
                      {contactAlternatePhone && (
                        <a href={`tel:${contactAlternatePhone.replace(/\s+/g, "")}`} className="opacity-80 hover:underline">
                          {contactAlternatePhone}
                        </a>
                      )}
                    </div>
                  </div>
                )}
                {contactEmail && (
                  <div className="flex items-center gap-3 opacity-85">
                    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-white/10">
                      <Mail className="size-4" strokeWidth={1.6} />
                    </span>
                    <a href={`mailto:${contactEmail}`} className="hover:underline break-all">
                      {contactEmail}
                    </a>
                  </div>
                )}
                {socials.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 pt-2">
                    {socials.map(({ key, href, label, Icon }) => (
                      <a
                        key={key}
                        href={href}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={label}
                        className="grid size-10 place-items-center rounded-full bg-white/10 border border-white/15 hover:bg-white hover:text-slate-900 hover:-translate-y-0.5 transition-all"
                      >
                        <Icon className="size-4" />
                      </a>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Our offices: every location at a glance */}
          {officeBranches.length > 0 && (
            <div
              className="py-8 border-t"
              style={{ borderColor: "color-mix(in srgb, currentColor 15%, transparent)" }}
            >
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-5">
                <div className="flex items-center gap-3">
                  <span className="grid size-10 place-items-center rounded-full bg-white/10 border border-white/15">
                    <Building className="size-5" strokeWidth={1.6} />
                  </span>
                  <div>
                    <div className={`${headingClass} !mb-0.5`} style={{ color: footerHeadingColor }}>
                      {w("pw_f_offices")}
                    </div>
                    <div className="text-lg font-semibold tracking-tight">
                      {w("pw_f_locations", { n: officeLocations.length })}
                    </div>
                  </div>
                </div>
                <Link
                  href={officesHref}
                  onClick={(e) => {
                    // Already on the contact page: scroll to the offices, no navigation or reload
                    const target = document.getElementById("offices");
                    if (!target) return;
                    e.preventDefault();
                    target.scrollIntoView({ behavior: "smooth", block: "start" });
                    window.history.replaceState(null, "", "#offices");
                  }}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold opacity-85 hover:opacity-100 hover:underline"
                >
                  {w("pw_f_all_addresses")} <ArrowUpRight className="size-4" />
                </Link>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                {officeLocations.map((office, idx) => (
                  <div
                    key={`${office.label}-${idx}`}
                    className="flex flex-col rounded-[20px] border p-5 transition-colors hover:bg-white/5"
                    style={{
                      borderColor: office.isHead
                        ? footerHeadingColor
                        : "color-mix(in srgb, currentColor 18%, transparent)",
                    }}
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <MapPin
                        className="size-4 shrink-0"
                        strokeWidth={1.8}
                        style={{ color: footerHeadingColor }}
                      />
                      <span className="text-[15px] font-semibold">{office.label}</span>
                      {office.isHead && (
                        <span
                          className="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider"
                          style={{ backgroundColor: footerHeadingColor, color: footerBgColor }}
                        >
                          {w("pw_head_office")}
                        </span>
                      )}
                    </div>
                    <address className="mt-3 flex-1 not-italic whitespace-pre-line text-[13px] leading-relaxed opacity-75">
                      {office.address}
                    </address>
                    <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold">
                      {office.phone && (
                        <a
                          href={`tel:${office.phone.replace(/\s+/g, "")}`}
                          className="inline-flex items-center gap-1.5 opacity-85 hover:opacity-100 hover:underline"
                        >
                          <Phone className="size-3.5" strokeWidth={1.8} /> {office.phone}
                        </a>
                      )}
                      <a
                        href={office.mapsHref}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 hover:underline"
                        style={{ color: footerHeadingColor }}
                      >
                        {w("pw_directions")} <ArrowUpRight className="size-3.5" />
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Bottom bar */}
          <div
            className="pt-6 border-t flex flex-col sm:flex-row items-center justify-between gap-3 text-xs opacity-75"
            style={{ borderColor: "color-mix(in srgb, currentColor 15%, transparent)" }}
          >
            <span className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
              <span>{copyrightText || w("pw_rights")}</span>
              {extra.bottomLinks.map((l, idx) => {
                const href = toSiteHref(l.href);
                return href ? (
                  <a
                    key={`${l.label}-${idx}`}
                    href={href}
                    className="underline-offset-2 hover:underline"
                    {...(isExternalHref(href) ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                  >
                    {l.label}
                  </a>
                ) : (
                  <span key={`${l.label}-${idx}`}>{l.label}</span>
                );
              })}
              {legalLinks.map((l) => (
                <a key={l.href} href={toSiteHref(l.href)} className="underline-offset-2 hover:underline">
                  {l.label}
                </a>
              ))}
            </span>
            {(badgeText || reraNumber) && (
              <span
                className="inline-flex flex-wrap items-center justify-center gap-x-2 gap-y-1 rounded-full bg-white/10 px-3 py-1.5 font-medium"
                style={{ color: footerHeadingColor }}
              >
                <ShieldCheck className="size-3.5 shrink-0" strokeWidth={1.6} />
                {badgeText && <span>{badgeText}</span>}
                {badgeText && reraNumber && <span className="opacity-40">·</span>}
                {reraNumber && (
                  <span>
                    {w("pw_rera_no")} <span className="font-mono tracking-wide select-all">{reraNumber}</span>
                  </span>
                )}
                {reraNumber && (
                  <>
                    <span className="opacity-40">·</span>
                    <a
                      href={RERA_VERIFICATION_SITE.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Verify this registration number on the official RERA website"
                      className="inline-flex items-center gap-0.5 underline underline-offset-2 hover:opacity-80"
                    >
                      {RERA_VERIFICATION_SITE.label} <ArrowUpRight className="size-3" />
                    </a>
                  </>
                )}
              </span>
            )}
          </div>
        </div>
      </div>
    </footer>
  );
}
