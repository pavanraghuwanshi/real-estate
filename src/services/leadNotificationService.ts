import { after } from "next/server";
import mongoose from "mongoose";
import { AdminSocialSettings } from "@/models/AdminSocialSettings";
import { decryptPassword } from "@/lib/auth/crypto";
import { escapeHtml, sendEmail, type SmtpAccount } from "@/services/emailService";

/**
 * Emails an Admin's chosen addresses when a new lead is created, from the
 * Admin's own email account. Configured per Admin on the Lead & Social Media
 * page (leadNotifications); there is no server-wide mailbox.
 * Sending happens after the response, so lead creation never waits for SMTP
 * and never fails because of it.
 */

export const MAX_LEAD_ALERT_RECIPIENTS = 10;

/** Lead fields used in the email; works with documents and plain objects. */
export interface NotifiableLead {
  _id?: unknown;
  adminId: unknown;
  leadTitle?: string;
  clientName?: string;
  clientPhone?: string;
  clientEmail?: string;
  source?: string;
  campaignName?: string;
  preferredProperty?: string;
  budget?: number;
  notes?: string;
  rawSubmissionData?: Record<string, unknown>;
  createdAt?: Date | string;
}

export type LeadAlertOutcome = "sent" | "disabled" | "no_recipients" | "not_configured" | "failed";

// Internal keys that mean nothing to the person reading the email.
const HIDDEN_FIELDS = new Set(["inquiryId", "whatsappUserId", "leadgen_id", "form_id", "ad_id", "page_id"]);
const MAX_FIELDS = 20;

function toPlain(lead: any): NotifiableLead {
  return typeof lead?.toObject === "function" ? lead.toObject() : lead;
}

function crmLeadsUrl(): string | null {
  const base = (process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL || "").trim().replace(/\/$/, "");
  if (!base) return null;
  const basePath = (process.env.NEXT_PUBLIC_BASE_PATH || "").replace(/\/$/, "");
  return `${base}${basePath}/leads`;
}

/** Runs `task` after the response when inside a request; otherwise right away. */
function runAfterResponse(task: () => Promise<unknown>) {
  const safe = () =>
    task().catch((err) => console.error("[Lead alerts] email task failed:", err));
  try {
    after(safe);
  } catch {
    // Outside a request (scripts, tests): nothing to wait for.
    void safe();
  }
}

/** The stored sending account, ready to use; null if it isn't complete. */
export function smtpAccountFromSettings(smtp: any): SmtpAccount | null {
  if (!smtp?.host || !smtp?.user || !smtp?.passEncrypted) return null;
  const pass = decryptPassword(smtp.passEncrypted);
  if (!pass) return null;
  return {
    host: smtp.host,
    port: Number(smtp.port) || (smtp.secure ? 465 : 587),
    secure: Boolean(smtp.secure),
    user: smtp.user,
    pass,
    fromName: smtp.fromName || undefined,
    fromEmail: smtp.fromEmail || undefined,
  };
}

/** Settings for the page: everything except the password. */
export function publicLeadNotifications(ln: any) {
  const smtp = ln?.smtp;
  const hasAccount = Boolean(smtp?.host && smtp?.user && smtp?.passEncrypted);
  return {
    enabled: Boolean(ln?.enabled),
    recipients: Array.isArray(ln?.recipients) ? ln.recipients : [],
    smtp: smtp?.host
      ? {
          host: smtp.host,
          port: smtp.port || null,
          secure: Boolean(smtp.secure),
          user: smtp.user || "",
          fromName: smtp.fromName || "",
          fromEmail: smtp.fromEmail || "",
          verifiedAt: smtp.verifiedAt || null,
          hasPassword: Boolean(smtp.passEncrypted),
        }
      : null,
    lastSentAt: ln?.lastSentAt || null,
    lastError: ln?.lastError?.message ? ln.lastError : null,
    /** True when this Admin has a complete sending account. */
    emailConfigured: hasAccount,
  };
}

async function loadAlertSettings(adminId: unknown) {
  const id = String(adminId ?? "");
  if (!mongoose.Types.ObjectId.isValid(id)) return null;
  const doc: any = await AdminSocialSettings.findOne({ adminId: id })
    .select("+leadNotifications.smtp.passEncrypted")
    .lean();
  return {
    adminId: id,
    settings: doc?.leadNotifications as { enabled?: boolean; recipients?: string[]; smtp?: any } | undefined,
  };
}

async function recordResult(adminId: string, result: { ok: true } | { ok: false; error: string }) {
  await AdminSocialSettings.updateOne(
    { adminId },
    result.ok
      ? { $set: { "leadNotifications.lastSentAt": new Date() }, $unset: { "leadNotifications.lastError": "" } }
      : { $set: { "leadNotifications.lastError": { message: result.error, at: new Date() } } },
  );
}

