import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const db = vi.hoisted(() => ({
  updateOne: vi.fn(),
  exists: vi.fn(),
  findOneAndUpdate: vi.fn(),
  find: vi.fn(),
}));
const portal = vi.hoisted(() => ({ getPublicProjects: vi.fn(), resolveAdminByHostOrSlug: vi.fn() }));
vi.mock("@/lib/mongodb/db", () => ({ connectToDatabase: vi.fn() }));
vi.mock("@/models/AgencyDomain", () => ({ AgencyDomain: db }));
vi.mock("@/services/domainService", () => ({
  DomainServiceError: class extends Error {},
  resolveTenantByHostname: vi.fn(),
}));
vi.mock("@/services/websiteSettingService", () => ({ getWebsiteSettingsByAdminId: vi.fn() }));
vi.mock("@/services/publicPortalService", () => portal);

import { checkDomainDns, wwwTwin } from "@/lib/domains/dnsCheck";
import { isUnknownAgency } from "@/lib/publicTenant";
import { isWorkerTokenValid, reportWorkerJob, requestDomainSetup } from "@/services/domainSetupService";
import { GET as workerGet } from "@/app/api/internal/domain-worker/route";
import { GET as projectsGet } from "@/app/api/public/projects/route";

const TOKEN = "t".repeat(40);
beforeEach(() => {
  vi.clearAllMocks();
  process.env.DOMAIN_WORKER_TOKEN = TOKEN;
  process.env.SERVER_PUBLIC_IP = "203.0.113.10";
});

describe("DNS check", () => {
  const check = (a: string[], aaaa: string[] = [], ips = ["203.0.113.10"]) =>
    checkDomainDns("client.com", ips, async (_h, type) => (type === "A" ? a : aaaa));
  it("accepts only our own addresses", async () => {
    expect((await check(["203.0.113.10"])).ok).toBe(true);
    expect((await check([])).message).toMatch(/no A record/);
    expect((await check(["198.51.100.7"])).message).toMatch(/198\.51\.100\.7/);
    expect((await check(["203.0.113.10", "198.51.100.7"])).ok).toBe(false);
    expect((await check(["203.0.113.10"], ["2001:db8::9"])).message).toMatch(/AAAA/);
    expect((await check(["203.0.113.10"], ["2001:db8::1"], ["203.0.113.10", "2001:0db8:0::1"])).ok).toBe(true);
  });
  it("does not call a failed lookup a wrong record", async () => {
    const r = await checkDomainDns("client.com", ["203.0.113.10"], async () => { throw new Error("timeout"); });
    expect(r).toMatchObject({ ok: false, message: expect.stringMatching(/could not be read/) });
  });
  it("pairs a root domain with www", () => {
    expect(["client.com", "client.co.in", "www.client.com", "portal.client.com", "portal.client.in"].map(wwwTwin)).toEqual([
      "www.client.com", "www.client.co.in", "client.com", "", "",
    ]);
  });
});

describe("server helper access", () => {
  it("needs the secret token", async () => {
    expect(isWorkerTokenValid(`Bearer ${TOKEN}`)).toBe(true);
    for (const bad of [null, "", "Bearer ", TOKEN, `Bearer ${TOKEN}x`]) expect(isWorkerTokenValid(bad)).toBe(false);
    process.env.DOMAIN_WORKER_TOKEN = "";
    expect(isWorkerTokenValid("Bearer ")).toBe(false);
    const res = await workerGet(new NextRequest("http://localhost/api/internal/domain-worker"));
    expect(res.status).toBe(401);
    expect(db.find).not.toHaveBeenCalled();
  });
  it("ignores results without a job and only touches the matching job", async () => {
    await reportWorkerJob({ ok: true });
    await reportWorkerJob({ job: { $ne: "" }, ok: true });
    expect(db.updateOne).not.toHaveBeenCalled();
    await reportWorkerJob({ job: "j1", ok: false, message: "refused" });
    expect(db.updateOne).toHaveBeenCalledTimes(1);
    expect(db.updateOne.mock.calls[0][0]).toEqual({ serverJob: "j1", serverStatus: "queued" });
    expect(db.updateOne.mock.calls[0][1].$set).toMatchObject({ serverStatus: "error", serverMessage: "refused" });
  });
  it("refuses setup until the server is configured", async () => {
    process.env.SERVER_PUBLIC_IP = "";
    await expect(requestDomainSetup("a".repeat(24))).rejects.toThrow(/not switched on/);
  });
});

describe("public pages never mix agencies", () => {
  const resolved = { adminId: "1" };
  it("knows an unknown agency", () => {
    expect(isUnknownAgency({ agency: "nope", host: "localhost:3000", resolved: null })).toBe(true);
    expect(isUnknownAgency({ host: "stranger.com", resolved: null })).toBe(true);
    expect(isUnknownAgency({ host: "localhost:3000", resolved: null })).toBe(false);
    expect(isUnknownAgency({ agency: "ok", host: "stranger.com", resolved })).toBe(false);
  });
  const call = (url: string, host: string) => projectsGet(new NextRequest(url, { headers: { host } }));
  it("returns nothing for a wrong agency or an unknown domain", async () => {
    portal.resolveAdminByHostOrSlug.mockResolvedValue(null);
    expect((await call("http://localhost:3000/api/public/projects?agency=nope", "localhost:3000")).status).toBe(404);
    expect((await call("http://stranger.com/api/public/projects", "stranger.com")).status).toBe(404);
    expect(portal.getPublicProjects).not.toHaveBeenCalled();
  });
  it("locks a client's domain to that client", async () => {
    portal.resolveAdminByHostOrSlug.mockResolvedValue({ adminId: "client" });
    portal.getPublicProjects.mockResolvedValue({ projects: [], pagination: {} });
    await call("http://client.com/api/public/projects?adminId=other&agency=other", "client.com");
    expect(portal.getPublicProjects).toHaveBeenCalledWith(expect.objectContaining({ adminId: "client" }));
  });
});
