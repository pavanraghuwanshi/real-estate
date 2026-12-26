"use client";

/**
 * Sticky bottom-right contact dock shown on every public website page
 * (rendered by <SiteShell>). Offers:
 *  - WhatsApp: opens a chat with the agency's WhatsApp number (falls back to phone).
 *  - Contact us: opens a quick enquiry form that posts to /api/public/inquiries
 *    (lands in the CRM as a "General" / "Callback" website inquiry).
 */

import React, { Suspense, useCallback, useEffect, useState } from "react";
import { useReducedMotionSafe } from "@/hooks/useReducedMotionSafe";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { FaWhatsapp } from "react-icons/fa6";
import {
  AtSign,
  CheckCircle2,
  Loader2,
  MessageSquare,
  Phone,
  Send,
  User,
  X,
} from "lucide-react";
import { LeadNudgePopup } from "@/components/portal/LeadNudgePopup";
import { RegisterPropertyBubble } from "@/components/portal/RegisterPropertyBubble";
import { FieldShell, siteInputClass, sitePrimaryButtonClass } from "@/components/portal/site-ui";
import { getEnquiryTracking, rememberVisitSource } from "@/lib/projectEnquiry";
import { useSiteText } from "@/components/portal/SiteTextProvider";


/** Below Tailwind's `sm` breakpoint. */
const isPhoneViewport = () => {
  try {
    return window.matchMedia("(max-width: 639px)").matches;
  } catch {
    return false;
  }
};

interface FloatingContactDockProps {
  settings?: any;
}

