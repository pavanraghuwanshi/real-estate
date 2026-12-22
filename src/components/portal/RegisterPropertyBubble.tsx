"use client";

/**
 * "Own a property? Register it free" bubble, fixed at the bottom-LEFT corner
 * (the chat dock and "Hi there" greeting own the right side), styled like the
 * greeting. Only rendered when the agency enables it in Website Management.
 * Opens the Register Property form. Shows on every page visit; ✕ hides it
 * for the current page only. On phones it is a compact pill instead of a card.
 */
import React, { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowRight, BadgeIndianRupee, Home, Sparkles, Timer, Users, X } from "lucide-react";
import { RegisterPropertyModal } from "@/components/portal/RegisterPropertyCTA";
import { useSiteText } from "@/components/portal/SiteTextProvider";

const SHOW_AFTER_MS = 5_500; // just after the "Hi there" greeting (4s, desktop only)

const isPhone = () =>
  typeof window !== "undefined" && window.matchMedia("(max-width: 639px)").matches;

interface RegisterPropertyBubbleProps {
  adminId?: string;
  agencySlug?: string;
  /** Hide while the contact panel, or a suggestion card on the same side, is on screen. */
  suppressed?: boolean;
  /** Spot on the left edge, from Website Management → Templates. */
  position?: "top" | "middle" | "bottom";
}

const POSITION_STYLES = {
  // top: clear of the sticky site header
  top: { wrap: "items-start pt-24 sm:pt-28", origin: "top left", corner: "rounded-tl-[6px]" },
  middle: { wrap: "items-center", origin: "left center", corner: "" },
  bottom: { wrap: "items-end pb-4 sm:pb-6", origin: "bottom left", corner: "rounded-bl-[6px]" },
} as const;

