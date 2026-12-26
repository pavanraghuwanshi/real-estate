"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Play,
  Quote,
  X,
  ExternalLink,
  ArrowRight,
  CheckCircle2,
} from "lucide-react";
import { FaYoutube, FaInstagram } from "react-icons/fa6";
import {
  extractYouTubeVideoId,
  getYouTubeThumbnailUrl,
  getInstagramEmbedUrl,
  getSocialPlatformLabel,
} from "@/lib/socialMediaUtils";
import { appendTenantQuery } from "@/lib/portalUtils";
import { motion } from "motion/react";
import { GlassStat, PageHero, Reveal } from "@/components/portal/site-ui";
import { GoogleReviewCard } from "@/components/portal/GoogleReviewCard";
import { useSiteText } from "@/components/portal/SiteTextProvider";
import { menuPageHeading } from "@/lib/siteContent";

export interface TestimonialItem {
  name: string;
  designation?: string;
  company?: string;
  description: string;
  details?: string;
  videoUrl?: string;
  imageUrl?: string;
  cardStyle?: "auto" | "video" | "dark_quote" | "split_accent";
}

interface PortalTestimonialsClientProps {
  agencyBranding?: {
    adminId: string;
    agencyName: string;
    agencySlug: string;
    customDomain?: string;
    settings?: any;
  } | null;
}

