import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedContext } from "@/lib/auth/session";
import { hasPermission } from "@/policies/permissionPolicy";
import { resolveWebsiteTargetAdminId } from "@/lib/auth/websiteTarget";
import {
  HistoryFullError,
  deleteSettingsVersion,
  discardSettingsDraft,
  getSettingsDraft,
  getSettingsHistory,
  openSettingsVersionAsDraft,
  publishSettingsDraft,
  renameSettingsVersion,
  restoreSettingsVersion,
  saveSettingsDraft,
} from "@/services/siteDraftService";
import { invalidateDomainCache } from "@/services/domainService";
import { invalidatePageLoaderCache } from "@/services/pageLoaderService";

export const dynamic = "force-dynamic";

/**
 * Website customizer draft.
 *  GET    → { hasDraft, updatedAt, history, live, max }
 *  PUT    <whole customizer form> → save as draft (live website unchanged)
 *  POST   { action: "publish", removeIds?, keepCopy? } → draft goes live (names never change)
 *                                       (edit of live: updated in place; opened from history: swapped)
 *         { action: "restore", id }   → a history version goes live again
 *         { action: "openDraft", id } → copy a history version into the draft
 *         { action: "rename", id, name } → id "" renames the live website
 *         { action: "deleteHistory", id }
 *  DELETE → discard the draft
 */
async function guard(request: NextRequest, action: "view" | "edit") {
  const ctx = await getAuthenticatedContext(request);
  if (!ctx) return { error: NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 }) };
  if (!hasPermission(ctx.role, "website_cms", action)) {
    return {
      error: NextResponse.json(
        { success: false, error: `Forbidden: You lack permission to ${action} website settings` },
        { status: 403 },
      ),
    };
  }
  return { adminId: resolveWebsiteTargetAdminId(request, ctx) };
}

function fail(error: any, label: string) {
  console.error(`${label} /api/website-management/draft Error:`, error);
  return NextResponse.json({ success: false, error: error?.message || "Request failed" }, { status: 500 });
}

export async function GET(request: NextRequest) {
  try {
    const g = await guard(request, "view");
    if (g.error) return g.error;
    const [draft, history] = await Promise.all([getSettingsDraft(g.adminId), getSettingsHistory(g.adminId)]);
    return NextResponse.json({
      success: true,
      data: { hasDraft: Boolean(draft), updatedAt: draft?.updatedAt || null, ...history },
    });
  } catch (error) {
    return fail(error, "GET");
  }
}

export async function PUT(request: NextRequest) {
  try {
    const g = await guard(request, "edit");
    if (g.error) return g.error;
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ success: false, error: "Nothing to save" }, { status: 400 });
    }
    const draft = await saveSettingsDraft(g.adminId, body);
    return NextResponse.json({
      success: true,
      data: { hasDraft: true, updatedAt: draft.updatedAt },
      message: "Draft saved. Visitors still see the live website.",
    });
  } catch (error) {
    return fail(error, "PUT");
  }
}

export async function POST(request: NextRequest) {
  try {
    const g = await guard(request, "edit");
    if (g.error) return g.error;
    const body = await request.json().catch(() => ({}));
    const id = typeof body?.id === "string" ? body.id : "";
    const refresh = () => {
      invalidateDomainCache();
      invalidatePageLoaderCache();
    };
    let message = "";
    let draftFields: Record<string, any> | null = null;

    switch (body?.action) {
      case "publish": {
        const removeIds = Array.isArray(body?.removeIds) ? body.removeIds.filter((x: unknown) => typeof x === "string") : [];
        const keepCopy = body?.keepCopy === true;
        try {
          const result = await publishSettingsDraft(g.adminId, { removeIds, keepCopy });
          message = !result.published
            ? "There was no draft to publish."
            : result.movedToHistory
              ? "Your changes are live. The website that was live is saved in History."
              : "Your changes are live.";
        } catch (err) {
          if (err instanceof HistoryFullError) {
            return NextResponse.json(
              { success: false, code: "HISTORY_FULL", error: err.message, data: await getSettingsHistory(g.adminId) },
              { status: 409 },
            );
          }
          throw err;
        }
        refresh();
        break;
      }
      case "restore":
        if (!id) return NextResponse.json({ success: false, error: "Version missing" }, { status: 400 });
        await restoreSettingsVersion(g.adminId, id);
        refresh();
        message = "That version is live again. The website that was live is saved in History.";
        break;
      case "openDraft":
        if (!id) return NextResponse.json({ success: false, error: "Version missing" }, { status: 400 });
        draftFields = (await openSettingsVersionAsDraft(g.adminId, id)).fields;
        message = "Version opened as a draft. It is not live.";
        break;
      case "rename":
        try {
          await renameSettingsVersion(g.adminId, id, typeof body?.name === "string" ? body.name : "");
        } catch (err: any) {
          return NextResponse.json({ success: false, error: err?.message || "Could not rename" }, { status: 400 });
        }
        if (!id) refresh();
        message = "Name saved.";
        break;
      case "deleteHistory":
        if (!id) return NextResponse.json({ success: false, error: "Version missing" }, { status: 400 });
        await deleteSettingsVersion(g.adminId, id);
        message = "Version removed from History.";
        break;
      default:
        return NextResponse.json({ success: false, error: "Unknown action" }, { status: 400 });
    }

    const [draft, history] = await Promise.all([getSettingsDraft(g.adminId), getSettingsHistory(g.adminId)]);
    return NextResponse.json({
      success: true,
      data: { hasDraft: Boolean(draft), updatedAt: draft?.updatedAt || null, draftFields, ...history },
      message,
    });
  } catch (error) {
    return fail(error, "POST");
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const g = await guard(request, "edit");
    if (g.error) return g.error;
    await discardSettingsDraft(g.adminId);
    return NextResponse.json({ success: true, data: { hasDraft: false, updatedAt: null }, message: "Draft discarded." });
  } catch (error) {
    return fail(error, "DELETE");
  }
}
