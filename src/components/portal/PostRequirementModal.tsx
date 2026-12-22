"use client";

/**
 * "Post Your Requirement" pop-up form on the public website (header button).
 * Sends a website inquiry of type "Requirement" with the structured details:
 * it becomes / updates a CRM lead and is listed on the CRM's Requirements page.
 */

import React, { useEffect, useState } from "react";
import Swal from "sweetalert2";
import { AnimatePresence, motion } from "motion/react";
import { AtSign, IndianRupee, Loader2, MapPin, Phone, Send, User, X } from "lucide-react";
import { useSiteModal } from "@/hooks/useSiteModal";
import { FieldShell, siteInputClass, sitePrimaryButtonClass } from "@/components/portal/site-ui";
import { useSiteText } from "@/components/portal/SiteTextProvider";

const LOOKING_TO = ["Buy", "Rent", "Lease"] as const;

const PROPERTY_TYPES = [
  "Flat / Apartment",
  "House / Villa",
  "Plot / Land",
  "Farmhouse / Farmland",
  "Office",
  "Shop / Showroom",
  "Warehouse / Industrial",
  "Other",
];

const EMPTY = {
  lookingTo: "Buy",
  propertyType: "",
  location: "",
  budget: "",
  details: "",
  name: "",
  phone: "",
  email: "",
  website: "", // honeypot
};

