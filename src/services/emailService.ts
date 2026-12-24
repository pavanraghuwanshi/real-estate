import nodemailer from "nodemailer";

/**
 * Outgoing email over SMTP. Each Admin connects their own sending account
 * (Lead & Social Media → Email alerts), so there is no server-wide mailbox.
 */

export interface SmtpAccount {
  host: string;
  port: number;
  /** true = SSL from the start (port 465); false = STARTTLS (port 587). */
  secure: boolean;
  user: string;
  pass: string;
  fromName?: string;
  /** Sender address; defaults to the username (most providers require them to match). */
  fromEmail?: string;
}

export interface EmailMessage {
  to: string | string[];
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
}

export type SendEmailResult = { ok: true; messageId?: string } | { ok: false; error: string };

/** Ready-made settings for common providers (the UI offers these). */
export const SMTP_PRESETS = {
  gmail: { label: "Gmail / Google Workspace", host: "smtp.gmail.com", port: 465, secure: true },
  zoho: { label: "Zoho Mail (India)", host: "smtp.zoho.in", port: 465, secure: true },
  zoho_com: { label: "Zoho Mail (global)", host: "smtp.zoho.com", port: 465, secure: true },
  outlook: { label: "Outlook / Microsoft 365", host: "smtp.office365.com", port: 587, secure: false },
} as const;

function transporterFor(account: SmtpAccount) {
  return nodemailer.createTransport({
    host: account.host,
    port: account.port,
    secure: account.secure,
    auth: { user: account.user, pass: account.pass },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  });
}

function senderOf(account: SmtpAccount): string {
  const address = account.fromEmail?.trim() || account.user;
  const name = account.fromName?.trim().replace(/["\\]/g, "");
  return name ? `"${name}" <${address}>` : address;
}

/** Readable SMTP error, without credentials. */
function describeError(err: any): string {
  const raw = String(err?.response || err?.message || "Unknown SMTP error");
  if (err?.code === "EAUTH" || /\b535\b|auth/i.test(raw)) {
    return `Login failed: check the email and password (Gmail and Zoho need an app password). Details: ${raw}`.slice(0, 300);
  }
  if (["ECONNECTION", "ETIMEDOUT", "ESOCKET", "EDNS", "ENOTFOUND"].includes(err?.code)) {
    return `Could not reach the mail server: check the server name and port. Details: ${raw}`.slice(0, 300);
  }
  return raw.slice(0, 300);
}

/** Logs in to the account without sending anything. Never throws. */
export async function verifySmtpAccount(account: SmtpAccount): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const transporter = transporterFor(account);
    await transporter.verify();
    transporter.close();
    return { ok: true };
  } catch (err) {
    return { ok: false, error: describeError(err) };
  }
}

/** Sends one email from the given account. Never throws. */
export async function sendEmail(account: SmtpAccount, message: EmailMessage): Promise<SendEmailResult> {
  const transporter = transporterFor(account);
  try {
    const info = await transporter.sendMail({
      from: senderOf(account),
      to: message.to,
      subject: message.subject,
      html: message.html,
      text: message.text,
      ...(message.replyTo ? { replyTo: message.replyTo } : {}),
    });
    return { ok: true, messageId: info.messageId };
  } catch (err) {
    return { ok: false, error: describeError(err) };
  } finally {
    transporter.close();
  }
}

const HTML_ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export function escapeHtml(value: unknown): string {
  return String(value ?? "").replace(/[&<>"']/g, (c) => HTML_ESCAPES[c]);
}

/** Basic address check for settings forms (the mail server has the final say). */
export function isValidEmail(value: string): boolean {
  return /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[^\s@<>()",;:]{2,}$/.test(value) && value.length <= 254;
}

/** Mail server host names: letters, digits, dots and dashes. */
export function isValidHost(value: string): boolean {
  return /^(?=.{1,253}$)[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/i.test(value);
}
