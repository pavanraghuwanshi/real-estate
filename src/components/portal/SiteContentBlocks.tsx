"use client";

/**
 * Website pieces for the Signature Showcase content (lib/siteContent):
 * buttons, badges, "Why clients choose us", and every block a custom page
 * can be built from (text, cards, steps, check list, chips, FAQ, call to
 * action, live listings, enquiry form, offices).
 */

import React, { useEffect, useState } from "react";
import Link from "next/link";
import Swal from "sweetalert2";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowRight,
  ArrowUpRight,
  AtSign,
  CheckCircle2,
  ChevronDown,
  Loader2,
  MapPin,
  Phone,
  Send,
  ShieldCheck,
  User,
} from "lucide-react";
import {
  Eyebrow,
  FieldShell,
  Reveal,
  SectionHeading,
  Tilt3D,
  siteInputClass,
  sitePrimaryButtonClass,
  tint,
} from "@/components/portal/site-ui";
import { PropertyCard } from "@/components/property/PropertyCard";
import type { SanitizedPublicProperty } from "@/services/publicPortalService";
import { appendTenantQuery } from "@/lib/portalUtils";
import { getOfficeBranches, officeBranchMapsLink } from "@/lib/officeBranches";
import { getSiteText, type SiteText } from "@/lib/siteText";
import {
  isExternalHref,
  resolveSiteHref,
  splitList,
  type SiteBlock,
  type SiteContent,
  type SiteItem,
  type SiteLink,
} from "@/lib/siteContent";

export type SiteTenant = { agency?: string; adminId?: string };
export type ToHref = (href: string) => string;

export function makeToHref(tenant: SiteTenant): ToHref {
  return (href: string) => resolveSiteHref(href, (p) => appendTenantQuery(p, tenant));
}

/* ------------------------------------------------------------------ */
/* Links & buttons                                                     */
/* ------------------------------------------------------------------ */

/** <Link> for site paths, <a target=_blank> for external, <a> for tel:/mailto:. */
export function SmartLink({
  href,
  toHref,
  className,
  style,
  children,
  onClick,
}: {
  href: string;
  toHref: ToHref;
  className?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
  onClick?: React.MouseEventHandler<HTMLAnchorElement>;
}) {
  const target = toHref(href);
  if (!target) return <span className={className} style={style}>{children}</span>;
  if (target.startsWith("/")) {
    return (
      <Link href={target} className={className} style={style} onClick={onClick}>
        {children}
      </Link>
    );
  }
  return (
    <a
      href={target}
      className={className}
      style={style}
      onClick={onClick}
      {...(isExternalHref(target) ? { target: "_blank", rel: "noopener noreferrer" } : {})}
    >
      {children}
    </a>
  );
}

type ButtonTone = "primary" | "secondary" | "light" | "ghost-light";

const BUTTON_TONES: Record<ButtonTone, string> = {
  primary:
    "bg-slate-950 text-white hover:bg-ink-green shadow-[0_15px_35px_-12px_rgba(15,23,42,0.6)]",
  secondary: "border border-slate-300 bg-white text-slate-900 hover:border-slate-900",
  light: "bg-white text-slate-900 hover:bg-brass hover:text-white",
  "ghost-light": "border border-white/40 text-white hover:bg-white/10",
};

