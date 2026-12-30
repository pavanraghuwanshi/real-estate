/**
 * Puts custom domains live on our own Apache server.
 *
 * The CRM never touches the server itself. It only keeps a list of what should
 * be there; a small helper on the server (deploy/domains) asks for that list
 * every minute, writes one Apache file per domain, gets the certificate and
 * reports back.
 */
import crypto from "node:crypto";
import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/mongodb/db";
import { AgencyDomain } from "@/models/AgencyDomain";
import { checkDomainDns, serverIps, wwwTwin } from "@/lib/domains/dnsCheck";
import { DomainServiceError } from "@/services/domainService";

const RECHECK_EVERY_MS = 5 * 60_000;
const RECHECK_FOR_MS = 7 * 24 * 60 * 60_000;
const RECHECKS_PER_POLL = 5;

export const isWorkerConfigured = () => (process.env.DOMAIN_WORKER_TOKEN || "").length >= 32;

/** What the Custom Domains page needs to explain the DNS step. */
export function getDomainSetupInfo() {
  const ips = serverIps();
  return { serverIps: ips, ready: ips.length > 0 && isWorkerConfigured() };
}

export function isWorkerTokenValid(authorization: string | null): boolean {
  if (!isWorkerConfigured()) return false;
  const hash = (v: string) => crypto.createHash("sha256").update(v).digest();
  return crypto.timingSafeEqual(
    hash(authorization || ""),
    hash(`Bearer ${process.env.DOMAIN_WORKER_TOKEN}`),
  );
}

/** Checks DNS and moves the domain to "queued" (server's turn) or "dns" (client's turn). */
async function checkAndQueue(domain: { _id: unknown; hostname: string; serverJob?: string }) {
  const dns = await checkDomainDns(domain.hostname);
  let alias = "";
  const twin = wwwTwin(domain.hostname);
  if (dns.ok && twin) {
    const [taken, twinDns] = await Promise.all([
      AgencyDomain.exists({ hostname: twin, isDeleted: { $ne: true } }),
      checkDomainDns(twin),
    ]);
    if (!taken && twinDns.ok) alias = twin;
  }
  // only if nobody changed or removed the domain while DNS was being read
  await AgencyDomain.updateOne(
    { _id: domain._id, hostname: domain.hostname, serverJob: domain.serverJob ?? null, isDeleted: { $ne: true } } as any,
    {
      $set: {
        serverStatus: dns.ok ? "queued" : "dns",
        serverMessage: dns.message,
        serverAlias: alias,
        serverCheckedAt: new Date(),
        ...(dns.ok ? { serverJob: crypto.randomUUID() } : {}),
      },
    },
  );
}

/** Super Admin pressed "Set up" / "Check again". */
export async function requestDomainSetup(id: string) {
  if (!mongoose.Types.ObjectId.isValid(id)) throw new DomainServiceError("Invalid domain ID.", 400);
  if (!getDomainSetupInfo().ready) {
    throw new DomainServiceError(
      "Automatic setup is not switched on yet: SERVER_PUBLIC_IP and DOMAIN_WORKER_TOKEN are missing on the server.",
      503,
    );
  }
  await connectToDatabase();
  const domain = await AgencyDomain.findOneAndUpdate(
    { _id: id, isDeleted: { $ne: true }, serverStatus: { $ne: "queued" } } as any,
    { $set: { serverRequestedAt: new Date() } },
    { new: true },
  ).lean();
  if (!domain) {
    if (await AgencyDomain.exists({ _id: id, isDeleted: { $ne: true } } as any)) return; // already in the queue
    throw new DomainServiceError("Domain not found.", 404);
  }
  await checkAndQueue(domain);
}

export interface WorkerJob {
  action: "setup" | "remove";
  job: string;
  hostname: string;
  alias: string;
}

/** Work for the server helper. Also re-reads the DNS of domains still waiting for their client. */
export async function getWorkerJobs(): Promise<WorkerJob[]> {
  await connectToDatabase();
  const now = Date.now();
  const waiting = await AgencyDomain.find({
    serverStatus: "dns",
    isDeleted: { $ne: true },
    serverCheckedAt: { $lt: new Date(now - RECHECK_EVERY_MS) },
    serverRequestedAt: { $gt: new Date(now - RECHECK_FOR_MS) },
  } as any)
    .sort({ serverCheckedAt: 1 })
    .limit(RECHECKS_PER_POLL)
    .lean();
  await Promise.all(waiting.map(checkAndQueue));

  const rows = await AgencyDomain.find({ serverStatus: { $in: ["queued", "removing"] } })
    .select("hostname serverAlias serverStatus serverJob")
    .limit(50)
    .lean();
  return rows
    .filter((r) => r.serverJob)
    .map((r) => ({
      action: r.serverStatus === "removing" ? ("remove" as const) : ("setup" as const),
      job: r.serverJob as string,
      hostname: r.hostname,
      alias: r.serverAlias || "",
    }));
}

/** Result of one job. A job that was replaced meanwhile no longer matches and is ignored. */
export async function reportWorkerJob(result: { job?: unknown; ok?: unknown; message?: unknown }) {
  if (typeof result.job !== "string" || !result.job) return;
  await connectToDatabase();
  const message = typeof result.message === "string" ? result.message.slice(0, 600) : "";
  const ok = result.ok === true;
  await AgencyDomain.updateOne(
    { serverJob: result.job, serverStatus: "queued" },
    { $set: { serverStatus: ok ? "live" : "error", serverMessage: message, serverCheckedAt: new Date() } },
  );
  if (ok) {
    await AgencyDomain.updateOne(
      { serverJob: result.job, serverStatus: "removing" },
      { $set: { serverStatus: "none", serverMessage: "", serverAlias: "" } },
    );
  }
}
