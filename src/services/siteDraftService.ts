/**
 * Draft → preview → go live for the website customizer
 * (WebsiteSetting.settingsDraft).
 *
 *  - The customizer saves the whole form as a draft; visitors keep seeing
 *    the live version.
 *  - "Preview" sets a signed, short-lived cookie (only for a signed-in user
 *    allowed to view website settings). While it is valid, website pages
 *    loaded inside a frame (the customizer's preview) show the draft; pages in
 *    a normal tab stay live. In the frame, links do full page loads so every
 *    page is a frame load (see PublicHeader).
 *  - "Go live" (after the admin confirms) copies the draft into the live settings.
 */
import crypto from "crypto";
import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/mongodb/db";
import { WebsiteSetting } from "@/models/WebsiteSetting";
import { normalizeSeo } from "@/lib/websiteSeo";
import { buildWebsiteSettingsFields } from "@/services/websiteSettingService";

export const DRAFT_PREVIEW_COOKIE = "site_draft_preview";
export const DRAFT_PREVIEW_MAX_AGE = 2 * 60 * 60; // seconds

const adminFilter = (adminId: string) => ({ adminId: new mongoose.Types.ObjectId(adminId) });

function previewSecret() {
  return crypto.createHash("sha256").update(`site-draft-preview:${process.env.AUTH_SECRET || ""}`).digest();
}

function sign(payload: string) {
  return crypto.createHmac("sha256", previewSecret()).update(payload).digest("base64url");
}

/** Cookie value letting this browser preview `adminId`'s draft until it expires. */
export function createDraftPreviewToken(adminId: string) {
  const payload = `${adminId}.${Math.floor(Date.now() / 1000) + DRAFT_PREVIEW_MAX_AGE}`;
  return `${payload}.${sign(payload)}`;
}

/** Agency id the token allows previewing, or null when missing / forged / expired. */
export function readDraftPreviewToken(token?: string | null): string | null {
  if (!token || !process.env.AUTH_SECRET) return null;
  const [adminId, exp, sig] = token.split(".");
  if (!adminId || !exp || !sig) return null;
  const expected = sign(`${adminId}.${exp}`);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  if (Number(exp) * 1000 < Date.now()) return null;
  return adminId;
}

/** The saved draft ({ fields, updatedAt }), or null when everything is live. */
export async function getSettingsDraft(adminId: string): Promise<{ fields: Record<string, any>; updatedAt: string } | null> {
  await connectToDatabase();
  const doc: any = await WebsiteSetting.findOne(adminFilter(adminId)).select("settingsDraft").lean();
  const d = doc?.settingsDraft;
  return d && d.fields && typeof d.fields === "object" ? { fields: d.fields, updatedAt: d.updatedAt || "" } : null;
}

/**
 * Saves the whole customizer form as the draft, cleaned exactly like a live
 * save. Nothing changes on the live website.
 */
export async function saveSettingsDraft(adminId: string, payload: any) {
  await connectToDatabase();
  const fields: Record<string, any> = buildWebsiteSettingsFields(payload || {});
  if (payload?.seo && typeof payload.seo === "object") fields.seo = normalizeSeo(payload.seo);
  for (const k of Object.keys(fields)) if (fields[k] === undefined) delete fields[k];
  const draft = { fields, updatedAt: new Date().toISOString() };
  await WebsiteSetting.updateOne(
    adminFilter(adminId),
    { $set: { settingsDraft: draft } },
    { upsert: true, setDefaultsOnInsert: true, strict: false },
  );
  return draft;
}

/* ------------------------------------------------------------------ */
/* History: earlier live versions                                      */
/* ------------------------------------------------------------------ */

export const SETTINGS_HISTORY_MAX = 5;

const TEMPLATE_NAMES: Record<string, string> = {
  template2: "Signature Showcase (3D)",
  template1: "Modern Showcase",
  default: "Classic Editorial",
};

export interface SettingsHistorySummary {
  id: string;
  label: string;
  template: string;
  liveFrom: string | null;
  liveUntil: string | null;
}

export class HistoryFullError extends Error {
  constructor() {
    super(`History can keep ${SETTINGS_HISTORY_MAX} versions. Choose which ones to remove first.`);
  }
}

let snapshotKeys: string[] | null = null;
/** Every settings field the customizer writes (what a version contains). */
function settingsSnapshotKeys() {
  if (!snapshotKeys) {
    snapshotKeys = [
      ...Object.keys(buildWebsiteSettingsFields({ siteContent: {}, homeSections: {}, greetingBubble: {} } as any)),
      "seo",
    ];
  }
  return snapshotKeys;
}

function snapshotOf(doc: any): Record<string, any> {
  const out: Record<string, any> = {};
  for (const k of settingsSnapshotKeys()) if (doc?.[k] !== undefined) out[k] = doc[k];
  return out;
}

const iso = (d: any) => (d ? new Date(d).toISOString() : null);

/** The live website as a history entry. */
function liveAsHistoryEntry(doc: any) {
  const template = doc?.homeTemplate || "template2";
  return {
    id: crypto.randomBytes(6).toString("hex"),
    label: (doc?.liveName || "").trim() || TEMPLATE_NAMES[template] || "Website",
    template,
    fields: snapshotOf(doc),
    liveFrom: iso(doc?.liveSince || doc?.createdAt),
    liveUntil: new Date().toISOString(),
  };
}

