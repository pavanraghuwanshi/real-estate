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

/**
 * The saved draft, or null when everything is live. `baseId` says which
 * version the draft is an edit of: "" = the live website, otherwise the id of
 * the history version it was opened from.
 */
export async function getSettingsDraft(
  adminId: string,
): Promise<{ fields: Record<string, any>; updatedAt: string; baseId: string } | null> {
  await connectToDatabase();
  const doc: any = await WebsiteSetting.findOne(adminFilter(adminId)).select("settingsDraft").lean();
  const d = doc?.settingsDraft;
  return d && d.fields && typeof d.fields === "object"
    ? { fields: d.fields, updatedAt: d.updatedAt || "", baseId: String(d.baseId || "") }
    : null;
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
  // Keep what the draft is an edit of (live website or a history version).
  const current: any = await WebsiteSetting.findOne(adminFilter(adminId)).select("settingsDraft.baseId").lean();
  const draft = { fields, updatedAt: new Date().toISOString(), baseId: String(current?.settingsDraft?.baseId || "") };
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

/** The live website's name (its template's name until the admin names it). */
function liveLabel(doc: any): string {
  return (doc?.liveName || "").trim() || TEMPLATE_NAMES[doc?.homeTemplate || "template2"] || "Website";
}

/** `label`, or `label (2)`, `label (3)`… so no two versions in `list` share a name. */
function uniqueLabel(label: string, list: any[]) {
  const taken = new Set(list.map((h) => String(h?.label || "").toLowerCase()));
  if (!taken.has(label.toLowerCase())) return label;
  for (let n = 2; ; n++) if (!taken.has(`${label} (${n})`.toLowerCase())) return `${label} (${n})`;
}

/** The live website as a history entry, keeping its name (made unique among `others`). */
function liveAsHistoryEntry(doc: any, others: any[], suffix = "") {
  const template = doc?.homeTemplate || "template2";
  return {
    id: crypto.randomBytes(6).toString("hex"),
    label: uniqueLabel(`${liveLabel(doc)}${suffix}`, others),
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


/** History list (newest first), the current live version, and what the draft is an edit of. */
export async function getSettingsHistory(adminId: string) {
  const doc = await loadDoc(adminId);
  const history = summarize(doc?.settingsHistory);
  const baseId = String(doc?.settingsDraft?.baseId || "");
  const base = baseId ? history.find((h) => h.id === baseId) : null;
  return {
    history,
    live: { label: liveLabel(doc), template: doc?.homeTemplate || "template2", since: iso(doc?.liveSince) },
    // The draft edits a history version only while that version is still in history.
    draftBase: base ? { id: base.id, label: base.label } : { id: "", label: liveLabel(doc) },
    max: SETTINGS_HISTORY_MAX,
  };
}

/**
 * Puts the saved draft live. No copies are made of the version being edited:
 *  - Draft is an edit of the live website → the live website is updated in
 *    place. Nothing goes to history, unless `keepCopy` asks to keep the old
 *    live website there as a backup.
 *  - Draft was opened from history version X → X (with the edits) goes live
 *    and leaves history; the website that was live takes its place in history.
 * `removeIds` are history entries the admin chose to delete to make room;
 * throws HistoryFullError when something must go to history and there is no room.
 */
export async function publishSettingsDraft(
  adminId: string,
  opts: { removeIds?: string[]; keepCopy?: boolean } = {},
): Promise<{ published: boolean; movedToHistory: boolean }> {
  const doc = await loadDoc(adminId);
  const fields = doc?.settingsDraft?.fields;
  if (!fields || typeof fields !== "object") return { published: false, movedToHistory: false };
  const all: any[] = Array.isArray(doc.settingsHistory) ? doc.settingsHistory : [];
  const baseId = String(doc.settingsDraft?.baseId || "");
  const base = baseId ? all.find((h) => String(h.id) === baseId) : null;
  const remove = new Set((opts.removeIds || []).map(String));
  if (base) remove.add(String(base.id)); // it becomes the live website
  const kept = all.filter((h) => !remove.has(String(h.id)));
  const moveLive = Boolean(base) || Boolean(opts.keepCopy);
  if (moveLive && kept.length >= SETTINGS_HISTORY_MAX) throw new HistoryFullError();
  // Names never change on go live: an edited history version keeps its name, the live website keeps its own.
  const name = base ? String(base.label || "") : (doc?.liveName || "").trim();
  await WebsiteSetting.updateOne(
    adminFilter(adminId),
    {
      $set: {
        ...fields,
        settingsDraft: null,
        settingsHistory: moveLive ? [liveAsHistoryEntry(doc, kept, base ? "" : " (backup)"), ...kept] : kept,
        // Editing the live website keeps its "live since" date.
        liveSince: moveLive ? new Date() : doc?.liveSince || new Date(),
        liveName: name,
      },
    },
    { strict: false },
  );
  return { published: true, movedToHistory: moveLive };
}

/** Makes a history version live again; the current live version takes its place in history. */
export async function restoreSettingsVersion(adminId: string, id: string) {
  const doc = await loadDoc(adminId);
  const list: any[] = Array.isArray(doc?.settingsHistory) ? doc.settingsHistory : [];
  const idx = list.findIndex((h) => String(h.id) === String(id));
  if (idx < 0) throw new Error("This version is no longer in history.");
  const entry = list[idx];
  const rest = list.filter((_, i) => i !== idx);
  const next = [liveAsHistoryEntry(doc, rest), ...rest];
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

/**
 * Opens a history version in the draft (to preview / edit it); history is
 * unchanged. Going live then makes that version live (no copy is left behind).
 */
export async function openSettingsVersionAsDraft(adminId: string, id: string) {
  const doc = await loadDoc(adminId);
  const entry = (Array.isArray(doc?.settingsHistory) ? doc.settingsHistory : []).find((h: any) => String(h.id) === String(id));
  if (!entry) throw new Error("This version is no longer in history.");
  const draft = { fields: entry.fields || {}, updatedAt: new Date().toISOString(), baseId: String(entry.id) };
  await WebsiteSetting.updateOne(adminFilter(adminId), { $set: { settingsDraft: draft } }, { strict: false });
  return draft;
}

/** Renames the live website (id "") or a history version. */
export async function renameSettingsVersion(adminId: string, id: string, rawName: string) {
  const name = String(rawName || "").trim().slice(0, 60);
  if (!name) throw new Error("Please enter a name.");
  const doc = await loadDoc(adminId);
  const list: any[] = Array.isArray(doc?.settingsHistory) ? doc.settingsHistory : [];
  const others = list.filter((h) => String(h.id) !== String(id));
  const clash = [...others.map((h) => String(h.label || "")), ...(id ? [liveLabel(doc)] : [])].some(
    (l) => l.toLowerCase() === name.toLowerCase(),
  );
  if (clash) throw new Error(`Another version is already called “${name}”.`);
  if (!id) {
    await WebsiteSetting.updateOne(adminFilter(adminId), { $set: { liveName: name } }, { strict: false });
    return;
  }
  if (others.length === list.length) throw new Error("This version is no longer in history.");
  await WebsiteSetting.updateOne(
    { ...adminFilter(adminId), "settingsHistory.id": String(id) },
    { $set: { "settingsHistory.$.label": name } },
    { strict: false },
  );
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
