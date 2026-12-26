"use client";

import React, { useState } from "react";
import Swal from "sweetalert2";
import { motion } from "motion/react";
import {
  AtSign,
  CalendarCheck,
  Download,
  Loader2,
  MessageSquare,
  Phone,
  Send,
  ShieldCheck,
  User,
} from "lucide-react";
import {
  FieldShell,
  siteInputClass,
  sitePrimaryButtonClass,
} from "@/components/portal/site-ui";
import { withDownloadQuery } from "@/lib/uploadWithProgress";
import { getEnquiryTracking } from "@/lib/projectEnquiry";
import { useSiteText } from "@/components/portal/SiteTextProvider";

/** Text placed inside the popup's HTML. */
const escapeHtml = (v: string) =>
  v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

interface ProjectDetailInquiryFormProps {
  projectId: string;
  projectName: string;
  projectCode?: string;
  adminId?: string;
  brochureUrl?: string;
  onSuccess?: () => void;
}

export function ProjectDetailInquiryForm({
  projectId,
  projectName,
  projectCode,
  adminId,
  brochureUrl,
  onSuccess,
}: ProjectDetailInquiryFormProps) {
  const w = useSiteText();
  const [submitting, setSubmitting] = useState(false);
  const [unlockedBrochureUrl, setUnlockedBrochureUrl] = useState<string>("");
  const [formData, setFormData] = useState({
    name: "",
    phone: "",
    email: "",
    message: "",
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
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
          projectId,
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

      setFormData({ name: "", phone: "", email: "", message: "" });
      if (brochureUrl) {
        setUnlockedBrochureUrl(brochureUrl);
      }
      onSuccess?.();
      const brochureHref = brochureUrl ? withDownloadQuery(brochureUrl) : "";
      Swal.fire({
        icon: "success",
        title: w("pw_jf_ok_title"),
        html: `
          <div style="font-size: 13px; color: #1d2a24;">
            <p>${escapeHtml(w("pw_jf_ok_text", { title: projectName }))}</p>
            ${
              brochureHref
                ? `<div style="margin-top: 12px;">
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

  const intents = [
    { label: w("pw_pf_intent1"), text: w("pw_pf_intent1_msg") },
    { label: w("pw_jf_intent2"), text: w("pw_jf_intent2_msg") },
    { label: w("pw_pf_intent3"), text: w("pw_pf_intent3_msg") },
  ].filter((intent) => intent.label);

  return (
    <div className="rounded-[32px]">
      <div className="relative overflow-hidden rounded-[32px] bg-white border border-slate-200/70 shadow-[0_30px_70px_-35px_rgba(15,23,42,0.45)]">
        {/* Header band */}
        <div
          className="relative px-6 pt-6 pb-5 text-white"
          style={{
            background:
              "radial-gradient(ellipse at 90% 0%, color-mix(in srgb, var(--brass) 55%, transparent), transparent 60%), linear-gradient(135deg, var(--deep-green), var(--ink-green))",
          }}
        >
          {/* ID badge sits in the row (not on top of the heading) so long headings wrap beside it */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-white/15 border border-white/25 backdrop-blur">
                <CalendarCheck className="size-5" />
              </span>
              <div className="min-w-0">
                <h3 className="text-lg font-semibold tracking-tight leading-snug">{w("pw_jf_title")}</h3>
                {w("pw_pf_subtitle") && (
                  <p className="text-xs text-white/75">{w("pw_pf_subtitle")}</p>
                )}
              </div>
            </div>
            {projectCode && (
              <span className="shrink-0 rounded-full bg-white/15 px-2.5 py-1 text-[10px] font-semibold whitespace-nowrap">
                {projectCode}
              </span>
            )}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 p-5 sm:p-6">
          {unlockedBrochureUrl && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-[16px] flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-emerald-900">
                {w("pw_pf_unlocked")}
              </span>
              <a
                href={withDownloadQuery(unlockedBrochureUrl)}
                download
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 bg-emerald-600 text-white text-[11px] font-semibold hover:bg-emerald-700"
              >
                <Download className="size-3.5" />
                <span>{w("pw_pf_download")}</span>
              </a>
            </div>
          )}

          <div className="flex flex-wrap gap-1.5 pb-1">
            {intents.map((intent) => {
              const active = formData.message === intent.text;
              return (
                <button
                  key={intent.label}
                  type="button"
                  onClick={() =>
                    setFormData({ ...formData, message: active ? "" : intent.text })
                  }
                  className={`rounded-full px-3 py-1.5 text-[11px] font-semibold border transition-all cursor-pointer ${
                    active
                      ? "bg-slate-900 text-white border-slate-900"
                      : "bg-white text-slate-600 border-slate-200 hover:border-slate-400"
                  }`}
                >
                  {intent.label}
                </button>
              );
            })}
          </div>

          <FieldShell label={w("pw_pf_name")} icon={<User className="size-3.5" />} required>
            <input
              type="text"
              required
              autoComplete="name"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder={w("pw_pf_name_ph")}
              className={siteInputClass}
            />
          </FieldShell>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-3">
            <FieldShell label={w("pw_pf_mobile")} icon={<Phone className="size-3.5" />} required>
              <input
                type="tel"
                required
                autoComplete="tel"
                inputMode="tel"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                placeholder={w("pw_pf_mobile_ph")}
                className={siteInputClass}
              />
            </FieldShell>
            <FieldShell label={w("pw_pf_email")} icon={<AtSign className="size-3.5" />}>
              <input
                type="email"
                autoComplete="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                placeholder={w("pw_pf_email_ph")}
                className={siteInputClass}
              />
            </FieldShell>
          </div>

          <FieldShell label={w("pw_pf_message")} icon={<MessageSquare className="size-3.5" />}>
            <textarea
              rows={3}
              value={formData.message}
              onChange={(e) => setFormData({ ...formData, message: e.target.value })}
              placeholder={w("pw_pf_message_ph")}
              className={`${siteInputClass} resize-none`}
            />
          </FieldShell>

          <motion.button
            type="submit"
            disabled={submitting}
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.97, y: 1 }}
            className={`${sitePrimaryButtonClass} w-full`}
          >
            {submitting ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Send className="size-4" />
            )}
            {submitting ? w("pw_pf_sending") : brochureUrl ? w("pw_pf_send_brochure") : w("pw_pf_send")}
          </motion.button>

          {w("pw_pf_privacy") && (
            <div className="flex items-center justify-center gap-1.5 pt-1 text-[11px] text-slate-500">
              <ShieldCheck className="size-3.5 text-emerald-600" strokeWidth={1.8} />
              <span>{w("pw_pf_privacy")}</span>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
