"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Mail,
  Send,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { RelativeTime } from "./whatsapp/RelativeTime";

export interface LeadNotificationSettings {
  enabled: boolean;
  recipients: string[];
  smtp: {
    host: string;
    port: number | null;
    secure: boolean;
    user: string;
    fromName: string;
    fromEmail: string;
    verifiedAt: string | null;
    hasPassword: boolean;
  } | null;
  lastSentAt?: string | null;
  lastError?: { message?: string; at?: string } | null;
  emailConfigured: boolean;
}

const MAX_RECIPIENTS = 10;
const EMAIL_RE = /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[^\s@<>()",;:]{2,}$/;

// Keep in sync with SMTP_PRESETS in src/services/emailService.ts.
const PROVIDERS = {
  gmail: {
    label: "Gmail / Google Workspace",
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    help: "Use an app password: Google Account → Security → 2-Step Verification → App passwords. Paste it with or without the spaces.",
  },
  zoho: {
    label: "Zoho Mail (India)",
    host: "smtp.zoho.in",
    port: 465,
    secure: true,
    help: "Use an app password if two-factor login is on: Zoho Accounts → Security → App passwords.",
  },
  zoho_com: {
    label: "Zoho Mail (global)",
    host: "smtp.zoho.com",
    port: 465,
    secure: true,
    help: "Use an app password if two-factor login is on: Zoho Accounts → Security → App passwords.",
  },
  outlook: {
    label: "Outlook / Microsoft 365",
    host: "smtp.office365.com",
    port: 587,
    secure: false,
    help: "Your Microsoft 365 admin may need to allow SMTP sending (SMTP AUTH) for this mailbox.",
  },
  custom: {
    label: "Other (enter server details)",
    host: "",
    port: 587,
    secure: false,
    help: "Your email provider lists these as SMTP or outgoing-mail settings.",
  },
} as const;
type ProviderKey = keyof typeof PROVIDERS;

function providerFor(host?: string): ProviderKey {
  const hit = (Object.keys(PROVIDERS) as ProviderKey[]).find(
    (k) => k !== "custom" && PROVIDERS[k].host === host,
  );
  return hit || "custom";
}

const inputClass =
  "h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30";

/** "Email me new leads": each Admin's own sending account and recipients. */
export function LeadEmailAlertsCard({
  initial,
}: {
  initial?: Partial<LeadNotificationSettings>;
}) {
  const [settings, setSettings] = useState<Partial<LeadNotificationSettings>>(
    initial || {},
  );
  const [enabled, setEnabled] = useState(Boolean(initial?.enabled));
  const [recipients, setRecipients] = useState<string[]>(
    initial?.recipients || [],
  );
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [removing, setRemoving] = useState(false);

  // Sending account form: open when there's no account yet, or when changing it.
  const account = settings.smtp;
  const [editingAccount, setEditingAccount] = useState(!account?.hasPassword);
  // No account yet: start on the first option, so the form matches what the dropdown shows.
  const [provider, setProvider] = useState<ProviderKey>(
    account?.host ? providerFor(account.host) : "gmail",
  );
  const [form, setForm] = useState({
    user: account?.user || "",
    pass: "",
    fromName: account?.fromName || "",
    host: account?.host || "",
    port: String(account?.port || 587),
    secure: Boolean(account?.secure),
  });
  const set = (patch: Partial<typeof form>) =>
    setForm((f) => ({ ...f, ...patch }));

  const savedRecipients = (settings.recipients || []).join(",");
  const dirty =
    editingAccount ||
    enabled !== Boolean(settings.enabled) ||
    recipients.join(",") !== savedRecipients ||
    Boolean(draft.trim());

  function chooseProvider(key: ProviderKey) {
    setProvider(key);
    const p = PROVIDERS[key];
    if (key !== "custom")
      set({ host: p.host, port: String(p.port), secure: p.secure });
  }

  /** Adds what's typed (one or several, separated by commas/spaces). Null if invalid. */
  function withDraft(): string[] | null {
    const parts = draft
      .split(/[\s,;]+/)
      .map((p) => p.trim().toLowerCase())
      .filter(Boolean);
    if (!parts.length) return recipients;
    const invalid = parts.find((p) => !EMAIL_RE.test(p));
    if (invalid) {
      toast.error(`"${invalid}" is not a valid email address`);
      return null;
    }
    const next = [...new Set([...recipients, ...parts])];
    if (next.length > MAX_RECIPIENTS) {
      toast.error(`You can add up to ${MAX_RECIPIENTS} email addresses`);
      return null;
    }
    setRecipients(next);
    setDraft("");
    return next;
  }

  /** The account fields to send, when the form is open. */
  function smtpPayload() {
    if (!editingAccount) return undefined;
    const p = PROVIDERS[provider];
    return {
      host: provider === "custom" ? form.host.trim() : p.host,
      port: provider === "custom" ? Number(form.port) : p.port,
      secure: provider === "custom" ? form.secure : p.secure,
      user: form.user.trim(),
      pass: form.pass,
      fromName: form.fromName.trim(),
    };
  }

  async function post(config: Record<string, unknown>) {
    const res = await fetch("/api/social-settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ platform: "leadNotifications", config }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success)
      throw new Error(json.error || "Request failed");
    return json.data;
  }

  function applySaved(next: LeadNotificationSettings) {
    setSettings(next);
    setEnabled(next.enabled);
    setRecipients(next.recipients);
    if (next.smtp?.hasPassword) {
      setEditingAccount(false);
      set({ pass: "" });
    }
  }

  async function save() {
    const list = withDraft();
    if (!list) return;
    const smtp = smtpPayload();
    if (enabled && !list.length) {
      toast.error("Add at least one email address to receive alerts");
      return;
    }
    setSaving(true);
    try {
      const data = await post({
        enabled,
        recipients: list,
        ...(smtp ? { smtp } : {}),
      });
      applySaved(data.leadNotifications);
      toast.success(data.message);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function sendTest() {
    const list = withDraft();
    if (!list) return;
    if (!list.length) {
      toast.error("Add an email address to receive the test");
      return;
    }
    const smtp = smtpPayload();
    setTesting(true);
    try {
      const data = await post({
        action: "test",
        recipients: list,
        ...(smtp ? { smtp } : {}),
      });
      toast.success(data.message);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setTesting(false);
    }
  }

  async function removeAccount() {
    if (
      !window.confirm(
        "Remove this email account? Lead alerts will be switched off.",
      )
    )
      return;
    setRemoving(true);
    try {
      const data = await post({ action: "disconnect_account" });
      applySaved(data.leadNotifications);
      setEditingAccount(true);
      set({ user: "", pass: "", fromName: "" });
      toast.success(data.message);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setRemoving(false);
    }
  }

  const busy = saving || testing || removing;

  // Status of what is saved (not of unsaved edits in the form).
  const savedCount = (settings.recipients || []).length;
  const status = !settings.emailConfigured
    ? {
        label: "Not set up",
        tone: "bg-slate-100 text-slate-600 border-slate-200",
        dot: "bg-slate-400",
      }
    : !settings.enabled
      ? {
          label: "Off",
          tone: "bg-slate-100 text-slate-600 border-slate-200",
          dot: "bg-slate-400",
        }
      : settings.lastError?.message
        ? {
            label: "Needs attention",
            tone: "bg-rose-50 text-rose-700 border-rose-200",
            dot: "bg-rose-500",
          }
        : {
            label: "Active",
            tone: "bg-emerald-50 text-emerald-700 border-emerald-200",
            dot: "bg-emerald-500",
          };
  const summary = !settings.emailConfigured
    ? "Connect the email account alerts are sent from, add who should receive them, then switch on and save."
    : !settings.enabled
      ? "Alerts are switched off. No emails are sent for new leads."
      : settings.lastError?.message
        ? "Alerts are on, but the last one failed. See the error below."
        : `New leads are emailed to ${savedCount} address${savedCount === 1 ? "" : "es"} from ${
            settings.smtp?.fromEmail || settings.smtp?.user
          }.`;
  const unsaved = enabled !== Boolean(settings.enabled);
  const p = PROVIDERS[provider];

  return (
    <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
      <header className="flex flex-col gap-3 border-b border-slate-100 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex size-10 flex-shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <Mail className="size-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold text-slate-900">
                Email alerts for new leads
              </h2>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${status.tone}`}
              >
                <span className={`size-1.5 rounded-full ${status.dot}`} />
                {status.label}
              </span>
            </div>
            <p className="mt-0.5 text-sm text-slate-500">
              Get an email with the client&apos;s details whenever a lead comes
              in: website, WhatsApp, Meta, Google Ads, forms or added by your
              team. Alerts are sent from your own email account.
            </p>
            <p className="mt-1.5 text-sm font-medium text-slate-700">
              {summary}
            </p>
          </div>
        </div>
        <div className="flex flex-shrink-0 items-center gap-2.5">
          {unsaved && (
            <span className="text-xs font-medium text-amber-700">
              {enabled ? "Switched on, click Save" : "Switched off, click Save"}
            </span>
          )}
          <button
            type="button"
            role="switch"
            aria-checked={enabled}
            aria-label="Email alerts for new leads"
            onClick={() => setEnabled((v) => !v)}
            className={`relative inline-flex h-6 w-11 flex-shrink-0 items-center rounded-full transition ${
              enabled ? "bg-blue-600" : "bg-slate-300"
            }`}
          >
            <span
              className={`inline-block size-5 rounded-full bg-white shadow transition ${
                enabled ? "translate-x-5" : "translate-x-0.5"
              }`}
            />
          </button>
        </div>
      </header>

      <div className="space-y-6 px-6 py-5">
        {settings.lastError?.message && (
          <div className="flex gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            <AlertTriangle className="mt-0.5 size-4 flex-shrink-0" />
            <p>
              The last alert could not be sent
              {settings.lastError.at ? (
                <>
                  {" "}
                  (<RelativeTime iso={settings.lastError.at} />)
                </>
              ) : null}
              : {settings.lastError.message}
            </p>
          </div>
        )}

        {/* 1. Sending account */}
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            1. Send alerts from
          </h3>
          {!editingAccount && account ? (
            <div className="mt-2 flex flex-col gap-3 rounded-xl border border-emerald-200 bg-emerald-50/60 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-2.5 text-sm">
                <CheckCircle2 className="mt-0.5 size-4 flex-shrink-0 text-emerald-600" />
                <div>
                  <p className="font-medium text-slate-900">
                    {account.fromName ? `${account.fromName} · ` : ""}
                    {account.fromEmail || account.user}
                  </p>
                  <p className="text-xs text-slate-500">
                    {PROVIDERS[providerFor(account.host)].label ===
                    PROVIDERS.custom.label
                      ? `${account.host}:${account.port}`
                      : PROVIDERS[providerFor(account.host)].label}
                    {account.verifiedAt ? (
                      <>
                        {" "}
                        · connected <RelativeTime iso={account.verifiedAt} />
                      </>
                    ) : null}
                  </p>
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setEditingAccount(true)}
                  disabled={busy}
                  className="h-8 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                >
                  Change
                </button>
                <button
                  type="button"
                  onClick={removeAccount}
                  disabled={busy}
                  className="h-8 rounded-lg border border-rose-200 bg-white px-3 text-sm font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-60"
                >
                  {removing ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    "Remove"
                  )}
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-2 space-y-3 rounded-xl border border-slate-200 p-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-sm">
                  <span className="font-medium text-slate-700">
                    Email provider
                  </span>
                  <select
                    value={provider}
                    // Stop the browser restoring an old choice that the form doesn't know about.
                    autoComplete="off"
                    onChange={(e) =>
                      chooseProvider(e.target.value as ProviderKey)
                    }
                    className={`${inputClass} mt-1`}
                  >
                    {(Object.keys(PROVIDERS) as ProviderKey[]).map((k) => (
                      <option key={k} value={k}>
                        {PROVIDERS[k].label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block text-sm">
                  <span className="font-medium text-slate-700">
                    Sender name (optional)
                  </span>
                  <input
                    value={form.fromName}
                    onChange={(e) => set({ fromName: e.target.value })}
                    placeholder="HB Property CRM"
                    maxLength={80}
                    className={`${inputClass} mt-1`}
                  />
                </label>
                <label className="block text-sm">
                  <span className="font-medium text-slate-700">
                    Email address
                  </span>
                  <input
                    type="email"
                    autoComplete="username"
                    value={form.user}
                    onChange={(e) => set({ user: e.target.value })}
                    placeholder="you@yourcompany.com"
                    className={`${inputClass} mt-1`}
                  />
                </label>
                <label className="block text-sm">
                  <span className="font-medium text-slate-700">
                    {provider === "gmail" || provider.startsWith("zoho")
                      ? "App password"
                      : "Password"}
                  </span>
                  <input
                    type="password"
                    autoComplete="new-password"
                    value={form.pass}
                    onChange={(e) => set({ pass: e.target.value })}
                    placeholder={
                      account?.hasPassword
                        ? "Saved — leave blank to keep it"
                        : ""
                    }
                    className={`${inputClass} mt-1`}
                  />
                </label>
              </div>

              {provider === "custom" && (
                <div className="grid gap-3 sm:grid-cols-[1fr_7rem_auto] sm:items-end">
                  <label className="block text-sm">
                    <span className="font-medium text-slate-700">
                      SMTP server
                    </span>
                    <input
                      value={form.host}
                      onChange={(e) => set({ host: e.target.value })}
                      placeholder="smtp.yourprovider.com"
                      className={`${inputClass} mt-1`}
                    />
                  </label>
                  <label className="block text-sm">
                    <span className="font-medium text-slate-700">Port</span>
                    <input
                      inputMode="numeric"
                      value={form.port}
                      onChange={(e) => {
                        const port = e.target.value
                          .replace(/\D/g, "")
                          .slice(0, 5);
                        set({ port, secure: port === "465" });
                      }}
                      className={`${inputClass} mt-1`}
                    />
                  </label>
                  <label className="flex h-10 items-center gap-2 text-sm text-slate-700">
                    <input
                      type="checkbox"
                      checked={form.secure}
                      onChange={(e) => set({ secure: e.target.checked })}
                      className="size-4 rounded border-slate-300"
                    />
                    SSL (port 465)
                  </label>
                </div>
              )}

              <p className="text-xs text-slate-500">
                {p.help} The password is stored encrypted.
              </p>

              {account?.hasPassword && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingAccount(false);
                    setProvider(providerFor(account.host));
                    set({
                      user: account.user,
                      pass: "",
                      fromName: account.fromName,
                    });
                  }}
                  className="text-sm font-medium text-slate-600 hover:text-slate-900"
                >
                  Cancel, keep the current account
                </button>
              )}
            </div>
          )}
        </div>

        {/* 2. Recipients */}
        <div>
          <label
            htmlFor="lead-alert-email"
            className="text-sm font-semibold text-slate-900"
          >
            2. Send alerts to
          </label>
          <div className="mt-2 flex min-h-10 flex-wrap items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 py-1.5 focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/30">
            {recipients.map((email) => (
              <span
                key={email}
                className="inline-flex items-center gap-1 rounded-md bg-blue-50 py-0.5 pl-2 pr-1 text-sm text-blue-800"
              >
                {email}
                <button
                  type="button"
                  aria-label={`Remove ${email}`}
                  onClick={() =>
                    setRecipients((r) => r.filter((e) => e !== email))
                  }
                  className="rounded p-0.5 text-blue-500 hover:bg-blue-100 hover:text-blue-800"
                >
                  <X className="size-3.5" />
                </button>
              </span>
            ))}
            <input
              id="lead-alert-email"
              type="email"
              inputMode="email"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === "," || e.key === " ") {
                  e.preventDefault();
                  withDraft();
                } else if (
                  e.key === "Backspace" &&
                  !draft &&
                  recipients.length
                ) {
                  setRecipients((r) => r.slice(0, -1));
                }
              }}
              onBlur={() => draft.trim() && withDraft()}
              placeholder={
                recipients.length
                  ? "Add another email"
                  : "sales@yourcompany.com"
              }
              className="h-7 min-w-[12rem] flex-1 border-0 bg-transparent px-1 text-sm outline-none placeholder:text-slate-400"
            />
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            Press Enter after each address. Up to {MAX_RECIPIENTS}. Bulk imports
            send one summary email.
          </p>
        </div>

        <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-slate-500">
            {settings.lastSentAt ? (
              <>
                Last alert sent <RelativeTime iso={settings.lastSentAt} />
              </>
            ) : (
              "No alerts sent yet"
            )}
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={sendTest}
              disabled={busy}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
            >
              {testing ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Send className="size-4" />
              )}
              Send test email
            </button>
            <button
              type="button"
              onClick={save}
              disabled={busy || !dirty}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-4 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-60"
            >
              {saving && <Loader2 className="size-4 animate-spin" />}
              {saving && editingAccount ? "Checking account…" : "Save"}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
