"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { FileText, ImageIcon, Loader2, Sparkles, X } from "lucide-react";
import { SearchSelect } from "@/components/ui/SearchSelect";
import { PROJECT_TEMPLATES } from "@/lib/projectTemplates";
import { uploadFileWithProgress } from "@/lib/uploadWithProgress";
import {
  AI_MAX_PDF_BYTES,
  AI_MAX_PHOTOS,
  AI_MAX_TEXT,
  type DraftPicture,
  type ProjectDraft,
  toProjectDraft,
} from "@/lib/ai/projectDraft";
import { readBrochureFacts } from "@/lib/brochure/readFacts";
import { MAX_SCAN_PAGES, scanBrochure } from "@/lib/brochure/scan";

export interface AiProjectResult {
  draft: ProjectDraft;
  /** Pictures with their uploaded address, ready for the form. */
  pictures: Array<DraftPicture & { url: string }>;
  brochureUrl: string;
  websiteTemplate: string;
  /** False when the brochure was read directly, without AI. */
  byAi: boolean;
}

interface Props {
  /** "direct" reads the brochure in the browser by fixed patterns, without AI. */
  initialMode: "ai" | "direct";
  projectTypes: string[];
  statuses: string[];
  amenities: string[];
  furnishing: string[];
  onClose: () => void;
  onReady: (result: AiProjectResult) => void;
}

interface Status {
  canConfigure: boolean;
  connection: { name: string; model: string; readsPdf: boolean; maxImages: number } | null;
}

async function drawToBlob(
  width: number,
  height: number,
  maxSide: number,
  mime: string,
  draw: (canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D, scale: number) => Promise<void> | void,
): Promise<Blob> {
  const scale = maxSide / Math.max(width, height);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This browser cannot prepare pictures");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await draw(canvas, ctx, scale);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, mime, 0.82));
  canvas.width = canvas.height = 0; // frees the memory now
  if (!blob) throw new Error("A picture could not be prepared");
  return blob;
}

async function renderPage(doc: any, pageNumber: number, maxSide: number, mime: string): Promise<Blob> {
  const page = await doc.getPage(pageNumber);
  const base = page.getViewport({ scale: 1 });
  return drawToBlob(base.width, base.height, maxSide, mime, async (canvas, canvasContext, scale) => {
    await page.render({ canvasContext, canvas, viewport: page.getViewport({ scale }) }).promise;
  });
}

async function photoToJpeg(file: File): Promise<Blob> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error(`“${file.name}” cannot be opened. Use a JPG, PNG or WEBP photo.`);
  }
  try {
    return await drawToBlob(
      bitmap.width,
      bitmap.height,
      Math.min(1400, Math.max(bitmap.width, bitmap.height)),
      "image/jpeg",
      (canvas, ctx) => ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height),
    );
  } finally {
    bitmap.close();
  }
}

async function openPdf(file: File): Promise<any> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  try {
    return await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  } catch (error: any) {
    throw new Error(
      error?.name === "PasswordException"
        ? "This PDF has a password. Remove the password and upload it again."
        : "This PDF cannot be opened. Please check the file.",
    );
  }
}

async function pdfText(doc: any): Promise<string> {
  const pages: string[] = [];
  let length = 0;
  for (let n = 1; n <= doc.numPages && length <= AI_MAX_TEXT; n++) {
    const content = await (await doc.getPage(n)).getTextContent();
    const text = content.items
      .map((item: any) => ("str" in item ? item.str + (item.hasEOL ? "\n" : " ") : ""))
      .join("")
      .replace(/[ \t]+/g, " ")
      .trim();
    if (!text) continue;
    pages.push(`--- Page ${n} ---\n${text}`);
    length += text.length;
  }
  return pages.join("\n\n");
}

