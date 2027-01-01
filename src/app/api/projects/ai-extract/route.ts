import { NextRequest } from "next/server";
import { getAuthenticatedContext } from "@/lib/auth/session";
import { hasPermission, isAgencyAdminRole } from "@/policies/permissionPolicy";
import { jsonResponse, errorResponse } from "@/lib/apiResponse";
import { resolveOrgAdminId } from "@/lib/orgScope";
import { getAiProvider } from "@/lib/ai/providers";
import {
  AI_MAX_PDF_BYTES,
  AI_MAX_PHOTOS,
  AI_MAX_TEXT,
  DRAFT_SYSTEM_PROMPT,
  buildDraftPrompt,
  parseDraftAnswer,
  toProjectDraft,
} from "@/lib/ai/projectDraft";
import { AiError, generateAiText } from "@/services/aiClient";
import { getAiConnection, getAiConnectionsInfo, markAiConnectionUsed } from "@/services/aiSettingsService";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

async function authorize(req: NextRequest) {
  const auth = await getAuthenticatedContext(req);
  if (!auth) return { response: errorResponse("Unauthorized", 401) };
  if (!hasPermission(auth.role, "projects", "create")) {
    return { response: errorResponse("Forbidden: You lack permission to create projects", 403) };
  }
  const adminId = resolveOrgAdminId(auth);
  if (!adminId) return { response: errorResponse("The AI Assistant works inside an agency account", 403) };
  return { auth, adminId };
}

/** GET: whether this agency has connected an AI platform, and how to prepare files for it. */
export async function GET(req: NextRequest) {
  try {
    const { auth, adminId, response } = await authorize(req);
    if (!auth) return response;
    const { connection: info } = await getAiConnectionsInfo(adminId);
    const provider = getAiProvider(info?.provider);
    return jsonResponse({
      canConfigure: isAgencyAdminRole(auth.role.slug),
      connection:
        info && provider
          ? { name: provider.name, model: info.model, readsPdf: provider.readsPdf, maxImages: provider.maxImages }
          : null,
    });
  } catch (error) {
    console.error("GET /api/projects/ai-extract error:", error);
    return errorResponse("Could not check the AI connection. Please try again.", 500);
  }
}

/**
 * POST (form data): reads the brochure and returns values for the Create
 * Project form. Saves nothing.
 *   pdf?, photo* (JPEG), page* (JPEG of the first pages), and `data`: JSON with
 *   text, notes, pageCount, projectType, projectTypes, constructionStatus, amenities, furnishing, autoFill
 */
export async function POST(req: NextRequest) {
  try {
    const { auth, adminId, response } = await authorize(req);
    if (!auth) return response;
    const connection = await getAiConnection(adminId);
    const provider = getAiProvider(connection?.provider);
    if (!connection || !provider) {
      return errorResponse("No AI platform is connected. Connect one in AI Integration first.", 409);
    }

    const form = await req.formData();
    let data: Record<string, unknown> = {};
    try {
      data = JSON.parse(String(form.get("data") || "{}")) ?? {};
    } catch {
      return errorResponse("The request could not be read. Please try again.", 400);
    }
    const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
    const strings = (v: unknown) =>
      (Array.isArray(v) ? v : []).map((x) => str(x, 80)).filter(Boolean).slice(0, 200);
    const files = (name: string) => form.getAll(name).filter((f): f is File => typeof f !== "string");

    const pdf = files("pdf")[0];
    const photos = files("photo");
    const pages = files("page").slice(0, provider.maxImages);
    const notes = str(data.notes, 20_000);
    const text = str(data.text, AI_MAX_TEXT + 1);

    if (!pdf && !photos.length && !notes) return errorResponse("Add a brochure, a photo or some text first", 400);
    if (pdf && pdf.size > AI_MAX_PDF_BYTES) return errorResponse("The PDF is bigger than 15 MB. Please compress it first.", 400);
    if (photos.length > AI_MAX_PHOTOS) return errorResponse(`Add up to ${AI_MAX_PHOTOS} photos`, 400);
    if ([...photos, ...pages].some((f) => f.size > MAX_IMAGE_BYTES || f.type !== "image/jpeg")) {
      return errorResponse("One of the pictures could not be used", 400);
    }
    const pdfBytes = pdf ? Buffer.from(await pdf.arrayBuffer()) : null;
    if (pdfBytes && pdfBytes.subarray(0, 1024).indexOf("%PDF") < 0) return errorResponse("That file is not a PDF", 400);
    if (!provider.readsPdf && text.length > AI_MAX_TEXT) {
      return errorResponse(`This PDF has too much text for ${provider.name}. Upload only the brochure pages.`, 400);
    }

    const options = {
      projectType: str(data.projectType, 80),
      projectTypes: strings(data.projectTypes),
      constructionStatus: str(data.constructionStatus, 80),
      amenities: strings(data.amenities),
      furnishing: strings(data.furnishing),
      autoFill: data.autoFill === true,
    };
    const pageCount = Math.min(2000, Math.max(0, Math.floor(Number(data.pageCount)) || 0));
    const toImage = async (file: File, label: string) => ({
      label,
      base64: Buffer.from(await file.arrayBuffer()).toString("base64"),
    });
    const images = await Promise.all([
      ...photos.map((f, i) => toImage(f, `Photo ${i + 1}:`)),
      ...(provider.readsPdf ? [] : pages.map((f, i) => toImage(f, `Brochure page ${i + 1}:`))),
    ]);

    const warnings: string[] = [];
    if (!provider.readsPdf && pdf) {
      const seen = Math.max(0, Math.min(pages.length, provider.maxImages - photos.length));
      if (pageCount > seen) {
        warnings.push(
          `${provider.name} saw pictures of only the first ${seen} of ${pageCount} pages` +
            (text ? "; the other pages were read as text." : ", and this PDF has no readable text. Check everything carefully."),
        );
      }
    }

    const input = {
      system: DRAFT_SYSTEM_PROMPT,
      prompt: buildDraftPrompt(options, { text: provider.readsPdf ? "" : text, notes, photoCount: photos.length }),
      pdf: provider.readsPdf && pdfBytes ? { name: "brochure.pdf", base64: pdfBytes.toString("base64") } : undefined,
      images,
    };
    let answer: string;
    try {
      answer = await generateAiText(connection, input);
    } catch (error) {
      // many models of these platforms cannot see pictures; the text may still be enough
      const picturesRefused =
        error instanceof AiError && [400, 404, 415, 422].includes(error.upstream ?? 0) && images.length > 0;
      if (provider.readsPdf || !picturesRefused || text.length + notes.length < 200) throw error;
      answer = await generateAiText(connection, { ...input, images: [] });
      warnings.push("This AI model cannot see pictures, so only the text was read. Pictures may be placed wrongly.");
    }

    const raw = parseDraftAnswer(answer);
    if (!raw) return errorResponse("The AI's answer could not be read. Please try again, or choose another model.", 502);
    await markAiConnectionUsed(adminId).catch(() => {});
    const draft = toProjectDraft(raw, options, { pages: pdf ? pageCount : 0, photos: photos.length });
    return jsonResponse({ ...draft, checks: [...warnings, ...draft.checks] });
  } catch (error) {
    if (error instanceof AiError) return errorResponse(error.message, error.status);
    console.error("POST /api/projects/ai-extract error:", error instanceof Error ? error.message : "unknown");
    return errorResponse("The file could not be read. Please try again.", 500);
  }
}
