import { NextRequest } from "next/server";
import { getAuthenticatedContext } from "@/lib/auth/session";
import { hasPermission } from "@/policies/permissionPolicy";
import { jsonResponse, errorResponse } from "@/lib/apiResponse";
import { resolveOrgAdminId } from "@/lib/orgScope";
import { getProjectFormOptions } from "@/services/projectDetailsService";

export const dynamic = "force-dynamic";

/** GET /api/projects/form-options?projectId=… : choices and saved details for the project form. */
export async function GET(req: NextRequest) {
  try {
    const auth = await getAuthenticatedContext(req);
    if (!auth) return errorResponse("Unauthorized", 401);
    const projectId = new URL(req.url).searchParams.get("projectId") || undefined;
    if (!hasPermission(auth.role, "projects", projectId ? "edit" : "create")) {
      return errorResponse("Forbidden: You lack permission to edit projects", 403);
    }
    const options = await getProjectFormOptions(projectId, resolveOrgAdminId(auth));
    return options ? jsonResponse(options) : errorResponse("Project not found", 404);
  } catch (error) {
    console.error("GET /api/projects/form-options error:", error);
    return errorResponse("Could not load the project details. Please try again.", 500);
  }
}
