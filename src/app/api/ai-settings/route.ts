import { NextRequest } from "next/server";
import mongoose from "mongoose";
import { getAuthenticatedContext, type AuthenticatedContext } from "@/lib/auth/session";
import { isAgencyAdminRole } from "@/policies/permissionPolicy";
import { jsonResponse, errorResponse } from "@/lib/apiResponse";
import { resolveOrgAdminId } from "@/lib/orgScope";
import { connectToDatabase } from "@/lib/mongodb/db";
import { User } from "@/models/User";
import { Role } from "@/models/Role";
import { recordAuditEvent } from "@/services/auditService";
import { getAiProvider } from "@/lib/ai/providers";
import { AiError, cleanBaseUrl, generateAiText, listAiModels } from "@/services/aiClient";
import {
  activateAiConnection,
  deleteAiConnection,
  getAiConnection,
  getAiConnectionsInfo,
  saveAiConnection,
} from "@/services/aiSettingsService";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const TEST_TIMEOUT = 40_000;

const isSuperAdmin = (auth: AuthenticatedContext) => auth.role.slug === "super_admin";

/** Agencies a super admin can set the connection up for. */
async function listAgencies() {
  await connectToDatabase();
  const role = await Role.findOne({ slug: "admin" }).select("_id").lean();
  const users = role
    ? await User.find({ roleId: role._id, status: "active" }).select("_id name agencyName").sort({ agencyName: 1, name: 1 }).lean()
    : [];
  return users.map((u) => ({ id: String(u._id), name: u.agencyName || u.name || "Agency" }));
}

/** Whose connection this request is about; an admin can only reach their own. */
async function targetAdmin(auth: AuthenticatedContext, requested: unknown): Promise<string> {
  if (!isSuperAdmin(auth)) return resolveOrgAdminId(auth) || "";
  const id = String(requested || "");
  if (!mongoose.Types.ObjectId.isValid(id)) return "";
  return (await listAgencies()).some((a) => a.id === id) ? id : "";
}

async function authorize(req: NextRequest) {
  const auth = await getAuthenticatedContext(req);
  if (!auth) return { response: errorResponse("Unauthorized", 401) };
  if (!isSuperAdmin(auth) && !isAgencyAdminRole(auth.role.slug)) {
    return { response: errorResponse("Forbidden: Only administrators can manage the AI connection", 403) };
  }
  return { auth };
}

function fail(error: unknown, where: string) {
  if (error instanceof AiError) return errorResponse(error.message, error.status);
  console.error(`${where} error:`, error instanceof Error ? error.message : "unknown");
  return errorResponse("Something went wrong. Please try again.", 500);
}

const audit = (auth: AuthenticatedContext, adminId: string, action: "update" | "delete", newValues: Record<string, unknown>) =>
  recordAuditEvent({
    actor: {
      userId: String(auth.user._id),
      name: auth.user.name,
      email: auth.user.email,
      roleSlug: auth.role.slug,
      parentAdminId: adminId,
    },
    action,
    entity: "ai_settings",
    entityId: adminId,
    newValues,
    source: "api",
  });

/** GET /api/ai-settings[?adminId=…] : the platform in use and the other saved ones, never a key. */
export async function GET(req: NextRequest) {
  try {
    const { auth, response } = await authorize(req);
    if (!auth) return response;
    const requested = req.nextUrl.searchParams.get("adminId");
    if (isSuperAdmin(auth) && !requested) return jsonResponse({ connection: null, others: [], agencies: await listAgencies() });
    const adminId = await targetAdmin(auth, requested);
    if (!adminId) return errorResponse("Agency not found", 404);
    return jsonResponse(await getAiConnectionsInfo(adminId));
  } catch (error) {
    return fail(error, "GET /api/ai-settings");
  }
}

/**
 * POST /api/ai-settings { action, provider, apiKey, baseUrl?, model?, adminId? }
 *   action "models": checks the key and lists its models; saves nothing
 *   action "save":   tries the model once, then saves it and puts it in use
 *   action "use":    switches to a platform saved earlier
 * A blank key means the saved one, for the same platform and address only.
 */
export async function POST(req: NextRequest) {
  try {
    const { auth, response } = await authorize(req);
    if (!auth) return response;
    const body = await req.json().catch(() => ({}));
    const adminId = await targetAdmin(auth, body.adminId);
    if (!adminId) return errorResponse("Choose an agency first", 400);

    const provider = getAiProvider(body.provider);
    if (!provider) return errorResponse("Choose an AI platform", 400);
    if (body.action === "use") {
      if (!(await activateAiConnection(adminId, provider.id))) return errorResponse("This platform is not saved yet", 404);
      await audit(auth, adminId, "update", { provider: provider.id, change: "in use" });
      return jsonResponse(await getAiConnectionsInfo(adminId));
    }
    const baseUrl = provider.id === "custom" ? cleanBaseUrl(body.baseUrl) : undefined;

    let apiKey = typeof body.apiKey === "string" ? body.apiKey.trim() : "";
    if (!apiKey) {
      const saved = await getAiConnection(adminId, provider.id);
      if (saved && (saved.baseUrl || undefined) === baseUrl) apiKey = saved.apiKey;
    }
    if (!apiKey) return errorResponse("Paste your API key", 400);
    if (apiKey.length > 500 || !/^[\x21-\x7e]+$/.test(apiKey)) {
      return errorResponse("That does not look like an API key. Copy it again, without spaces.", 400);
    }

    if (body.action === "models") {
      return jsonResponse({ models: await listAiModels({ provider: provider.id, apiKey, baseUrl }) });
    }

    const model = typeof body.model === "string" ? body.model.trim() : "";
    if (!model || model.length > 200) return errorResponse("Choose a model", 400);
    const connection = { provider: provider.id, apiKey, baseUrl, model };
    // a real request: shows now whether the model works and the account has credit
    await generateAiText(
      connection,
      { system: "This is a connection test.", prompt: "Reply with the word OK." },
      TEST_TIMEOUT,
    );
    await saveAiConnection(adminId, connection);
    await audit(auth, adminId, "update", { provider: provider.id, model });
    return jsonResponse(await getAiConnectionsInfo(adminId));
  } catch (error) {
    return fail(error, "POST /api/ai-settings");
  }
}

/** DELETE /api/ai-settings?provider=…[&adminId=…] : forgets that platform and its key. */
export async function DELETE(req: NextRequest) {
  try {
    const { auth, response } = await authorize(req);
    if (!auth) return response;
    const adminId = await targetAdmin(auth, req.nextUrl.searchParams.get("adminId"));
    if (!adminId) return errorResponse("Agency not found", 404);
    const provider = getAiProvider(req.nextUrl.searchParams.get("provider"));
    if (!provider) return errorResponse("Choose an AI platform", 400);
    await deleteAiConnection(adminId, provider.id);
    await audit(auth, adminId, "delete", { provider: provider.id });
    return jsonResponse(await getAiConnectionsInfo(adminId));
  } catch (error) {
    return fail(error, "DELETE /api/ai-settings");
  }
}
