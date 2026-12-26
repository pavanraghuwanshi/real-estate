"use client";

import React, { useState } from "react";
import Swal from "sweetalert2";
import { AnimatePresence, motion } from "motion/react";
import {
  AtSign,
  Loader2,
  MessageSquare,
  Phone,
  Send,
  ShieldCheck,
  User,
  X,
} from "lucide-react";
import {
  FieldShell,
  siteInputClass,
  sitePrimaryButtonClass,
} from "@/components/portal/site-ui";
import { withDownloadQuery } from "@/lib/uploadWithProgress";
import { focusOnDesktop, useSiteModal } from "@/hooks/useSiteModal";
import { getEnquiryTracking } from "@/lib/projectEnquiry";
import { useSiteText } from "@/components/portal/SiteTextProvider";

/** Text placed inside the popup's HTML. */
const escapeHtml = (v: string) =>
  v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

interface ProjectInquiryModalProps {
  isOpen: boolean;
  onClose: () => void;
  project: {
    id: string;
    name: string;
    projectCode?: string;
    location?: { city?: string; address?: string };
    brochureUrl?: string;
  } | null;
  adminId?: string;
  onSuccess?: () => void;
}

export function ProjectInquiryModal({
  isOpen,
  onClose,
  project,
  adminId,
  onSuccess,
}: ProjectInquiryModalProps) {
  const w = useSiteText();
  const [submitting, setSubmitting] = useState(false);
  // hide the floating chat buttons + lock page scroll while open
  useSiteModal(Boolean(isOpen && project));

  const [formData, setFormData] = useState({
    name: "",
    phone: "",
    email: "",
    message: "",
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!project) return;
    if (!formData.name.trim() || !formData.phone.trim()) {
      Swal.fire({
        icon: "warning",
        title: w("pw_pf_required_title"),
        text: w("pw_pf_required"),
        confirmButtonColor: "#0e3b2e",
      });
      return;
    }

    try {
      setSubmitting(true);
      const res = await fetch("/api/public/inquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          adminId: adminId || undefined,
          projectId: project.id,
          inquiryType: "Project",
          tracking: getEnquiryTracking(),
          name: formData.name.trim(),
          phone: formData.phone.trim(),
          email: formData.email.trim() || undefined,
          message: formData.message.trim() || undefined,
        }),
      });

      const json = await res.json();

      if (!res.ok || !json.success) {
        throw new Error(json.error || w("pw_jf_err_text"));
      }

      const brochureHref = project.brochureUrl
        ? withDownloadQuery(project.brochureUrl)
        : "";

      onClose();
      setFormData({ name: "", phone: "", email: "", message: "" });
      onSuccess?.();

      Swal.fire({
        icon: "success",
        title: w("pw_jm_ok_title"),
        html: `
          <div style="font-size: 13px; color: #1d2a24; text-align: left; padding: 6px;">
            <p><strong>${escapeHtml(w("pw_jm_ok_project"))}</strong> ${escapeHtml(project.name)}</p>
            <p><strong>${escapeHtml(w("pw_pm_ok_visitor"))}</strong> ${escapeHtml(formData.name)}</p>
            <p><strong>${escapeHtml(w("pw_pm_ok_contact"))}</strong> ${escapeHtml(formData.phone)}</p>
            ${w("pw_jm_ok_text") ? `<p style="margin-top: 8px; color: #6b6a60;">${escapeHtml(w("pw_jm_ok_text"))}</p>` : ""}
            ${
              brochureHref
                ? `<div style="margin-top: 14px; padding-top: 12px; border-top: 1px solid #e5e7eb; text-align: center;">
                    <a href="${brochureHref}" download style="display: inline-block; padding: 10px 18px; background: #0e3b2e; color: #f6f2ea; font-weight: 700; font-size: 12px; text-transform: uppercase; letter-spacing: 0.06em; border-radius: 6px; text-decoration: none;">
                      ${escapeHtml(w("pw_jf_brochure_btn"))}
                    </a>
                  </div>`
                : ""
            }
          </div>
        `,
        confirmButtonColor: "#0e3b2e",
      });
    } catch (err: any) {
      Swal.fire({
        icon: "error",
        title: w("pw_pf_err_title"),
        text: err.message || w("pw_pf_err_text"),
        confirmButtonColor: "#0e3b2e",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && project && (
        <div className="site-modal-frame fixed inset-0 z-[70] flex items-end sm:items-center justify-center p-0 sm:p-4" style={{ perspective: 1400 }}>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm"
          />

          {/* Panel flips in like a card */}
          <motion.div
            initial={{ opacity: 0, rotateX: 18, y: 40, scale: 0.96 }}
            animate={{ opacity: 1, rotateX: 0, y: 0, scale: 1 }}
            exit={{ opacity: 0, rotateX: 12, y: 30, scale: 0.97 }}
            transition={{ type: "spring", stiffness: 260, damping: 26 }}
            style={{ transformOrigin: "bottom center" }}
            className="site-modal-panel relative z-10 w-full max-w-lg max-h-[92dvh] sm:max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain rounded-t-[28px] sm:rounded-[32px] bg-white shadow-[0_40px_100px_-30px_rgba(0,0,0,0.6)]"
            role="dialog"
            aria-modal="true"
          >
            {/* Header band */}
            <div
              className="relative px-5 sm:px-7 pt-4 sm:pt-6 pb-3.5 sm:pb-5 text-white"
              style={{
                background:
                  "radial-gradient(ellipse at 90% 0%, color-mix(in srgb, var(--brass) 55%, transparent), transparent 60%), linear-gradient(135deg, var(--deep-green), var(--ink-green))",
              }}
            >
              <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/70">
                {w("pw_pm_eyebrow")}
              </span>
              <h3 className="mt-0.5 sm:mt-1 pr-10 text-lg sm:text-xl font-semibold leading-snug tracking-tight line-clamp-1 sm:line-clamp-2">
                {project.name}
              </h3>
              <p className="mt-1.5 flex items-center gap-1.5 text-xs text-white/75">
                <ShieldCheck className="size-3.5" strokeWidth={1.8} />
                <span>
                  {project.projectCode || w("pw_jm_code_na")}
                  {project.location?.city ? ` · ${project.location.city}` : ""}
                </span>
              </p>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="absolute right-4 top-4 sm:right-5 sm:top-5 grid size-9 place-items-center rounded-full bg-white/15 hover:bg-white/30 transition-colors cursor-pointer"
              >
                <X className="size-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-2.5 sm:space-y-3 px-4 pt-4 pb-3 sm:p-7">
              <FieldShell label={w("pw_pf_name")} icon={<User className="size-3.5" />} required>
                <input
                  type="text"
                  required
                  ref={focusOnDesktop}
                  autoComplete="name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder={w("pw_pf_name_ph")}
                  className={siteInputClass}
                />
              </FieldShell>

              <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
                <FieldShell label={w("pw_pf_mobile")} icon={<Phone className="size-3.5" />} required>
                  <input
                    type="tel"
                    required
                    inputMode="tel"
                    autoComplete="tel"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder={w("pw_pm_mobile_ph")}
                    className={siteInputClass}
                  />
                </FieldShell>
                <FieldShell label={w("pw_pf_email")} icon={<AtSign className="size-3.5" />}>
                  <input
                    type="email"
                    autoComplete="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder={w("pw_pm_email_ph")}
                    className={siteInputClass}
                  />
                </FieldShell>
              </div>

              <FieldShell label={w("pw_pf_message")} icon={<MessageSquare className="size-3.5" />}>
                <textarea
                  rows={3}
                  value={formData.message}
                  onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                  placeholder={w("pw_jm_message_ph")}
                  className={`${siteInputClass} resize-none h-12 sm:h-auto`}
                />
              </FieldShell>

              <div className="sticky bottom-0 z-10 -mx-4 flex items-center gap-2 border-t border-slate-100 bg-white px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:px-0 sm:pb-0 sm:pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-full border border-slate-200 px-5 py-3.5 text-sm font-semibold text-slate-600 hover:border-slate-400 hover:text-slate-900 transition-colors cursor-pointer"
                >
                  {w("pw_pm_cancel")}
                </button>
                <motion.button
                  type="submit"
                  disabled={submitting}
                  whileTap={{ scale: 0.97 }}
                  className={`${sitePrimaryButtonClass} flex-1`}
                >
                  {submitting ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
                  {submitting ? w("pw_pf_sending") : w("pw_pf_send")}
                </motion.button>
              </div>
              {w("pw_pm_privacy") && (
                <p className="text-center text-[11px] text-slate-500">{w("pw_pm_privacy")}</p>
              )}
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
