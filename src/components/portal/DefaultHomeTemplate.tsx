"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Building, MapPin, ChevronRight } from "lucide-react";
import { SanitizedPublicProperty } from "@/services/publicPortalService";
import { PropertyCard } from "@/components/property/PropertyCard";
import { PropertyInquiryModal } from "@/components/property/PropertyInquiryModal";
import { InteractiveFloorMapViewer } from "@/components/property/InteractiveFloorMapViewer";
import { SocialMediaShowcase } from "@/components/portal/SocialMediaShowcase";
import { formatPropertyListingPrice } from "@/lib/portalUtils";
import { normalizeSocialMediaUrls } from "@/lib/socialMediaUtils";
import { shouldHideResidentialSpecsSection } from "@/lib/propertyFormHelpers";
import { createTemplateText, type TemplateText } from "@/lib/templateContent";
import { StyledSelect } from "@/components/portal/StyledSelect";
import {
  HomeAboutSection,
  HomeExtraSections,
  LatestPropertiesSection,
} from "@/components/portal/HomeExtraSections";

interface DefaultHomeTemplateProps {
  initialProperties: SanitizedPublicProperty[];
  agencyQuerySuffix: string;
  agencyName?: string;
  agencySlug?: string;
  adminId?: string;
  youtubeChannelUrl?: string;
  /** Text lookup from Website Management → Template Text. */
  t?: TemplateText;
  /** Website settings (extra home sections: Latest, Services, Verticals…). */
  settings?: any;
}

