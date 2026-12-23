"use client";

/**
 * Right half of the website customizer: the agency website with the saved
 * draft (see services/siteDraftService), in a frame. It reloads when a draft
 * is saved (`reloadToken`) and keeps the page and scroll position.
 */

import React, { useEffect, useRef, useState } from "react";
import { Loader2, Monitor, RotateCw, Smartphone } from "lucide-react";

const STANDARD_PAGES = [
  { label: "Home", path: "/portal-properties" },
  { label: "All properties", path: "/portal-listings" },
  { label: "Projects", path: "/portal-projects" },
  { label: "About", path: "/portal-about" },
  { label: "Reviews", path: "/portal-testimonials" },
  { label: "Blog", path: "/portal-blog" },
  { label: "Contact", path: "/portal-contact" },
];

export function LiveSitePreview({
  adminId,
  agencySlug,
  reloadToken,
  customPages,
  goTo,
  saving,
}: {
  adminId: string;
  agencySlug: string;
  /** Changes after each draft save: the frame reloads. */
  reloadToken: number;
  customPages: Array<{ name: string; path: string }>;
  /** Asks the frame to open a page (n changes for each request). */
  goTo?: { path: string; n: number } | null;
  saving: boolean;
}) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const scrollRef = useRef(0);
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [loading, setLoading] = useState(true);
  const [currentPath, setCurrentPath] = useState("/portal-properties");

  // Loads go through the preview route, which lets this browser see the draft.
  const previewUrl = (path: string) =>
    `/api/website-management/preview?adminId=${encodeURIComponent(adminId)}&path=${encodeURIComponent(path)}&t=${Date.now()}`;
  const [src, setSrc] = useState(() => previewUrl("/portal-properties"));

  const frameWindow = () => {
    try {
      return frameRef.current?.contentWindow || null;
    } catch {
      return null;
    }
  };

  // Every access to the frame is guarded: if the frame ever shows another
  // address the browser blocks it, and that must never crash the customizer.
  const open = (path: string) => {
    scrollRef.current = 0;
    setLoading(true);
    const q = agencySlug ? `?agency=${encodeURIComponent(agencySlug)}` : `?adminId=${encodeURIComponent(adminId)}`;
    try {
      const w = frameWindow();
      if (!w) throw new Error("no frame");
      w.location.href = `${path}${q}`;
    } catch {
      setSrc(previewUrl(path));
    }
  };

  const reload = () => {
    setLoading(true);
    try {
      const w = frameWindow();
      if (!w) throw new Error("no frame");
      scrollRef.current = w.scrollY || 0;
      w.location.reload();
    } catch {
      scrollRef.current = 0;
      setSrc(previewUrl(currentPath));
    }
  };

  const reloadRef = useRef(reload);
  const openRef = useRef(open);
  useEffect(() => {
    reloadRef.current = reload;
    openRef.current = open;
  });

  useEffect(() => {
    if (reloadToken > 0) reloadRef.current();
  }, [reloadToken]);

  useEffect(() => {
    if (goTo?.path) openRef.current(goTo.path);
  }, [goTo]);

  const onLoad = () => {
    setLoading(false);
    const w = frameWindow();
    if (!w) return;
    try {
      setCurrentPath(w.location.pathname || "/portal-properties");
      const y = scrollRef.current;
      if (y > 0) {
        // Client sections render after load; restore the position a few times.
        [50, 300, 800].forEach((ms) => setTimeout(() => w.scrollTo(0, y), ms));
      }
    } catch {
      /* frame left the site */
    }
  };

  const pages = [...STANDARD_PAGES, ...customPages.map((p) => ({ label: `Page: ${p.name}`, path: p.path }))];
  const selectValue = pages.some((p) => p.path === currentPath) ? currentPath : "";
  const liveQuery = agencySlug ? `agency=${encodeURIComponent(agencySlug)}` : `adminId=${encodeURIComponent(adminId)}`;

  const toolBtn = (active: boolean) =>
    `grid size-7 place-items-center rounded-md border transition cursor-pointer ${
      active ? "border-blue-300 bg-blue-50 text-blue-700" : "border-slate-200 bg-white text-slate-500 hover:bg-slate-50"
    }`;

  return (
    <div className="flex h-full min-h-0 flex-col bg-slate-100">
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-white px-3 py-2">
        <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-800">
          Draft preview
        </span>
        <select
          value={selectValue}
          onChange={(e) => e.target.value && open(e.target.value)}
          className="min-w-0 max-w-[200px] flex-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] text-slate-700 cursor-pointer"
          title="Page shown in the preview"
        >
          {!selectValue && <option value="">{currentPath}</option>}
          {pages.map((p) => (
            <option key={p.path} value={p.path}>{p.label}</option>
          ))}
        </select>
        <div className="flex items-center gap-1">
          <button type="button" className={toolBtn(device === "desktop")} onClick={() => setDevice("desktop")} title="Computer view">
            <Monitor className="size-3.5" />
          </button>
          <button type="button" className={toolBtn(device === "mobile")} onClick={() => setDevice("mobile")} title="Phone view">
            <Smartphone className="size-3.5" />
          </button>
          <button type="button" className={toolBtn(false)} onClick={reload} title="Reload preview">
            <RotateCw className="size-3.5" />
          </button>
        </div>
        {(loading || saving) && (
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-500">
            <Loader2 className="size-3 animate-spin" /> {saving ? "Saving draft…" : "Loading…"}
          </span>
        )}
        <a
          href={`/portal-properties?${liveQuery}`}
          target="_blank"
          rel="noreferrer"
          className="ml-auto text-[10px] font-semibold text-slate-400 hover:text-slate-700"
          title="The website visitors see now"
        >
          Live site ↗
        </a>
      </div>
      <div className="flex min-h-0 flex-1 justify-center overflow-hidden">
        <iframe
          ref={frameRef}
          src={src}
          onLoad={onLoad}
          title="Website draft preview"
          className={`border-0 bg-white ${device === "mobile" ? "my-3 h-[calc(100%-1.5rem)] w-[390px] max-w-full rounded-2xl shadow-xl ring-1 ring-slate-300" : "h-full w-full"}`}
        />
      </div>
    </div>
  );
}