export function PostRequirementModal({
  open,
  onClose,
  adminId,
  agencySlug,
  title,
}: {
  open: boolean;
  onClose: () => void;
  adminId?: string;
  agencySlug?: string;
  /** Heading (same wording as the header button). */
  title: string;
}) {
  // hides the floating chat buttons + locks page scroll while open
  useSiteModal(open);
  const w = useSiteText();
  /** Shown names of the choices (the saved value stays the same for the CRM). */
  const lookingLabel: Record<string, string> = { Buy: w("pw_rq_buy"), Rent: w("pw_rq_rent"), Lease: w("pw_rq_lease") };
  const typeLabel: Record<string, string> = {
    "Flat / Apartment": w("pw_rq_t_flat"),
    "House / Villa": w("pw_rq_t_house"),
    "Plot / Land": w("pw_rq_t_plot"),
    "Farmhouse / Farmland": w("pw_rq_t_farm"),
    "Office": w("pw_rq_t_office"),
    "Shop / Showroom": w("pw_rq_t_shop"),
    "Warehouse / Industrial": w("pw_rq_t_warehouse"),
    "Other": w("pw_rq_t_other"),
  };
  const [form, setForm] = useState(EMPTY);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !submitting && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose, submitting]);

  const set = (key: keyof typeof EMPTY, value: string) => setForm((f) => ({ ...f, [key]: value }));

  const warn = (text: string) =>
    Swal.fire({ icon: "warning", title: w("pw_lf_warn_title"), text, confirmButtonColor: "#0e3b2e" });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.propertyType && !form.location.trim() && form.details.trim().length < 5) {
      return void warn(w("pw_rq_w_empty"));
    }
    if (form.name.trim().length < 2) return void warn(w("pw_lf_w_name"));
    if (!/^[+\d][\d\s-]{6,18}$/.test(form.phone.trim())) return void warn(w("pw_lf_w_mobile"));
    if (form.email.trim() && !/^\S+@\S+\.\S+$/.test(form.email.trim())) {
      return void warn(w("pw_lf_w_email"));
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/public/inquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          adminId: adminId || undefined,
          agencySlug: agencySlug || undefined,
          inquiryType: "Requirement",
          name: form.name.trim(),
          phone: form.phone.trim(),
          email: form.email.trim() || undefined,
          message: form.details.trim(),
          website: form.website,
          requirement: {
            lookingTo: form.lookingTo,
            propertyType: form.propertyType,
            location: form.location.trim(),
            budget: form.budget.trim(),
          },
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) throw new Error(json?.error || w("pw_rq_err_text"));
      onClose();
      setForm(EMPTY);
      Swal.fire({
        icon: "success",
        title: w("pw_rq_ok_title"),
        text: w("pw_rq_ok_text"),
        confirmButtonColor: "#0e3b2e",
      });
    } catch (err: any) {
      Swal.fire({ icon: "error", title: w("pw_rq_err_title"), text: err?.message, confirmButtonColor: "#0e3b2e" });
    } finally {
      setSubmitting(false);
    }
  };

  const chip = (active: boolean) =>
    `rounded-full border px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
      active ? "border-transparent text-white" : "border-slate-200 bg-white text-slate-600 hover:border-slate-400"
    }`;
  const chipStyle = (active: boolean) => (active ? { background: "var(--ink-green)" } : undefined);

  return (
    <AnimatePresence>
      {open && (
        <div className="site-modal-frame fixed inset-0 z-[70] flex items-end sm:items-center justify-center p-0 sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => !submitting && onClose()}
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm"
          />
          <motion.form
            onSubmit={submit}
            initial={{ opacity: 0, y: 40, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 30, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 260, damping: 26 }}
            className="site-modal-panel relative z-10 flex max-h-[95dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-[28px] sm:rounded-[32px] bg-white shadow-[0_40px_100px_-30px_rgba(0,0,0,0.6)]"
            role="dialog"
            aria-modal="true"
            aria-label={title}
          >
            {/* Header */}
            <div
              className="relative shrink-0 px-6 sm:px-7 pt-6 pb-5 text-white"
              style={{
                background:
                  "radial-gradient(ellipse at 90% 0%, color-mix(in srgb, var(--brass) 55%, transparent), transparent 60%), linear-gradient(135deg, var(--deep-green), var(--ink-green))",
              }}
            >
              <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/70">{w("pw_rq_label")}</span>
              <h3 className="mt-1 pr-10 text-xl font-semibold tracking-tight">{title}</h3>
              {w("pw_rq_text") && <p className="mt-1 text-xs text-white/75">{w("pw_rq_text")}</p>}
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                aria-label="Close"
                className="absolute right-5 top-5 grid size-9 place-items-center rounded-full bg-white/15 hover:bg-white/30 transition-colors cursor-pointer"
              >
                <X className="size-4" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-6 sm:p-7 space-y-4">
              <input
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={form.website}
                onChange={(e) => set("website", e.target.value)}
                className="hidden"
                aria-hidden
              />

              <div>
                <div className="mb-2 text-[11px] font-semibold text-slate-500">{w("pw_rq_want")}</div>
                <div className="flex flex-wrap gap-2">
                  {LOOKING_TO.filter((v) => lookingLabel[v]).map((v) => (
                    <button key={v} type="button" onClick={() => set("lookingTo", v)}
                      className={chip(form.lookingTo === v)} style={chipStyle(form.lookingTo === v)}>
                      {lookingLabel[v]}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-2 text-[11px] font-semibold text-slate-500">{w("pw_rq_type")}</div>
                <div className="flex flex-wrap gap-2">
                  {PROPERTY_TYPES.filter((v) => typeLabel[v]).map((v) => (
                    <button key={v} type="button" onClick={() => set("propertyType", form.propertyType === v ? "" : v)}
                      className={chip(form.propertyType === v)} style={chipStyle(form.propertyType === v)}>
                      {typeLabel[v]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FieldShell label={w("pw_rq_location")} icon={<MapPin className="size-3.5" />}>
                  <input value={form.location} onChange={(e) => set("location", e.target.value)} maxLength={160}
                    placeholder={w("pw_rq_location_ph")} className={siteInputClass} />
                </FieldShell>
                <FieldShell label={w("pw_rq_budget")} icon={<IndianRupee className="size-3.5" />}>
                  <input value={form.budget} onChange={(e) => set("budget", e.target.value)} maxLength={80}
                    placeholder={w("pw_rq_budget_ph")} className={siteInputClass} />
                </FieldShell>
              </div>

              <FieldShell label={w("pw_rq_details")}>
                <textarea value={form.details} onChange={(e) => set("details", e.target.value)} rows={3} maxLength={1500}
                  placeholder={w("pw_rq_details_ph")} className={`${siteInputClass} resize-none`} />
              </FieldShell>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FieldShell label={w("pw_lf_name")} icon={<User className="size-3.5" />} required>
                  <input value={form.name} onChange={(e) => set("name", e.target.value)} maxLength={80}
                    autoComplete="name" className={siteInputClass} />
                </FieldShell>
                <FieldShell label={w("pw_rq_mobile")} icon={<Phone className="size-3.5" />} required>
                  <input type="tel" inputMode="tel" value={form.phone} onChange={(e) => set("phone", e.target.value)} maxLength={20}
                    autoComplete="tel" className={siteInputClass} />
                </FieldShell>
              </div>
              <FieldShell label={w("pw_rq_email")} icon={<AtSign className="size-3.5" />}>
                <input type="email" value={form.email} onChange={(e) => set("email", e.target.value)} maxLength={120}
                  autoComplete="email" className={siteInputClass} />
              </FieldShell>
            </div>

            {/* Footer */}
            <div className="shrink-0 border-t border-slate-100 px-6 sm:px-7 py-4">
              <button type="submit" disabled={submitting} className={`${sitePrimaryButtonClass} w-full`}>
                {submitting ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
                {submitting ? w("pw_pf_sending") : w("pw_rq_submit")}
              </button>
            </div>
          </motion.form>
        </div>
      )}
    </AnimatePresence>
  );
}
