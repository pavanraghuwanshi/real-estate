"use client";

import React from "react";
import { ExternalLink, Play } from "lucide-react";
import { useSiteText } from "@/components/portal/SiteTextProvider";
import {
  extractYouTubeVideoId,
  getInstagramEmbedUrl,
  getSocialPlatformLabel,
} from "@/lib/socialMediaUtils";

export interface SocialShowcaseItem {
  id: string;
  title: string;
  subtitle?: string;
  socialMediaUrl: string;
  fallbackImageUrl?: string;
}

interface SocialMediaShowcaseProps {
  items: SocialShowcaseItem[];
  channelUrl?: string;
  eyebrow?: string;
  heading?: string;
  compactSingle?: boolean;
  columns?: 4 | 5;
}

export function SocialMediaShowcase({
  items,
  channelUrl,
  eyebrow: eyebrowProp,
  heading: headingProp,
  compactSingle = false,
  columns = 4,
}: SocialMediaShowcaseProps) {
  const w = useSiteText();
  const eyebrow = eyebrowProp ?? w("pw_v_eyebrow");
  const heading = headingProp || w("pw_v_heading");
  const validItems = items.filter(
    (item) =>
      Boolean(item.socialMediaUrl) &&
      /^https?:\/\//i.test(item.socialMediaUrl.trim()),
  );

  if (validItems.length === 0) return null;

  const rawChannelUrl = channelUrl?.trim() || "";
  const validChannelUrl = rawChannelUrl
    ? /^https?:\/\//i.test(rawChannelUrl)
      ? rawChannelUrl
      : `https://${rawChannelUrl}`
    : "";

  return (
    <section
      className={
        compactSingle
          ? "bg-slate-950 text-white rounded-[28px] p-5"
          : "px-3 sm:px-5 mt-9 mb-2 sm:my-12"
      }
    >
      <div
        className={
          compactSingle
            ? "space-y-4"
            : "relative mx-auto max-w-[1400px] overflow-hidden rounded-[28px] sm:rounded-[36px] bg-slate-950 text-white px-4 sm:px-10 lg:px-14 py-5 sm:py-12 space-y-5 sm:space-y-8"
        }
      >
        {!compactSingle && (eyebrow || heading) && (
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              {eyebrow && (
                <span className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-white/80">
                  <Play className="size-3 fill-current" />
                  {eyebrow}
                </span>
              )}
              {heading && (
                <h2 className="mt-3 text-3xl sm:text-4xl font-semibold tracking-tight text-white">
                  {heading}
                </h2>
              )}
            </div>
          </div>
        )}

        <div
          className={
            compactSingle
              ? "grid grid-cols-1 max-w-md gap-4 items-stretch"
              : columns === 5
                ? "flex gap-3 overflow-x-auto snap-x snap-mandatory scroll-px-4 sm:scroll-px-0 -mx-4 px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:mx-0 sm:px-0 sm:grid sm:overflow-visible sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 sm:gap-4 items-stretch [&>*]:w-[78%] [&>*]:shrink-0 [&>*]:snap-start sm:[&>*]:w-auto"
                : "flex gap-3 overflow-x-auto snap-x snap-mandatory scroll-px-4 sm:scroll-px-0 -mx-4 px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:mx-0 sm:px-0 sm:grid sm:overflow-visible sm:grid-cols-2 lg:grid-cols-4 sm:gap-5 items-stretch [&>*]:w-[78%] [&>*]:shrink-0 [&>*]:snap-start sm:[&>*]:w-auto"
          }
        >
          {validItems.map((item) => {
            const ytId = extractYouTubeVideoId(item.socialMediaUrl);
            const instaEmbedUrl = getInstagramEmbedUrl(item.socialMediaUrl);
            const platformLabel = getSocialPlatformLabel(item.socialMediaUrl);

            if (ytId || instaEmbedUrl) {
              const iframeSrc = ytId
                ? `https://www.youtube.com/embed/${ytId}?rel=0`
                : instaEmbedUrl!;
              const ctaLabel = ytId
                ? "Watch on YouTube →"
                : "Watch on Instagram →";

              return (
                <div
                  key={item.id}
                  className="bg-white/5 border border-white/10 rounded-[22px] overflow-hidden flex flex-col h-full hover:bg-white/10 transition-colors"
                >
                  <div
                    style={{
                      left: 0,
                      width: "100%",
                      height: 0,
                      position: "relative",
                      paddingBottom: "56.25%",
                    }}
                    className="bg-black overflow-hidden"
                  >
                    <iframe
                      src={iframeSrc}
                      title={item.title}
                      style={{
                        top: 0,
                        left: 0,
                        width: "100%",
                        height: "100%",
                        position: "absolute",
                        border: 0,
                      }}
                      allowFullScreen
                      scrolling="no"
                      allow="accelerometer *; clipboard-write *; encrypted-media *; gyroscope *; picture-in-picture *; web-share *;"
                      referrerPolicy="strict-origin"
                      loading="lazy"
                    />
                  </div>
                  <div className="p-4 text-left flex-1 flex flex-col justify-between">
                    <div>
                      <h3 className="text-sm font-bold text-white line-clamp-2 leading-snug">
                        {item.title}
                      </h3>
                      {item.subtitle && (
                        <p className="text-xs text-zinc-400 mt-1 line-clamp-1">
                          {item.subtitle}
                        </p>
                      )}
                    </div>
                    <a
                      href={item.socialMediaUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-3 text-xs font-bold text-white/80 hover:text-white transition-colors inline-flex items-center justify-center gap-1"
                    >
                      <span>{ctaLabel}</span>
                    </a>
                  </div>
                </div>
              );
            }

            return (
              <a
                key={item.id}
                href={item.socialMediaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="bg-white/5 border border-white/10 hover:bg-white/10 rounded-[22px] overflow-hidden flex flex-col h-full group transition-all"
              >
                <div
                  style={{
                    left: 0,
                    width: "100%",
                    height: 0,
                    position: "relative",
                    paddingBottom: "56.25%",
                  }}
                  className="bg-zinc-900 overflow-hidden"
                >
                  {item.fallbackImageUrl ? (
                    <img
                      src={item.fallbackImageUrl}
                      alt={item.title}
                      className="absolute inset-0 w-full h-full object-cover"
                    />
                  ) : (
                    <div className="absolute inset-0 w-full h-full bg-gradient-to-br from-zinc-800 to-zinc-950 flex items-center justify-center">
                      <span className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                        {platformLabel}
                      </span>
                    </div>
                  )}
                  <div className="absolute inset-0 bg-black/25 group-hover:bg-black/15 transition-colors flex items-center justify-center">
                    <div className="size-14 rounded-full bg-white/90 backdrop-blur text-slate-950 flex items-center justify-center shadow-lg transition-transform duration-200 group-hover:scale-110">
                      <Play className="size-5 fill-current ml-0.5" />
                    </div>
                  </div>
                </div>
                <div className="p-4 text-left flex-1 flex flex-col justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-white line-clamp-2 leading-snug">
                      {item.title}
                    </h3>
                    {item.subtitle && (
                      <p className="text-xs text-zinc-400 mt-1 line-clamp-1">
                        {item.subtitle}
                      </p>
                    )}
                  </div>
                  <div className="mt-3 text-xs font-bold text-white/80 group-hover:text-white transition-colors">
                    {w("pw_v_view_post")}
                  </div>
                </div>
              </a>
            );
          })}
        </div>

        {validChannelUrl && (
          <div className="flex justify-end pt-2">
            <a
              href={validChannelUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-slate-900 hover:bg-brass hover:text-white transition-colors"
            >
              <span>{w("pw_v_channel")}</span>
              <ExternalLink className="size-3.5" />
            </a>
          </div>
        )}
      </div>
    </section>
  );
}
