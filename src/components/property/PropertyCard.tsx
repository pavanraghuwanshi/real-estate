"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useSiteText } from "@/components/portal/SiteTextProvider";
import {
  ArrowUpRight,
  Bath,
  BedDouble,
  MapPin,
  Check,
  Mail,
  Heart,
  Maximize2,
  Phone,
  Building2,
} from "lucide-react";
import { SanitizedPublicProperty } from "@/services/publicPortalService";
import {
  appendTenantQuery,
  formatPropertyListingPrice,
  resolvePortalTenant,
} from "@/lib/portalUtils";
import { isPlatformHost } from "@/lib/domains/normalize";
import { shouldHideResidentialSpecsSection } from "@/lib/propertyFormHelpers";
import { ShareLinkButton } from "@/components/common/ShareLinkButton";
import { motion } from "motion/react";

interface PropertyCardProps {
  property: SanitizedPublicProperty;
  onEnquireClick?: (property: SanitizedPublicProperty) => void;
  agencySlug?: string;
  isCustomDomain?: boolean;
}

export function PropertyCard({
  property,
  onEnquireClick,
  agencySlug,
  isCustomDomain,
}: PropertyCardProps) {
  const w = useSiteText();
  const [isFavourited, setIsFavourited] = useState(false);
  const [onCustomDomain, setOnCustomDomain] = useState(Boolean(isCustomDomain));

  useEffect(() => {
    if (isCustomDomain !== undefined) {
      setOnCustomDomain(isCustomDomain);
      return;
    }
    if (typeof window !== "undefined") {
      setOnCustomDomain(!isPlatformHost(window.location.hostname));
    }
  }, [isCustomDomain]);

  const slugOrId = property.slug || property.id;
  const tenant = resolvePortalTenant({
    isCustomDomain: onCustomDomain,
    agencySlug: agencySlug || property.agency?.agencySlug,
    adminId: property.agency?.adminId,
  });
  const propertyUrl = appendTenantQuery(`/portal-properties/${slugOrId}`, tenant);

  const isPerSqFtMode = property.pricing?.pricingMode === "per_sqft";
  const displayPrice = formatPropertyListingPrice({
    transactionType: property.transactionType,
    pricing: property.pricing,
    areaUnit: property.areaDetails?.areaUnit,
  });

  const calculatePricePerSqFt = () => {
    if (isPerSqFtMode) return null;
    const area = property.areaDetails?.carpetArea || property.areaDetails?.builtUpArea;
    const price = property.pricing?.price;
    if (area && price && price > 0 && area > 0) {
      const rate = Math.round(price / area);
      return `₹ ${rate.toLocaleString("en-IN")}/sq.ft`;
    }
    return null;
  };
  const pricePerSqFt = calculatePricePerSqFt();

  const vis = property.websiteSections;
  const isRentOrLease = /rent|lease/i.test(String(property.transactionType || ""));
  const showPriceBlock =
    vis?.price !== false &&
    (isRentOrLease ? vis?.monthlyRent !== false : vis?.salePrice !== false);
  const showRate = vis?.ratePerSqFt !== false;
  const showAreaChip = vis?.overview !== false && vis?.carpetArea !== false;
  const showGallery = vis?.gallery !== false;
  const locationParts = [
    vis?.address !== false ? property.location?.landmark : null,
    vis?.city !== false ? property.location?.city : null,
  ].filter(Boolean);

  const areaText = property.areaDetails?.carpetArea
    ? `${property.areaDetails.carpetArea} ${property.areaDetails.areaUnit || "Sq. Ft."}`
    : w("pw_card_area_na");

  const hideResidentialSpecs = shouldHideResidentialSpecsSection(
    property.propertyType,
  );

  const showBedrooms =
    !hideResidentialSpecs &&
    property.residentialSpecs?.showBedroomsOnWebsite !== false &&
    Boolean(property.residentialSpecs?.bedrooms);
  const showBathrooms =
    !hideResidentialSpecs &&
    property.residentialSpecs?.showBathroomsOnWebsite !== false &&
    Boolean(property.residentialSpecs?.bathrooms);
  const chipCls =
    "inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-600";

  return (
    <div className="h-full">
      <motion.article
        className="group relative h-full flex flex-col overflow-hidden rounded-[28px] bg-white border border-slate-200/70 shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
      >
        {/* Image */}
        <div className="relative m-2 aspect-[4/3] overflow-hidden rounded-[22px] bg-slate-100">
          <Link href={propertyUrl} className="block h-full w-full">
            {showGallery && property.media?.featuredImage ? (
              <Image
                src={property.media.featuredImage}
                alt={property.title}
                fill
                sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                className="object-cover"
                unoptimized
              />
            ) : (
              <div className="grid h-full w-full place-items-center bg-gradient-to-br from-slate-100 to-slate-200 text-slate-400">
                <Building2 className="size-12" strokeWidth={1.2} />
              </div>
            )}
          </Link>
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/35 to-transparent" />

          <span className="absolute left-3 top-3 z-10 rounded-full bg-white/90 backdrop-blur px-3 py-1 text-[11px] font-semibold text-slate-900">
            {w("pw_tx_for", { type: property.transactionType || "Sale" })}
          </span>
          <div className="absolute right-3 top-3 z-10 flex items-center gap-1.5">
            <ShareLinkButton
              path={propertyUrl}
              title={property.title}
              tooltip="Share property"
              className="grid size-9 place-items-center rounded-full bg-white/90 backdrop-blur text-slate-700 hover:scale-110 transition-transform cursor-pointer"
            />
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setIsFavourited(!isFavourited);
              }}
              aria-label="Save listing"
              className="grid size-9 place-items-center rounded-full bg-white/90 backdrop-blur text-slate-700 hover:scale-110 transition-transform cursor-pointer"
            >
              <Heart
                className={`size-4 ${isFavourited ? "fill-rose-500 text-rose-500" : ""}`}
                strokeWidth={1.8}
              />
            </button>
          </div>
          {w("pw_card_verified") && (
            <span className="absolute left-3 bottom-3 z-10 inline-flex items-center gap-1 rounded-full bg-emerald-500/90 px-2.5 py-1 text-[10px] font-semibold text-white">
              <Check className="size-3" strokeWidth={3} /> {w("pw_card_verified")}
            </span>
          )}
          {property.propertyType && (
            <span className="absolute right-3 bottom-3 z-10 rounded-full bg-black/45 backdrop-blur px-2.5 py-1 text-[10px] font-medium capitalize text-white">
              {property.propertyType.replace(/_/g, " ")}
            </span>
          )}
        </div>

        {/* Body */}
        <div className="flex flex-1 flex-col px-5 pb-5 pt-3">
          <h3 className="text-lg font-semibold leading-snug text-slate-900 line-clamp-1 group-hover:text-ink-green transition-colors">
            <Link href={propertyUrl}>{property.title}</Link>
          </h3>
          {locationParts.length > 0 && (
            <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-500 line-clamp-1">
              <MapPin className="size-3.5 shrink-0" strokeWidth={1.8} />
              <span>{locationParts.join(", ")}</span>
            </p>
          )}

          <div className="mt-4 flex flex-wrap gap-2">
            {showBedrooms && (
              <span className={chipCls}>
                <BedDouble className="size-3.5" /> {w("pw_bhk", { n: property.residentialSpecs!.bedrooms ?? "" })}
              </span>
            )}
            {showBathrooms && (
              <span className={chipCls}>
                <Bath className="size-3.5" /> {w("pw_baths", { n: property.residentialSpecs!.bathrooms ?? "" })}
              </span>
            )}
            {showAreaChip && (
              <span className={chipCls} title={property.areaDetails?.areaDescription || undefined}>
                <Maximize2 className="size-3.5" /> {areaText}
              </span>
            )}
          </div>

          {(property.agency?.agencyName || property.agency?.phone) && (
            <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
              <span className="flex min-w-0 items-center gap-1.5 truncate">
                <Building2 className="size-3.5 shrink-0" strokeWidth={1.6} />
                <span className="truncate font-medium text-slate-700">
                  {property.agency?.agencyName || w("pw_card_agency")}
                </span>
              </span>
              {property.agency?.phone ? (
                <a
                  href={`tel:${property.agency.phone}`}
                  className="flex shrink-0 items-center gap-1 font-semibold text-slate-700 hover:text-ink-green"
                  title={`Call: ${property.agency.phone}`}
                >
                  <Phone className="size-3.5" strokeWidth={1.8} />
                  {property.agency.phone}
                </a>
              ) : property.agency?.email ? (
                <a
                  href={`mailto:${property.agency.email}`}
                  className="flex shrink-0 items-center gap-1 font-medium text-slate-700 hover:text-ink-green truncate max-w-[140px]"
                >
                  <Mail className="size-3.5 shrink-0" strokeWidth={1.8} />
                  <span className="truncate">{property.agency.email}</span>
                </a>
              ) : null}
            </div>
          )}

          <div className="mt-auto pt-5 flex items-end justify-between gap-3">
            {showPriceBlock ? (
              <div className="min-w-0">
                <div className="text-xl font-semibold tracking-tight text-slate-900 truncate">
                  {displayPrice}
                </div>
                {showRate && pricePerSqFt && (
                  <div className="text-[11px] text-slate-500">{pricePerSqFt}</div>
                )}
              </div>
            ) : (
              <div />
            )}
            <div className="flex shrink-0 items-center gap-1.5">
              {vis?.inquiryForm !== false && (
                <button
                  type="button"
                  onClick={() => {
                    if (onEnquireClick) {
                      onEnquireClick(property);
                    } else {
                      window.location.href = `${propertyUrl}#enquire`;
                    }
                  }}
                  className="rounded-full border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-slate-900 hover:text-slate-900 transition-colors cursor-pointer"
                >
                  {w("pw_card_enquire")}
                </button>
              )}
              <Link
                href={propertyUrl}
                aria-label={`View ${property.title}`}
                className="grid size-9 place-items-center rounded-full bg-slate-900 text-white hover:bg-ink-green transition-colors"
              >
                <ArrowUpRight className="size-4" />
              </Link>
            </div>
          </div>
        </div>
      </motion.article>
    </div>
  );
}
