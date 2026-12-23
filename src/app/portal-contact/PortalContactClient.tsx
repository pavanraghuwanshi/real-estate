"use client";

import { getSiteContent, menuPageHeading } from "@/lib/siteContent";
import { getSiteText } from "@/lib/siteText";
import React, { useState } from "react";
import Swal from "sweetalert2";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowUpRight,
  AtSign,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Loader2,
  Mail,
  MapPin,
  MessageCircle,
  MessageSquare,
  Phone,
  PhoneCall,
  Search,
  Send,
  ShieldCheck,
  User,
} from "lucide-react";
import {
  Eyebrow,
  FieldShell,
  PageHero,
  Reveal,
  Tilt3D,
  siteInputClass,
  sitePrimaryButtonClass,
} from "@/components/portal/site-ui";
import { appendTenantQuery } from "@/lib/portalUtils";
import { getOfficeBranches, officeBranchMapsLink } from "@/lib/officeBranches";

interface PortalContactClientProps {
  agencyBranding?: {
    adminId: string;
    agencyName: string;
    agencySlug: string;
    customDomain?: string;
    settings?: any;
  } | null;
}

export function PortalContactClient({
  agencyBranding,
}: PortalContactClientProps) {
  const settings = agencyBranding?.settings;

  const displayName =
    settings?.branding?.companyName ||
    agencyBranding?.agencyName ||
    "Real Estate Agency";
  const w = getSiteText(settings, { company: displayName });
  const address = settings?.contact?.address?.trim() || "";
  const phone = settings?.contact?.phone?.trim() || "";
  const alternatePhone = settings?.contact?.alternatePhone?.trim() || "";
  const email = settings?.contact?.email?.trim() || "";
  const workingHours = settings?.contact?.workingHours?.trim() || "";
  const whatsapp = settings?.contact?.whatsappNumber;
  const mapUrl = settings?.contact?.googleMapsEmbedUrl;
  const latitude = settings?.contact?.latitude;
  const longitude = settings?.contact?.longitude;
  const badgeText = settings?.regulatory?.badgeText?.trim() || "";
  const registrationNumber = settings?.regulatory?.registrationNumber;
  const branches = getOfficeBranches(settings);

  // Build pinpoint Google Map URL anchored strictly to the office coordinates or address
  const isEmbedUrlValid =
    mapUrl &&
    (mapUrl.includes("google.com/maps") ||
      mapUrl.trim().startsWith("<iframe") ||
      mapUrl.includes("maps.google.com"));

  const targetQuery = latitude && longitude
    ? `${latitude},${longitude}`
    : encodeURIComponent(address);

  // Use Google Maps with exact coordinates (q=${lat},${lng}) and output=embed which reliably places the red pin marker
  const mapEmbedSource = isEmbedUrlValid
    ? mapUrl
    : `https://maps.google.com/maps?q=${targetQuery}&z=16&output=embed`;

  const homeHref = agencyBranding?.customDomain
    ? "/"
    : appendTenantQuery(
        "/portal-properties",
        agencyBranding?.agencySlug
          ? { agency: agencyBranding.agencySlug }
          : agencyBranding?.adminId
            ? { adminId: agencyBranding.adminId }
            : {},
      );
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  // Signature Showcase extras: contact person, affiliations, "I'm looking to"
  const extra = getSiteContent(settings).contact;
  const person = extra.person;
  const hasPerson = Boolean(person.name || person.emails.length || person.phone);
  const [lookingFor, setLookingFor] = useState("");
  const [form, setForm] = useState({
    inquiryType: "General",
    name: "",
    phone: "",
    email: "",
    preferredDateTime: "",
    message: "",
  });
  const needsTime =
    form.inquiryType === "Schedule_Visit" || form.inquiryType === "Callback";

  const inquiryTypes = [
    { value: "General", label: w("pw_c_type_general"), Icon: MessageSquare },
    { value: "Requirement", label: w("pw_c_type_requirement"), Icon: Search },
    { value: "Schedule_Visit", label: w("pw_c_type_visit"), Icon: CalendarCheck },
    { value: "Callback", label: w("pw_c_type_callback"), Icon: PhoneCall },
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.phone.trim()) {
      Swal.fire({
        icon: "warning",
        text: w("pw_c_required"),
        confirmButtonColor: "#0f172a",
      });
      return;
    }
    try {
      setSubmitting(true);
      const res = await fetch("/api/public/inquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          adminId: agencyBranding?.adminId || undefined,
          inquiryType: form.inquiryType,
          name: form.name.trim(),
          phone: form.phone.trim(),
          email: form.email.trim() || undefined,
          preferredDateTime: needsTime && form.preferredDateTime ? form.preferredDateTime : undefined,
          message:
            [
              lookingFor ? `${extra.lookingForLabel || w("pw_c_looking")}: ${lookingFor}` : "",
              form.message.trim(),
            ]
              .filter(Boolean)
              .join("\n") || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || "Failed to send message");
      setSent(true);
      setLookingFor("");
      setForm({ inquiryType: "General", name: "", phone: "", email: "", preferredDateTime: "", message: "" });
    } catch (err: any) {
      Swal.fire({
        icon: "error",
        title: w("pw_form_err_title"),
        text: err.message || w("pw_form_err_text"),
        confirmButtonColor: "#0f172a",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const mapsLink =
    latitude && longitude
      ? `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
  const whatsappDigits = whatsapp ? String(whatsapp).replace(/[^0-9]/g, "") : "";

  const infoCards = [
    address && {
      Icon: MapPin,
      label: branches.length > 0 ? w("pw_c_card_head") : w("pw_c_card_address"),
      value: address,
      href: mapsLink,
      external: true,
    },
    phone && { Icon: Phone, label: w("pw_c_card_call"), value: [phone, alternatePhone].filter(Boolean).join(" · "), href: `tel:${phone.replace(/\s+/g, "")}` },
    email && { Icon: Mail, label: w("pw_c_card_email"), value: email, href: `mailto:${email}` },
    workingHours && { Icon: Clock, label: w("pw_c_card_hours"), value: workingHours },
  ].filter(Boolean) as Array<{ Icon: any; label: string; value: string; href?: string; external?: boolean }>;

  // own menu: the link that opened this page can set its own heading (Navbar Control)
  const menuHeading = menuPageHeading(settings, "/portal-contact", {});

  return (
    <div className="pb-10">
      <PageHero
        compact
        // extra bottom room so the info cards (pulled up with -mt-10) don't cover the buttons
        overlapBottom={infoCards.length > 0}
        crumbs={[{ label: w("pw_crumb_home"), href: homeHref }, { label: w("pw_c_crumb") }]}
        eyebrow={w("pw_c_eyebrow") || undefined}
        title={
          menuHeading?.title || (
            <>
              {w("pw_c_title")} <span className="font-light">{w("pw_c_title_light")}</span>
            </>
          )
        }
        subtitle={(menuHeading?.text === "-" ? "" : menuHeading?.text || w("pw_c_subtitle")) || undefined}
      >
        <div className="flex flex-wrap gap-2">
          {phone && (
            <a
              href={`tel:${phone.replace(/\s+/g, "")}`}
              className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-slate-900 hover:bg-brass hover:text-white transition-colors"
            >
              <Phone className="size-4" /> {phone}
            </a>
          )}
          {whatsappDigits && (
            <a
              href={`https://wa.me/${whatsappDigits}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-full bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-600 transition-colors"
            >
              <MessageCircle className="size-4" /> {w("pw_c_whatsapp")}
            </a>
          )}
        </div>
      </PageHero>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Info cards */}
        {infoCards.length > 0 && (
          <div className="relative z-10 -mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {infoCards.map(({ Icon, label, value, href, external }, idx) => {
              const body = (
                <div className="h-full rounded-[24px] bg-white border border-slate-200/70 p-5 shadow-[0_24px_50px_-28px_rgba(15,23,42,0.4)]">
                  <span className="grid size-11 place-items-center rounded-full bg-slate-900 text-white">
                    <Icon className="size-5" strokeWidth={1.8} />
                  </span>
                  <div className="mt-4 text-xs font-medium text-slate-500">{label}</div>
                  <div className="mt-0.5 text-sm font-semibold text-slate-900 break-words">{value}</div>
                </div>
              );
              return (
                <Reveal key={label} delay={idx * 0.06}>
                  <Tilt3D className="h-full rounded-[24px]">
                    {href ? (
                      <a href={href} target={external ? "_blank" : undefined} rel={external ? "noreferrer" : undefined} className="block h-full">
                        {body}
                      </a>
                    ) : (
                      body
                    )}
                  </Tilt3D>
                </Reveal>
              );
            })}
          </div>
        )}

        {/* Contact person (Signature Showcase → Contact page) */}
        {hasPerson && (
          <section className="mt-10 sm:mt-14">
            <Reveal>
              <div className="flex flex-col sm:flex-row gap-5 sm:gap-8 rounded-[32px] bg-white border border-slate-200/70 p-6 sm:p-8">
                {person.photoUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={person.photoUrl}
                    alt={person.name}
                    className="size-24 sm:size-32 shrink-0 rounded-[24px] object-cover"
                    loading="lazy"
                  />
                )}
                <div className="min-w-0 flex-1">
                  {person.name && <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900">{person.name}</h2>}
                  {person.role && <div className="mt-0.5 text-sm font-semibold" style={{ color: "var(--brass)" }}>{person.role}</div>}
                  <div className="mt-4 flex flex-wrap gap-2">
                    {person.phone && (
                      <a href={`tel:${person.phone.replace(/[\s-]/g, "")}`} className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-ink-green">
                        <Phone className="size-4" /> {person.phone}
                      </a>
                    )}
                    {person.emails.map((m) => (
                      <a key={m} href={`mailto:${m}`} className="inline-flex max-w-full items-center gap-2 rounded-full border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-800 hover:border-slate-900">
                        <Mail className="size-4 shrink-0" /> <span className="truncate">{m}</span>
                      </a>
                    ))}
                  </div>
                  {(badgeText || registrationNumber) && (
                    <div className="mt-4 text-xs font-semibold text-slate-500">
                      {badgeText}
                      {badgeText && registrationNumber ? " · " : ""}
                      {registrationNumber ? `${w("pw_rera_no").replace(/:?$/, ":")} ${registrationNumber}` : ""}
                    </div>
                  )}
                  {extra.affiliations.length > 0 && (
                    <div className="mt-3 text-sm text-slate-600">
                      <span className="font-semibold text-slate-800">{w("pw_c_affiliated")} </span>
                      {extra.affiliations.join(" · ")}
                    </div>
                  )}
                </div>
              </div>
            </Reveal>
          </section>
        )}
        {!hasPerson && extra.affiliations.length > 0 && (
          <p className="mt-8 text-center text-sm text-slate-600">
            <span className="font-semibold text-slate-800">{w("pw_c_affiliated")} </span>
            {extra.affiliations.join(" · ")}
          </p>
        )}

        {/* Form + map */}
        <section className="mt-14 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <Reveal className="lg:col-span-7">
            <div className="h-full rounded-[32px] bg-white border border-slate-200/70 p-6 sm:p-9 shadow-[0_30px_70px_-40px_rgba(15,23,42,0.45)]">
              <AnimatePresence mode="wait">
                {sent ? (
                  <motion.div
                    key="sent"
                    initial={{ opacity: 0, rotateX: -20, y: 20 }}
                    animate={{ opacity: 1, rotateX: 0, y: 0 }}
                    exit={{ opacity: 0 }}
                    style={{ transformPerspective: 900 }}
                    className="flex h-full min-h-[420px] flex-col items-center justify-center text-center"
                  >
                    <span className="grid size-20 place-items-center rounded-full bg-emerald-100 text-emerald-600">
                      <CheckCircle2 className="size-10" />
                    </span>
                    <h2 className="mt-6 text-2xl font-semibold tracking-tight text-slate-900">
                      {w("pw_c_sent_title")}
                    </h2>
                    <p className="mt-2 max-w-sm text-slate-500">
                      {w("pw_c_sent_text")}
                    </p>
                    <button
                      type="button"
                      onClick={() => setSent(false)}
                      className="mt-6 rounded-full border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:border-slate-900 cursor-pointer"
                    >
                      {w("pw_c_sent_again")}
                    </button>
                  </motion.div>
                ) : (
                  <motion.form key="form" onSubmit={handleSubmit} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-4">
                    <div>
                      {w("pw_c_form_label") && <Eyebrow>{w("pw_c_form_label")}</Eyebrow>}
                      <h2 className="mt-3 text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900">
                        {w("pw_c_form_title")}
                      </h2>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      {inquiryTypes.map(({ value, label, Icon }) => {
                        const active = form.inquiryType === value;
                        return (
                          <button
                            key={value}
                            type="button"
                            onClick={() => setForm({ ...form, inquiryType: value })}
                            className={`flex items-center gap-2.5 rounded-[18px] border px-3.5 py-3 text-left text-[13px] font-semibold transition-all cursor-pointer ${
                              active
                                ? "border-slate-900 bg-slate-900 text-white shadow-md"
                                : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-400"
                            }`}
                          >
                            <Icon className="size-4 shrink-0" />
                            {label}
                          </button>
                        );
                      })}
                    </div>

                    {extra.lookingForOptions.length > 0 && (
                      <div>
                        <div className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                          {extra.lookingForLabel || w("pw_c_looking")}
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {extra.lookingForOptions.map((opt) => {
                            const active = lookingFor === opt;
                            return (
                              <button
                                key={opt}
                                type="button"
                                aria-pressed={active}
                                onClick={() => setLookingFor(active ? "" : opt)}
                                className={`rounded-full border px-4 py-2 text-[13px] font-semibold transition-all cursor-pointer ${
                                  active
                                    ? "border-slate-900 bg-slate-900 text-white"
                                    : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-400"
                                }`}
                              >
                                {opt}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <FieldShell label={w("pw_c_name")} icon={<User className="size-3.5" />} required>
                        <input
                          type="text"
                          required
                          autoComplete="name"
                          value={form.name}
                          onChange={(e) => setForm({ ...form, name: e.target.value })}
                          placeholder={w("pw_c_name_ph")}
                          className={siteInputClass}
                        />
                      </FieldShell>
                      <FieldShell label={w("pw_c_mobile")} icon={<Phone className="size-3.5" />} required>
                        <input
                          type="tel"
                          required
                          inputMode="tel"
                          autoComplete="tel"
                          value={form.phone}
                          onChange={(e) => setForm({ ...form, phone: e.target.value })}
                          placeholder={w("pw_c_mobile_ph")}
                          className={siteInputClass}
                        />
                      </FieldShell>
                    </div>

                    <div className={`grid grid-cols-1 gap-3 ${needsTime ? "sm:grid-cols-2" : ""}`}>
                      <FieldShell label={w("pw_c_email")} icon={<AtSign className="size-3.5" />}>
                        <input
                          type="email"
                          autoComplete="email"
                          value={form.email}
                          onChange={(e) => setForm({ ...form, email: e.target.value })}
                          placeholder={w("pw_c_email_ph")}
                          className={siteInputClass}
                        />
                      </FieldShell>
                      {needsTime && (
                        <FieldShell label={w("pw_c_datetime")} icon={<CalendarCheck className="size-3.5" />}>
                          <input
                            type="datetime-local"
                            value={form.preferredDateTime}
                            onChange={(e) => setForm({ ...form, preferredDateTime: e.target.value })}
                            className={siteInputClass}
                          />
                        </FieldShell>
                      )}
                    </div>

                    <FieldShell label={w("pw_c_message")} icon={<MessageSquare className="size-3.5" />}>
                      <textarea
                        rows={4}
                        value={form.message}
                        onChange={(e) => setForm({ ...form, message: e.target.value })}
                        placeholder={
                          form.inquiryType === "Requirement"
                            ? w("pw_c_message_req_ph")
                            : w("pw_c_message_ph")
                        }
                        className={`${siteInputClass} resize-none`}
                      />
                    </FieldShell>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                      {w("pw_c_privacy") ? (
                        <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                          <ShieldCheck className="size-4 text-emerald-600" strokeWidth={1.8} />
                          {w("pw_c_privacy")}
                        </span>
                      ) : (
                        <span />
                      )}
                      <motion.button
                        type="submit"
                        disabled={submitting}
                        whileHover={{ y: -2 }}
                        whileTap={{ scale: 0.97 }}
                        className={sitePrimaryButtonClass}
                      >
                        {submitting ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
                        {submitting ? w("pw_c_sending") : w("pw_c_send")}
                      </motion.button>
                    </div>
                  </motion.form>
                )}
              </AnimatePresence>
            </div>
          </Reveal>

          <Reveal className="lg:col-span-5" delay={0.1}>
            <div className="relative h-full min-h-[300px] sm:min-h-[420px] overflow-hidden rounded-[28px] sm:rounded-[32px] bg-slate-200 border border-slate-200/70">
              {address || (latitude && longitude) ? (
                mapEmbedSource.trim().startsWith("<iframe") ? (
                  <div
                    className="absolute inset-0 [&_iframe]:w-full [&_iframe]:h-full [&_iframe]:border-0"
                    dangerouslySetInnerHTML={{ __html: mapEmbedSource }}
                  />
                ) : (
                  <iframe
                    src={mapEmbedSource}
                    className="absolute inset-0 h-full w-full border-0"
                    allowFullScreen
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    title="Office location map"
                  />
                )
              ) : (
                <div className="grid h-full place-items-center text-slate-400">
                  <MapPin className="size-12" />
                </div>
              )}
              {(badgeText || registrationNumber || address) && (
                <div className="absolute inset-x-4 bottom-4 flex items-center justify-between gap-3 rounded-[20px] bg-white/90 backdrop-blur-xl p-3 pl-4 shadow-lg">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-slate-900">{displayName}</div>
                    {(badgeText || registrationNumber) && (
                      <div className="truncate text-[11px] text-slate-500">
                        {badgeText}
                        {badgeText && registrationNumber ? " · " : ""}
                        {registrationNumber ? `${w("pw_rera_no")} ${registrationNumber}` : ""}
                      </div>
                    )}
                  </div>
                  {address && (
                    <a
                      href={mapsLink}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-ink-green"
                    >
                      {w("pw_directions")} <ArrowUpRight className="size-3.5" />
                    </a>
                  )}
                </div>
              )}
            </div>
          </Reveal>
        </section>

        {/* Head office + branch offices */}
        {branches.length > 0 && (
          <section id="offices" className="mt-16 scroll-mt-24">
            <Reveal>
              {w("pw_c_offices_label") && <Eyebrow>{w("pw_c_offices_label")}</Eyebrow>}
              <h2 className="mt-3 text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900">
                {w("pw_c_offices_title")}
              </h2>
            </Reveal>
            <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {[
                ...(address
                  ? [{ name: w("pw_head_office"), address, phone, mapsHref: mapsLink, isHead: true }]
                  : []),
                ...branches.map((b) => ({
                  name: b.name || w("pw_c_branch"),
                  address: b.address,
                  phone: b.phone || "",
                  mapsHref: officeBranchMapsLink(b),
                  isHead: false,
                })),
              ].map((office, idx) => (
                <Reveal key={`${office.name}-${idx}`} delay={Math.min(idx, 5) * 0.05}>
                  <div
                    className={`flex h-full flex-col rounded-[24px] border p-6 ${
                      office.isHead
                        ? "border-slate-900 bg-slate-900 text-white"
                        : "border-slate-200/70 bg-white text-slate-900"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={`grid size-10 shrink-0 place-items-center rounded-full ${
                          office.isHead ? "bg-white/15" : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        <MapPin className="size-4" strokeWidth={1.8} />
                      </span>
                      <h3 className="text-base font-semibold">{office.name}</h3>
                    </div>
                    <address
                      className={`mt-4 flex-1 not-italic whitespace-pre-line text-sm leading-relaxed ${
                        office.isHead ? "text-white/80" : "text-slate-600"
                      }`}
                    >
                      {office.address}
                    </address>
                    <div className="mt-5 flex flex-wrap items-center gap-2">
                      {office.phone && (
                        <a
                          href={`tel:${office.phone.replace(/\s+/g, "")}`}
                          className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold ${
                            office.isHead
                              ? "border-white/30 hover:bg-white/10"
                              : "border-slate-300 hover:border-slate-900"
                          }`}
                        >
                          <Phone className="size-3.5" /> {office.phone}
                        </a>
                      )}
                      <a
                        href={office.mapsHref}
                        target="_blank"
                        rel="noreferrer"
                        className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                          office.isHead
                            ? "bg-white text-slate-900 hover:bg-brass hover:text-white"
                            : "bg-slate-900 text-white hover:bg-ink-green"
                        }`}
                      >
                        {w("pw_directions")} <ArrowUpRight className="size-3.5" />
                      </a>
                    </div>
                  </div>
                </Reveal>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