export function FloatingContactDock({ settings }: FloatingContactDockProps) {
  const siteText = useSiteText();
  // on every public page: keep the campaign of this visit for later enquiries
  useEffect(() => rememberVisitSource(), []);
  const pathname = usePathname() || "";
  const reduceMotion = useReducedMotionSafe();
  const [open, setOpen] = useState(false);
  const [showGreeting, setShowGreeting] = useState(false);
  const [nudgeVisible, setNudgeVisible] = useState(false);
  const handleNudgeVisible = useCallback((v: boolean) => setNudgeVisible(v), []);
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    name: "",
    phone: "",
    email: "",
    message: "",
    callback: false,
  });

  const displayName =
    settings?.branding?.companyName?.trim() || "our team";
  // page wording with "our team" when the company name is empty
  const w: typeof siteText = (key, vars) => siteText(key, { company: displayName, ...vars });
  const adminId: string | undefined = settings?.adminId
    ? String(settings.adminId)
    : undefined;
  const whatsappDigits = String(
    // Same fallbacks as the header's "Call us now" (phone, then alternate phone).
    settings?.contact?.whatsappNumber?.trim() ||
      settings?.contact?.phone?.trim() ||
      settings?.contact?.alternatePhone?.trim() ||
      "",
  ).replace(/[^\d]/g, "");

  const pageLabel =
    typeof document !== "undefined" ? document.title : pathname || "website";
  const whatsappHref = whatsappDigits
    ? `https://wa.me/${whatsappDigits}?text=${encodeURIComponent(
        w("pw_d_wa_msg"),
      )}`
    : "";

  const initial = (settings?.branding?.companyName?.trim() || "H").charAt(0).toUpperCase();

  // "Hi there" greeting (Website Management → Suggestion Pop-up → Greeting bubble)
  const greeting = settings?.greetingBubble || {};
  const greetingEnabled = greeting.enabled !== false;
  const greetingTitle: string = greeting.title?.trim() || "Hi there 👋";
  const greetingText: string =
    greeting.text?.trim() || "Looking for a property? Ask us anything — we're happy to help.";
  const greetingButton: string = greeting.button?.trim() || "Send us a message →";

  // Friendly greeting bubble a few seconds after every page visit.
  // ✕ hides it for the current page only; it returns on the next page/reload.
  // Never on phones: it covers the page content there and interrupts browsing.
  useEffect(() => {
    if (!greetingEnabled) return;
    const t = window.setTimeout(() => {
      if (!isPhoneViewport()) setShowGreeting(true);
    }, 4000);
    return () => {
      window.clearTimeout(t);
      setShowGreeting(false);
    };
  }, [pathname, greetingEnabled]);

  const dismissGreeting = () => setShowGreeting(false);

  // Phones: while the visitor types in any form on the page (enquiry, contact…),
  // the floating buttons step aside so they never cover a field or the Send button.
  useEffect(() => {
    const root = document.documentElement;
    const isField = (el: EventTarget | null) =>
      el instanceof HTMLElement &&
      el.matches("input:not([type=checkbox]):not([type=radio]), textarea, select") &&
      !el.closest("[data-dock-panel]");
    const onFocusIn = (e: FocusEvent) => {
      if (isField(e.target) && isPhoneViewport()) root.setAttribute("data-site-typing", "");
    };
    const onFocusOut = (e: FocusEvent) => {
      if (!isField(e.relatedTarget)) root.removeAttribute("data-site-typing");
    };
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", onFocusOut);
    return () => {
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", onFocusOut);
      root.removeAttribute("data-site-typing");
    };
  }, []);

  const close = () => {
    setOpen(false);
    setError("");
    // reset the success state once the panel has animated out
    setTimeout(() => setSent(false), 300);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.phone.trim()) {
      setError(w("pw_d_required"));
      return;
    }
    try {
      setSubmitting(true);
      setError("");
      const res = await fetch("/api/public/inquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          adminId,
          inquiryType: form.callback ? "Callback" : "General",
          tracking: getEnquiryTracking(),
          name: form.name.trim(),
          phone: form.phone.trim(),
          email: form.email.trim() || undefined,
          message:
            [form.message.trim(), `(Sent from page: ${pageLabel})`]
              .filter(Boolean)
              .join("\n") || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || w("pw_d_error"));
      }
      setSent(true);
      setForm({ name: "", phone: "", email: "", message: "", callback: false });
    } catch (err: any) {
      setError(err.message || w("pw_d_error"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Suspense fallback={null}>
        <LeadNudgePopup
          adminId={adminId}
          displayName={displayName}
          config={settings?.leadPopup}
          suppressed={open}
          onVisibleChange={handleNudgeVisible}
        />
      </Suspense>

      {/* "Own a property? Register it free" bubble — bottom-left, only when the
          agency enabled both property registration and the floating pop-up */}
      {settings?.enableGuestPropertyListing === true &&
        settings?.enableGuestListingBubble !== false && (
          <RegisterPropertyBubble
            adminId={adminId}
            // only the suggestion card (when placed on the left) shares this corner
            suppressed={nudgeVisible && settings?.leadPopup?.position === "left"}
            position={settings?.guestListingBubblePosition}
          />
        )}

      {/* Dock buttons */}
      <div className="site-floating fixed bottom-4 right-3 sm:bottom-6 sm:right-6 z-[60] flex flex-col items-end gap-2.5 sm:gap-3">
        {/* Greeting bubble */}
        <AnimatePresence>
          {greetingEnabled && showGreeting && !open && !nudgeVisible && (
            <motion.div
              key="dock-greeting"
              initial={{ opacity: 0, y: 12, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.9 }}
              transition={{ type: "spring", stiffness: 280, damping: 22 }}
              style={{ transformOrigin: "bottom right" }}
              className="relative mb-1 hidden sm:block w-[270px] rounded-[22px] rounded-br-[6px] bg-white p-4 pr-9 border border-slate-200/80 shadow-[0_25px_60px_-20px_rgba(15,23,42,0.45)]"
            >
              <button
                type="button"
                onClick={dismissGreeting}
                aria-label="Dismiss message"
                className="absolute right-2.5 top-2.5 grid size-6 place-items-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="size-3.5" />
              </button>
              <div className="flex items-start gap-3">
                <span
                  className="relative grid size-10 shrink-0 place-items-center rounded-full text-sm font-semibold text-white"
                  style={{ background: "linear-gradient(135deg, var(--ink-green), var(--brass))" }}
                >
                  {initial}
                  <span className="absolute -bottom-0.5 -right-0.5 size-3 rounded-full bg-emerald-500 ring-2 ring-white" />
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900">{greetingTitle}</div>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-500">{greetingText}</p>
                  <button
                    type="button"
                    onClick={() => {
                      dismissGreeting();
                      setOpen(true);
                    }}
                    className="mt-2 text-xs font-semibold cursor-pointer hover:underline"
                    style={{ color: "var(--ink-green)" }}
                  >
                    {greetingButton}
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {whatsappHref && !open && (
            <motion.a
              key="dock-whatsapp"
              href={whatsappHref}
              data-wa-auto=""
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Chat on WhatsApp"
              initial={{ opacity: 0, scale: 0.6, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.6, y: 20 }}
              transition={{ type: "spring", stiffness: 260, damping: 18 }}
              whileHover={{ y: -3, scale: 1.03 }}
              whileTap={{ scale: 0.94 }}
              className="group relative flex items-center gap-2 rounded-full bg-[#25D366] text-white shadow-[0_15px_35px_-10px_rgba(37,211,102,0.75)] h-12 sm:h-14 px-3 sm:pl-4 sm:pr-5"
            >
              {!reduceMotion && (
                <span className="absolute inset-0 rounded-full bg-[#25D366] animate-ping opacity-25 pointer-events-none" />
              )}
              <motion.span
                className="relative"
                animate={reduceMotion ? undefined : { rotate: [0, -16, 14, -10, 8, 0] }}
                transition={
                  reduceMotion
                    ? undefined
                    : { duration: 0.9, repeat: Infinity, repeatDelay: 4, ease: "easeInOut" }
                }
              >
                <FaWhatsapp className="size-6" />
              </motion.span>
              <span className="relative hidden sm:flex flex-col leading-tight text-left">
                <span className="text-sm font-semibold">{w("pw_d_wa")}</span>
                {w("pw_d_wa_sub") && (
                  <span className="text-[10px] font-medium text-white/85">{w("pw_d_wa_sub")}</span>
                )}
              </span>
            </motion.a>
          )}
        </AnimatePresence>

        <motion.button
          type="button"
          onClick={() => {
            if (open) {
              close();
            } else {
              dismissGreeting();
              setOpen(true);
            }
          }}
          aria-label={open ? "Close contact form" : "Contact us"}
          aria-expanded={open}
          initial={{ opacity: 0, scale: 0.6, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ delay: 0.75, type: "spring", stiffness: 260, damping: 18 }}
          whileHover={{ y: -3, scale: 1.03 }}
          whileTap={{ scale: 0.94 }}
          className="relative flex items-center gap-2.5 overflow-hidden rounded-full text-white h-12 sm:h-14 px-3.5 sm:pl-4 sm:pr-5 shadow-[0_18px_40px_-12px_rgba(15,23,42,0.65)] cursor-pointer"
          style={{
            background: open
              ? "#0f172a"
              : "linear-gradient(135deg, var(--ink-green), color-mix(in srgb, var(--ink-green) 55%, var(--brass)))",
          }}
        >
          {/* light sweep */}
          {!open && !reduceMotion && (
            <motion.span
              aria-hidden
              className="pointer-events-none absolute inset-y-0 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/40 to-transparent"
              initial={{ left: "-40%" }}
              animate={{ left: ["-40%", "130%"] }}
              transition={{ duration: 1.1, repeat: Infinity, repeatDelay: 2.6, ease: "easeInOut" }}
            />
          )}
          <span className="relative">
            {open ? <X className="size-5" /> : <MessageSquare className="size-5" />}
            {!open && (
              <span className="absolute -right-1 -top-1 size-2.5 rounded-full bg-emerald-400 ring-2 ring-white/80" />
            )}
          </span>
          <span className="relative hidden sm:flex flex-col leading-tight text-left">
            <span className="text-sm font-semibold">{open ? w("pw_d_close") : w("pw_d_contact")}</span>
            {!open && w("pw_d_contact_sub") && (
              <span className="text-[10px] font-medium text-white/80">{w("pw_d_contact_sub")}</span>
            )}
          </span>
        </motion.button>
      </div>

      {/* Form panel */}
      <AnimatePresence>
        {open && (
          <>
            <motion.div
              key="dock-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={close}
              className="fixed inset-0 z-[58] bg-slate-950/40 backdrop-blur-[2px] sm:bg-transparent sm:backdrop-blur-0"
            />
            <motion.div
              key="dock-panel"
              data-dock-panel=""
              role="dialog"
              aria-modal="true"
              aria-label="Contact form"
              initial={{ opacity: 0, y: 24, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 24, scale: 0.96 }}
              transition={{ type: "spring", stiffness: 300, damping: 28 }}
              style={{ transformOrigin: "bottom right" }}
              className="fixed z-[61] inset-x-3 bottom-[76px] sm:inset-x-auto sm:right-6 sm:bottom-[104px] sm:w-[380px] max-h-[calc(100dvh-7rem)] overscroll-contain overflow-y-auto rounded-[28px] bg-white shadow-[0_40px_100px_-30px_rgba(0,0,0,0.55)] border border-slate-200/70"
            >
              <div
                className="px-6 pt-6 pb-5 text-white"
                style={{
                  background:
                    "radial-gradient(ellipse at 90% 0%, color-mix(in srgb, var(--brass) 55%, transparent), transparent 60%), linear-gradient(135deg, var(--deep-green), var(--ink-green))",
                }}
              >
                <h3 className="text-lg font-semibold tracking-tight">{w("pw_d_title")}</h3>
                {w("pw_d_text") && (
                  <p className="mt-0.5 text-xs text-white/75">{w("pw_d_text")}</p>
                )}
              </div>

              {sent ? (
                <div className="flex flex-col items-center px-6 py-10 text-center">
                  <span className="grid size-16 place-items-center rounded-full bg-emerald-100 text-emerald-600">
                    <CheckCircle2 className="size-8" />
                  </span>
                  <h4 className="mt-4 text-lg font-semibold text-slate-900">{w("pw_d_sent_title")}</h4>
                  <p className="mt-1 text-sm text-slate-500">{w("pw_d_sent_text")}</p>
                  <div className="mt-5 flex gap-2">
                    {whatsappHref && (
                      <a
                        href={whatsappHref}
                        data-wa-auto=""
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#25D366] px-4 py-2 text-sm font-semibold text-white"
                      >
                        <FaWhatsapp className="size-4" /> {w("pw_d_wa")}
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={close}
                      className="rounded-full border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:border-slate-900 cursor-pointer"
                    >
                      {w("pw_d_close")}
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-3 p-5">
                  <FieldShell label={w("pw_pf_name")} icon={<User className="size-3.5" />} required>
                    <input
                      type="text"
                      required
                      autoComplete="name"
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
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
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      placeholder={w("pw_pf_mobile_ph")}
                      className={siteInputClass}
                    />
                  </FieldShell>
                  <FieldShell label={w("pw_pf_email")} icon={<AtSign className="size-3.5" />}>
                    <input
                      type="email"
                      autoComplete="email"
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      placeholder={w("pw_pf_email_ph")}
                      className={siteInputClass}
                    />
                  </FieldShell>
                  <FieldShell label={w("pw_pf_message")} icon={<MessageSquare className="size-3.5" />}>
                    <textarea
                      rows={3}
                      value={form.message}
                      onChange={(e) => setForm({ ...form, message: e.target.value })}
                      placeholder={w("pw_d_message_ph")}
                      className={`${siteInputClass} resize-none`}
                    />
                  </FieldShell>

                  <label className="flex items-center gap-2.5 px-1 text-sm text-slate-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.callback}
                      onChange={(e) => setForm({ ...form, callback: e.target.checked })}
                      className="size-4 accent-slate-900 cursor-pointer"
                    />
                    {w("pw_d_callback")}
                  </label>

                  {error && (
                    <p className="rounded-[14px] bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                      {error}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className={`${sitePrimaryButtonClass} w-full`}
                  >
                    {submitting ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Send className="size-4" />
                    )}
                    {submitting ? w("pw_pf_sending") : w("pw_d_send")}
                  </button>

                  {whatsappHref && w("pw_d_wa_instead") && (
                    <a
                      href={whatsappHref}
                      data-wa-auto=""
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-center gap-2 rounded-full border border-slate-200 py-3 text-sm font-semibold text-slate-700 hover:border-[#25D366] hover:text-[#1da851] transition-colors"
                    >
                      <FaWhatsapp className="size-4 text-[#25D366]" />
                      {w("pw_d_wa_instead")}
                    </a>
                  )}
                </form>
              )}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