export function SiteButtons({
  links,
  toHref,
  tones = ["primary", "secondary"],
  className = "",
  stretchOnPhone = true,
  compact = false,
}: {
  links: SiteLink[];
  toHref: ToHref;
  tones?: ButtonTone[];
  className?: string;
  stretchOnPhone?: boolean;
  /** Smaller buttons side by side on phones (e.g. over a hero photo). */
  compact?: boolean;
}) {
  const list = links.filter((l) => l.label && l.href);
  if (list.length === 0) return null;
  return (
    <div className={`flex ${compact ? "flex-row flex-wrap gap-2" : "flex-col sm:flex-row sm:flex-wrap gap-2.5"} sm:gap-3 ${className}`}>
      {list.map((l, idx) => (
        <SmartLink
          key={`${l.label}-${idx}`}
          href={l.href}
          toHref={toHref}
          className={`inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-colors ${
            compact ? "px-4 py-2.5 text-[13px] sm:px-6 sm:py-3 sm:text-sm" : "px-6 py-3 text-sm"
          } ${stretchOnPhone && !compact ? "w-full sm:w-auto" : ""} ${BUTTON_TONES[tones[idx] || tones[tones.length - 1]]}`}
        >
          {l.label}
          {idx === 0 ? <ArrowRight className="size-4" /> : null}
        </SmartLink>
      ))}
    </div>
  );
}