function getInitials(name?: string) {
  if (!name) return "CL";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "CL";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatRoleLine(designation: string | undefined, company: string | undefined, fallback: string) {
  const d = designation?.trim();
  const c = company?.trim();
  if (d && c) return `${d} · ${c}`;
  return d || c || fallback;
}

export function PortalTestimonialsClient({
  agencyBranding,
}: PortalTestimonialsClientProps) {
  const agency = agencyBranding?.agencySlug || undefined;
  const adminId = agencyBranding?.adminId || undefined;
  const tenant = agencyBranding?.customDomain
    ? {}
    : agency
      ? { agency }
      : adminId
        ? { adminId }
        : {};

  const settings = agencyBranding?.settings;
  const displayName =
    settings?.branding?.companyName ||
    agencyBranding?.agencyName ||
    "Real Estate Agency";
  const w = useSiteText();

  const rawTestimonials: TestimonialItem[] = useMemo(() => {
    const list = Array.isArray(settings?.testimonials)
      ? settings.testimonials
      : [];
    return list.filter(
      (item: any) =>
        item &&
        (item.name?.trim() || item.description?.trim() || item.videoUrl?.trim()),
    );
  }, [settings?.testimonials]);

  const [filter, setFilter] = useState<"all" | "video" | "written">("all");
  const [activeTestimonial, setActiveTestimonial] =
    useState<TestimonialItem | null>(null);

  const hasVideos = rawTestimonials.some((t) => Boolean(t.videoUrl?.trim()));
  const hasWritten = rawTestimonials.some((t) => !t.videoUrl?.trim());

  const filteredTestimonials = useMemo(() => {
    if (filter === "video") {
      return rawTestimonials.filter((t) => Boolean(t.videoUrl?.trim()));
    }
    if (filter === "written") {
      return rawTestimonials.filter((t) => !t.videoUrl?.trim());
    }
    return rawTestimonials;
  }, [rawTestimonials, filter]);

  const resolveStyle = (
    item: TestimonialItem,
    index: number,
  ): "video" | "dark_quote" | "split_accent" => {
    if (
      item.cardStyle === "video" ||
      item.cardStyle === "dark_quote" ||
      item.cardStyle === "split_accent"
    ) {
      return item.cardStyle;
    }
    const pattern: Array<"video" | "dark_quote" | "split_accent"> = [
      "video",
      "dark_quote",
      "split_accent",
    ];
    const picked = pattern[index % 3];
    if (picked === "video" && !item.videoUrl?.trim() && !item.imageUrl?.trim()) {
      return "dark_quote";
    }
    return picked;
  };

  const renderPlatformBadge = (url?: string) => {
    if (!url) return null;
    const lower = url.toLowerCase();
    if (lower.includes("youtube.com") || lower.includes("youtu.be")) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-600 text-white shadow-xs">
          <FaYoutube className="size-3" />
          YouTube
        </span>
      );
    }
    if (lower.includes("instagram.com") || lower.includes("instagr.am")) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-gradient-to-r from-pink-600 to-amber-500 text-white shadow-xs">
          <FaInstagram className="size-3" />
          Instagram
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-ink-green text-paper shadow-xs">
        <Play className="size-2.5" />
        {w("pw_r_badge_video")}
      </span>
    );
  };

  // own menu: the link that opened this page can set its own heading (Navbar Control)
  const menuHeading = menuPageHeading(settings, "/portal-testimonials", {});

  return (
    <div className="pb-10 min-h-[70vh]">
      <PageHero
        crumbs={[
          { label: w("pw_crumb_home"), href: appendTenantQuery("/portal-properties", tenant) },
          { label: w("pw_r_crumb") },
        ]}
        eyebrow={w("pw_r_eyebrow") || undefined}
        title={
          menuHeading?.title || (
            <>
              {w("pw_r_title")} <span className="font-light">{w("pw_r_title_light")}</span>
            </>
          )
        }
        subtitle={(menuHeading?.text === "-" ? "" : menuHeading?.text || w("pw_r_subtitle", { company: displayName })) || undefined}
        aside={
          rawTestimonials.length > 0 ? (
            <div className="flex flex-col items-end gap-3">
              <GlassStat value={rawTestimonials.length} label={w("pw_r_stat_stories")} />
              {hasVideos && (
                <GlassStat
                  value={rawTestimonials.filter((t) => t.videoUrl?.trim()).length}
                  label={w("pw_r_stat_videos")}
                />
              )}
            </div>
          ) : undefined
        }
      />

      {rawTestimonials.length > 0 && hasVideos && hasWritten && (
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 mt-8 flex flex-wrap gap-2">
          {[
            { id: "all" as const, label: w("pw_r_tab_all", { n: rawTestimonials.length }) },
            { id: "video" as const, label: w("pw_r_tab_video") },
            { id: "written" as const, label: w("pw_r_tab_written") },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`rounded-full px-5 py-2.5 text-sm font-semibold transition-all cursor-pointer border ${
                filter === tab.id
                  ? "bg-slate-900 text-white border-slate-900 shadow-md"
                  : "bg-white text-slate-600 border-slate-200 hover:border-slate-400"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}

      {/* Testimonials Showcase Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8">
        {filteredTestimonials.length === 0 ? (
          <div className="bg-white border border-dashed border-slate-300 rounded-[32px] p-10 sm:p-14 text-center max-w-2xl mx-auto">
            <div className="size-12 rounded-full bg-paper border border-line flex items-center justify-center mx-auto mb-4 text-brass">
              <Quote className="size-5" />
            </div>
            <h2 className="font-serif text-2xl font-bold text-ink-green">
              {w("pw_r_empty_title")}
            </h2>
            <p className="text-sm text-muted-ink mt-2 leading-relaxed">
              {w("pw_r_empty_text", { company: displayName })}
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <Link
                href={appendTenantQuery("/portal-listings", tenant)}
                className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold bg-slate-900 text-white hover:bg-ink-green transition"
              >
                {w("pw_r_empty_btn1")}
                <ArrowRight className="size-3.5" />
              </Link>
              <Link
                href={appendTenantQuery("/portal-contact", tenant)}
                className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold bg-white text-slate-900 border border-slate-300 hover:border-slate-900 transition"
              >
                {w("pw_r_empty_btn2")}
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-7 items-stretch">
            {filteredTestimonials.map((item, idx) => {
              const style = resolveStyle(item, idx);
              const ytId = extractYouTubeVideoId(item.videoUrl);
              const thumbUrl =
                item.imageUrl?.trim() ||
                (ytId ? getYouTubeThumbnailUrl(ytId) : "");
              const roleLine = formatRoleLine(item.designation, item.company, w("pw_r_verified"));
              const hasVideoLink = Boolean(item.videoUrl?.trim());

              if (style === "video") {
                return (
                  <Reveal key={`r-${item.name}-${idx}`} delay={Math.min(idx, 5) * 0.05}><article
                    
                    onClick={() => setActiveTestimonial(item)}
                    className="group relative h-full rounded-[28px] overflow-hidden border border-line bg-ink-green min-h-[380px] flex flex-col justify-between shadow-sm  cursor-pointer"
                  >
                    {/* Background Media */}
                    {thumbUrl ? (
                      <img
                        src={thumbUrl}
                        alt={item.name || "Client Testimonial"}
                        className="absolute inset-0 w-full h-full object-cover"
                      />
                    ) : (
                      <div className="absolute inset-0 bg-gradient-to-br from-ink-green via-deep-green to-slate-900" />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-black/20" />

                    {/* Top Badge & Description Snippet */}
                    <div className="relative z-10 p-5 flex items-start justify-between gap-2">
                      {hasVideoLink ? (
                        renderPlatformBadge(item.videoUrl)
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-white/90 text-ink-green">
                          <CheckCircle2 className="size-3 text-brass" />
                          {w("pw_r_verified")}
                        </span>
                      )}
                      {item.details && (
                        <span className="px-2.5 py-1 rounded-full text-[10px] font-semibold bg-black/55 text-white/90 backdrop-blur-xs line-clamp-1 max-w-[180px]">
                          {item.details}
                        </span>
                      )}
                    </div>

                    {/* Center Quote Preview when no thumbnail */}
                    {!thumbUrl && item.description && (
                      <div className="relative z-10 px-6 my-auto">
                        <Quote className="size-6 text-brass mb-2 opacity-80" />
                        <p className="text-sm text-white/95 leading-relaxed line-clamp-5">
                          &ldquo;{item.description}&rdquo;
                        </p>
                      </div>
                    )}

                    {/* Bottom Floating Pill + Description */}
                    <div className="relative z-10 p-5 space-y-3">
                      {thumbUrl && item.description && (
                        <p className="text-xs text-white/95 line-clamp-2 px-1.5 leading-relaxed drop-shadow-xs">
                          &ldquo;{item.description}&rdquo;
                        </p>
                      )}
                      <div className="bg-white/95 backdrop-blur-xs rounded-full p-2 pr-4 flex items-center gap-3 shadow-md group-hover:bg-white transition">
                        <span className="size-10 rounded-full bg-ink-green text-paper flex items-center justify-center shrink-0 shadow-xs group-hover:bg-brass transition-colors">
                          {hasVideoLink ? (
                            <Play className="size-4 fill-current ml-0.5" />
                          ) : (
                            <Quote className="size-4" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 truncate">
                            {item.name || w("pw_r_verified")}
                          </div>
                          <div className="text-[11px] text-slate-600 truncate">
                            {roleLine}
                          </div>
                        </div>
                      </div>
                    </div>
                  </article></Reveal>
                );
              }

              if (style === "dark_quote") {
                return (
                  <Reveal key={`r-${item.name}-${idx}`} delay={Math.min(idx, 5) * 0.05}><article
                    
                    onClick={() => setActiveTestimonial(item)}
                    className="group h-full rounded-[28px] p-6 sm:p-7 bg-deep-green text-paper border border-ink-green/30 min-h-[380px] flex flex-col justify-between shadow-sm  cursor-pointer"
                  >
                    <div className="space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <Quote className="size-6 text-brass/90 shrink-0" />
                        {hasVideoLink && renderPlatformBadge(item.videoUrl)}
                      </div>

                      <p className="text-sm sm:text-[15px] text-paper/95 leading-relaxed">
                        {item.description}
                      </p>

                      {item.details && (
                        <div className="pt-2">
                          <span className="inline-block px-3 py-1 rounded-full text-[11px] font-medium bg-white/10 text-paper/90 border border-white/15">
                            {item.details}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="pt-5 mt-5 border-t border-white/15 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        {thumbUrl ? (
                          <img
                            src={thumbUrl}
                            alt={item.name || "Client"}
                            className="size-10 rounded-full object-cover border border-brass/60 shrink-0"
                          />
                        ) : (
                          <div className="size-10 rounded-full bg-brass text-paper font-bold text-xs flex items-center justify-center shrink-0">
                            {getInitials(item.name)}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-paper truncate">
                            {item.name || w("pw_r_verified")}
                          </div>
                          <div className="text-[11px] text-paper/75 truncate">
                            {roleLine}
                          </div>
                        </div>
                      </div>

                      {hasVideoLink && (
                        <span className="size-9 rounded-full bg-white/10 group-hover:bg-brass text-paper flex items-center justify-center shrink-0 transition">
                          <Play className="size-3.5 fill-current ml-0.5" />
                        </span>
                      )}
                    </div>
                  </article></Reveal>
                );
              }

              // style === "split_accent"
              return (
                <Reveal key={`r-${item.name}-${idx}`} delay={Math.min(idx, 5) * 0.05}><article
                  
                  onClick={() => setActiveTestimonial(item)}
                  className="group h-full rounded-[28px] overflow-hidden border border-line bg-brass text-paper min-h-[380px] flex flex-col shadow-sm  cursor-pointer"
                >
                  {/* Top Portrait / Video Preview */}
                  <div className="relative h-52 bg-slate-200 overflow-hidden shrink-0">
                    {thumbUrl ? (
                      <img
                        src={thumbUrl}
                        alt={item.name || "Client"}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-ink-green to-deep-green flex items-center justify-center">
                        <span className="font-serif text-4xl font-bold text-paper/85">
                          {getInitials(item.name)}
                        </span>
                      </div>
                    )}
                    {hasVideoLink && (
                      <div className="absolute inset-0 bg-black/20 flex items-center justify-center">
                        <span className="size-12 rounded-full bg-white/95 text-ink-green flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                          <Play className="size-5 fill-current ml-0.5" />
                        </span>
                      </div>
                    )}
                    {hasVideoLink && (
                      <div className="absolute top-3 left-3">
                        {renderPlatformBadge(item.videoUrl)}
                      </div>
                    )}
                  </div>

                  {/* Bottom Accent Panel */}
                  <div className="p-6 flex-1 flex flex-col justify-between gap-4">
                    <div className="space-y-2.5">
                      <p className="text-sm text-paper leading-relaxed line-clamp-5 font-medium">
                        {item.description}
                      </p>
                      {item.details && (
                        <p className="text-[11px] text-paper/90 bg-black/15 px-2.5 py-1 rounded-md inline-block">
                          {item.details}
                        </p>
                      )}
                    </div>

                    <div className="pt-2 border-t border-white/20">
                      <div className="text-sm font-bold text-paper">
                        {item.name || w("pw_r_verified")}
                      </div>
                      <div className="text-[11px] text-paper/85">
                        {roleLine}
                      </div>
                    </div>
                  </div>
                </article></Reveal>
              );
            })}
          </div>
        )}

        {(settings?.googleReview?.qrImageUrl || settings?.googleReview?.reviewUrl) && (
          <div className="mt-10">
            <GoogleReviewCard
              qrImageUrl={settings?.googleReview?.qrImageUrl}
              reviewUrl={settings?.googleReview?.reviewUrl}
              companyName={displayName}
              heading={settings?.googleReview?.heading}
              description={settings?.googleReview?.description}
            />
          </div>
        )}
      </section>

      {/* Interactive Story & Video Modal */}
      {activeTestimonial && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4"
          style={{ perspective: 1400 }}
          onClick={() => setActiveTestimonial(null)}
        >
          <motion.div
            initial={{ opacity: 0, rotateX: 16, y: 30, scale: 0.96 }}
            animate={{ opacity: 1, rotateX: 0, y: 0, scale: 1 }}
            transition={{ type: "spring", stiffness: 260, damping: 26 }}
            className="bg-white rounded-[32px] max-w-2xl w-full overflow-hidden shadow-[0_40px_100px_-30px_rgba(0,0,0,0.6)] max-h-[90vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="font-serif text-lg font-bold text-ink-green truncate">
                  {activeTestimonial.name || "Client Testimonial"}
                </h3>
                <p className="text-xs text-muted-ink truncate">
                  {formatRoleLine(
                    activeTestimonial.designation,
                    activeTestimonial.company,
                    w("pw_r_verified"),
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTestimonial(null)}
                className="grid size-9 place-items-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200 transition cursor-pointer"
                aria-label="Close modal"
              >
                <X className="size-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              {(() => {
                const videoUrl = activeTestimonial.videoUrl?.trim();
                if (!videoUrl) return null;

                const ytId = extractYouTubeVideoId(videoUrl);
                if (ytId) {
                  return (
                    <div className="aspect-video w-full rounded-xl overflow-hidden bg-black border border-line">
                      <iframe
                        src={`https://www.youtube.com/embed/${ytId}?autoplay=1&rel=0`}
                        title={activeTestimonial.name || "YouTube Testimonial"}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                        className="w-full h-full border-0"
                      />
                    </div>
                  );
                }

                const igEmbed = getInstagramEmbedUrl(videoUrl);
                if (igEmbed) {
                  return (
                    <div className="w-full rounded-xl overflow-hidden bg-paper border border-line">
                      <iframe
                        src={igEmbed}
                        title={
                          activeTestimonial.name || "Instagram Testimonial"
                        }
                        className="w-full h-[440px] border-0"
                        allowFullScreen
                      />
                    </div>
                  );
                }

                return (
                  <a
                    href={videoUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-ink-green text-paper text-xs font-bold hover:bg-deep-green transition"
                  >
                    <ExternalLink className="size-4" />
                    {w("pw_r_watch", { platform: getSocialPlatformLabel(videoUrl) })}
                  </a>
                );
              })()}

              {activeTestimonial.description && (
                <div className="bg-paper border border-line rounded-xl p-4">
                  <Quote className="size-4 text-brass mb-1.5" />
                  <p className="text-sm text-ink leading-relaxed whitespace-pre-line">
                    {activeTestimonial.description}
                  </p>
                </div>
              )}

              {activeTestimonial.details && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs bg-ink-green/5 border border-ink-green/15 rounded-lg px-3.5 py-2.5 text-ink-green font-medium">
                  <span>{activeTestimonial.details}</span>
                </div>
              )}

              {activeTestimonial.videoUrl?.trim() && (
                <div className="flex justify-end">
                  <a
                    href={activeTestimonial.videoUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-brass hover:underline"
                  >
                    <ExternalLink className="size-3.5" />
                    {w("pw_r_open", { platform: getSocialPlatformLabel(activeTestimonial.videoUrl) })}
                  </a>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}
