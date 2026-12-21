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
let stopViewportSync: (() => void) | null = null;

/**
 * Phones: the on-screen keyboard covers the bottom of the page but (on most
 * browsers) does not shrink it, so a bottom-sheet form ends up behind the
 * keyboard. While a pop-up is open we publish the *visible* area as CSS vars
 * (`--site-vv-top`, `--site-vv-h`); `.site-modal-frame` / `.site-modal-panel`
 * in globals.css use them so the sheet always sits just above the keyboard,
 * and the focused field is scrolled into view inside the sheet.
 */
function startViewportSync(root: HTMLElement) {
  const vv = window.visualViewport;
  if (!vv) return () => {};
  let frame = 0;
  const apply = () => {
    frame = 0;
    root.style.setProperty("--site-vv-top", `${Math.max(0, vv.offsetTop)}px`);
    root.style.setProperty("--site-vv-h", `${vv.height}px`);
  };
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(apply);
  };
  const onFocus = (e: FocusEvent) => {
    const el = e.target as HTMLElement | null;
    if (!el?.closest?.(".site-modal-panel")) return;
    if (!/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return;
    // wait for the keyboard to finish opening, then bring the field into view
    window.setTimeout(() => el.scrollIntoView({ block: "center", behavior: "smooth" }), 320);
  };
  apply();
  vv.addEventListener("resize", schedule);
  vv.addEventListener("scroll", schedule);
  document.addEventListener("focusin", onFocus);
  return () => {
    if (frame) cancelAnimationFrame(frame);
    vv.removeEventListener("resize", schedule);
    vv.removeEventListener("scroll", schedule);
    document.removeEventListener("focusin", onFocus);
    root.style.removeProperty("--site-vv-top");
    root.style.removeProperty("--site-vv-h");
  };
}

/**
 * Page-scroll lock shared by every pop-up / menu on the public site.
 * It is reference-counted, so overlapping pop-ups (e.g. the mobile menu
 * closing while the "List property" form opens) can never leave the page
 * frozen: scrolling comes back when the last lock is released.
 */
let scrollLocks = 0;
function lockPageScroll() {
  if (scrollLocks === 0) {
    savedOverflow = document.body.style.overflow === "hidden" ? "" : document.body.style.overflow;
    document.body.style.overflow = "hidden";
  }
  scrollLocks += 1;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    scrollLocks = Math.max(0, scrollLocks - 1);
    if (scrollLocks === 0) document.body.style.overflow = savedOverflow;
  };
}

/** Stop the page behind a menu / pop-up from scrolling while `open`. */
export function useScrollLock(open: boolean) {
  useEffect(() => {
    if (!open) return;
    return lockPageScroll();
  }, [open]);
}

export function useSiteModal(open: boolean) {
  useEffect(() => {
    if (!open) return;
    const root = document.documentElement;
    const unlock = lockPageScroll();
    if (openCount === 0) {
      root.setAttribute("data-site-modal", "");
      stopViewportSync = startViewportSync(root);
    }
    openCount += 1;
    return () => {
      unlock();
      openCount = Math.max(0, openCount - 1);
      if (openCount === 0) {
        root.removeAttribute("data-site-modal");
        stopViewportSync?.();
        stopViewportSync = null;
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