/** "Create with AI Assistant" and "Create from Brochure": read a brochure and hand form values to the Create Project form. */
export function AiProjectAssistant({ initialMode, projectTypes, statuses, amenities, furnishing, onClose, onReady }: Props) {
  const [mode, setMode] = useState(initialMode);
  const direct = mode === "direct";
  const [status, setStatus] = useState<Status | null>(null);
  const [pdf, setPdf] = useState<File | null>(null);
  const [photos, setPhotos] = useState<File[]>([]);
  const [notes, setNotes] = useState("");
  const [projectType, setProjectType] = useState("");
  const [constructionStatus, setConstructionStatus] = useState("");
  const [template, setTemplate] = useState("inherit");
  const [autoFill, setAutoFill] = useState(false);
  const [step, setStep] = useState("");
  const [error, setError] = useState("");
  const abort = useRef<AbortController | null>(null);

  useEffect(() => () => abort.current?.abort(), []);

  useEffect(() => {
    if (direct) return;
    let active = true;
    fetch("/api/projects/ai-extract")
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error);
        if (active) setStatus(json.data);
      })
      .catch((e) => active && setError(e?.message || "Could not check the AI connection"));
    return () => {
      active = false;
    };
  }, [direct]);

  const connection = status?.connection;

  const pickPdf = (file?: File) => {
    if (!file) return;
    setError("");
    if (file.type !== "application/pdf" && !/\.pdf$/i.test(file.name)) {
      return setError("Upload the brochure as a PDF. Word files can be saved as PDF first.");
    }
    if (file.size > AI_MAX_PDF_BYTES) return setError("The PDF is bigger than 15 MB. Please compress it first.");
    setPdf(file);
  };

  const pickPhotos = (files: FileList | null) => {
    const next = [...photos, ...Array.from(files ?? [])];
    setError(next.length > AI_MAX_PHOTOS ? `Only the first ${AI_MAX_PHOTOS} photos were added.` : "");
    setPhotos(next.slice(0, AI_MAX_PHOTOS));
  };

  /** Reads the text and pictures in this browser. */
  const readDirectly = async (doc: any, signal: AbortSignal): Promise<ProjectDraft | null> => {
    const { pages, skipped } = await scanBrochure({ doc, photos, notes, signal, onProgress: (message) => !signal.aborted && setStep(message) });
    if (signal.aborted) return null;
    const answer = readBrochureFacts(pages, { fileName: pdf?.name ?? "", amenities, furnishing });
    const draft = toProjectDraft(
      answer,
      { projectType, projectTypes, constructionStatus, amenities, furnishing },
      { pages: doc?.numPages ?? 0, photos: photos.length },
    );
    if (skipped) draft.checks.unshift(`Only the first ${MAX_SCAN_PAGES} picture pages were scanned; ${skipped} more were not read.`);
    return draft;
  };

  const askAi = async (doc: any, ai: NonNullable<Status["connection"]>, signal: AbortSignal): Promise<ProjectDraft | null> => {
    const body = new FormData();
    let text = "";
    if (pdf) {
      body.append("pdf", pdf);
      if (!ai.readsPdf) {
        text = await pdfText(doc);
        const count = Math.min(doc.numPages, Math.max(0, ai.maxImages - photos.length));
        for (let n = 1; n <= count && !signal.aborted; n++) {
          body.append("page", await renderPage(doc, n, 1200, "image/jpeg"), `page-${n}.jpg`);
        }
      }
    }
    for (const [i, photo] of photos.entries()) body.append("photo", await photoToJpeg(photo), `photo-${i + 1}.jpg`);
    body.append(
      "data",
      JSON.stringify({ text, notes, pageCount: doc?.numPages ?? 0, projectType, projectTypes, constructionStatus, amenities, furnishing, autoFill }),
    );
    if (signal.aborted) return null;

    setStep(`${ai.name} is reading the brochure. This can take a few minutes…`);
    const res = await fetch("/api/projects/ai-extract", { method: "POST", body, signal });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.data) throw new Error(json?.error || "The brochure could not be read. Please try again.");
    return json.data as ProjectDraft;
  };

  const run = async () => {
    if ((!direct && !connection) || step) return;
    if (!projectType || !constructionStatus) return setError("Choose the project type and construction status first.");
    if (template === "pdf" && !pdf) return setError("The PDF design needs a PDF brochure. Upload one or choose another design.");
    const controller = new AbortController();
    abort.current = controller;
    const stopped = () => controller.signal.aborted;
    setError("");
    let doc: any = null;
    try {
      setStep("Preparing your files…");
      if (pdf) doc = await openPdf(pdf);
      const draft = direct || !connection ? await readDirectly(doc, controller.signal) : await askAi(doc, connection, controller.signal);
      if (!draft) return;

      setStep("Adding the brochure and pictures…");
      const brochureUrl = pdf ? (await uploadFileWithProgress(pdf)).fileUrl : "";
      const pictures: AiProjectResult["pictures"] = [];
      let failed = 0;
      for (const picture of draft.pictures) {
        if (stopped()) return;
        try {
          const file =
            picture.source === "photo"
              ? photos[picture.number - 1]
              : new File([await renderPage(doc, picture.number, 1800, "image/webp")], `brochure-page-${picture.number}.webp`, {
                  type: "image/webp",
                });
          pictures.push({ ...picture, url: (await uploadFileWithProgress(file)).fileUrl });
        } catch {
          failed++;
        }
      }
      if (stopped()) return;
      if (failed) draft.checks.push(`${failed} picture(s) could not be added. Upload them in the form.`);
      onReady({ draft, pictures, brochureUrl, websiteTemplate: template, byAi: !direct });
    } catch (e: any) {
      if (!stopped()) setError(e?.message || "Something went wrong. Please try again.");
    } finally {
      doc?.destroy?.();
      if (!stopped()) setStep("");
    }
  };

  const busy = Boolean(step);
  const title = direct ? "Create from Brochure" : "Create with AI Assistant";
  const label = "mb-1 block text-xs font-semibold text-slate-700";
  const drop =
    "flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-3 text-xs text-slate-600 hover:bg-slate-100";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
      <div role="dialog" aria-modal="true" aria-label={title} className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 p-4">
          <h3 className="flex items-center gap-2 text-sm font-bold text-slate-800">
            {direct ? <FileText className="size-4 text-blue-600" /> : <Sparkles className="size-4 text-blue-600" />} {title}
          </h3>
          <button type="button" onClick={onClose} aria-label="Close" className="cursor-pointer text-slate-400 hover:text-slate-600">
            <X className="size-4" />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto p-5">
          {!direct && !status && !error && (
            <p className="flex items-center gap-2 text-xs text-slate-500">
              <Loader2 className="size-3.5 animate-spin" /> Loading…
            </p>
          )}

          {!direct && status && !connection && (
            <div className="rounded-lg bg-amber-50 p-4 text-xs text-amber-900">
              <p className="font-semibold">No AI account is connected yet.</p>
              {status.canConfigure ? (
                <Link href="/ai-integration" className="mt-2 inline-block font-semibold text-blue-700 underline">
                  Connect one in AI Integration
                </Link>
              ) : (
                <p className="mt-1">Ask your admin to connect one in AI Integration.</p>
              )}
              <p className="mt-2">
                Or{" "}
                <button type="button" onClick={() => setMode("direct")} className="cursor-pointer font-semibold text-blue-700 underline">
                  read the brochure without AI
                </button>
                . It is free, but fills in fewer fields.
              </p>
            </div>
          )}

          {(direct || connection) && (
            <fieldset disabled={busy} className="space-y-4 disabled:opacity-60">
              {direct && (
                <p className="rounded-lg bg-blue-50 px-3 py-2 text-xs text-blue-900">
                  Free, no AI account needed. It looks for details that are printed in the brochure and chooses pictures. Whatever it
                  does not find stays empty for you to fill in. English text only.
                </p>
              )}
              <div>
                <span className={label}>Brochure or information PDF (up to 15 MB)</span>
                {pdf ? (
                  <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs">
                    <span className="flex min-w-0 items-center gap-2">
                      <FileText className="size-4 shrink-0 text-blue-600" />
                      <span className="truncate">{pdf.name}</span>
                    </span>
                    <button type="button" onClick={() => setPdf(null)} className="cursor-pointer font-semibold text-red-600">
                      Remove
                    </button>
                  </div>
                ) : (
                  <label className={drop}>
                    <FileText className="size-4" /> Choose a PDF
                    <input type="file" accept="application/pdf,.pdf" className="sr-only" onChange={(e) => pickPdf(e.target.files?.[0])} />
                  </label>
                )}
              </div>

              <div>
                <span className={label}>Photos (optional, up to {AI_MAX_PHOTOS})</span>
                <label className={drop}>
                  <ImageIcon className="size-4" /> Add photos, floor plans or a price list picture
                  <input
                    type="file"
                    multiple
                    accept="image/jpeg,image/png,image/webp"
                    className="sr-only"
                    onChange={(e) => {
                      pickPhotos(e.target.files);
                      e.target.value = "";
                    }}
                  />
                </label>
                {photos.length > 0 && (
                  <ul className="mt-2 flex flex-wrap gap-1.5">
                    {photos.map((photo, i) => (
                      <li key={`${photo.name}-${i}`} className="flex max-w-48 items-center gap-1 rounded-md bg-slate-100 px-2 py-1 text-[11px]">
                        <span className="truncate">{photo.name}</span>
                        <button type="button" aria-label={`Remove ${photo.name}`} onClick={() => setPhotos(photos.filter((_, x) => x !== i))} className="cursor-pointer">
                          <X className="size-3" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div>
                <label htmlFor="ai-notes" className={label}>
                  Other information (optional)
                </label>
                <textarea
                  id="ai-notes"
                  rows={3}
                  maxLength={20000}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={
                    direct
                      ? "One detail per line, for example:\nPrice: 75 Lakh onwards\nAddress: Plot 12, Wardha Road, Nagpur 440015"
                      : "What the brochure may not say: current price, full address, RERA number, possession date… You can paste a WhatsApp message."
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <span className={label}>Project type *</span>
                  <SearchSelect
                    value={projectType}
                    disabled={busy}
                    onChange={(value) => { setProjectType(value); setError(""); }}
                    options={projectTypes.map((t) => ({ value: t, label: t }))}
                    placeholder="Choose the project type"
                  />
                </div>
                <div>
                  <span className={label}>Construction status *</span>
                  <SearchSelect
                    value={constructionStatus}
                    disabled={busy}
                    onChange={(value) => { setConstructionStatus(value); setError(""); }}
                    options={statuses.map((t) => ({ value: t, label: t }))}
                    placeholder="Choose the status"
                  />
                </div>
                <div className="sm:col-span-2">
                  <span className={label}>Website page design</span>
                  <SearchSelect
                    value={template}
                    disabled={busy}
                    onChange={(value) => setTemplate(value)}
                    options={[{ value: "inherit", label: "Website default" }, ...PROJECT_TEMPLATES.map((t) => ({ value: t.id, label: t.name }))]}
                  />
                </div>
              </div>
              {!direct && (
                <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-slate-200 px-3 py-2.5 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={autoFill}
                    onChange={(e) => setAutoFill(e.target.checked)}
                    className="mt-0.5 size-4 rounded text-blue-600 focus:ring-blue-500"
                  />
                  <span>
                    <span className="font-semibold">AI auto content fill</span>
                    <span className="mt-0.5 block text-[11px] text-slate-500">
                      If the brochure has no description, highlights, developer or investment text, AI writes it. Price, RERA
                      number, area, dates and amenities are never made up.
                    </span>
                  </span>
                </label>
              )}
              <p className="text-[11px] text-slate-500">
                {direct || !connection
                  ? "The brochure is read on this computer and is not sent to any AI company."
                  : `Your files are sent to ${connection.name} (${connection.model}).`}{" "}
                You check everything before the project is created.
              </p>
            </fieldset>
          )}

          {step && (
            <p role="status" className="flex items-center gap-2 rounded-lg bg-blue-50 px-3 py-2 text-xs text-blue-800">
              <Loader2 className="size-3.5 shrink-0 animate-spin" /> {step}
            </p>
          )}
          {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>}
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-100 p-4">
          <button type="button" onClick={onClose} className="cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100">
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void run()}
            disabled={(!direct && !connection) || busy || (!pdf && !photos.length && !notes.trim())}
            className="cursor-pointer rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Read and fill the form
          </button>
        </div>
      </div>
    </div>
  );
}