/** Sends to the Admin's recipients if alerts are on. Never throws. */
async function deliver(
  adminId: unknown,
  build: () => { subject: string; html: string; text: string; replyTo?: string },
): Promise<LeadAlertOutcome> {
  const loaded = await loadAlertSettings(adminId);
  if (!loaded?.settings?.enabled) return "disabled";
  const recipients = (loaded.settings.recipients || []).filter(Boolean);
  if (!recipients.length) return "no_recipients";

  const account = smtpAccountFromSettings(loaded.settings.smtp);
  if (!account) {
    await recordResult(loaded.adminId, {
      ok: false,
      error: "No sending email account is connected. Add one under Email alerts.",
    });
    return "not_configured";
  }

  const result = await sendEmail(account, { to: recipients, ...build() });
  await recordResult(loaded.adminId, result);
  if (!result.ok) console.error("[Lead alerts] send failed:", result.error);
  return result.ok ? "sent" : "failed";
}

/* ------------------------------------------------------------------ */
/* Email content                                                       */
/* ------------------------------------------------------------------ */

function formatValue(value: unknown): string | null {
  if (value === null || value === undefined || value === "") return null;
  if (value instanceof Date) return value.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" });
  if (typeof value === "object") return null; // nested data isn't readable in an email
  return String(value).slice(0, 500);
}

export function buildNewLeadEmail(input: NotifiableLead) {
  const lead = toPlain(input);
  const name = lead.clientName?.trim() || "New lead";
  const source = lead.source || "CRM";

  const rows: [string, string][] = [];
  const add = (label: string, value: unknown) => {
    const v = formatValue(value);
    if (v) rows.push([label, v]);
  };
  add("Name", lead.clientName);
  add("Phone", lead.clientPhone);
  add("Email", lead.clientEmail);
  add("Source", source);
  add("Campaign", lead.campaignName);
  add("Interested in", lead.preferredProperty);
  if (lead.budget) add("Budget", `₹${Number(lead.budget).toLocaleString("en-IN")}`);
  add("Notes", lead.notes);

  const answers: [string, string][] = [];
  for (const [key, value] of Object.entries(lead.rawSubmissionData || {})) {
    if (HIDDEN_FIELDS.has(key) || answers.length >= MAX_FIELDS) continue;
    const v = formatValue(value);
    if (v) answers.push([key.replace(/_/g, " "), v]);
  }

  const link = crmLeadsUrl();
  const subject = `New lead: ${name} (${source})`;

  const tableRows = (list: [string, string][]) =>
    list
      .map(
        ([k, v]) =>
          `<tr><td style="padding:6px 12px 6px 0;color:#64748b;vertical-align:top;white-space:nowrap">${escapeHtml(k)}</td>` +
          `<td style="padding:6px 0;color:#0f172a">${escapeHtml(v).replace(/\n/g, "<br>")}</td></tr>`,
      )
      .join("");

  const phoneDigits = (lead.clientPhone || "").replace(/[^\d+]/g, "");
  const html = `<!doctype html><html><body style="margin:0;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif">
<div style="max-width:560px;margin:0 auto;padding:24px">
  <div style="background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;padding:24px">
    <p style="margin:0;font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:#2563eb;font-weight:bold">New lead · ${escapeHtml(source)}</p>
    <h1 style="margin:6px 0 4px;font-size:20px;color:#0f172a">${escapeHtml(lead.leadTitle || name)}</h1>
    ${
      phoneDigits
        ? `<p style="margin:0 0 16px"><a href="tel:${escapeHtml(phoneDigits)}" style="color:#2563eb;text-decoration:none;font-weight:bold">Call ${escapeHtml(lead.clientPhone)}</a></p>`
        : ""
    }
    <table style="border-collapse:collapse;font-size:14px;width:100%">${tableRows(rows)}</table>
    ${
      answers.length
        ? `<h2 style="margin:20px 0 6px;font-size:14px;color:#0f172a">Submitted details</h2>
    <table style="border-collapse:collapse;font-size:14px;width:100%">${tableRows(answers)}</table>`
        : ""
    }
    ${
      link
        ? `<p style="margin:24px 0 0"><a href="${escapeHtml(link)}" style="display:inline-block;background:#2563eb;color:#ffffff;text-decoration:none;padding:10px 16px;border-radius:8px;font-size:14px;font-weight:bold">Open leads in the CRM</a></p>`
        : ""
    }
  </div>
  <p style="margin:12px 0 0;font-size:12px;color:#94a3b8;text-align:center">You get this email because new-lead alerts are switched on in the CRM (Lead &amp; Social Media &rarr; Email alerts).</p>
</div></body></html>`;

  const text = [
    `New lead (${source})`,
    lead.leadTitle || name,
    "",
    ...rows.map(([k, v]) => `${k}: ${v}`),
    ...(answers.length ? ["", "Submitted details:", ...answers.map(([k, v]) => `${k}: ${v}`)] : []),
    ...(link ? ["", `Open leads in the CRM: ${link}`] : []),
  ].join("\n");

  // Replying to the alert writes to the client directly, when we know their email.
  const replyTo = lead.clientEmail && /@/.test(lead.clientEmail) ? lead.clientEmail : undefined;
  return { subject, html, text, replyTo };
}