function summarize(list: any[]): SettingsHistorySummary[] {
  return (Array.isArray(list) ? list : []).map((h) => ({
    id: String(h.id),
    label: h.label || TEMPLATE_NAMES[h.template] || "Website",
    template: h.template || "",
    liveFrom: h.liveFrom || null,
    liveUntil: h.liveUntil || null,
  }));
}

async function loadDoc(adminId: string) {
  await connectToDatabase();
  return (await WebsiteSetting.findOne(adminFilter(adminId)).lean()) as any;
}

/** History list (newest first) plus the current live version's name / date. */
export async function getSettingsHistory(adminId: string) {
  const doc = await loadDoc(adminId);
  return {
    history: summarize(doc?.settingsHistory),
    live: {
      label: (doc?.liveName || "").trim() || TEMPLATE_NAMES[doc?.homeTemplate || "template2"] || "Website",
      template: doc?.homeTemplate || "template2",
      since: iso(doc?.liveSince),
    },
    max: SETTINGS_HISTORY_MAX,
  };
}

/**
 * Puts the saved draft live. The version that was live moves to history
 * unchanged. `removeIds` are history entries the admin chose to delete to
 * make room; throws HistoryFullError when there is still no room.
 */
export async function publishSettingsDraft(
  adminId: string,
  opts: { removeIds?: string[]; name?: string } = {},
): Promise<{ published: boolean }> {
  const doc = await loadDoc(adminId);
  const fields = doc?.settingsDraft?.fields;
  if (!fields || typeof fields !== "object") return { published: false };
  const remove = new Set((opts.removeIds || []).map(String));
  const kept = (Array.isArray(doc.settingsHistory) ? doc.settingsHistory : []).filter((h: any) => !remove.has(String(h.id)));
  if (kept.length >= SETTINGS_HISTORY_MAX) throw new HistoryFullError();
  await WebsiteSetting.updateOne(
    adminFilter(adminId),
    {
      $set: {
        ...fields,
        settingsDraft: null,
        settingsHistory: [liveAsHistoryEntry(doc), ...kept],
        liveSince: new Date(),
        liveName: (opts.name || "").trim().slice(0, 60),
      },
    },
    { strict: false },
  );
  return { published: true };
}

/** Makes a history version live again; the current live version takes its place in history. */
export async function restoreSettingsVersion(adminId: string, id: string) {
  const doc = await loadDoc(adminId);
  const list: any[] = Array.isArray(doc?.settingsHistory) ? doc.settingsHistory : [];
  const idx = list.findIndex((h) => String(h.id) === String(id));
  if (idx < 0) throw new Error("This version is no longer in history.");
  const entry = list[idx];
  const next = [liveAsHistoryEntry(doc), ...list.filter((_, i) => i !== idx)];
  await WebsiteSetting.updateOne(
    adminFilter(adminId),
    {
      $set: {
        ...(entry.fields || {}),
        settingsHistory: next,
        liveSince: new Date(),
        liveName: entry.label || "",
      },
    },
    { strict: false },
  );
}

/** Copies a history version into the draft (to preview / edit it); history is unchanged. */
export async function openSettingsVersionAsDraft(adminId: string, id: string) {
  const doc = await loadDoc(adminId);
  const entry = (Array.isArray(doc?.settingsHistory) ? doc.settingsHistory : []).find((h: any) => String(h.id) === String(id));
  if (!entry) throw new Error("This version is no longer in history.");
  const draft = { fields: entry.fields || {}, updatedAt: new Date().toISOString() };
  await WebsiteSetting.updateOne(adminFilter(adminId), { $set: { settingsDraft: draft } }, { strict: false });
  return draft;
}

export async function deleteSettingsVersion(adminId: string, id: string) {
  await connectToDatabase();
  await WebsiteSetting.updateOne(
    adminFilter(adminId),
    { $pull: { settingsHistory: { id: String(id) } } } as any,
    { strict: false },
  );
}

export async function discardSettingsDraft(adminId: string) {
  await connectToDatabase();
  await WebsiteSetting.updateOne(adminFilter(adminId), { $set: { settingsDraft: null } }, { strict: false });
}

/**
 * Public pages: when this browser holds a valid preview cookie for the
 * agency, show its draft settings and flag them as a preview.
 */
export async function applyDraftPreview<T extends { adminId?: string; settings?: any } | null>(tenant: T): Promise<T> {
  if (!tenant?.adminId || !tenant.settings) return tenant;
  let token: string | undefined;
  try {
    const { cookies, headers } = await import("next/headers");
    // Only the customizer's preview frame shows the draft. The same browser
    // opening the website in a normal tab sees the live website.
    if ((await headers()).get("sec-fetch-dest") !== "iframe") return tenant;
    token = (await cookies()).get(DRAFT_PREVIEW_COOKIE)?.value;
  } catch {
    return tenant; // not inside a request (scripts, tests)
  }
  if (!token || readDraftPreviewToken(token) !== tenant.adminId) return tenant;
  const draft = await getSettingsDraft(tenant.adminId);
  return { ...tenant, settings: { ...tenant.settings, ...(draft?.fields || {}), draftPreview: true } };
}