export function BadgeRow({ badges, light = false, className = "" }: { badges: string[]; light?: boolean; className?: string }) {
  if (badges.length === 0) return null;
  return (
    <div className={`flex flex-wrap gap-2 ${className}`}>
      {badges.map((b, idx) => (
        <span
          key={`${b}-${idx}`}
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${
            light ? "bg-white/15 border border-white/25 text-white" : "bg-white border border-slate-200 text-slate-700"
          }`}
        >
          <ShieldCheck className="size-3.5 shrink-0" style={{ color: light ? undefined : "var(--brass)" }} />
          {b}
        </span>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Home: Why clients choose us                                         */
/* ------------------------------------------------------------------ */

export function WhyChooseSection({ content }: { content: SiteContent }) {
  const why = content.home.why;
  if (!why.enabled || why.items.length === 0) return null;
  const withValue = why.items.filter((i) => i.value);
  const plain = why.items.filter((i) => !i.value);
  return (
    <section className="mt-14 sm:mt-24 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8" id="why-choose-us">
      {(why.title || why.eyebrow) && (
        <SectionHeading eyebrow={why.eyebrow || undefined} title={why.title} subtitle={why.subtitle || undefined} />
      )}
      {withValue.length > 0 && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {withValue.map((i, idx) => (
            <Reveal key={idx} delay={Math.min(idx, 6) * 0.05}>
              <Tilt3D className="h-full rounded-[24px]">
                <div className="h-full rounded-[24px] bg-white border border-slate-200/70 p-5 sm:p-6">
                  <div className="text-3xl sm:text-4xl font-semibold tracking-tight" style={{ color: "var(--ink-green)" }}>
                    {i.value}
                  </div>
                  {(i.title || i.text) && (
                    <div className="mt-1.5 text-xs sm:text-sm leading-snug text-slate-600">
                      {i.title && <span className="font-semibold text-slate-800">{i.title}</span>}
                      {i.title && i.text ? " " : ""}
                      {i.text}
                    </div>
                  )}
                </div>
              </Tilt3D>
            </Reveal>
          ))}
        </div>
      )}
      {plain.length > 0 && (
        <ul className={`grid grid-cols-1 md:grid-cols-2 gap-3 ${withValue.length ? "mt-4" : ""}`}>
          {plain.map((i, idx) => (
            <Reveal key={idx} delay={Math.min(idx, 6) * 0.05}>
              <li className="flex h-full items-start gap-3 rounded-[20px] p-5" style={{ background: tint(6) }}>
                <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-600" />
                <span className="text-sm sm:text-[15px] leading-relaxed text-slate-700">
                  {i.title && <span className="font-semibold text-slate-900">{i.title}</span>}
                  {i.title && i.text ? ": " : ""}
                  {i.text}
                </span>
              </li>
            </Reveal>
          ))}
        </ul>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Custom page blocks                                                  */
/* ------------------------------------------------------------------ */

function Paragraphs({ text, className = "" }: { text: string; className?: string }) {
  const parts = text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  if (parts.length === 0) return null;
  return (
    <div className={`space-y-4 ${className}`}>
      {parts.map((p, idx) => (
        <p key={idx} className="whitespace-pre-line">{p}</p>
      ))}
    </div>
  );
}

function BlockHeading({ block, center = false }: { block: SiteBlock; center?: boolean }) {
  if (!block.title && !block.eyebrow) return null;
  return (
    <SectionHeading
      eyebrow={block.eyebrow || undefined}
      title={block.title}
      center={center}
    />
  );
}

function CardItem({ item, toHref, index, w }: { item: SiteItem; toHref: ToHref; index: number; w: SiteText }) {
  const tags = item.tags ? splitList(item.tags) : [];
  return (
    <Tilt3D className="h-full rounded-[28px]">
      <div className="flex h-full flex-col overflow-hidden rounded-[28px] bg-white border border-slate-200/70">
        {item.imageUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={item.imageUrl} alt={item.title} className="aspect-[16/9] w-full object-cover" loading="lazy" />
        )}
        <div className="flex flex-1 flex-col p-6 sm:p-7">
          {!item.imageUrl && (
            <span className="text-sm font-semibold tracking-tight" style={{ color: "var(--brass)" }}>
              {item.value || String(index + 1).padStart(2, "0")}
            </span>
          )}
          {item.title && <h3 className="mt-2 text-lg sm:text-xl font-semibold tracking-tight text-slate-900">{item.title}</h3>}
          {item.text && <Paragraphs text={item.text} className="mt-2 text-sm leading-relaxed text-slate-600" />}
          {tags.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-1.5">
              {tags.map((t) => (
                <span key={t} className="rounded-full px-2.5 py-1 text-[11px] font-semibold" style={{ background: tint(10), color: "var(--ink-green)" }}>
                  {t}
                </span>
              ))}
            </div>
          )}
          {item.link && (
            <div className="mt-auto pt-5">
              <SmartLink
                href={item.link}
                toHref={toHref}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900 hover:underline"
              >
                {item.button || w("pw_card_more")} <ArrowUpRight className="size-4" />
              </SmartLink>
            </div>
          )}
        </div>
      </div>
    </Tilt3D>
  );
}

function FaqItem({ item }: { item: SiteItem }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-[20px] bg-white border border-slate-200/70">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-start justify-between gap-4 px-5 py-4 text-left cursor-pointer"
      >
        <span className="text-[15px] font-semibold text-slate-900">{item.title}</span>
        <ChevronDown className={`mt-0.5 size-5 shrink-0 text-slate-500 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <Paragraphs text={item.text} className="px-5 pb-5 text-sm leading-relaxed text-slate-600" />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function ListingsBlock({ block, tenant, agencySlug, w }: { block: SiteBlock; tenant: SiteTenant; agencySlug?: string; w: SiteText }) {
  const [list, setList] = useState<SanitizedPublicProperty[] | null>(null);
  const f = block.filter;
  const params = new URLSearchParams();
  if (tenant.agency) params.set("agency", tenant.agency);
  if (tenant.adminId) params.set("adminId", tenant.adminId);
  if (f.transactionType) params.set("transactionType", f.transactionType);
  if (f.category) params.set("category", f.category);
  if (f.propertyType) params.set("propertyType", f.propertyType);
  if (f.search) params.set("search", f.search);
  const query = params.toString();

  useEffect(() => {
    let cancelled = false;
    const p = new URLSearchParams(query);
    p.set("limit", String(f.limit));
    p.set("sort", "newest");
    fetch(`/api/public/properties?${p.toString()}`)
      .then((r) => r.json().then((j) => (r.ok && Array.isArray(j?.data) ? j.data : [])))
      .catch(() => [])
      .then((data) => {
        if (!cancelled) setList(data);
      });
    return () => {
      cancelled = true;
    };
  }, [query, f.limit]);

  if (!list || list.length === 0) return null;
  const viewAll = `/portal-listings${query ? `?${query}` : ""}`;
  return (
    <div>
      <BlockHeading block={block} />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
        {list.map((p) => (
          <PropertyCard key={p.id} property={p} agencySlug={agencySlug} />
        ))}
      </div>
      <div className="mt-6 flex justify-center">
        <Link href={viewAll} className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-6 py-3 text-sm font-semibold text-white hover:bg-ink-green transition-colors">
          {block.submitLabel || w("pw_view_all")} <ArrowRight className="size-4" />
        </Link>
      </div>
    </div>
  );
}

function EnquiryBlock({ block, adminId, pageName, w }: { block: SiteBlock; adminId?: string; pageName: string; w: SiteText }) {
  const [base, setBase] = useState({ name: "", phone: "", email: "" });
  const [extra, setExtra] = useState<Record<string, string>>({});
  const [sending, setSending] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!base.name.trim() || !base.phone.trim()) {
      Swal.fire({ icon: "warning", text: w("pw_form_required"), confirmButtonColor: "#0e3b2e" });
      return;
    }
    const lines = [
      `Page: ${pageName}`,
      ...block.fields.map((f) => (extra[f.label]?.trim() ? `${f.label}: ${extra[f.label].trim()}` : "")).filter(Boolean),
    ];
    try {
      setSending(true);
      const res = await fetch("/api/public/inquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          adminId: adminId || undefined,
          inquiryType: "Requirement",
          name: base.name.trim(),
          phone: base.phone.trim(),
          email: base.email.trim() || undefined,
          message: lines.join("\n"),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) throw new Error(json?.error || w("pw_form_err_text"));
      setBase({ name: "", phone: "", email: "" });
      setExtra({});
      Swal.fire({ icon: "success", title: w("pw_form_ok_title"), text: w("pw_form_ok_text"), confirmButtonColor: "#0e3b2e" });
    } catch (err: any) {
      Swal.fire({ icon: "error", title: w("pw_form_err_title"), text: err?.message || w("pw_form_err_text"), confirmButtonColor: "#0e3b2e" });
    } finally {
      setSending(false);
    }
  };

  return (
    // id="enquiry": banner / card buttons can link to "#enquiry" to jump here
    <div id="enquiry" className="scroll-mt-28 mx-auto max-w-3xl rounded-[32px] bg-white border border-slate-200/70 p-5 sm:p-10 shadow-[0_24px_60px_-30px_rgba(15,23,42,0.35)]">
      {(block.eyebrow || block.title || block.text) && (
        <div className="mb-6">
          {block.eyebrow && <Eyebrow>{block.eyebrow}</Eyebrow>}
          {block.title && <h2 className="mt-3 text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900">{block.title}</h2>}
          {block.text && <Paragraphs text={block.text} className="mt-2 text-sm text-slate-500" />}
        </div>
      )}
      <form onSubmit={submit} className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <FieldShell label={w("pw_form_name")} icon={<User className="size-3.5" />} required>
            <input value={base.name} onChange={(e) => setBase({ ...base, name: e.target.value })} autoComplete="name" className={siteInputClass} placeholder={w("pw_form_name_ph")} />
          </FieldShell>
          <FieldShell label={w("pw_form_phone")} icon={<Phone className="size-3.5" />} required>
            <input value={base.phone} onChange={(e) => setBase({ ...base, phone: e.target.value })} type="tel" inputMode="tel" autoComplete="tel" className={siteInputClass} placeholder={w("pw_form_phone_ph")} />
          </FieldShell>
        </div>
        <FieldShell label={w("pw_form_email")} icon={<AtSign className="size-3.5" />}>
          <input value={base.email} onChange={(e) => setBase({ ...base, email: e.target.value })} type="email" autoComplete="email" className={siteInputClass} placeholder={w("pw_form_email_ph")} />
        </FieldShell>
        {block.fields.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {block.fields.map((f) => {
              const options = f.type === "select" ? splitList(f.options) : [];
              return (
                <FieldShell key={f.label} label={f.label}>
                  {f.type === "select" && options.length > 0 ? (
                    <select
                      value={extra[f.label] || ""}
                      onChange={(e) => setExtra({ ...extra, [f.label]: e.target.value })}
                      className={`${siteInputClass} cursor-pointer`}
                    >
                      <option value="">{w("pw_form_select")}</option>
                      {options.map((o) => (
                        <option key={o} value={o}>{o}</option>
                      ))}
                    </select>
                  ) : (
                    <input
                      value={extra[f.label] || ""}
                      onChange={(e) => setExtra({ ...extra, [f.label]: e.target.value })}
                      className={siteInputClass}
                    />
                  )}
                </FieldShell>
              );
            })}
          </div>
        )}
        <button type="submit" disabled={sending} className={`${sitePrimaryButtonClass} w-full`}>
          {sending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
          {sending ? w("pw_form_sending") : block.submitLabel || w("pw_form_send")}
        </button>
      </form>
    </div>
  );
}

function OfficesBlock({ block, settings, w }: { block: SiteBlock; settings: any; w: SiteText }) {
  const head = settings?.contact?.address?.trim()
    ? [{ name: w("pw_head_office"), address: settings.contact.address.trim(), href: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(settings.contact.address.trim())}`, head: true }]
    : [];
  const branches = getOfficeBranches(settings).map((b) => ({ name: b.name || w("pw_c_branch"), address: b.address, href: officeBranchMapsLink(b), head: false }));
  const offices = [...head, ...branches];
  if (offices.length === 0) return null;
  return (
    <div>
      <BlockHeading block={block} />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
        {offices.map((o, idx) => (
          <a
            key={`${o.name}-${idx}`}
            href={o.href}
            target="_blank"
            rel="noreferrer"
            className="flex flex-col rounded-[24px] bg-white border p-5 transition-colors hover:border-slate-400"
            style={{ borderColor: o.head ? "var(--brass)" : undefined }}
          >
            <span className="flex items-center gap-2 text-[15px] font-semibold text-slate-900">
              <MapPin className="size-4 shrink-0" style={{ color: "var(--brass)" }} /> {o.name}
            </span>
            <span className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-600">{o.address}</span>
            <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold" style={{ color: "var(--ink-green)" }}>
              {w("pw_directions")} <ArrowUpRight className="size-3.5" />
            </span>
          </a>
        ))}
      </div>
    </div>
  );
}

export function SiteBlockView({
  block,
  toHref,
  tenant,
  settings,
  agencySlug,
  adminId,
  pageName,
}: {
  block: SiteBlock;
  toHref: ToHref;
  tenant: SiteTenant;
  settings: any;
  agencySlug?: string;
  adminId?: string;
  pageName: string;
}) {
  const items = block.items;
  const w = getSiteText(settings);
  switch (block.type) {
    case "text":
      if (!block.title && !block.text) return null;
      return (
        <Reveal>
          <div className="rounded-[32px] bg-white border border-slate-200/70 p-6 sm:p-10">
            {block.eyebrow && <Eyebrow>{block.eyebrow}</Eyebrow>}
            {block.title && <h2 className="mt-3 text-2xl sm:text-4xl font-semibold tracking-tight text-slate-900">{block.title}</h2>}
            {block.text && <Paragraphs text={block.text} className="mt-4 text-[15px] sm:text-base leading-relaxed text-slate-600" />}
            <SiteButtons links={block.buttons} toHref={toHref} className="mt-6" />
          </div>
        </Reveal>
      );

    case "cards":
      if (items.length === 0) return null;
      return (
        <div>
          <BlockHeading block={block} />
          {block.text && <Paragraphs text={block.text} className="-mt-4 mb-8 max-w-3xl text-[15px] leading-relaxed text-slate-600" />}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {items.map((item, idx) => (
              <Reveal key={idx} delay={Math.min(idx, 6) * 0.05}>
                <CardItem item={item} toHref={toHref} index={idx} w={w} />
              </Reveal>
            ))}
          </div>
          <SiteButtons links={block.buttons} toHref={toHref} className="mt-8 justify-center" />
        </div>
      );

    case "steps":
      if (items.length === 0) return null;
      return (
        <div>
          <BlockHeading block={block} />
          <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
            {items.map((item, idx) => (
              <Reveal key={idx} delay={Math.min(idx, 6) * 0.05}>
                <li className="flex h-full items-start gap-4 rounded-[24px] p-5 sm:p-6" style={{ background: tint(6) }}>
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-slate-900 text-sm font-bold text-white">
                    {idx + 1}
                  </span>
                  <span className="pt-1.5">
                    {item.title && <span className="block text-[15px] font-semibold text-slate-900">{item.title}</span>}
                    {item.text && <span className="mt-1 block text-sm leading-relaxed text-slate-600">{item.text}</span>}
                  </span>
                </li>
              </Reveal>
            ))}
          </ol>
          {block.text && <Paragraphs text={block.text} className="mt-6 text-[15px] leading-relaxed text-slate-600" />}
        </div>
      );

    case "list":
      if (items.length === 0) return null;
      return (
        <div>
          <BlockHeading block={block} />
          {block.text && <Paragraphs text={block.text} className="-mt-4 mb-6 max-w-3xl text-[15px] leading-relaxed text-slate-600" />}
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {items.map((item, idx) => (
              <li key={idx} className="flex items-start gap-3 rounded-[20px] bg-white border border-slate-200/70 p-5">
                <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-600" />
                <span className="text-sm sm:text-[15px] leading-relaxed text-slate-700">
                  {item.title && <span className="font-semibold text-slate-900">{item.title}</span>}
                  {item.title && item.text ? ": " : ""}
                  {item.text}
                </span>
              </li>
            ))}
          </ul>
        </div>
      );

    case "chips": {
      const names = items.length ? items.map((i) => i.title).filter(Boolean) : splitList(block.text);
      if (names.length === 0) return null;
      return (
        <div>
          <BlockHeading block={block} />
          <div className="flex flex-wrap gap-2 sm:gap-2.5">
            {names.map((n, idx) => (
              <span key={`${n}-${idx}`} className="rounded-full bg-white border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700">
                {n}
              </span>
            ))}
          </div>
        </div>
      );
    }

    case "faq":
      if (items.length === 0) return null;
      return (
        <div>
          <BlockHeading block={block} />
          <div className="grid gap-2.5">
            {items.filter((i) => i.title).map((item, idx) => (
              <FaqItem key={idx} item={item} />
            ))}
          </div>
        </div>
      );

    case "cta":
      if (!block.title && !block.text) return null;
      return (
        <Reveal>
          <div
            className="relative overflow-hidden rounded-[32px] sm:rounded-[40px] px-6 py-10 sm:px-14 sm:py-16 text-white"
            style={{
              background:
                "radial-gradient(ellipse at 85% 0%, color-mix(in srgb, var(--brass) 45%, transparent), transparent 55%), linear-gradient(135deg, var(--deep-green), var(--ink-green))",
            }}
          >
            {block.eyebrow && <Eyebrow light>{block.eyebrow}</Eyebrow>}
            {block.title && <h2 className="mt-4 max-w-3xl text-2xl sm:text-4xl font-semibold tracking-tight">{block.title}</h2>}
            {block.text && <Paragraphs text={block.text} className="mt-3 max-w-2xl text-sm sm:text-base text-white/80" />}
            <SiteButtons links={block.buttons} toHref={toHref} tones={["light", "ghost-light"]} className="mt-7" />
          </div>
        </Reveal>
      );

    case "listings":
      return <ListingsBlock block={block} tenant={tenant} agencySlug={agencySlug} w={w} />;

    case "enquiry":
      return <EnquiryBlock block={block} adminId={adminId} pageName={pageName} w={w} />;

    case "offices":
      return <OfficesBlock block={block} settings={settings} w={w} />;

    default:
      return null;
  }
}