export function DefaultHomeTemplate({
  initialProperties,
  agencyQuerySuffix,
  agencyName,
  agencySlug,
  adminId,
  youtubeChannelUrl,
  settings,
  t = createTemplateText(null, { company: agencyName || "" }),
}: DefaultHomeTemplateProps) {
  const [sortOrder, setSortOrder] = useState<string>("featured");
  const [inquiryProperty, setInquiryProperty] =
    useState<SanitizedPublicProperty | null>(null);

  const featuredItem = initialProperties[0];
  const sortOptions = [
    { value: "price_asc", label: t("def_sort_price_asc") },
    { value: "price_desc", label: t("def_sort_price_desc") },
    { value: "newest", label: t("def_sort_newest") },
  ].filter((o) => o.label);
  const featuredBadge = featuredItem?.transactionType
    ? [t("def_for_prefix"), featuredItem.transactionType].filter(Boolean).join(" ")
    : t("def_featured_badge");
  const floorPlanSample = featuredItem
    ? (featuredItem.media?.floorPlans && featuredItem.media.floorPlans.length > 0
        ? featuredItem.media.floorPlans.map((url, idx) => ({
            floorName:
              featuredItem.media.floorPlans!.length > 1
                ? t("def_floorplan_numbered", { n: idx + 1 })
                : t("def_floorplan_single"),
            floorNumber: idx + 1,
            planImageUrl: url,
            roomTitle: featuredItem.title || t("def_floorplan_room"),
            status: "Available",
            hotspots: [],
          }))
        : [
            {
              floorName: t("def_floorplan_single"),
              floorNumber: 1,
              planImageUrl: "",
              roomTitle: featuredItem.title || t("def_floorplan_room"),
              status: "Available",
              hotspots: [],
            },
          ])
    : [];

  const sortedProperties = [...initialProperties].sort((a, b) => {
    const priceA =
      a.transactionType !== "Sale"
        ? a.pricing?.monthlyRent || 0
        : a.pricing?.price || 0;
    const priceB =
      b.transactionType !== "Sale"
        ? b.pricing?.monthlyRent || 0
        : b.pricing?.price || 0;
    if (sortOrder === "price_asc") return priceA - priceB;
    if (sortOrder === "price_desc") return priceB - priceA;
    if (sortOrder === "newest") {
      return (
        new Date(b.createdAt || 0).getTime() -
        new Date(a.createdAt || 0).getTime()
      );
    }
    return 0;
  });

  const videoItems = initialProperties.flatMap((p) =>
    normalizeSocialMediaUrls(
      p.media?.socialMediaUrls,
      p.media?.socialMediaUrl,
    ).map((url, idx) => ({
      id: `${p.id}-social-${idx}`,
      title: p.title,
      subtitle: `${p.location?.city || ""}${p.propertyType ? ` • ${p.propertyType.replace(/_/g, " ")}` : ""}`,
      socialMediaUrl: url,
      fallbackImageUrl: p.media?.featuredImage || p.media?.images?.[0],
    })),
  );

  return (
    <>
      {/* 01 — Featured Listing */}
      {featuredItem && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 my-10">
          <div className="mb-6">
            {t("def_featured_eyebrow") && (
              <span className="text-xs font-bold uppercase tracking-[0.14em] text-brass block">
                {t("def_featured_eyebrow")}
              </span>
            )}
            <h2 className="font-serif text-2xl sm:text-[32px] font-bold text-ink-green mt-1">
              {featuredItem.title}
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 bg-card-white border-2 border-ink-green shadow-hard-brass p-6 flex flex-col md:flex-row gap-6">
              <div className="md:w-1/2 aspect-[4/3] bg-paper border border-line relative overflow-hidden flex items-center justify-center">
                {featuredItem.media?.featuredImage ? (
                  <img
                    src={featuredItem.media.featuredImage}
                    alt={featuredItem.title}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="p-6 text-center text-ink-green">
                    <Building
                      className="size-12 mx-auto text-brass"
                      strokeWidth={1.5}
                    />
                    {t("def_image_placeholder") && (
                      <span className="text-xs font-bold uppercase tracking-wider block mt-2">
                        {t("def_image_placeholder")}
                      </span>
                    )}
                  </div>
                )}
                {featuredBadge && (
                  <div className="absolute top-2 left-2 bg-ink-green text-paper text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 border border-brass">
                    {featuredBadge}
                  </div>
                )}
              </div>

              <div className="md:w-1/2 flex flex-col justify-between">
                <div>
                  <div className="text-[10px] uppercase font-bold tracking-widest text-brass">
                    {featuredItem.propertyCategory} &bull;{" "}
                    {featuredItem.propertyType?.replace(/_/g, " ")}
                  </div>
                  <h3 className="font-serif text-2xl font-bold text-ink-green mt-1">
                    {featuredItem.title}
                  </h3>
                  <p className="text-xs text-muted-ink mt-1 flex items-center gap-1">
                    <MapPin className="size-3.5 text-brass" strokeWidth={1.5} />
                    <span>{featuredItem.location?.city || ""}</span>
                  </p>

                  <div className="mt-4 pt-3 border-t border-line">
                    {t("def_price_label") && (
                      <span className="text-[10px] uppercase tracking-wider font-bold text-muted-ink block">
                        {t("def_price_label")}
                      </span>
                    )}
                    <div className="font-serif text-2xl font-bold text-brass mt-0.5">
                      {formatPropertyListingPrice({
                        transactionType: featuredItem.transactionType,
                        pricing: featuredItem.pricing,
                        areaUnit: featuredItem.areaDetails?.areaUnit,
                      })}
                    </div>
                    <div className="text-xs text-muted-ink mt-1">
                      {[t("def_id_label"), featuredItem.propertyId].filter(Boolean).join(" ")} &bull;{" "}
                      {!shouldHideResidentialSpecsSection(
                        featuredItem.propertyType,
                      ) && featuredItem.residentialSpecs?.bedrooms
                        ? [featuredItem.residentialSpecs.bedrooms, t("def_bhk_suffix")].filter(Boolean).join(" ")
                        : featuredItem.propertyType?.replace(/_/g, " ")}
                    </div>
                  </div>
                </div>

                <div className="pt-4 flex items-center gap-3">
                  {t("def_enquire_button") && (
                    <button
                      type="button"
                      onClick={() => setInquiryProperty(featuredItem)}
                      className="py-2 px-4 bg-brass hover:bg-brass-hover text-paper text-xs font-bold uppercase tracking-wider border border-brass shadow-hard-green-sm transition-colors cursor-pointer"
                    >
                      {t("def_enquire_button")}
                    </button>
                  )}
                  {t("def_view_details") && (
                    <Link
                      href={`/portal-properties/${featuredItem.slug || featuredItem.id}${agencyQuerySuffix}`}
                      className="py-2 px-4 bg-card-white text-ink-green text-xs font-bold uppercase tracking-wider border border-ink-green hover:bg-paper transition-colors"
                    >
                      {t("def_view_details")}
                    </Link>
                  )}
                </div>
              </div>
            </div>

            <div className="lg:col-span-4 flex flex-col gap-4">
              {initialProperties.slice(1, 3).map((sideItem) => (
                <div
                  key={sideItem.id}
                  className="bg-card-white border border-line p-4 hover:border-ink-green transition-colors flex flex-col justify-between"
                >
                  <div>
                    <span className="text-[9px] uppercase font-bold tracking-widest text-brass block">
                      {[
                        sideItem.propertyCategory,
                        [t("def_for_prefix"), sideItem.transactionType].filter(Boolean).join(" "),
                      ]
                        .filter(Boolean)
                        .join(" • ")}
                    </span>
                    <h4 className="font-serif text-base font-bold text-ink-green mt-1 line-clamp-1">
                      {sideItem.title}
                    </h4>
                    <p className="text-xs text-muted-ink mt-0.5 line-clamp-1">
                      {sideItem.location?.city || ""}
                    </p>
                    <div className="font-serif text-base font-bold text-brass mt-2">
                      {formatPropertyListingPrice({
                        transactionType: sideItem.transactionType,
                        pricing: sideItem.pricing,
                        areaUnit: sideItem.areaDetails?.areaUnit,
                      })}
                    </div>
                  </div>
                  <Link
                    href={`/portal-properties/${sideItem.slug || sideItem.id}${agencyQuerySuffix}`}
                    className="mt-3 text-xs font-bold uppercase tracking-wider text-ink-green hover:text-brass flex items-center gap-1"
                  >
                    {t("def_side_link") && <span>{t("def_side_link")}</span>}
                    <ChevronRight className="size-3" />
                  </Link>
                </div>
              ))}
              {initialProperties.length <= 1 &&
                (t("def_portfolio_title") || t("def_portfolio_text")) && (
                <div className="bg-card-white border border-line p-5 text-center text-muted-ink flex flex-col items-center justify-center h-full">
                  <Building
                    className="size-8 text-brass mb-2"
                    strokeWidth={1.5}
                  />
                  {t("def_portfolio_title") && (
                    <p className="text-xs font-semibold">{t("def_portfolio_title")}</p>
                  )}
                  {t("def_portfolio_text") && (
                    <p className="text-[11px] mt-1 text-muted-ink">{t("def_portfolio_text")}</p>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Blueprint divider */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 my-14">
        <div className="blueprint-divider" />
      </div>

      {/* 02 — Curated Property Register */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 my-10">
        {(t("def_register_eyebrow") || t("def_register_title") || sortOptions.length > 0) && (
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6 pb-2 border-b border-line">
          <div>
            {t("def_register_eyebrow") && (
              <span className="text-xs font-bold uppercase tracking-[0.14em] text-brass block">
                {t("def_register_eyebrow")}
              </span>
            )}
            {t("def_register_title") && (
              <h2 className="font-serif text-2xl sm:text-[32px] font-bold text-ink-green mt-1">
                {t("def_register_title")}
              </h2>
            )}
          </div>

          {sortOptions.length > 0 && (
            <div className="flex items-center gap-2">
              {t("def_sort_label") && (
                <label className="text-xs font-bold uppercase tracking-wider text-muted-ink">
                  {t("def_sort_label")}
                </label>
              )}
              <StyledSelect
                value={sortOrder}
                onChange={setSortOrder}
                ariaLabel={t("def_sort_label") || undefined}
                className="!w-auto min-w-[11rem] !rounded-full !py-2 text-xs"
                options={[
                  // "featured" is the default order; its option stays even when unnamed
                  { value: "featured", label: t("def_sort_featured") },
                  ...sortOptions,
                ]}
              />
            </div>
          )}
        </div>
        )}

        {sortedProperties.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {sortedProperties.map((prop) => (
              <PropertyCard
                key={prop.id}
                property={prop}
                agencySlug={agencySlug}
                onEnquireClick={(p) => setInquiryProperty(p)}
              />
            ))}
          </div>
        ) : (
          <div className="p-12 text-center bg-card-white border-2 border-dashed border-line">
            <Building
              className="size-12 mx-auto text-brass mb-3"
              strokeWidth={1.5}
            />
            {t("def_register_empty") && (
              <h3 className="font-serif text-lg font-bold text-ink-green">
                {t("def_register_empty")}
              </h3>
            )}
          </div>
        )}
      </section>

      {/* Latest Properties (For Sale / For Rent) */}
      <LatestPropertiesSection
        settings={settings}
        agencyQuerySuffix={agencyQuerySuffix}
        agencySlug={agencySlug}
        variant="classic"
        excludeIds={initialProperties.map((p) => p.id)}
      />

      {/* Blueprint divider */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 my-14">
        <div className="blueprint-divider" />
      </div>

      {/* 03 — Architectural Blueprint & Technical Verification */}
      {featuredItem && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 my-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-7">
              <InteractiveFloorMapViewer
                floorPlans={floorPlanSample}
                defaultPropertyTitle={featuredItem.title}
                propertyCategory={featuredItem.propertyCategory}
                propertyType={featuredItem.propertyType}
                carpetArea={featuredItem.areaDetails?.carpetArea || 1200}
                areaUnit={featuredItem.areaDetails?.areaUnit || "Sq. Ft."}
                bedrooms={featuredItem.residentialSpecs?.bedrooms}
                bathrooms={featuredItem.residentialSpecs?.bathrooms}
                furnishing={featuredItem.residentialSpecs?.furnishing}
                facing={featuredItem.residentialSpecs?.facing || "East"}
                city={featuredItem.location?.city || ""}
                amenities={featuredItem.amenities || []}
                propertyImages={featuredItem.media?.images || []}
              />
            </div>

            <div className="lg:col-span-5 space-y-6 pt-2">
              {(t("def_floor_eyebrow") || t("def_floor_title") || t("def_floor_text")) && (
                <div>
                  {t("def_floor_eyebrow") && (
                    <span className="text-xs font-bold uppercase tracking-[0.14em] text-brass block">
                      {t("def_floor_eyebrow")}
                    </span>
                  )}
                  {t("def_floor_title") && (
                    <h2 className="font-serif text-2xl sm:text-[32px] font-bold text-ink-green mt-1">
                      {t("def_floor_title")}
                    </h2>
                  )}
                  {t("def_floor_text") && (
                    <p className="text-xs sm:text-sm text-body-muted mt-3 leading-relaxed">
                      {t("def_floor_text")}
                    </p>
                  )}
                </div>
              )}

              <div className="space-y-4">
                {[
                  {
                    step: "01",
                    title: t("def_step1_title"),
                    desc: t("def_step1_desc"),
                  },
                  {
                    step: "02",
                    title: t("def_step2_title"),
                    desc: t("def_step2_desc"),
                  },
                  {
                    step: "03",
                    title: t("def_step3_title"),
                    desc: t("def_step3_desc"),
                  },
                ]
                  .filter((s) => s.title || s.desc)
                  .map((s) => (
                  <div
                    key={s.step}
                    className="flex items-start gap-4 p-3 bg-card-white border border-line"
                  >
                    <div className="size-[44px] bg-paper border border-ink-green text-ink-green font-serif text-xl font-bold flex items-center justify-center shrink-0">
                      {s.step}
                    </div>
                    <div>
                      {s.title && (
                        <h4 className="font-serif text-sm font-bold text-ink-green">
                          {s.title}
                        </h4>
                      )}
                      {s.desc && <p className="text-xs text-muted-ink mt-0.5">{s.desc}</p>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* About (short profile + Read more → About page) */}
      <HomeAboutSection settings={settings} agencyQuerySuffix={agencyQuerySuffix} variant="classic" />

      {/* Services, Business Verticals, Collaborations, Presence, Clients & Partners */}
      <HomeExtraSections settings={settings} variant="classic" />

      {/* Video Walkthroughs */}
      <SocialMediaShowcase
        items={videoItems}
        channelUrl={youtubeChannelUrl}
        eyebrow={t("def_videos_eyebrow")}
        heading={t("def_videos_heading")}
      />

      {/* Inquiry Modal */}
      <PropertyInquiryModal
        isOpen={Boolean(inquiryProperty)}
        onClose={() => setInquiryProperty(null)}
        property={
          inquiryProperty
            ? {
                id: inquiryProperty.id,
                title: inquiryProperty.title,
                propertyId: inquiryProperty.propertyId || "PROP",
                location: inquiryProperty.location,
                brochureUrl: inquiryProperty.media?.brochureUrl,
              }
            : null
        }
        adminId={adminId}
      />
    </>
  );
}
