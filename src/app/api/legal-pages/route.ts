import { NextRequest } from "next/server";
import { z } from "zod";
import { getAuthenticatedContext } from "@/lib/auth/session";
import { jsonResponse, errorResponse } from "@/lib/apiResponse";
import { recordAuditEvent } from "@/services/auditService";
import { LEGAL_PAGE_SLUGS } from "@/models/LegalPage";
import { getAllLegalPages, saveLegalPage } from "@/services/legalPageService";

export const dynamic = "force-dynamic";

const UpdateSchema = z.object({
  slug: z.enum(LEGAL_PAGE_SLUGS),
  title: z.string().trim().max(150, "Title is too long"),
  content: z.string().max(200_000, "Content is too long"),
  externalUrl: z
    .string()
    .trim()
    .max(2000)
    .refine((v) => v === "" || /^https?:\/\/\S+$/i.test(v), "Link must start with http:// or https://"),
});

async function requireSuperAdmin(req: NextRequest) {
  const ctx = await getAuthenticatedContext(req);
  if (!ctx) return { error: errorResponse("Unauthorized", 401) };
  if (ctx.role?.slug !== "super_admin") {
    return { error: errorResponse("Forbidden: Only the super admin can manage legal pages", 403) };
  }
  return { ctx };
}

/** GET /api/legal-pages: every legal page (super admin only). */
export async function GET(req: NextRequest) {
  try {
    const { error } = await requireSuperAdmin(req);
    if (error) return error;
    return jsonResponse(await getAllLegalPages());
  } catch (err: any) {
    console.error("GET /api/legal-pages error:", err);
    return errorResponse(err.message || "Failed to load legal pages", 500);
  }
}

/** PUT /api/legal-pages: save one legal page { slug, title, content, externalUrl }. */
export async function PUT(req: NextRequest) {
  try {
    const { ctx, error } = await requireSuperAdmin(req);
    if (error) return error;

    const parsed = UpdateSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return errorResponse(parsed.error.issues[0]?.message || "Invalid data", 400);
    }
    const { slug, ...values } = parsed.data;
    const { before, after } = await saveLegalPage(slug, values, ctx.user._id.toString());

    await recordAuditEvent({
      actor: {
        userId: ctx.user._id,
        name: ctx.user.name,
        email: ctx.user.email,
        roleSlug: ctx.role.slug,
      },
      action: "update",
      entity: "LegalPage",
      entityId: slug,
      oldValues: { title: before.title, externalUrl: before.externalUrl, contentLength: before.content.length },
      newValues: { title: after.title, externalUrl: after.externalUrl, contentLength: after.content.length },
      source: "api",
    });

    return jsonResponse(after);
  } catch (err: any) {
    console.error("PUT /api/legal-pages error:", err);
    return errorResponse(err.message || "Failed to save legal page", 500);
  }
}