function buildImportEmail(leads: NotifiableLead[], fileName?: string) {
  const shown = leads.slice(0, 25).map(toPlain);
  const link = crmLeadsUrl();
  const subject = `${leads.length} new lead${leads.length === 1 ? "" : "s"} imported`;
  const list = shown
    .map((l) => `${l.clientName || "Unnamed"}${l.clientPhone ? ` · ${l.clientPhone}` : ""}`)
    .concat(leads.length > shown.length ? [`…and ${leads.length - shown.length} more`] : []);

  const html = `<!doctype html><html><body style="margin:0;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif">
<div style="max-width:560px;margin:0 auto;padding:24px">
  <div style="background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;padding:24px">
    <p style="margin:0;font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:#2563eb;font-weight:bold">Bulk import</p>
    <h1 style="margin:6px 0 12px;font-size:20px;color:#0f172a">${escapeHtml(subject)}</h1>
    ${fileName ? `<p style="margin:0 0 12px;color:#64748b;font-size:14px">From ${escapeHtml(fileName)}</p>` : ""}
    <ul style="margin:0;padding-left:18px;font-size:14px;color:#0f172a;line-height:1.7">${list
      .map((item) => `<li>${escapeHtml(item)}</li>`)
      .join("")}</ul>
    ${
      link
        ? `<p style="margin:24px 0 0"><a href="${escapeHtml(link)}" style="display:inline-block;background:#2563eb;color:#ffffff;text-decoration:none;padding:10px 16px;border-radius:8px;font-size:14px;font-weight:bold">Open leads in the CRM</a></p>`
        : ""
    }
  </div>
</div></body></html>`;
  const text = [subject, ...(fileName ? [`From ${fileName}`] : []), "", ...list, ...(link ? ["", link] : [])].join(
    "\n",
  );
  return { subject, html, text };
}

/* ------------------------------------------------------------------ */
/* Public API                                                          */
/* ------------------------------------------------------------------ */

/** Sends the new-lead alert now (awaitable). Never throws. */
export async function sendNewLeadEmail(lead: NotifiableLead): Promise<LeadAlertOutcome> {
  try {
    const plain = toPlain(lead);
    return await deliver(plain.adminId, () => buildNewLeadEmail(plain));
  } catch (err) {
    console.error("[Lead alerts] new-lead email failed:", err);
    return "failed";
  }
}

/** Call right after creating a lead: emails the Admin's recipients after the response. */
export function notifyNewLead(lead: NotifiableLead | null | undefined) {
  if (!lead) return;
  const plain = toPlain(lead);
  runAfterResponse(() => sendNewLeadEmail(plain));
}

/** One summary email for a bulk import, instead of one per row. */
export function notifyLeadsImported(adminId: unknown, leads: NotifiableLead[], fileName?: string) {
  if (!leads.length) return;
  const plain = leads.map(toPlain);
  runAfterResponse(() => deliver(adminId, () => buildImportEmail(plain, fileName)));
}

/** Sends a sample alert from `account` to the given addresses (the "Send test email" button). */
export async function sendLeadAlertTest(
  account: SmtpAccount,
  recipients: string[],
  sample: { businessName?: string } = {},
) {
  const email = buildNewLeadEmail({
    adminId: "",
    leadTitle: "Test lead: 3 BHK in Baner",
    clientName: "Test Client",
    clientPhone: "+91 98765 43210",
    clientEmail: "client@example.com",
    source: "Website",
    preferredProperty: "Skyline 3 BHK",
    notes: `This is a test alert${sample.businessName ? ` from ${sample.businessName}` : ""}. New leads will arrive like this.`,
    rawSubmissionData: { "Looking to": "Buy", "Preferred area": "Baner, Pune", Budget: "₹1 Crore – ₹2 Crore" },
  });
  return sendEmail(account, { to: recipients, ...email, subject: `[Test] ${email.subject}` });
}