export function RegisterPropertyBubble({
  adminId,
  agencySlug,
  suppressed = false,
  position = "bottom",
}: RegisterPropertyBubbleProps) {
  const pos = POSITION_STYLES[position] || POSITION_STYLES.bottom;
  const reduceMotion = useReducedMotion();
  const w = useSiteText();
  const [visible, setVisible] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const enabled = Boolean(adminId || agencySlug);
  const pathname = usePathname();

  // Comes up a few seconds after every page visit; ✕ hides it for this page only
  useEffect(() => {
    if (!enabled) return;
    const t = window.setTimeout(() => setVisible(true), SHOW_AFTER_MS);
    return () => {
      window.clearTimeout(t);
      setVisible(false);
    };
  }, [enabled, pathname]);

  const close = () => setVisible(false);

  // Opening the form just tucks it
  // away while the form is on screen, then it comes back.
  const openForm = () => setFormOpen(true);

  if (!enabled) return null;

  const phone = isPhone();

  return (
    <>
      {/* Phones: a small pill in the bottom-left corner instead of the big
          card, so it never covers the page content. */}
      <AnimatePresence>
        {phone && visible && !suppressed && !formOpen && (
          <motion.div
            key="register-property-pill"
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, x: -40, scale: 0.9 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, x: -40, scale: 0.9 }}
            transition={{ type: "spring", stiffness: 260, damping: 20 }}
            className="site-floating fixed bottom-4 left-3 z-[59] flex h-12 items-center rounded-full p-[2px] overflow-hidden shadow-[0_15px_35px_-12px_rgba(15,23,42,0.55)]"
          >
            <motion.span
              aria-hidden
              className="absolute -inset-[150%] pointer-events-none"
              style={{
                background:
                  "conic-gradient(from 0deg, var(--brass), #fbbf24, var(--ink-green), #fbbf24, var(--brass))",
              }}
              animate={reduceMotion ? undefined : { rotate: 360 }}
              transition={reduceMotion ? undefined : { duration: 6, repeat: Infinity, ease: "linear" }}
            />
            <span className="relative flex h-full items-center rounded-full bg-white">
              <button
                type="button"
                onClick={openForm}
                className="flex h-full items-center gap-2 pl-1.5 pr-1 text-xs font-bold text-slate-900 cursor-pointer"
              >
                <span
                  className="grid size-9 shrink-0 place-items-center rounded-full text-white"
                  style={{
                    background:
                      "linear-gradient(135deg, var(--ink-green), color-mix(in srgb, var(--ink-green) 45%, var(--brass)))",
                  }}
                >
                  <Home className="size-4" />
                </span>
                <span className="flex flex-col items-start leading-tight">
                  <span>{w("pw_bb_small")}</span>
                  {w("pw_bb_free") && (
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber-600">
                      {w("pw_bb_free")}
                    </span>
                  )}
                </span>
              </button>
              <button
                type="button"
                onClick={close}
                aria-label="Dismiss"
                className="mr-1 grid size-8 shrink-0 place-items-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="size-3.5" />
              </button>
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {!phone && visible && !suppressed && !formOpen && (
          <div
            key="register-property-bubble-wrap"
            className={`site-floating pointer-events-none fixed inset-y-0 left-4 sm:left-6 z-[59] flex ${pos.wrap}`}
          >
            <motion.div
              key="register-property-bubble"
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, x: -80, rotate: -4, scale: 0.92 }}
              animate={{ opacity: 1, x: 0, rotate: 0, scale: 1 }}
              exit={reduceMotion ? { opacity: 0 } : { opacity: 0, x: -60, scale: 0.95 }}
              transition={{ type: "spring", stiffness: 220, damping: 18 }}
              style={{ transformOrigin: pos.origin }}
              className={`pointer-events-auto relative w-[290px] max-w-[calc(100vw-2rem)] rounded-[24px] ${pos.corner} p-[2px] overflow-hidden shadow-[0_30px_70px_-20px_rgba(15,23,42,0.55)]`}
              role="dialog"
              aria-label="Register your property for free"
            >
              {/* rotating glow border */}
              <motion.span
                aria-hidden
                className="absolute -inset-[80%] pointer-events-none"
                style={{
                  background:
                    "conic-gradient(from 0deg, var(--brass), #fbbf24, var(--ink-green), #fbbf24, var(--brass))",
                }}
                animate={reduceMotion ? undefined : { rotate: 360 }}
                transition={reduceMotion ? undefined : { duration: 6, repeat: Infinity, ease: "linear" }}
              />

              <div className={`relative overflow-hidden rounded-[22px] ${pos.corner} bg-white`}>
                {/* Hook band */}
                <div
                  className="relative px-4 pt-4 pb-3.5 text-white overflow-hidden"
                  style={{
                    background:
                      "radial-gradient(ellipse at 100% 0%, color-mix(in srgb, var(--brass) 75%, transparent), transparent 60%), linear-gradient(135deg, var(--deep-green), var(--ink-green))",
                  }}
                >
                  <button
                    type="button"
                    onClick={close}
                    aria-label="Dismiss"
                    className="absolute right-2.5 top-2.5 z-10 grid size-6 place-items-center rounded-full bg-white/15 text-white hover:bg-white/30 cursor-pointer"
                  >
                    <X className="size-3.5" />
                  </button>

                  {/* sparkles */}
                  {!reduceMotion &&
                    ["right-12 top-3", "right-6 bottom-3", "right-20 bottom-5"].map((spot, i) => (
                      <motion.span
                        key={spot}
                        aria-hidden
                        className={`absolute ${spot} text-[10px] text-amber-200`}
                        animate={{ opacity: [0, 1, 0], scale: [0.4, 1.2, 0.4] }}
                        transition={{ duration: 2, repeat: Infinity, delay: i * 0.6 }}
                      >
                        ✦
                      </motion.span>
                    ))}

                  <div className="flex items-center gap-3">
                    <motion.span
                      className="relative grid size-11 shrink-0 place-items-center rounded-2xl bg-white/15 ring-1 ring-white/30 backdrop-blur"
                      animate={reduceMotion ? undefined : { y: [0, -3, 0], rotate: [0, -6, 6, 0] }}
                      transition={reduceMotion ? undefined : { duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
                    >
                      <Home className="size-5" />
                    </motion.span>
                    <div className="min-w-0 pr-5">
                      <motion.span
                        className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-900"
                        animate={reduceMotion ? undefined : { scale: [1, 1.08, 1] }}
                        transition={reduceMotion ? undefined : { duration: 1.3, repeat: Infinity }}
                      >
                        <Sparkles className="size-3" /> {w("pw_bb_free")}
                      </motion.span>
                      <div className="mt-1 text-[15px] font-bold leading-tight">
                        {w("pw_bb_title")}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Benefits + CTA */}
                <div className="px-4 pt-3 pb-4">
                  <ul className="space-y-1.5">
                    {[
                      { icon: BadgeIndianRupee, text: w("pw_bb_point1") },
                      { icon: Users, text: w("pw_bb_point2") },
                      { icon: Timer, text: w("pw_bb_point3") },
                    ].filter((p) => p.text).map(({ icon: Icon, text }) => (
                      <li key={text} className="flex items-center gap-2 text-xs font-medium text-slate-700">
                        <span
                          className="grid size-5 shrink-0 place-items-center rounded-full"
                          style={{ background: "color-mix(in srgb, var(--ink-green) 12%, transparent)", color: "var(--ink-green)" }}
                        >
                          <Icon className="size-3" />
                        </span>
                        {text}
                      </li>
                    ))}
                  </ul>

                  <motion.button
                    type="button"
                    onClick={openForm}
                    whileHover={reduceMotion ? undefined : { scale: 1.03 }}
                    whileTap={{ scale: 0.97 }}
                    className="relative mt-3.5 flex w-full items-center justify-center gap-1.5 overflow-hidden rounded-full px-4 py-2.5 text-xs font-bold text-white cursor-pointer shadow-[0_12px_25px_-10px_rgba(15,23,42,0.6)]"
                    style={{
                      background:
                        "linear-gradient(135deg, var(--ink-green), color-mix(in srgb, var(--ink-green) 45%, var(--brass)))",
                    }}
                  >
                    {!reduceMotion && (
                      <motion.span
                        aria-hidden
                        className="pointer-events-none absolute inset-y-0 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/50 to-transparent"
                        initial={{ left: "-40%" }}
                        animate={{ left: ["-40%", "140%"] }}
                        transition={{ duration: 1.2, repeat: Infinity, repeatDelay: 1.6 }}
                      />
                    )}
                    <span className="relative">{w("pw_bb_button")}</span>
                    <motion.span
                      className="relative"
                      animate={reduceMotion ? undefined : { x: [0, 4, 0] }}
                      transition={reduceMotion ? undefined : { duration: 1, repeat: Infinity }}
                    >
                      <ArrowRight className="size-3.5" />
                    </motion.span>
                  </motion.button>
                  {w("pw_bb_note") && (
                    <p className="mt-2 text-center text-[10px] text-slate-400">{w("pw_bb_note")}</p>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <RegisterPropertyModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        adminId={adminId}
        agencySlug={agencySlug}
      />
    </>
  );
}
