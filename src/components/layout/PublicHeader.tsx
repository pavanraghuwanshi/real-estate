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
  ArrowRight,
  Home,
} from "lucide-react";
import { appendTenantQuery, resolvePortalTenant } from "@/lib/portalUtils";
import { isPlatformHost } from "@/lib/domains/normalize";
import { RegisterPropertyModal } from "@/components/portal/RegisterPropertyCTA";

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
  const [buyDropdownOpen, setBuyDropdownOpen] = useState(false);
  const [rentDropdownOpen, setRentDropdownOpen] = useState(false);
  const [registerOpen, setRegisterOpen] = useState(false);

  // Mobile menu: close on Escape (links close it on click), and stop the page
  // behind it from scrolling while it is open.
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileMenuOpen(false);
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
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
  const isContactActive = pathname.startsWith("/portal-contact");

  const navVis = settings?.navbarVisibility || {};
  const showHome = navVis.home !== false;
  const showBuy = navVis.buy !== false;
  const showRent = navVis.rent !== false;
  const showProperties = navVis.properties !== false;
  const showProjects = navVis.projects !== false;
  const showAbout = navVis.about !== false;
  const showTestimonials = navVis.testimonials !== false;
  const showContact = navVis.contact !== false;
  const showListProperty =
    settings?.enableGuestPropertyListing === true && navVis.listProperty !== false;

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
    { show: showHome, href: homeHref, label: "Home", active: isHomeActive },
    // Exactly one listings item is highlighted: Commercial wins over Buy / Rent
    { show: showProperties, href: appendTenantQuery("/portal-listings", tenant), label: "All Properties", active: isPropertiesActive && !isCommercialActive },
    { show: showBuy, href: appendTenantQuery("/portal-listings?transactionType=Sale", tenant), label: "Buy Properties", active: isBuyActive && !isCommercialActive },
    { show: showRent, href: appendTenantQuery("/portal-listings?transactionType=Rent", tenant), label: "Rent Properties", active: isRentActive && !isCommercialActive },
    { show: showProjects, href: appendTenantQuery("/portal-projects", tenant), label: "New Projects", active: isProjectsActive },
    { show: showBuy || showRent || showProperties, href: appendTenantQuery("/portal-listings?category=Commercial", tenant), label: "Commercial Spaces", active: isCommercialActive },
    { show: showAbout, href: appendTenantQuery("/portal-about", tenant), label: "About Us", active: isAboutActive },
    { show: showTestimonials, href: appendTenantQuery("/portal-testimonials", tenant), label: "Testimonials", active: isTestimonialsActive },
    { show: showContact, href: appendTenantQuery("/portal-contact", tenant), label: "Contact", active: isContactActive },
  ];

  return (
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
            {showHome && (
              <Link href={homeHref} onClick={reloadIfCurrentPage} className={navLinkClass(isHomeActive)}>
                Home
              </Link>
            )}
            {showBuy &&
              renderDropdown("Buy", buyDropdownOpen, setBuyDropdownOpen, isBuyActive, [
                { href: appendTenantQuery("/portal-listings?transactionType=Sale", tenant), label: "Homes for sale" },
                { href: appendTenantQuery("/portal-projects", tenant), label: "New projects" },
                { href: appendTenantQuery("/portal-listings?category=Commercial&transactionType=Sale", tenant), label: "Commercial for sale" },
              ])}
            {showRent &&
              renderDropdown("Rent", rentDropdownOpen, setRentDropdownOpen, isRentActive, [
                { href: appendTenantQuery("/portal-listings?transactionType=Rent", tenant), label: "Rental homes & villas" },
                { href: appendTenantQuery("/portal-listings?category=Commercial&transactionType=Lease", tenant), label: "Commercial lease" },
              ])}
            {showProperties && (
              <Link href={appendTenantQuery("/portal-listings", tenant)} onClick={reloadIfCurrentPage} className={navLinkClass(isPropertiesActive)}>
                Properties
              </Link>
            )}
            {showProjects && (
              <Link href={appendTenantQuery("/portal-projects", tenant)} onClick={reloadIfCurrentPage} className={navLinkClass(isProjectsActive)}>
                Projects
              </Link>
            )}
            {showAbout && (
              <Link href={appendTenantQuery("/portal-about", tenant)} onClick={reloadIfCurrentPage} className={navLinkClass(isAboutActive)}>
                About
              </Link>
            )}
            {showTestimonials && (
              <Link href={appendTenantQuery("/portal-testimonials", tenant)} onClick={reloadIfCurrentPage} className={navLinkClass(isTestimonialsActive)}>
                Reviews
              </Link>
            )}
            {showListProperty && (
              <button
                type="button"
                onClick={() => setRegisterOpen(true)}
                className="inline-flex items-center gap-1.5 px-2.5 xl:px-3.5 py-2 rounded-full text-[13px] font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/80 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Home className="size-3.5" />
                <span>List Property</span>
                <span className="rounded-full bg-emerald-600 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white leading-none">
                  Free
                </span>
              </button>
            )}
          </nav>

          {/* Right: phone + contact CTA + mobile toggle */}
          <div className="flex items-center justify-end gap-2 shrink-0">
            {officePhone && (
              <a
                href={`tel:${officePhone}`}
                className="group hidden xl:inline-flex shrink-0 whitespace-nowrap items-center gap-2.5 rounded-full border border-emerald-200/80 bg-emerald-50/70 py-1.5 pl-1.5 pr-4 transition-colors hover:border-emerald-300 hover:bg-emerald-50"
                title={`Call ${displayName}: ${officePhone}`}
              >
                <span className="relative grid size-8 shrink-0 place-items-center rounded-full bg-emerald-500 text-white shadow-[0_6px_14px_-4px_rgba(16,185,129,0.7)]">
                  <span className="absolute inset-0 rounded-full bg-emerald-400 animate-ping opacity-40 motion-reduce:hidden" />
                  <Phone className="relative size-3.5 site-ring motion-reduce:animate-none" strokeWidth={2.25} />
                </span>
                <span className="flex flex-col leading-tight whitespace-nowrap">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-emerald-700 whitespace-nowrap">
                    Call us now
                  </span>
                  <span className="text-[13px] font-bold text-slate-900 whitespace-nowrap">{officePhone}</span>
                </span>
              </a>
            )}
            {showContact ? (
              <Link
                href={appendTenantQuery("/portal-contact", tenant)}
                onClick={reloadIfCurrentPage}
                className="site-shimmer relative inline-flex shrink-0 whitespace-nowrap items-center gap-2 overflow-hidden rounded-full px-4 sm:pl-5 sm:pr-2 py-2 text-[13px] font-semibold text-white shadow-[0_12px_28px_-10px_rgba(15,23,42,0.6)] transition-transform hover:-translate-y-0.5"
                style={{
                  background: isContactActive
                    ? "var(--ink-green)"
                    : "linear-gradient(135deg, var(--ink-green), color-mix(in srgb, var(--ink-green) 55%, var(--brass)))",
                }}
              >
                <span className="relative hidden sm:inline-flex items-center gap-1.5 whitespace-nowrap">
                  <span className="relative flex size-2 shrink-0">
                    <span className="absolute inset-0 rounded-full bg-emerald-300 animate-ping motion-reduce:hidden" />
                    <span className="relative size-2 rounded-full bg-emerald-300" />
                  </span>
                  Talk to an expert
                </span>
                <span className="relative hidden sm:grid size-7 shrink-0 place-items-center rounded-full bg-white/20">
                  <ArrowRight className="size-3.5" />
                </span>
                <Phone className="relative size-3.5 sm:hidden" />
                <span className="relative sm:hidden">Contact</span>
              </Link>
            ) : (
              officePhone && (
                <a
                  href={`tel:${officePhone}`}
                  className="site-shimmer relative inline-flex shrink-0 whitespace-nowrap items-center gap-2 overflow-hidden rounded-full px-4 py-2.5 text-[13px] font-semibold text-white"
                  style={{
                    background:
                      "linear-gradient(135deg, var(--ink-green), color-mix(in srgb, var(--ink-green) 55%, var(--brass)))",
                  }}
                >
                  <Phone className="relative size-3.5" /> <span className="relative">Call now</span>
                </a>
              )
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
              {mobileLinks
                .filter((l) => l.show)
                .map((l) => (
                  <Link
                    key={l.label}
                    href={l.href}
                    onClick={(e) => {
                      reloadIfCurrentPage(e);
                      setMobileMenuOpen(false);
                    }}
                    className={`rounded-[16px] px-4 py-3 text-sm transition-colors ${
                      l.active
                        ? "bg-slate-900 text-white font-semibold"
                        : "text-slate-700 font-medium hover:bg-slate-100"
                    }`}
                  >
                    {l.label}
                  </Link>
                ))}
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
                    List Property
                  </span>
                  <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                    Free
                  </span>
                </button>
              )}
              {officePhone && (
                <a
                  href={`tel:${officePhone}`}
                  className="mt-1 flex items-center justify-center gap-2 rounded-[16px] bg-ink-green px-4 py-3 text-sm font-semibold text-white"
                >
                  <Phone className="size-4" /> Call {officePhone}
                </a>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {showListProperty && (
        <RegisterPropertyModal
          open={registerOpen}
          onClose={() => setRegisterOpen(false)}
          adminId={tenant.adminId}
          agencySlug={tenant.agency}
        />
      )}
    </header>
  );
}
