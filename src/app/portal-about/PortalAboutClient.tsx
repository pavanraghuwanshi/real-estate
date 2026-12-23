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
  Check,
  ChevronRight,
  Globe2,
} from "lucide-react";
import { appendTenantQuery } from "@/lib/portalUtils";
import { getOfficeBranches, officeBranchMapsLink } from "@/lib/officeBranches";
import { getSiteContent, menuPageHeading } from "@/lib/siteContent";
import { getSiteText } from "@/lib/siteText";
import {
  BadgeRow,
  SiteBlockView,
  SiteButtons,
  makeToHref,
  type SiteTenant,
} from "@/components/portal/SiteContentBlocks";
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
  const tenant: SiteTenant = agencyBranding?.customDomain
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

  // Signature Showcase → About page fields win over the shared About Us tab
  const extra = getSiteContent(settings).about;
  const eyebrow = extra.heroEyebrow || about.eyebrowText?.trim() || "";
  const headline = extra.heroTitle || about.headline?.trim() || "";
  const story = extra.storyText || about.story?.trim() || "";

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
  // Vision / Philosophy cards written there replace Mission & Vision
  const statements = extra.statements
    .map((s) => ({ title: s.title, desc: s.text }))
    .filter((s) => s.title || s.desc);
  const founder = extra.founder;
  const hasFounder = Boolean(founder.name || founder.bio);
  const hasValues = Boolean(extra.values.title || extra.values.chips.length || extra.values.text);

  const toHref = makeToHref(tenant);
  const verticals = extra.verticals;
  const presence = extra.presence;
  const approach = extra.approach;
  const closing = extra.closing;
  const paragraphs = (text: string) => text.split(/\n\s*\n/).map((t) => t.trim()).filter(Boolean);

  const bannerImageUrl = about.bannerImageUrl?.trim() || "";
  const contactPhone = settings?.contact?.phone || "";
  const contactAddress = settings?.contact?.address || "";
  const contactCity = settings?.contact?.city || "";
  const officeBranches = getOfficeBranches(settings);
  // own menu: the link that opened this page can set its own heading (Navbar Control)
  const menuHeading = menuPageHeading(settings, "/portal-about", {});
  const menuText = menuHeading?.text && menuHeading.text !== "-" ? menuHeading.text : "";

  return (
    <div className="pb-10">
      <PageHero
        crumbs={[
          { label: w("pw_crumb_home"), href: appendTenantQuery("/portal-properties", tenant) },
          { label: w("pw_about_crumb") },
        ]}
        eyebrow={eyebrow || w("pw_about_eyebrow") || undefined}
        title={menuHeading?.title || headline || w("pw_about_title")}
        subtitle={
          menuText && (badgeText || registrationNumber) ? (
            <span className="flex flex-col items-start gap-3">
              <span>{menuText}</span>
              <span className="inline-flex max-w-full items-start sm:items-center gap-2 rounded-[14px] sm:rounded-full bg-white/15 border border-white/25 backdrop-blur px-3.5 py-1.5 text-xs font-semibold">
                <ShieldCheck className="size-4 shrink-0" strokeWidth={1.8} />
                <span className="min-w-0 break-words">
                  {badgeText}
                  {registrationNumber ? (
                    <span className="whitespace-nowrap">{badgeText ? " · " : ""}{registrationNumber}</span>
                  ) : null}
                </span>
              </span>
            </span>
          ) : menuText ? (
            menuText
          ) : badgeText || registrationNumber ? (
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
                  {extra.storyTitle || w("pw_about_story_title")}
                </h2>
                <div className="mt-5 space-y-4 text-[15px] sm:text-base leading-relaxed text-slate-600">
                  {paragraphs(story).map((para, idx) => (
                    <p key={idx} className="whitespace-pre-line">{para}</p>
                  ))}
                </div>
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
        {(statements.length > 0 || missionTitle || missionDesc || visionTitle || visionDesc) && (
          <section className={`mt-16 grid grid-cols-1 md:grid-cols-2 gap-5 ${statements.length > 2 ? "lg:grid-cols-3" : ""}`}>
            {(statements.length > 0
              ? statements.map((st, i) => ({ show: true, Icon: i % 2 ? Target : Compass, title: st.title, desc: st.desc }))
              : [
                  { show: missionTitle || missionDesc, Icon: Target, title: missionTitle || w("pw_about_mission"), desc: missionDesc },
                  { show: visionTitle || visionDesc, Icon: Compass, title: visionTitle || w("pw_about_vision"), desc: visionDesc },
                ]
            )
              .filter((c) => c.show)
              .map(({ Icon, title, desc }, idx) => (
                <Reveal key={`${title}-${idx}`} delay={idx * 0.08}>
                  <Tilt3D className="h-full rounded-[28px]">
                    <div className="h-full rounded-[28px] bg-white border border-slate-200/70 p-7 sm:p-8">
                      <span className="grid size-12 place-items-center rounded-full bg-slate-900 text-white">
                        <Icon className="size-5" strokeWidth={1.8} />
                      </span>
                      {title && <h3 className="mt-5 text-2xl font-semibold tracking-tight text-slate-900">{title}</h3>}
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

        {/* Business verticals (one master brand, several verticals) */}
        {(verticals.items.length > 0 || verticals.title || verticals.intro) && (
          <section className="mt-16 sm:mt-24">
            {(verticals.title || verticals.eyebrow) && (
              <SectionHeading eyebrow={verticals.eyebrow || undefined} title={verticals.title} />
            )}
            {verticals.intro && (
              <p className="-mt-2 mb-8 max-w-3xl text-[15px] sm:text-base leading-relaxed text-slate-600 whitespace-pre-line">
                {verticals.intro}
              </p>
            )}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {verticals.items.map((v, idx) => (
                <Reveal key={idx} delay={Math.min(idx, 3) * 0.06}>
                  <article className="h-full rounded-[28px] bg-white border border-slate-200/70 p-6 sm:p-8 shadow-[0_24px_50px_-36px_rgba(15,23,42,0.4)]">
                    <div className="flex items-start gap-4">
                      {v.logoUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={v.logoUrl} alt={v.name} loading="lazy" className="size-14 shrink-0 rounded-2xl border border-slate-200 bg-white object-contain p-1.5" />
                      ) : (
                        <span className="grid size-12 shrink-0 place-items-center rounded-2xl text-lg font-semibold text-white" style={{ background: "var(--ink-green)" }}>
                          {String(idx + 1).padStart(2, "0")}
                        </span>
                      )}
                      <div className="min-w-0">
                        {v.name && <h3 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900">{v.name}</h3>}
                        {v.tagline && <p className="mt-1 text-sm font-semibold" style={{ color: "var(--brass)" }}>{v.tagline}</p>}
                      </div>
                    </div>
                    {v.text && (
                      <div className="mt-5 space-y-3 text-[15px] leading-relaxed text-slate-600">
                        {paragraphs(v.text).map((para, i) => (
                          <p key={i} className="whitespace-pre-line">{para}</p>
                        ))}
                      </div>
                    )}
                    {v.list.length > 0 && (
                      <div className="mt-5">
                        {v.listLabel && (
                          <div className="mb-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">{v.listLabel}</div>
                        )}
                        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2">
                          {v.list.map((li, i) => (
                            <li key={i} className="flex items-start gap-2 text-sm text-slate-700">
                              <Check className="mt-0.5 size-4 shrink-0 text-emerald-600" />
                              <span>{li}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {(v.subTitle || v.subText) && (
                      <div className="mt-6 rounded-[20px] p-5" style={{ background: tint(6) }}>
                        {v.subTitle && <div className="text-sm font-semibold text-slate-900">{v.subTitle}</div>}
                        {v.subText && (
                          <div className="mt-2 space-y-2 text-sm leading-relaxed text-slate-600">
                            {paragraphs(v.subText).map((para, i) => (
                              <p key={i} className="whitespace-pre-line">{para}</p>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                    {v.link.label && (
                      <SiteButtons links={[v.link]} toHref={toHref} className="mt-6" compact />
                    )}
                  </article>
                </Reveal>
              ))}
            </div>
          </section>
        )}

        {/* Presence */}
        {(presence.places.length > 0 || presence.label) && (
          <section className="mt-12 sm:mt-16">
            <Reveal>
              <div
                className="rounded-[32px] p-7 sm:p-10 text-white"
                style={{
                  background:
                    "radial-gradient(ellipse at 90% 0%, color-mix(in srgb, var(--brass) 45%, transparent), transparent 60%), linear-gradient(135deg, var(--deep-green), var(--ink-green))",
                }}
              >
                {(presence.eyebrow || presence.title) && (
                  <Eyebrow light>{presence.title || presence.eyebrow}</Eyebrow>
                )}
                {presence.label && (
                  <div className="mt-4 flex items-center gap-3 text-2xl sm:text-4xl font-semibold tracking-tight">
                    <Globe2 className="size-7 sm:size-9 shrink-0 text-white/70" strokeWidth={1.6} />
                    {presence.label}
                  </div>
                )}
                {presence.places.length > 0 && (
                  <div className="mt-6 flex flex-wrap gap-2 sm:gap-2.5">
                    {presence.places.map((place, i) => (
                      <span key={i} className="inline-flex items-center gap-1.5 rounded-full bg-white/12 border border-white/20 px-3.5 py-1.5 text-sm font-semibold">
                        <MapPin className="size-3.5 shrink-0 text-white/70" /> {place}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </Reveal>
          </section>
        )}

        {/* Approach (steps) */}
        {approach.steps.length > 0 && (
          <section className="mt-16 sm:mt-24">
            {(approach.title || approach.eyebrow) && (
              <SectionHeading eyebrow={approach.eyebrow || undefined} title={approach.title} />
            )}
            <ol className="flex flex-col lg:flex-row lg:items-stretch gap-3">
              {approach.steps.map((step, i) => (
                <li key={i} className="flex lg:flex-1 items-center gap-3">
                  <Reveal className="h-full w-full" delay={Math.min(i, 5) * 0.06}>
                    <div className="flex h-full items-center gap-3 lg:flex-col lg:items-start rounded-[22px] p-4 sm:p-5" style={{ background: tint(6) }}>
                      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-slate-900 text-sm font-semibold text-white">
                        {i + 1}
                      </span>
                      <span className="text-sm sm:text-[15px] font-semibold leading-snug text-slate-900">{step}</span>
                    </div>
                  </Reveal>
                  {/* the last step keeps an invisible arrow so all cards are the same width */}
                  <ChevronRight
                    aria-hidden
                    className={`hidden lg:block size-5 shrink-0 text-slate-400 ${i === approach.steps.length - 1 ? "invisible" : ""}`}
                  />
                </li>
              ))}
            </ol>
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
                <Eyebrow light>{extra.group.title || w("pw_about_group")}</Eyebrow>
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

        {/* Extra sections added in About Extras */}
        {extra.blocks.length > 0 && (
          <div className="mt-14 sm:mt-20 space-y-14 sm:space-y-20">
            {extra.blocks.map((block) => (
              <SiteBlockView
                key={block.id}
                block={block}
                toHref={toHref}
                tenant={tenant}
                settings={settings}
                agencySlug={agency}
                adminId={adminId}
                pageName={w("pw_about_crumb") || "About"}
              />
            ))}
          </div>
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

        {/* Closing brand line */}
        {(closing.title || closing.tagline || closing.line) && (
          <section className="mt-16 sm:mt-24">
            <Reveal>
              <div className="rounded-[32px] border border-slate-200/70 bg-white px-6 py-10 sm:py-14 text-center">
                {closing.title && (
                  <div className="text-3xl sm:text-5xl font-semibold tracking-tight text-slate-900">{closing.title}</div>
                )}
                {closing.tagline && (
                  <div className="mt-2 text-base sm:text-lg font-semibold" style={{ color: "var(--brass)" }}>{closing.tagline}</div>
                )}
                {closing.line && (
                  <div className="mt-5 text-[11px] sm:text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">{closing.line}</div>
                )}
              </div>
            </Reveal>
          </section>
        )}
      </div>
    </div>
  );
}
