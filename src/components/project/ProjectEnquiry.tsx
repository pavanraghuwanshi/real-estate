"use client";

/**
 * Enquiry form for a project, in a dialog or inside the page. One form serves
 * every action (enquire, callback, site visit, brochure, latest price,
 * WhatsApp, advisor); each request reaches the CRM with its own type, the
 * project, the page address and the visit's source.
 */

import React, { useId, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import {
  AtSign,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Download,
  Home,
  Loader2,
  MessageSquare,
  Phone,
  Send,
  User,
  Wallet,
  X,
} from "lucide-react";
import { FaWhatsapp } from "react-icons/fa6";
import { FieldShell, siteInputClass, sitePrimaryButtonClass } from "@/components/portal/site-ui";
import { useSiteText } from "@/components/portal/SiteTextProvider";
import { useSiteModal } from "@/hooks/useSiteModal";
import { withDownloadQuery } from "@/lib/uploadWithProgress";
import { BUDGET_RANGES } from "@/lib/projectContent";
import {
  ENQUIRY_PURPOSES,
  getEnquiryTracking,
  isValidPhone,
  trackProjectEvent,
  type ProjectEnquiryType,
} from "@/lib/projectEnquiry";

export interface ProjectEnquiryTarget {
  id: string;
  name: string;
  city?: string;
  configurations: string[];
  brochureUrl?: string;
  priceListUrl?: string;
  /** Project page address, when the form is opened from another page. */
  pageUrl?: string;
}

export interface ProjectEnquiryContext {
  adminId?: string;
  companyName?: string;
  whatsappNumber?: string | null;
  /** Agency privacy policy; the link is left out when there is none. */
  privacyHref?: string;
}

const EMPTY = {
  name: "",
  phone: "",
  email: "",
  configuration: "",
  budget: "",
  purpose: "",
  contactTime: "",
  visitAt: "",
  message: "",
  website: "",
};

/** Agency's WhatsApp chat with a ready message about the project; "" without a number. */
export function projectWhatsAppHref(number: string | null | undefined, message: string) {
  const digits = String(number || "").replace(/\D/g, "");
  return digits ? `https://wa.me/${digits}?text=${encodeURIComponent(message)}` : "";
}

export function ProjectEnquiryForm({
  project,
  context,
  type = "Project",
  configuration = "",
}: {
  project: ProjectEnquiryTarget;
  context: ProjectEnquiryContext;
  type?: ProjectEnquiryType;
  configuration?: string;
}) {
  const w = useSiteText();
  const company = context.companyName || "our team";
  const consentId = useId();
  const [form, setForm] = useState({ ...EMPTY, configuration });
  const [consent, setConsent] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [sentName, setSentName] = useState("");

  const set = (key: keyof typeof EMPTY) => (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>,
  ) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const waHref = projectWhatsAppHref(context.whatsappNumber, w("pw_en_wa_msg", { project: project.name }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !isValidPhone(form.phone)) {
      setError(w("pw_pf_required"));
      return;
    }
    setSending(true);
    setError("");
    try {
      const res = await fetch("/api/public/inquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          adminId: context.adminId,
          projectId: project.id,
          inquiryType: type,
          name: form.name.trim(),
          phone: form.phone.trim(),
          email: form.email.trim() || undefined,
          message: form.message.trim() || undefined,
          preferredDateTime: form.visitAt ? new Date(form.visitAt).toISOString() : undefined,
          interest: {
            configuration: form.configuration,
            budget: form.budget,
            purpose: form.purpose,
            contactTime: form.contactTime,
          },
          tracking: getEnquiryTracking(project.pageUrl),
          consent,
          website: form.website,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) throw new Error(json?.error || w("pw_pf_err_text"));
      setSentName(form.name.trim());
    } catch (err) {
      setError(err instanceof Error ? err.message : w("pw_pf_err_text"));
    } finally {
      setSending(false);
    }
  };

  if (sentName) {
    const downloadClass = `${sitePrimaryButtonClass} w-full`;
    return (
      <div role="status" className="py-4 text-center">
        <CheckCircle2 className="mx-auto size-11 text-emerald-600" strokeWidth={1.6} />
        <h4 className="mt-3 text-lg font-semibold text-slate-900">{w("pw_en_ok_title", { name: sentName })}</h4>
        <p className="mt-1.5 text-sm text-slate-600">{w("pw_en_ok_text", { project: project.name })}</p>
        <div className="mt-5 space-y-2.5">
          {type === "Brochure" && project.brochureUrl && (
            <a
              href={withDownloadQuery(project.brochureUrl)}
              download
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackProjectEvent(project.id, "brochure")}
              className={downloadClass}
            >
              <Download className="size-4" /> {w("pw_en_ok_brochure")}
            </a>
          )}
          {type === "Latest_Price" && project.priceListUrl && (
            <a
              href={withDownloadQuery(project.priceListUrl)}
              download
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackProjectEvent(project.id, "priceList")}
              className={downloadClass}
            >
              <Download className="size-4" /> {w("pw_en_ok_price")}
            </a>
          )}
          {type === "WhatsApp" && waHref && (
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackProjectEvent(project.id, "whatsapp")}
              className={downloadClass}
            >
              <FaWhatsapp className="size-4" /> {w("pw_en_ok_wa")}
            </a>
          )}
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <FieldShell label={w("pw_pf_name")} icon={<User className="size-3.5" />} required className="sm:col-span-2">
          <input
            required
            autoComplete="name"
            maxLength={120}
            value={form.name}
            onChange={set("name")}
            placeholder={w("pw_pf_name_ph")}
            className={siteInputClass}
          />
        </FieldShell>
        <FieldShell label={w("pw_pf_mobile")} icon={<Phone className="size-3.5" />} required>
          <input
            type="tel"
            required
            inputMode="tel"
            autoComplete="tel"
            maxLength={22}
            value={form.phone}
            onChange={set("phone")}
            placeholder={w("pw_pf_mobile_ph")}
            className={siteInputClass}
          />
        </FieldShell>
        <FieldShell label={w("pw_pf_email")} icon={<AtSign className="size-3.5" />}>
          <input
            type="email"
            autoComplete="email"
            maxLength={160}
            value={form.email}
            onChange={set("email")}
            placeholder={w("pw_pf_email_ph")}
            className={siteInputClass}
          />
        </FieldShell>
        {type === "Schedule_Visit" && (
          <FieldShell
            label={w("pw_en_visit")}
            icon={<CalendarCheck className="size-3.5" />}
            required
            className="sm:col-span-2"
          >
            <input
              type="datetime-local"
              required
              value={form.visitAt}
              onChange={set("visitAt")}
              className={siteInputClass}
            />
          </FieldShell>
        )}
        {project.configurations.length > 0 && (
          <FieldShell label={w("pw_en_config")} icon={<Home className="size-3.5" />}>
            <select value={form.configuration} onChange={set("configuration")} className={siteInputClass}>
              <option value="">{w("pw_en_config_any")}</option>
              {project.configurations.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </FieldShell>
        )}
        <FieldShell label={w("pw_en_budget")} icon={<Wallet className="size-3.5" />}>
          <select value={form.budget} onChange={set("budget")} className={siteInputClass}>
            <option value="">{w("pw_en_budget_any")}</option>
            {BUDGET_RANGES.map((b) => (
              <option key={b.value}>{b.label}</option>
            ))}
          </select>
        </FieldShell>
        {type !== "Schedule_Visit" && (
          <FieldShell
            label={w("pw_en_time")}
            icon={<Clock className="size-3.5" />}
            className={project.configurations.length > 0 ? "sm:col-span-2" : ""}
          >
            <select value={form.contactTime} onChange={set("contactTime")} className={siteInputClass}>
              <option value="">{w("pw_en_time_any")}</option>
              {["pw_en_time_1", "pw_en_time_2", "pw_en_time_3"].map((k) => (
                <option key={k}>{w(k)}</option>
              ))}
            </select>
          </FieldShell>
        )}
      </div>

      <fieldset>
        <legend className="mb-1.5 text-xs font-medium text-slate-500">{w("pw_en_purpose")}</legend>
        <div className="flex flex-wrap gap-1.5">
          {ENQUIRY_PURPOSES.map((p) => {
            const active = form.purpose === p;
            return (
              <button
                key={p}
                type="button"
                aria-pressed={active}
                onClick={() => setForm((f) => ({ ...f, purpose: active ? "" : p }))}
                className={`rounded-full border px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-200 bg-white text-slate-600 hover:border-slate-400"
                }`}
              >
                {p}
              </button>
            );
          })}
        </div>
      </fieldset>

      <FieldShell label={w("pw_pf_message")} icon={<MessageSquare className="size-3.5" />}>
        <textarea
          rows={2}
          maxLength={2000}
          value={form.message}
          onChange={set("message")}
          placeholder={w("pw_pf_message_ph")}
          className={`${siteInputClass} resize-none`}
        />
      </FieldShell>

      {/* spam trap: people never see or fill this */}
      <input
        type="text"
        name="website"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        value={form.website}
        onChange={set("website")}
        className="absolute -left-[9999px] h-px w-px opacity-0"
      />

      <div className="flex items-start gap-2.5 text-xs leading-relaxed text-slate-600">
        <input
          id={consentId}
          type="checkbox"
          required
          checked={consent}
          onChange={(e) => setConsent(e.target.checked)}
          className="mt-0.5 size-4 shrink-0 accent-slate-900"
        />
        <span>
          <label htmlFor={consentId}>{w("pw_en_consent", { company })}</label>
          {context.privacyHref && (
            <>
              {" "}
              <a
                href={context.privacyHref}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-slate-900 underline underline-offset-2"
              >
                {w("pw_en_privacy")}
              </a>
            </>
          )}
        </span>
      </div>

      {error && (
        <p role="alert" className="rounded-2xl bg-red-50 px-4 py-2.5 text-sm text-red-700">
          {error}
        </p>
      )}

      <button type="submit" disabled={sending} className={`${sitePrimaryButtonClass} w-full`}>
        {sending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
        {sending ? w("pw_pf_sending") : w("pw_en_send")}
      </button>
      {type === "WhatsApp" && waHref && (
        <a
          href={waHref}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => trackProjectEvent(project.id, "whatsapp")}
          className="flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-600 underline underline-offset-2 hover:text-slate-900"
        >
          {w("pw_en_wa_direct")}
        </a>
      )}
    </form>
  );
}

