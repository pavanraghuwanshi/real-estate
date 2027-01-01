import type { BrochureLine, BrochurePage } from "./readFacts";

/**
 * Reads a PDF and photos inside the browser, without AI and without sending
 * them anywhere. Pages that are only pictures go through a text scanner
 * (Tesseract, English) whose files are served from our own /ocr folder.
 */

/** Scanning takes a second or more per page. */
export const MAX_SCAN_PAGES = 40;
const SCAN_SIDE = 2000;
const MIN_PAGE_TEXT = 40;
const MIN_CONFIDENCE = 60;

function canvasOf(width: number, height: number, side: number) {
  const scale = side / Math.max(width, height);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("This browser cannot prepare pictures");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  return { canvas, ctx, scale };
}

/** How much of a picture is a photograph, and how much of its upper part is sky. */
export function measurePixels(data: Uint8ClampedArray, width: number, height: number): { photo: number; sky: number } {
  const colours = new Map<number, number>();
  let sky = 0;
  let upper = 0;
  for (let i = 0; i < data.length; i += 4) {
    const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    colours.set(key, (colours.get(key) ?? 0) + 1);
    if (i / 4 < (width * height) / 2) {
      upper++;
      if (b > 110 && b > r + 18 && b >= g) sky++;
    }
  }
  // paper, flat colours and plans use a few exact colours for most of the page
  const flat = Array.from(colours.values())
    .sort((a, b) => b - a)
    .slice(0, 5)
    .reduce((sum, n) => sum + n, 0);
  return { photo: 1 - flat / Math.max(1, width * height), sky: sky / Math.max(1, upper) };
}

function measure(source: HTMLCanvasElement) {
  const { canvas, ctx } = canvasOf(source.width, source.height, 160);
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  return measurePixels(ctx.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height);
}

async function pdfLines(page: any): Promise<BrochureLine[]> {
  const height = page.getViewport({ scale: 1 }).height || 1;
  const lines: BrochureLine[] = [];
  let text = "";
  let size = 0;
  let y: number | null = null;
  const push = () => {
    const value = text.replace(/\s+/g, " ").trim();
    if (value) lines.push({ text: value, size });
    text = "";
    size = 0;
  };
  for (const item of (await page.getTextContent()).items) {
    if (!("str" in item)) continue;
    const itemY = item.transform[5];
    if (y !== null && item.str.trim() && Math.abs(itemY - y) > Math.max(2, (item.height || 8) * 0.6)) push();
    if (item.str.trim()) {
      y = itemY;
      size = Math.max(size, (item.height || 0) / height);
    }
    text += item.str;
    if (item.hasEOL) push();
  }
  push();
  return lines;
}

export async function scanBrochure(input: {
  doc: any | null;
  photos: File[];
  notes: string;
  signal: AbortSignal;
  onProgress: (message: string) => void;
}): Promise<{ pages: BrochurePage[]; skipped: number }> {
  const { doc, photos, notes, signal, onProgress } = input;
  const pages: BrochurePage[] = [];
  let skipped = 0;
  const workers: Array<{ recognize: (...args: any[]) => Promise<any>; terminate: () => Promise<unknown> }> = [];

  const addWorker = async () => {
    const { createWorker, PSM } = (await import("tesseract.js")).default;
    const base = `${window.location.origin}/ocr`;
    try {
      const worker = await createWorker("eng", 1, { workerPath: `${base}/worker.min.js`, corePath: base, langPath: base, errorHandler: () => {} });
      // brochure pages have several columns; the default expects one block of text
      await worker.setParameters({ tessedit_pageseg_mode: PSM.AUTO });
      workers.push(worker);
    } catch {
      throw new Error("The text scanner could not start. Check your internet connection and try again.");
    }
  };
  const readPicture = async (canvas: HTMLCanvasElement, worker: (typeof workers)[number]): Promise<BrochureLine[]> => {
    const { data } = await worker.recognize(canvas, {}, { text: false, blocks: true });
    return (data.blocks ?? [])
      .flatMap((block: any) => block.paragraphs)
      .flatMap((p: any) => p.lines)
      .filter((l: any) => l.confidence >= MIN_CONFIDENCE && /[a-z0-9]{2}/i.test(l.text))
      .map((l: any) => ({ text: l.text.replace(/\s+/g, " ").trim(), size: (l.bbox.y1 - l.bbox.y0) / canvas.height }));
  };

  try {
    /** Jobs that need the scanner; each draws its own picture so few are in memory at once. */
    const jobs: Array<{ page: BrochurePage; draw: () => Promise<HTMLCanvasElement> }> = [];
    for (let n = 1; n <= (doc?.numPages ?? 0) && !signal.aborted; n++) {
      onProgress(`Reading page ${n} of ${doc.numPages}…`);
      const pdfPage = await doc.getPage(n);
      const draw = async (side: number) => {
        const size = pdfPage.getViewport({ scale: 1 });
        const { canvas, ctx, scale } = canvasOf(size.width, size.height, side);
        await pdfPage.render({ canvasContext: ctx, canvas, viewport: pdfPage.getViewport({ scale }) }).promise;
        return canvas;
      };
      const lines = await pdfLines(pdfPage);
      const page: BrochurePage = { source: "page", number: n, lines, scanned: false, photo: 0, sky: 0 };
      pages.push(page);
      const readable = lines.reduce((sum, l) => sum + l.text.length, 0) >= MIN_PAGE_TEXT;
      if (!readable && jobs.length < MAX_SCAN_PAGES) jobs.push({ page, draw: () => draw(SCAN_SIDE) });
      else {
        if (!readable) skipped++;
        const small = await draw(320);
        Object.assign(page, measure(small));
        small.width = small.height = 0;
      }
    }
    for (const [i, photo] of photos.entries()) {
      const page: BrochurePage = { source: "photo", number: i + 1, lines: [], scanned: false, photo: 0, sky: 0 };
      pages.push(page);
      jobs.push({
        page,
        draw: async () => {
          const bitmap = await createImageBitmap(photo).catch(() => {
            throw new Error(`“${photo.name}” cannot be opened. Use a JPG, PNG or WEBP photo.`);
          });
          const { canvas, ctx } = canvasOf(bitmap.width, bitmap.height, Math.min(SCAN_SIDE, Math.max(bitmap.width, bitmap.height)));
          ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
          bitmap.close();
          return canvas;
        },
      });
    }

    if (jobs.length && !signal.aborted) {
      onProgress("Starting the text scanner…");
      await Promise.all(Array.from({ length: Math.min(2, jobs.length) }, addWorker));
      let next = 0;
      let done = 0;
      await Promise.all(
        workers.map(async (worker) => {
          while (next < jobs.length && !signal.aborted) {
            const { page, draw } = jobs[next++];
            const canvas = await draw();
            Object.assign(page, measure(canvas));
            const lines = await readPicture(canvas, worker);
            if (lines.length) Object.assign(page, { lines, scanned: true });
            canvas.width = canvas.height = 0; // frees the memory now
            onProgress(`Scanning pictures for text: ${++done} of ${jobs.length}…`);
          }
        }),
      );
    }
  } finally {
    await Promise.all(workers.map((w) => w.terminate().catch(() => {})));
  }

  const typed = notes.split("\n").map((l) => l.trim()).filter(Boolean);
  if (typed.length) pages.push({ source: "notes", number: 1, lines: typed.map((text) => ({ text, size: 0 })), scanned: false, photo: 0, sky: 0 });
  return { pages, skipped };
}
