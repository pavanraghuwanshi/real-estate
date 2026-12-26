"use client";

/**
 * In-CRM live preview of the public project page designs. Shows the real
 * project page inside an iframe (desktop / mobile width) and lets the admin
 * switch designs and pick one without leaving the dashboard.
 */

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ExternalLink, Loader2, Monitor, Smartphone, X } from "lucide-react";
import { PROJECT_TEMPLATES, type ProjectTemplateChoice } from "@/lib/projectTemplates";

interface ProjectDesignPreviewModalProps {
  open: boolean;
  onClose: () => void;
  /** public project page URL incl. tenant query, e.g. /portal-projects/x?agency=y */
  projectUrl: string | null;
  projectName?: string;
  initialTemplate: ProjectTemplateChoice;
  /** currently selected value in the form (marks "Selected") */
  selected?: ProjectTemplateChoice;
  /** called with the chosen design; the caller still needs to save */
  onSelect?: (id: ProjectTemplateChoice) => void;
  /** show a "Website default" tab (per-project editor only) */
  includeInherit?: boolean;
}

export function ProjectDesignPreviewModal({
  open,
  onClose,
  projectUrl,
  projectName,
  initialTemplate,
  selected,
  onSelect,
  includeInherit,
}: ProjectDesignPreviewModalProps) {
  const [template, setTemplate] = useState<ProjectTemplateChoice>(initialTemplate);
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;

  const tabs: Array<{ id: ProjectTemplateChoice; name: string }> = [
    ...(includeInherit ? [{ id: "inherit" as const, name: "Website default" }] : []),
    ...PROJECT_TEMPLATES.map((t) => ({ id: t.id, name: t.name })),
  ];
  const sep = projectUrl?.includes("?") ? "&" : "?";
  const src = projectUrl ? `${projectUrl}${sep}previewProjectTemplate=${template}` : "";
  const info = PROJECT_TEMPLATES.find((t) => t.id === template);

  const switchTo = (id: ProjectTemplateChoice) => {
    if (id === template) return;
    setLoading(true);
    setTemplate(id);
  };
  const switchDevice = (dv: "desktop" | "mobile") => {
    if (dv === device) return;
    setLoading(true);
    setDevice(dv);
  };

  return createPortal(
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-950/75 p-2 backdrop-blur-sm sm:p-4">
      <div className="flex h-[94vh] w-full max-w-[1500px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3">
          <div className="min-w-0 mr-auto">
            <div className="text-sm font-bold text-slate-900">Project page design preview</div>
            <div className="truncate text-[11px] text-slate-500">
              {projectName ? `${projectName} · ` : ""}
              {template === "inherit" ? "Follows the website default design" : info?.tagline}
            </div>
          </div>

          <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-0.5">
            <button
              type="button"
              onClick={() => switchDevice("desktop")}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
                device === "desktop" ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <Monitor className="size-3.5" /> Desktop
            </button>
            <button
              type="button"
              onClick={() => switchDevice("mobile")}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
                device === "mobile" ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <Smartphone className="size-3.5" /> Mobile
            </button>
          </div>

          {src && (
            <a
              href={src}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
              title="Open in a new tab"
            >
              <ExternalLink className="size-3.5" />
            </a>
          )}

          {onSelect && (
            <button
              type="button"
              onClick={() => {
                onSelect(template);
                onClose();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-700 cursor-pointer"
            >
              <Check className="size-3.5" />
              {selected === template ? "Keep this design" : "Use this design"}
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label="Close preview"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 cursor-pointer"
          >
            <X className="size-5" />
          </button>
        </div>

        {/* Design tabs */}
        <div className="flex gap-1.5 overflow-x-auto border-b border-slate-200 bg-white px-4 py-2">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => switchTo(t.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                template === t.id
                  ? "bg-blue-600 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              {t.name}
              {selected === t.id && (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold ${
                    template === t.id ? "bg-white/25" : "bg-blue-100 text-blue-700"
                  }`}
                >
                  Selected
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Frame */}
        <div className="relative flex-1 overflow-hidden bg-slate-200">
          {!src ? (
            <div className="grid h-full place-items-center px-6 text-center text-sm text-slate-500">
              Publish at least one project on the website to preview the project page designs.
            </div>
          ) : (
            <>
              <div className={`mx-auto h-full ${device === "mobile" ? "w-[390px] py-4" : "w-full"}`}>
                <iframe
                  key={`${src}-${device}`}
                  src={src}
                  title="Project page preview"
                  onLoad={() => setLoading(false)}
                  className={`h-full w-full bg-white ${
                    device === "mobile" ? "rounded-[28px] border-[6px] border-slate-900 shadow-2xl" : ""
                  }`}
                />
              </div>
              {loading && (
                <div className="absolute inset-0 grid place-items-center bg-white/70">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-600">
                    <Loader2 className="size-5 animate-spin" /> Loading preview…
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** Small wireframe thumbnail of a project page design (used on picker cards). */
export function ProjectTemplateThumb({ id, className = "h-24" }: { id: ProjectTemplateChoice; className?: string }) {
  const base = `rounded-lg p-2 flex flex-col gap-1.5 overflow-hidden ${className}`;
  switch (id) {
    case "launchpad":
      return (
        <div className={`${base} bg-slate-900`}>
          <div className="flex flex-1 gap-1.5">
            <div className="flex-1 space-y-1">
              <div className="h-2 w-3/4 rounded bg-white/70" />
              <div className="h-1.5 w-1/2 rounded bg-amber-400/80" />
              <div className="flex gap-1 pt-0.5">
                <div className="h-3 w-5 rounded bg-white/20" />
                <div className="h-3 w-5 rounded bg-white/20" />
                <div className="h-3 w-5 rounded bg-white/20" />
              </div>
            </div>
            <div className="w-1/3 rounded bg-white" />
          </div>
          <div className="h-4 rounded bg-white/90" />
        </div>
      );
    case "metro":
      return (
        <div className={`${base} bg-slate-100`}>
          <div className="flex flex-1 gap-1.5">
            <div className="flex-1 space-y-1">
              <div className="h-2 w-3/4 rounded bg-slate-700" />
              <div className="flex gap-1">
                <div className="h-2 w-5 rounded-full border border-slate-300 bg-white" />
                <div className="h-2 w-5 rounded-full border border-slate-300 bg-white" />
              </div>
            </div>
            <div className="w-1/2 rounded bg-slate-300" />
          </div>
          <div className="h-3.5 rounded bg-green-500" />
          <div className="h-2.5 rounded bg-white" />
        </div>
      );
    case "skyline":
      return (
        <div className={`${base} bg-[#f1eee6] !flex-row`}>
          <div className="flex w-3/5 flex-col gap-1">
            <div className="flex-1 rounded bg-slate-300" />
            <div className="flex gap-1">
              <div className="h-2.5 flex-1 rounded bg-slate-300/80" />
              <div className="h-2.5 flex-1 rounded bg-slate-300/80" />
              <div className="h-2.5 flex-1 rounded bg-slate-300/80" />
            </div>
          </div>
          <div className="flex flex-1 flex-col gap-1">
            <div className="h-2 w-4/5 rounded bg-slate-700" />
            <div className="h-5 rounded bg-emerald-800" />
            <div className="h-1.5 rounded bg-white" />
            <div className="h-1.5 rounded bg-white" />
            <div className="h-1.5 w-2/3 rounded bg-white" />
          </div>
        </div>
      );
    case "prestige":
      return (
        <div className={`${base} bg-white border border-slate-200`}>
          <div className="relative flex-1 rounded bg-slate-700">
            <div className="absolute bottom-2 left-1.5 h-2 w-1/2 rounded bg-white/80" />
          </div>
          <div className="-mt-2.5 mx-2 flex h-3.5 items-center gap-1 rounded bg-white px-1 shadow">
            <div className="h-1 flex-1 rounded bg-slate-300" />
            <div className="h-1 flex-1 rounded bg-slate-300" />
            <div className="h-1 flex-1 rounded bg-slate-300" />
            <div className="h-2 w-4 rounded-full bg-emerald-700" />
          </div>
          <div className="flex gap-1">
            <div className="h-3 w-1/2 rounded bg-slate-200" />
            <div className="h-1.5 flex-1 self-center rounded bg-slate-300" />
          </div>
        </div>
      );
    case "classic":
      return (
        <div className={`${base} bg-emerald-900 items-center justify-center`}>
          <div className="h-1.5 w-10 rounded bg-amber-400/80" />
          <div className="h-2.5 w-20 rounded bg-white/80" />
          <div className="flex gap-1 pt-0.5">
            <div className="h-3 w-6 rounded bg-white/25" />
            <div className="h-3 w-6 rounded bg-white/25" />
            <div className="h-3 w-6 rounded bg-white/25" />
          </div>
        </div>
      );
    case "complete":
      return (
        <div className={`${base} bg-white border border-slate-200`}>
          <div className="flex h-2/5 items-center gap-1.5 rounded bg-slate-800 p-1 [perspective:120px]">
            <div className="h-1.5 flex-1 rounded bg-white/80" />
            <div className="h-full w-2/5 rounded bg-slate-400 [transform:rotateY(-24deg)]" />
          </div>
          <div className="flex flex-1 gap-1.5">
            <div className="flex-1 space-y-1">
              <div className="h-1.5 rounded bg-slate-300" />
              <div className="h-1.5 rounded bg-slate-200" />
              <div className="h-1.5 rounded bg-slate-200" />
              <div className="h-1.5 w-2/3 rounded bg-slate-200" />
            </div>
            <div className="w-1/3 space-y-1 rounded border border-slate-200 p-1">
              <div className="h-1.5 rounded bg-slate-200" />
              <div className="h-2 rounded bg-emerald-700" />
            </div>
          </div>
        </div>
      );
    case "pdf":
      return (
        <div className={`${base} bg-gradient-to-br from-amber-50 via-stone-50 to-amber-100 border border-amber-200/80`}>
          <div className="flex flex-1 gap-1.5">
            <div className="flex-1 space-y-1">
              <div className="h-1.5 w-1/2 rounded bg-amber-700/80" />
              <div className="h-2 w-4/5 rounded bg-stone-800/80" />
              <div className="h-1.5 w-2/3 rounded bg-stone-500/60" />
            </div>
            <div className="w-2/5 rounded border border-amber-300 bg-white p-0.5 shadow-2xs flex flex-col justify-between">
              <div className="h-2.5 rounded-xs bg-amber-600/85" />
              <div className="h-1 w-3/4 rounded bg-stone-300" />
            </div>
          </div>
          <div className="flex gap-1">
            <div className="h-2.5 flex-1 rounded-xs bg-white border border-amber-200" />
            <div className="h-2.5 flex-1 rounded-xs bg-white border border-amber-200" />
            <div className="h-2.5 flex-1 rounded-xs bg-white border border-amber-200" />
          </div>
        </div>
      );
    default:
      return (
        <div className={`${base} items-center justify-center bg-gradient-to-br from-slate-200 to-slate-100`}>
          <span className="text-[10px] font-semibold text-slate-500">Same as website</span>
        </div>
      );
  }
}
