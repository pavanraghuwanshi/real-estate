import { NextRequest, NextResponse } from "next/server";
import { getWorkerJobs, isWorkerTokenValid, reportWorkerJob } from "@/services/domainSetupService";

export const dynamic = "force-dynamic";

/**
 * Used only by the helper on our server (deploy/domains), with
 * "Authorization: Bearer <DOMAIN_WORKER_TOKEN>".
 */
export async function GET(req: NextRequest) {
  if (!isWorkerTokenValid(req.headers.get("authorization"))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    return NextResponse.json({ jobs: await getWorkerJobs() });
  } catch (error) {
    console.error("GET /api/internal/domain-worker error:", error);
    return NextResponse.json({ error: "Could not read the domain list" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  if (!isWorkerTokenValid(req.headers.get("authorization"))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    await reportWorkerJob((await req.json().catch(() => null)) || {});
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("POST /api/internal/domain-worker error:", error);
    return NextResponse.json({ error: "Could not save the result" }, { status: 500 });
  }
}
