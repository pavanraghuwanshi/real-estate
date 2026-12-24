"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import {
  Menu,
  X,
  ChevronDown,
  Building,
  Phone,
  Home,
  ClipboardList,
} from "lucide-react";
import { appendTenantQuery, resolvePortalTenant } from "@/lib/portalUtils";
import { isPlatformHost } from "@/lib/domains/normalize";
import { RegisterPropertyModal } from "@/components/portal/RegisterPropertyCTA";
import { PostRequirementModal } from "@/components/portal/PostRequirementModal";
import { useScrollLock } from "@/hooks/useSiteModal";
import { getSiteContent, isExternalHref, resolveSiteHref } from "@/lib/siteContent";
import { getSiteText } from "@/lib/siteText";

interface PublicHeaderProps {
  agencyName?: string;
  agencySlug?: string;
  adminId?: string;
  settings?: any;
  isCustomDomain?: boolean;
}

export function PublicHeader({
  agencyName,
  agencySlug,
  adminId: adminIdProp,
  settings,
  isCustomDomain,
}: PublicHeaderProps) {
  const pathname = usePathname() || "";
  const [onCustomDomain, setOnCustomDomain] = useState(Boolean(isCustomDomain));
  const [clientQuery, setClientQuery] = useState<{
    agency?: string;
    adminId?: string;
  }>({});
  // Read live from the URL: switching Buy → Rent only changes the query
  // (?transactionType=…), not the path, so a value captured once would go stale
  // and the menu would keep highlighting the old item.
  const searchParams = useSearchParams();
  const txType = searchParams?.get("transactionType") || "";
  const categoryParam = searchParams?.get("category") || "";
  const openModalParam = searchParams?.get("open") || "";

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
  }, [isCustomDomain, pathname]);

  const tenant = resolvePortalTenant({
    isCustomDomain: onCustomDomain,
    agencySlug,
    adminId: adminIdProp,
    searchAgency: clientQuery.agency,
    searchAdminId: clientQuery.adminId,
    settingsAdminId: settings?.adminId,
  });

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  useScrollLock(mobileMenuOpen);
  const [buyDropdownOpen, setBuyDropdownOpen] = useState(false);
  const [rentDropdownOpen, setRentDropdownOpen] = useState(false);
  const [registerOpen, setRegisterOpen] = useState(false);
  const [requirementOpen, setRequirementOpen] = useState(false);
  // custom menu (Signature Showcase → Header & Menu): which dropdown is open
  const [customOpen, setCustomOpen] = useState<string | null>(null);

  // Customizer draft preview (in a frame): the server shows the draft only for
  // whole-page frame loads, so links inside the preview load the full page
  // instead of a client-side navigation.
  const isDraftPreview = settings?.draftPreview === true;
  useEffect(() => {
    if (!isDraftPreview) return;
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as HTMLElement | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search && url.hash) return;
      e.preventDefault();
      e.stopPropagation();
      window.location.assign(url.href);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [isDraftPreview]);

  // Mobile menu: close on Escape (links close it on click), and stop the page
  // behind it from scrolling while it is open.
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
    };
  }, [mobileMenuOpen]);

  const displayName = settings?.branding?.companyName || agencyName || "Real Estate Agency";
  const displayTagline = settings?.branding?.tagline?.trim() || "";
  const logoUrl = settings?.branding?.logoUrl;
  const officePhone =
    settings?.contact?.phone?.trim() ||
    settings?.contact?.alternatePhone?.trim() ||
    settings?.contact?.whatsappNumber?.trim() ||
    "";
  const homeHref = onCustomDomain
    ? "/"
    : appendTenantQuery("/portal-properties", tenant);

  const isHomeActive = pathname === "/" || pathname === "/portal-properties";
  const isBuyActive =
    pathname.startsWith("/portal-listings") && txType.toLowerCase() === "sale";
  const isRentActive =
    pathname.startsWith("/portal-listings") &&
    (txType.toLowerCase() === "rent" || txType.toLowerCase() === "lease");
  const onListings = pathname.startsWith("/portal-listings");
  const isCommercialActive = onListings && categoryParam.toLowerCase() === "commercial";
  const isPropertiesActive =
    (pathname.startsWith("/portal-listings") &&
      !isBuyActive &&
      !isRentActive) ||
    pathname.startsWith("/portal-properties/");
  const isProjectsActive = pathname.startsWith("/portal-projects");
  const isAboutActive = pathname.startsWith("/portal-about");
  const isTestimonialsActive = pathname.startsWith("/portal-testimonials");
  const isBlogActive = pathname.startsWith("/portal-blog");
  const isContactActive = pathname.startsWith("/portal-contact");

  const navVis = settings?.navbarVisibility || {};
  const showHome = navVis.home !== false;
  const showBuy = navVis.buy !== false;
  const showRent = navVis.rent !== false;
  const showProperties = navVis.properties !== false;
  const showProjects = navVis.projects !== false;
  const showAbout = navVis.about !== false;
  const showTestimonials = navVis.testimonials !== false;
  // Blog link: off unless switched on in Navbar Control
  const showBlog = navVis.blog === true;
  const showContact = navVis.contact !== false;
  const showPostRequirement = navVis.postRequirement !== false;
  const showListProperty =
    settings?.enableGuestPropertyListing === true && navVis.listProperty !== false;

  useEffect(() => {
    if (openModalParam === "list-property" && showListProperty) {
      setRegisterOpen(true);
    } else if (openModalParam === "post-requirement" && showPostRequirement) {
      setRequirementOpen(true);
    }
  }, [openModalParam, showListProperty, showPostRequirement]);

  // Clicking a link to the page that is already open does nothing in a
  // client-side navigation, so visitors think the button is broken. Reload
  // the page instead (plain left-clicks only; new-tab clicks are untouched).
  const reloadIfCurrentPage = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
      return;
    }
    const target = new URL(e.currentTarget.href, window.location.href);
    const sortedQuery = (search: string) => {
      const params = new URLSearchParams(search);
      params.sort();
      return params.toString();
    };
    if (
      target.origin === window.location.origin &&
      target.pathname === window.location.pathname &&
      sortedQuery(target.search) === sortedQuery(window.location.search)
    ) {
      e.preventDefault();
      setMobileMenuOpen(false);
      window.location.reload();
    }
  };

  /* ---------- Signature Showcase: custom menu, labels, top bar ---------- */
  const siteContent = getSiteContent(settings);
  const w = getSiteText(settings, { company: displayName });
  const customMenu = siteContent.header.menu;
  const toSiteHref = (href: string) => resolveSiteHref(href, (p) => appendTenantQuery(p, tenant));
  const listPropertyLabel = w("pw_list_property") || "List Property";
  const showFreeBadge = !/free/i.test(listPropertyLabel);
  const postRequirementLabel = w("pw_post_req") || "Post Your Requirement";

  // Highlight the single menu link that best matches the current page: same
  // path, and every filter in the link (e.g. transactionType=Rent) present in
  // the URL. More matching filters wins, so "Rent" beats "All properties".
  const currentPath = pathname === "/" ? "/portal-properties" : pathname;
  const matchScore = (href: string) => {
    if (!href || !href.startsWith("/") || href.startsWith("//")) return -1;
    const [pathPart, query = ""] = href.split("#")[0].split("?");
    const path = pathPart === "/" ? "/portal-properties" : pathPart;
    const samePath =
      path === "/portal-properties"
        ? currentPath === path
        : currentPath === path || currentPath.startsWith(`${path}/`);
    if (!samePath) return -1;
    let score = 1;
    for (const [k, v] of new URLSearchParams(query)) {
      if (k === "agency" || k === "adminId") continue;
      if ((searchParams?.get(k) || "").toLowerCase() !== v.toLowerCase()) return -1;
      score += 1;
    }
    return score;
  };
  let activeMenuKey: string | null = null;
  {
    let best = 0;
    customMenu.forEach((m, i) => {
      const own = matchScore(m.href);
      if (own > best) {
        best = own;
        activeMenuKey = `m${i}`;
      }
      m.children.forEach((c, j) => {
        const sc = matchScore(c.href);
        if (sc > best) {
          best = sc;
          activeMenuKey = `m${i}.${j}`;
        }
      });
    });
  }
  const isMenuActive = (key: string) =>
    activeMenuKey === key || Boolean(activeMenuKey && (activeMenuKey as string).startsWith(`${key}.`));

  const topBarText = siteContent.header.topBarEnabled ? siteContent.header.topBarText : "";
  const topBarPhone = topBarText.match(/\+?\d[\d\s-]{8,}\d/)?.[0] || "";
  const topBarHref = siteContent.header.topBarLink
    ? toSiteHref(siteContent.header.topBarLink)
    : topBarPhone
      ? `tel:${topBarPhone.replace(/[\s-]/g, "")}`
      : "";

  const navLinkClass = (active: boolean) =>
    `px-2.5 xl:px-3.5 py-2 rounded-full text-[13px] transition-colors whitespace-nowrap ${
      active
        ? "bg-slate-900 text-white font-semibold"
        : "text-slate-600 font-medium hover:text-slate-900 hover:bg-slate-100"
    }`;

  // Left-aligned with the trigger: motion's inline transform (y / rotateX)
  // would override a Tailwind translate-x centering class.
  const dropdownPanel = "absolute top-full left-0 pt-1.5 z-50";
  const dropdownInner =
    "w-56 rounded-[20px] bg-white/95 backdrop-blur-xl border border-slate-200/80 shadow-[0_24px_60px_-20px_rgba(15,23,42,0.35)] p-2";
  const dropdownItem =
    "block rounded-[14px] px-3.5 py-2.5 text-[13px] font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-colors";

  const renderDropdown = (
    label: string,
    open: boolean,
    setOpen: (v: boolean) => void,
    active: boolean,
    items: Array<{ href: string; label: string }>,
  ) => (
    <div
      className="relative"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className={`flex items-center gap-1 ${navLinkClass(active || open)}`}
        aria-expanded={open}
      >
        <span>{label}</span>
        <ChevronDown
          className={`size-3.5 transition-transform ${open ? "rotate-180" : ""}`}
          strokeWidth={2}
        />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 8, rotateX: -12 }}
            animate={{ opacity: 1, y: 0, rotateX: 0 }}
            exit={{ opacity: 0, y: 8, rotateX: -12 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            style={{ transformPerspective: 800, transformOrigin: "top center" }}
            className={dropdownPanel}
          >
            <div className={dropdownInner}>
              {items.map((item) => (
                <Link key={item.href} href={item.href} onClick={reloadIfCurrentPage} className={dropdownItem}>
                  {item.label}
                </Link>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );

  const mobileLinks: Array<{ show: boolean; href: string; label: string; active: boolean }> = [
    { show: showHome, href: homeHref, label: w("pw_nav_home"), active: isHomeActive },
    // Exactly one listings item is highlighted: Commercial wins over Buy / Rent
    { show: showProperties, href: appendTenantQuery("/portal-listings", tenant), label: w("pw_m_all"), active: isPropertiesActive && !isCommercialActive },
    { show: showBuy, href: appendTenantQuery("/portal-listings?transactionType=Sale", tenant), label: w("pw_m_buy"), active: isBuyActive && !isCommercialActive },
    { show: showRent, href: appendTenantQuery("/portal-listings?transactionType=Rent", tenant), label: w("pw_m_rent"), active: isRentActive && !isCommercialActive },
    { show: showProjects, href: appendTenantQuery("/portal-projects", tenant), label: w("pw_m_projects"), active: isProjectsActive },
    { show: showBuy || showRent || showProperties, href: appendTenantQuery("/portal-listings?category=Commercial", tenant), label: w("pw_m_commercial"), active: isCommercialActive },
    { show: showAbout, href: appendTenantQuery("/portal-about", tenant), label: w("pw_m_about"), active: isAboutActive },
    { show: showTestimonials, href: appendTenantQuery("/portal-testimonials", tenant), label: w("pw_m_testimonials"), active: isTestimonialsActive },
    { show: showBlog, href: appendTenantQuery("/portal-blog", tenant), label: w("pw_m_blog"), active: isBlogActive },
    { show: showContact, href: appendTenantQuery("/portal-contact", tenant), label: w("pw_m_contact"), active: isContactActive },
  ];

  const mobileItems: Array<{ key: string; href: string; label: string; active: boolean; indent: boolean }> =
    customMenu.length > 0
      ? customMenu.flatMap((m, i) => [
          ...(m.href || m.children.length === 0
            ? [{ key: `m${i}`, href: toSiteHref(m.href), label: m.label, active: activeMenuKey === `m${i}`, indent: false }]
            : [{ key: `m${i}`, href: "", label: m.label, active: false, indent: false }]),
          ...m.children.map((c, j) => ({
            key: `m${i}.${j}`,
            href: toSiteHref(c.href),
            label: c.label,
            active: activeMenuKey === `m${i}.${j}`,
            indent: true,
          })),
        ])
      : mobileLinks
          .filter((l) => l.show)
          .map((l) => ({ key: l.label, href: l.href, label: l.label, active: l.active, indent: false }));

  return (
    <>
    {settings?.draftPreview === true && (
      <div className="relative z-50 bg-amber-400 px-3 py-2 text-center text-[12px] sm:text-[13px] font-semibold text-amber-950 shadow">
        Draft preview: only you see this, inside the customizer. Visitors see the live website.
      </div>
    )}
    {topBarText && (
      <div className="px-3 sm:px-5 pt-2">
        <div
          className="mx-auto flex max-w-[1440px] items-center justify-center gap-2 rounded-full px-4 py-1.5 text-center text-[12px] sm:text-[13px] font-semibold text-white"
          style={{ background: "linear-gradient(90deg, var(--deep-green), var(--ink-green))" }}
        >
          <Phone className="size-3.5 shrink-0" />
          {topBarHref ? (
            <a
              href={topBarHref}
              className="truncate hover:underline"
              {...(isExternalHref(topBarHref) ? { target: "_blank", rel: "noopener noreferrer" } : {})}
            >
              {topBarText}
            </a>
          ) : (
            <span className="truncate">{topBarText}</span>
          )}
        </div>
      </div>
    )}
    <header className="sticky top-0 z-40 px-3 sm:px-5 pt-3">
      <div className="mx-auto max-w-[1440px] rounded-full bg-white/80 backdrop-blur-xl border border-white shadow-[0_10px_40px_-15px_rgba(15,23,42,0.25)] ring-1 ring-slate-200/60">
        <div className="h-16 pl-3 pr-2 sm:pl-4 flex items-center justify-between gap-3 xl:gap-4">
          {/* Logo / brand */}
          <Link
            href={homeHref}
            className="flex items-center gap-2.5 min-w-0 group"
          >
            {logoUrl ? (
              <div className="h-10 max-w-[140px] flex items-center">
                <img
                  src={logoUrl}
                  alt={displayName}
                  className="max-h-full max-w-full object-contain"
                />
              </div>
            ) : (
              <div className="grid size-10 place-items-center rounded-full bg-slate-900 text-white transition-transform group-hover:rotate-12">
                <Building className="size-5" strokeWidth={1.6} />
              </div>
            )}
            <div className="min-w-0">
              <span className="block truncate text-base sm:text-lg font-semibold tracking-tight text-slate-900 leading-tight">
                {displayName}
              </span>
              {displayTagline && (
                <span className="hidden sm:block truncate text-[10px] font-medium text-slate-500">
                  {displayTagline}
                </span>
              )}
            </div>
          </Link>

          {/* Desktop navigation */}
          <nav className="hidden lg:flex shrink-0 items-center gap-0.5">
            {customMenu.map((m, idx) => {
              const key = `m${idx}`;
              if (m.children.length > 0) {
                return (
                  <React.Fragment key={key}>
                    {renderDropdown(
                      m.label,
                      customOpen === key,
                      (v) => setCustomOpen(v ? key : null),
                      isMenuActive(key),
                      [
                        ...(m.href ? [{ href: toSiteHref(m.href), label: m.label }] : []),
                        ...m.children.map((c) => ({ href: toSiteHref(c.href), label: c.label })),
                      ],
                    )}
                  </React.Fragment>
                );
              }
              const href = toSiteHref(m.href);
              return isExternalHref(href) ? (
                <a key={key} href={href} target="_blank" rel="noopener noreferrer" className={navLinkClass(false)}>
                  {m.label}
                </a>
              ) : (
                <Link key={key} href={href || homeHref} onClick={reloadIfCurrentPage} className={navLinkClass(isMenuActive(key))}>
                  {m.label}
                </Link>
              );
            })}
            {customMenu.length === 0 && (
              <>
            {showHome && (
              <Link href={homeHref} onClick={reloadIfCurrentPage} className={navLinkClass(isHomeActive)}>
                {w("pw_nav_home")}
              </Link>
            )}
            {showBuy &&
              renderDropdown(w("pw_nav_buy"), buyDropdownOpen, setBuyDropdownOpen, isBuyActive, [
                { href: appendTenantQuery("/portal-listings?transactionType=Sale", tenant), label: w("pw_nav_buy_homes") },
                { href: appendTenantQuery("/portal-projects", tenant), label: w("pw_nav_buy_projects") },
                { href: appendTenantQuery("/portal-listings?category=Commercial&transactionType=Sale", tenant), label: w("pw_nav_buy_commercial") },
              ])}
            {showRent &&
              renderDropdown(w("pw_nav_rent"), rentDropdownOpen, setRentDropdownOpen, isRentActive, [
                { href: appendTenantQuery("/portal-listings?transactionType=Rent", tenant), label: w("pw_nav_rent_homes") },
                { href: appendTenantQuery("/portal-listings?category=Commercial&transactionType=Lease", tenant), label: w("pw_nav_rent_commercial") },
              ])}
            {showProperties && (
              <Link href={appendTenantQuery("/portal-listings", tenant)} onClick={reloadIfCurrentPage} className={navLinkClass(isPropertiesActive)}>
                {w("pw_nav_properties")}
              </Link>
            )}
            {showProjects && (
              <Link href={appendTenantQuery("/portal-projects", tenant)} onClick={reloadIfCurrentPage} className={navLinkClass(isProjectsActive)}>
                {w("pw_nav_projects")}
              </Link>
            )}
            {showAbout && (
              <Link href={appendTenantQuery("/portal-about", tenant)} onClick={reloadIfCurrentPage} className={navLinkClass(isAboutActive)}>
                {w("pw_nav_about")}
              </Link>
            )}
            {showTestimonials && (
              <Link href={appendTenantQuery("/portal-testimonials", tenant)} onClick={reloadIfCurrentPage} className={navLinkClass(isTestimonialsActive)}>
                {w("pw_nav_reviews")}
              </Link>
            )}
            {showBlog && (
              <Link href={appendTenantQuery("/portal-blog", tenant)} onClick={reloadIfCurrentPage} className={navLinkClass(isBlogActive)}>
                {w("pw_nav_blog")}
              </Link>
            )}
              </>
            )}
            {showListProperty && (
              <button
                type="button"
                onClick={() => setRegisterOpen(true)}
                className="inline-flex items-center gap-1.5 px-2.5 xl:px-3.5 py-2 rounded-full text-[13px] font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/80 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Home className="size-3.5" />
                <span>{listPropertyLabel}</span>
                {showFreeBadge && w("pw_free_badge") && (
                  <span className="rounded-full bg-emerald-600 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white leading-none">
                    {w("pw_free_badge")}
                  </span>
                )}
              </button>
            )}
          </nav>

          {/* Right: Post Your Requirement + call + mobile toggle */}
          <div className="flex items-center justify-end gap-2 shrink-0">
            {showPostRequirement && (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setRequirementOpen(true);
                }}
                aria-label={postRequirementLabel}
                title={postRequirementLabel}
                className="site-shimmer relative inline-flex shrink-0 whitespace-nowrap items-center justify-center gap-2 overflow-hidden rounded-full size-10 sm:size-auto sm:px-4 sm:py-2.5 text-[13px] font-semibold text-white shadow-[0_12px_28px_-10px_rgba(15,23,42,0.6)] transition-transform hover:-translate-y-0.5 cursor-pointer"
                style={{
                  background:
                    "linear-gradient(135deg, var(--ink-green), color-mix(in srgb, var(--ink-green) 55%, var(--brass)))",
                }}
              >
                <ClipboardList className="relative size-4 shrink-0" />
                <span className="relative hidden sm:inline">{postRequirementLabel}</span>
              </button>
            )}
            {officePhone && (
              <>
                <a
                  href={`tel:${officePhone}`}
                  className={`group hidden ${customMenu.length > 6 ? "2xl:inline-flex" : "xl:inline-flex"} shrink-0 whitespace-nowrap items-center gap-2.5 rounded-full border border-emerald-200/80 bg-emerald-50/70 py-1.5 pl-1.5 pr-4 transition-colors hover:border-emerald-300 hover:bg-emerald-50`}
                  title={`Call ${displayName}: ${officePhone}`}
                >
                  <span className="relative grid size-8 shrink-0 place-items-center rounded-full bg-emerald-500 text-white shadow-[0_6px_14px_-4px_rgba(16,185,129,0.7)]">
                    <span className="absolute inset-0 rounded-full bg-emerald-400 animate-ping opacity-40 motion-reduce:hidden" />
                    <Phone className="relative size-3.5 site-ring motion-reduce:animate-none" strokeWidth={2.25} />
                  </span>
                  <span className="flex flex-col leading-tight whitespace-nowrap">
                    <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-emerald-700 whitespace-nowrap">
                      {w("pw_call_label")}
                    </span>
                    <span className="text-[13px] font-bold text-slate-900 whitespace-nowrap">{officePhone}</span>
                  </span>
                </a>
                {/* narrower screens: the same call button as an icon */}
                <a
                  href={`tel:${officePhone}`}
                  aria-label={`Call ${displayName}: ${officePhone}`}
                  title={`Call ${displayName}: ${officePhone}`}
                  className={`${customMenu.length > 6 ? "2xl:hidden" : "xl:hidden"} grid size-10 shrink-0 place-items-center rounded-full border border-emerald-200/80 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition-colors`}
                >
                  <Phone className="size-4 site-ring motion-reduce:animate-none" strokeWidth={2.25} />
                </a>
              </>
            )}
            {/* Tablets / phones: the menu bar above is hidden, so keep List Property
                visible here too (icon only on small phones) */}
            {showListProperty && (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setRegisterOpen(true);
                }}
                aria-label={listPropertyLabel}
                title={listPropertyLabel}
                className="lg:hidden inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full border border-emerald-200/80 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 transition-colors cursor-pointer size-10 min-[480px]:size-auto min-[480px]:px-3 min-[480px]:py-2 text-[13px] font-semibold whitespace-nowrap"
              >
                <Home className="size-4 shrink-0" />
                <span className="hidden min-[480px]:inline">{listPropertyLabel}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="lg:hidden grid size-10 place-items-center rounded-full bg-slate-100 text-slate-900 hover:bg-slate-200 cursor-pointer"
              aria-label="Toggle navigation"
            >
              {mobileMenuOpen ? <X className="size-5" /> : <Menu className="size-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile panel */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            key="mobile-menu-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden
            className="lg:hidden fixed inset-0 -z-10 bg-slate-950/30 backdrop-blur-[2px]"
          />
        )}
        {mobileMenuOpen && (
          <motion.div
            key="mobile-menu-panel"
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.98 }}
            transition={{ duration: 0.2 }}
            // absolute: floats over the page below instead of pushing it down
            className="lg:hidden absolute inset-x-3 sm:inset-x-5 top-full mx-auto mt-2 max-w-[1400px] max-h-[calc(100dvh-6rem)] overflow-y-auto rounded-[28px] bg-white/95 backdrop-blur-xl border border-slate-200 shadow-[0_24px_60px_-20px_rgba(15,23,42,0.35)] p-3"
          >
            <div className="grid gap-1">
              {mobileItems.map((l) =>
                !l.href ? (
                  <div key={l.key} className="px-4 pt-3 pb-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                    {l.label}
                  </div>
                ) : isExternalHref(l.href) ? (
                  <a
                    key={l.key}
                    href={l.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setMobileMenuOpen(false)}
                    className={`rounded-[16px] px-4 py-3 text-sm font-medium text-slate-700 hover:bg-slate-100 ${l.indent ? "ml-4" : ""}`}
                  >
                    {l.label}
                  </a>
                ) : (
                  <Link
                    key={l.key}
                    href={l.href}
                    onClick={(e) => {
                      reloadIfCurrentPage(e);
                      setMobileMenuOpen(false);
                    }}
                    className={`rounded-[16px] px-4 py-3 text-sm transition-colors ${l.indent ? "ml-4" : ""} ${
                      l.active
                        ? "bg-slate-900 text-white font-semibold"
                        : "text-slate-700 font-medium hover:bg-slate-100"
                    }`}
                  >
                    {l.label}
                  </Link>
                ),
              )}
              {showListProperty && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setRegisterOpen(true);
                  }}
                  className="flex items-center justify-between rounded-[16px] px-4 py-3 text-sm font-semibold text-emerald-900 bg-emerald-50 border border-emerald-200/80 hover:bg-emerald-100 transition-colors cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2">
                    <Home className="size-4 text-emerald-700" />
                    {listPropertyLabel}
                  </span>
                  {showFreeBadge && w("pw_free_badge") && (
                    <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                      {w("pw_free_badge")}
                    </span>
                  )}
                </button>
              )}
              {showPostRequirement && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setRequirementOpen(true);
                  }}
                  className="flex items-center gap-2 rounded-[16px] px-4 py-3 text-sm font-semibold text-slate-900 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer"
                >
                  <ClipboardList className="size-4" />
                  {postRequirementLabel}
                </button>
              )}
              {officePhone && (
                <a
                  href={`tel:${officePhone}`}
                  className="mt-1 flex items-center justify-center gap-2 rounded-[16px] bg-ink-green px-4 py-3 text-sm font-semibold text-white"
                >
                  <Phone className="size-4" /> {w("pw_m_call", { phone: officePhone })}
                </a>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {showPostRequirement && (
        <PostRequirementModal
          open={requirementOpen}
          onClose={() => setRequirementOpen(false)}
          adminId={tenant.adminId || (settings?.adminId ? String(settings.adminId) : undefined)}
          agencySlug={tenant.agency}
          title={postRequirementLabel}
        />
      )}

      {showListProperty && (
        <RegisterPropertyModal
          open={registerOpen}
          onClose={() => setRegisterOpen(false)}
          adminId={tenant.adminId}
          agencySlug={tenant.agency}
        />
      )}
    </header>
    </>
  );
}
