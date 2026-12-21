"use client";

import { useEffect } from "react";

/**
 * Call with `true` while a full-screen form / pop-up is open on the public
 * website. It:
 *  - stops the page behind it from scrolling, and
 *  - sets `data-site-modal` on <html>, which hides the floating WhatsApp /
 *    Contact buttons and the "List property" pill (see `.site-floating` in
 *    globals.css), so they never cover the form's Send button on phones.
 * Several pop-ups may be open at once; the page is restored when the last closes.
 */
let openCount = 0;
let savedOverflow = "";

export function useSiteModal(open: boolean) {
  useEffect(() => {
    if (!open) return;
    const root = document.documentElement;
    if (openCount === 0) {
      savedOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      root.setAttribute("data-site-modal", "");
    }
    openCount += 1;
    return () => {
      openCount = Math.max(0, openCount - 1);
      if (openCount === 0) {
        document.body.style.overflow = savedOverflow;
        root.removeAttribute("data-site-modal");
      }
    };
  }, [open]);
}

/** Focus a field only on larger screens: on phones it would pop the keyboard over the form. */
export function focusOnDesktop(el: HTMLElement | null) {
  if (!el) return;
  try {
    if (window.matchMedia("(min-width: 640px)").matches) el.focus({ preventScroll: true });
  } catch {
    /* ignore */
  }
}