export interface OpenEnquiry {
  type: ProjectEnquiryType;
  project: ProjectEnquiryTarget;
  configuration?: string;
}

/** Rendered inside the page (not in a portal) so it keeps the agency's theme colours. */
export function ProjectEnquiryDialog({
  enquiry,
  context,
  onClose,
}: {
  enquiry: OpenEnquiry | null;
  context: ProjectEnquiryContext;
  onClose: () => void;
}) {
  const w = useSiteText();
  useSiteModal(Boolean(enquiry));
  if (!enquiry) return null;
  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Overlay className="fixed inset-0 z-[70] bg-slate-950/60 backdrop-blur-sm" />
      <div className="site-modal-frame pointer-events-none fixed inset-0 z-[71] flex items-end justify-center sm:items-center sm:p-4">
        <Dialog.Content
          aria-describedby={undefined}
          className="site-modal-panel pointer-events-auto max-h-[92dvh] w-full max-w-lg overflow-y-auto overscroll-contain rounded-t-[28px] bg-white shadow-2xl focus:outline-none sm:max-h-[calc(100dvh-2rem)] sm:rounded-[28px]"
        >
          <div className="sticky top-0 z-10 flex items-start justify-between gap-3 bg-ink-green px-5 py-4 text-white sm:px-7">
            <div className="min-w-0">
              <Dialog.Title className="text-lg font-semibold leading-snug">
                {w(`pw_en_${enquiry.type}`, { company: context.companyName || "property" })}
              </Dialog.Title>
              <p className="truncate text-sm text-white/80">
                {[enquiry.project.name, enquiry.project.city].filter(Boolean).join(", ")}
              </p>
            </div>
            <Dialog.Close
              aria-label={w("pw_en_close")}
              className="grid size-10 shrink-0 place-items-center rounded-full bg-white/15 hover:bg-white/30 cursor-pointer"
            >
              <X className="size-4" />
            </Dialog.Close>
          </div>
          <div className="px-5 pb-6 pt-5 sm:px-7">
            <ProjectEnquiryForm
              key={`${enquiry.project.id}-${enquiry.type}-${enquiry.configuration || ""}`}
              project={enquiry.project}
              context={context}
              type={enquiry.type}
              configuration={enquiry.configuration}
            />
          </div>
        </Dialog.Content>
      </div>
    </Dialog.Root>
  );
}
