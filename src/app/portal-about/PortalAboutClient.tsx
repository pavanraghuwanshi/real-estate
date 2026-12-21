"use client";

import React from "react";
import Link from "next/link";
import {
  ShieldCheck,
  Award,
  Target,
  Compass,
  ArrowRight,
  Phone,
  MapPin,
  CheckCircle2,
} from "lucide-react";
import { appendTenantQuery } from "@/lib/portalUtils";
import { getOfficeBranches, officeBranchMapsLink } from "@/lib/officeBranches";
import { getSiteContent } from "@/lib/siteContent";
import { getSiteText } from "@/lib/siteText";
import { BadgeRow } from "@/components/portal/SiteContentBlocks";
import {
  Eyebrow,
  PageHero,
  Reveal,
  SectionHeading,
  Tilt3D,
  tint,
} from "@/components/portal/site-ui";

interface PortalAboutClientProps {
  agencyBranding?: {
    adminId: string;
    agencyName: string;
    agencySlug: string;
    customDomain?: string;
    settings?: any;
  } | null;
}

export function PortalAboutClient({ agencyBranding }: PortalAboutClientProps) {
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
  const about = settings?.aboutUs || {};

  const displayName =
    settings?.branding?.companyName ||
    agencyBranding?.agencyName ||
    "Real Estate Agency";
  const w = getSiteText(settings, { company: displayName });
  const badgeText = settings?.regulatory?.badgeText?.trim() || "";
  const registrationNumber = settings?.regulatory?.registrationNumber?.trim() || "";

  const eyebrow = about.eyebrowText?.trim() || "";
  const headline = about.headline?.trim() || "";
  const story = about.story?.trim() || "";

  const missionTitle = about.missionTitle?.trim() || "";
  const missionDesc = about.missionDescription?.trim() || "";
  const visionTitle = about.visionTitle?.trim() || "";
  const visionDesc = about.visionDescription?.trim() || "";

  const stats = [
    { label: w("pw_stat_years"), value: about.yearsExperience?.trim() || "" },
    { label: w("pw_stat_sold"), value: about.propertiesSoldCount?.trim() || "" },
    { label: w("pw_stat_clients"), value: about.happyClientsCount?.trim() || "" },
    { label: w("pw_stat_team"), value: about.teamSizeCount?.trim() || "" },
  ].filter((s) => Boolean(s.value));

  const highlights = Array.isArray(about.highlights)
    ? about.highlights.filter(
        (h: any) => h && (h.title?.trim() || h.description?.trim()),
      )
    : [];

  // Signature Showcase extras (values, founder, group, affiliations, badges)
  const extra = getSiteContent(settings).about;
  const founder = extra.founder;
  const hasFounder = Boolean(founder.name || founder.bio);
  const hasValues = Boolean(extra.values.title || extra.values.chips.length || extra.values.text);

  const bannerImageUrl = about.bannerImageUrl?.trim() || "";
  const contactPhone = settings?.contact?.phone || "";
  const contactAddress = settings?.contact?.address || "";
  const contactCity = settings?.contact?.city || "";
  const officeBranches = getOfficeBranches(settings);

  return (
    <div className="pb-10">
      <PageHero
        crumbs={[
          { label: w("pw_crumb_home"), href: appendTenantQuery("/portal-properties", tenant) },
          { label: w("pw_about_crumb") },
        ]}
        eyebrow={eyebrow || w("pw_about_eyebrow") || undefined}
        title={headline || w("pw_about_title")}
        subtitle={
          badgeText || registrationNumber ? (
            <span className="inline-flex max-w-full items-start sm:items-center gap-2 rounded-[14px] sm:rounded-full bg-white/15 border border-white/25 backdrop-blur px-3.5 py-1.5 text-xs font-semibold">
              <ShieldCheck className="size-4 shrink-0" strokeWidth={1.8} />
              <span className="min-w-0 break-words">
                {badgeText}
                {registrationNumber ? (
                  <span className="whitespace-nowrap">{badgeText ? " · " : ""}{registrationNumber}</span>
                ) : null}
              </span>
            </span>
          ) : undefined
        }
        asideTilt={false}
        // the stat cards below overlap the hero's bottom edge: keep room for them
        overlapBottom={stats.length > 0}
        aside={
          bannerImageUrl ? (
            <div className="overflow-hidden rounded-[28px] border border-white/25 shadow-[0_30px_70px_-20px_rgba(0,0,0,0.5)]">
              <img
                src={bannerImageUrl}
                alt={`${displayName} office`}
                className="aspect-[4/3] w-full object-cover"
              />
            </div>
          ) : undefined
        }
      />

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Stats */}
        {stats.length > 0 && (
          <div className="relative z-10 -mt-10 grid grid-cols-2 lg:grid-cols-4 gap-3">
            {stats.map((stat, idx) => (
              <Reveal key={idx} delay={idx * 0.06}>
                <Tilt3D className="h-full rounded-[24px]">
                  <div className="h-full rounded-[24px] bg-white border border-slate-200/70 px-6 py-5 shadow-[0_24px_50px_-28px_rgba(15,23,42,0.4)]">
                    <div className="text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900">
                      {stat.value}
                    </div>
                    <div className="mt-1 text-xs sm:text-sm text-slate-500">{stat.label}</div>
                  </div>
                </Tilt3D>
              </Reveal>
            ))}
          </div>
        )}

        {/* Story + credentials */}
        <section className="mt-16 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {story && (
            <Reveal className="lg:col-span-8">
              <div className="rounded-[32px] bg-white border border-slate-200/70 p-7 sm:p-10">
                {w("pw_about_story_label") && <Eyebrow>{w("pw_about_story_label")}</Eyebrow>}
                <h2 className="mt-3 text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900">
                  {w("pw_about_story_title")}
                </h2>
                <p className="mt-5 text-[15px] sm:text-base leading-relaxed text-slate-600 whitespace-pre-line">
                  {story}
                </p>
                <BadgeRow badges={extra.badges} className="mt-6" />
              </div>
            </Reveal>
          )}

          <Reveal className={story ? "lg:col-span-4" : "lg:col-span-12"} delay={0.1}>
            <aside
              className="rounded-[32px] p-7 text-white space-y-5"
              style={{
                background:
                  "radial-gradient(ellipse at 90% 0%, color-mix(in srgb, var(--brass) 45%, transparent), transparent 60%), linear-gradient(135deg, var(--deep-green), var(--ink-green))",
              }}
            >
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-white/70">
                <Award className="size-4" strokeWidth={1.8} />
                {w("pw_about_visit")}
              </div>
              <div className="text-xl font-semibold">{displayName}</div>
              {(contactAddress || contactCity) && (
                <div className="flex items-start gap-3 text-sm text-white/85">
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-white/15">
                    <MapPin className="size-4" />
                  </span>
                  <span className="pt-1.5 whitespace-pre-line">
                    {officeBranches.length > 0 && (
                      <span className="block text-xs font-semibold text-white/60">{w("pw_head_office")}</span>
                    )}
                    {contactAddress}
                    {contactCity && !contactAddress.includes(contactCity) ? `, ${contactCity}` : ""}
                  </span>
                </div>
              )}
              {officeBranches.length > 0 && (
                <div className="space-y-3 border-t border-white/15 pt-4">
                  <div className="text-xs font-semibold uppercase tracking-[0.16em] text-white/60">
                    {w("pw_about_branches")}
                  </div>
                  {officeBranches.map((b, idx) => (
                    <a
                      key={`${b.name}-${idx}`}
                      href={officeBranchMapsLink(b)}
                      target="_blank"
                      rel="noreferrer"
                      className="block text-sm text-white/85 hover:text-white"
                    >
                      <span className="block font-semibold">{b.name || w("pw_c_branch")}</span>
                      <span className="block whitespace-pre-line text-white/70">{b.address}</span>
                    </a>
                  ))}
                </div>
              )}
              {contactPhone && (
                <a href={`tel:${contactPhone}`} className="flex items-center gap-3 text-sm font-semibold">
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-white/15">
                    <Phone className="size-4" />
                  </span>
                  {contactPhone}
                </a>
              )}
              <div className="flex flex-col gap-2 pt-2">
                <Link
                  href={appendTenantQuery("/portal-listings", tenant)}
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-white px-5 py-3 text-sm font-semibold text-slate-900 hover:bg-brass hover:text-white transition-colors"
                >
                  {w("pw_about_browse")} <ArrowRight className="size-4" />
                </Link>
                <Link
                  href={appendTenantQuery("/portal-contact", tenant)}
                  className="inline-flex items-center justify-center gap-2 rounded-full border border-white/40 px-5 py-3 text-sm font-semibold hover:bg-white/10 transition-colors"
                >
                  {w("pw_about_contact")}
                </Link>
              </div>
            </aside>
          </Reveal>
        </section>

        {/* Mission & vision */}
        {(missionTitle || missionDesc || visionTitle || visionDesc) && (
          <section className="mt-16 grid grid-cols-1 md:grid-cols-2 gap-5">
            {[
              { show: missionTitle || missionDesc, Icon: Target, title: missionTitle || w("pw_about_mission"), desc: missionDesc },
              { show: visionTitle || visionDesc, Icon: Compass, title: visionTitle || w("pw_about_vision"), desc: visionDesc },
            ]
              .filter((c) => c.show)
              .map(({ Icon, title, desc }, idx) => (
                <Reveal key={title} delay={idx * 0.08}>
                  <Tilt3D className="h-full rounded-[28px]">
                    <div className="h-full rounded-[28px] bg-white border border-slate-200/70 p-7 sm:p-8">
                      <span className="grid size-12 place-items-center rounded-full bg-slate-900 text-white">
                        <Icon className="size-5" strokeWidth={1.8} />
                      </span>
                      <h3 className="mt-5 text-2xl font-semibold tracking-tight text-slate-900">{title}</h3>
                      {desc && <p className="mt-2 text-[15px] leading-relaxed text-slate-600">{desc}</p>}
                    </div>
                  </Tilt3D>
                </Reveal>
              ))}
          </section>
        )}

        {/* What we stand for */}
        {hasValues && (
          <section className="mt-12 sm:mt-16">
            <Reveal>
              <div className="rounded-[32px] p-7 sm:p-10" style={{ background: tint(6) }}>
                <Eyebrow>{extra.values.title || w("pw_about_values")}</Eyebrow>
                {extra.values.chips.length > 0 && (
                  <div className="mt-5 flex flex-wrap gap-2 sm:gap-2.5">
                    {extra.values.chips.map((c) => (
                      <span key={c} className="rounded-full bg-white border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-800">
                        {c}
                      </span>
                    ))}
                  </div>
                )}
                {extra.values.text && (
                  <p className="mt-5 max-w-3xl text-[15px] sm:text-base leading-relaxed text-slate-600 whitespace-pre-line">
                    {extra.values.text}
                  </p>
                )}
              </div>
            </Reveal>
          </section>
        )}

        {/* Founder */}
        {hasFounder && (
          <section className="mt-12 sm:mt-16">
            <Reveal>
              <div className="grid grid-cols-1 md:grid-cols-12 gap-6 sm:gap-10 items-start rounded-[32px] bg-white border border-slate-200/70 p-6 sm:p-10">
                {founder.photoUrl && (
                  <div className="md:col-span-4">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={founder.photoUrl}
                      alt={founder.name || w("pw_about_founder")}
                      className="aspect-[4/5] w-full max-w-sm rounded-[24px] object-cover"
                      loading="lazy"
                    />
                  </div>
                )}
                <div className={founder.photoUrl ? "md:col-span-8" : "md:col-span-12"}>
                  <Eyebrow>{founder.eyebrow || w("pw_about_founder")}</Eyebrow>
                  {founder.name && (
                    <h2 className="mt-3 text-2xl sm:text-4xl font-semibold tracking-tight text-slate-900">{founder.name}</h2>
                  )}
                  {founder.role && <div className="mt-1 text-sm font-semibold" style={{ color: "var(--brass)" }}>{founder.role}</div>}
                  {founder.bio && (
                    <div className="mt-5 space-y-4 text-[15px] sm:text-base leading-relaxed text-slate-600">
                      {founder.bio.split(/\n\s*\n/).map((para, idx) => (
                        <p key={idx} className="whitespace-pre-line">{para.trim()}</p>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </Reveal>
          </section>
        )}

        {/* Group */}
        {(extra.group.title || extra.group.text) && (
          <section className="mt-12 sm:mt-16">
            <Reveal>
              <div
                className="rounded-[32px] p-7 sm:p-10 text-white"
                style={{
                  background:
                    "radial-gradient(ellipse at 90% 0%, color-mix(in srgb, var(--brass) 45%, transparent), transparent 60%), linear-gradient(135deg, var(--deep-green), var(--ink-green))",
                }}
              >
                <Eyebrow light>{extra.group.title || `The ${displayName} Group`}</Eyebrow>
                {extra.group.text && (
                  <p className="mt-5 max-w-4xl text-[15px] sm:text-lg leading-relaxed text-white/85 whitespace-pre-line">
                    {extra.group.text}
                  </p>
                )}
              </div>
            </Reveal>
          </section>
        )}

        {/* Highlights */}
        {highlights.length > 0 && (
          <section className="mt-20">
            <SectionHeading
              eyebrow={w("pw_about_why_label") || undefined}
              title={w("pw_about_why_title")}
            />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {highlights.map((item: any, idx: number) => (
                <Reveal key={idx} delay={Math.min(idx, 5) * 0.06}>
                  <Tilt3D className="h-full rounded-[28px]">
                    <div
                      className="h-full rounded-[28px] p-7"
                      style={{ background: tint(6) }}
                    >
                      <span className="text-5xl font-semibold tracking-tight" style={{ color: "var(--brass)" }}>
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      {item.title && (
                        <h3 className="mt-4 flex items-center gap-2 text-lg font-semibold text-slate-900">
                          <CheckCircle2 className="size-5 shrink-0 text-emerald-600" />
                          {item.title}
                        </h3>
                      )}
                      {item.description && (
                        <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.description}</p>
                      )}
                    </div>
                  </Tilt3D>
                </Reveal>
              ))}
            </div>
          </section>
        )}

        {/* Memberships & affiliations */}
        {extra.affiliations.length > 0 && (
          <section className="mt-12 sm:mt-16">
            <div className="rounded-[28px] bg-white border border-slate-200/70 p-6 sm:p-8">
              <div className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
                {extra.affiliationsTitle || w("pw_about_members")}
              </div>
              <div className="mt-4 flex flex-wrap gap-2.5">
                {extra.affiliations.map((a) => (
                  <span key={a} className="inline-flex items-center gap-2 rounded-full border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-800">
                    <Award className="size-4 shrink-0" style={{ color: "var(--brass)" }} /> {a}
                  </span>
                ))}
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
