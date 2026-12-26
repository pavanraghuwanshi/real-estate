"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  BadgeCheck,
  Check,
  CheckCircle2,
  Circle,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Inbox,
  KeyRound,
  Bot,
  Loader2,
  RefreshCw,
  Unplug,
  Webhook,
} from "lucide-react";
import { FaWhatsapp } from "react-icons/fa";
import { RecentMessagesList } from "./RecentMessagesList";
import { RelativeTime } from "./RelativeTime";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog";

interface WhatsAppConfig {
  isActive?: boolean;
  phoneNumberId?: string;
  businessAccountId?: string;
  displayPhoneNumber?: string;
  verifiedName?: string;
  webhookVerifyToken?: string;
  webhookVerifiedAt?: string | null;
  lastVerifiedAt?: string | null;
  hasAccessToken?: boolean;
  hasAppSecret?: boolean;
  autoReplyEnabled?: boolean;
  autoReplyBusinessName?: string;
  lastSendError?: { message?: string; code?: number; at?: string } | null;
}

export interface RecentMessage {
  id: string;
  contactName: string;
  phone: string;
  userId: string;
  type: string;
  text: string;
  eventAt: string;
  hasLead: boolean;
}

export interface WhatsAppIntegrationData {
  adminId: string;
  whatsapp: WhatsAppConfig;
  leadsFromWhatsApp: number;
  messagesReceived: number;
  recentMessages: RecentMessage[];
  /** Cursor for the next page of recentMessages; null when all are loaded. */
  recentMessagesCursor: string | null;
  websiteCompanyName?: string;
}

/** Plain-language fix for the Cloud API errors people hit most often. */
function sendErrorHint(code?: number): string {
  switch (code) {
    case 131030:
      return "Meta's test number can only message phone numbers added under API Setup → To. Add the customer's number there, or connect your own business number.";
    case 190:
      return "The access token has expired or was revoked. Paste a new token under “Connect your number”.";
    case 131047:
      return "More than 24 hours passed since the customer's last message, so WhatsApp only allows approved templates.";
    case 10:
    case 200:
      return "The access token is missing the whatsapp_business_messaging permission.";
    default:
      return "Check the token and phone number above, then send another test message.";
  }
}

function PreviewBubble({ from, children }: { from: "them" | "us"; children: React.ReactNode }) {
  return (
    <div className={`flex ${from === "us" ? "justify-start" : "justify-end"}`}>
      <div
        className={`max-w-[85%] rounded-xl px-3 py-2 text-[13px] leading-snug shadow-sm ${
          from === "us" ? "rounded-tl-sm bg-white text-slate-800" : "rounded-tr-sm bg-[#d9fdd3] text-slate-800"
        }`}
      >
        {children}
      </div>
    </div>
  );
}

function PreviewButtons({ labels }: { labels: string[] }) {
  return (
    <div className="mt-2 flex flex-wrap gap-1.5 border-t border-slate-100 pt-2">
      {labels.map((l) => (
        <span key={l} className="rounded-md bg-slate-50 px-2 py-0.5 text-xs font-medium text-sky-700">
          {l}
        </span>
      ))}
    </div>
  );
}

interface Props {
  initialData: WhatsAppIntegrationData;
  webhookUrl: string;
  isPubliclyReachable: boolean;
}

const inputClass =
  "w-full h-10 px-3 text-sm border border-slate-200 rounded-lg bg-white font-mono placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500 disabled:bg-slate-50 disabled:text-slate-400";

function Field({
  id,
  label,
  hint,
  badge,
  children,
}: {
  id: string;
  label: string;
  hint?: React.ReactNode;
  badge?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-sm font-medium text-slate-800">
          {label}
        </label>
        {badge && <span className="text-xs text-slate-400">{badge}</span>}
      </div>
      {children}
      {hint && <p className="text-xs text-slate-500 leading-relaxed">{hint}</p>}
    </div>
  );
}

function CopyValue({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="space-y-1.5">
      <span className="text-sm font-medium text-slate-800">{label}</span>
      <div className="flex items-stretch gap-2">
        <code className="flex-1 min-w-0 truncate rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-[13px] text-slate-800">
          {value || "—"}
        </code>
        <button
          type="button"
          disabled={!value}
          onClick={() => {
            navigator.clipboard.writeText(value);
            setCopied(true);
            toast.success(`${label} copied`);
            setTimeout(() => setCopied(false), 2000);
          }}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 transition disabled:opacity-50"
        >
          {copied ? <Check className="size-3.5 text-emerald-600" /> : <Copy className="size-3.5" />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
    </div>
  );
}

function SectionCard({
  step,
  title,
  description,
  done,
  children,
  footer,
}: {
  step: number;
  title: string;
  description: string;
  done: boolean;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
      <header className="flex items-start gap-3 border-b border-slate-100 px-6 py-5">
        <span
          className={`mt-0.5 flex size-7 flex-shrink-0 items-center justify-center rounded-full text-xs font-bold ${
            done ? "bg-emerald-600 text-white" : "bg-slate-100 text-slate-600"
          }`}
        >
          {done ? <Check className="size-4" /> : step}
        </span>
        <div>
          <h2 className="text-base font-semibold text-slate-900">{title}</h2>
          <p className="mt-0.5 text-sm text-slate-500">{description}</p>
        </div>
      </header>
      <div className="space-y-5 px-6 py-5">{children}</div>
      {footer && (
        <footer className="flex items-center justify-end gap-3 rounded-b-2xl border-t border-slate-100 bg-slate-50/60 px-6 py-3.5">
          {footer}
        </footer>
      )}
    </section>
  );
}

export function WhatsAppIntegrationClient({ initialData, webhookUrl, isPubliclyReachable }: Props) {
  const router = useRouter();
  const [config, setConfig] = useState<WhatsAppConfig>(initialData.whatsapp || {});
  const { leadsFromWhatsApp, messagesReceived, recentMessages, recentMessagesCursor, websiteCompanyName } =
    initialData;

  const [phoneNumberId, setPhoneNumberId] = useState(config.phoneNumberId || "");
  const [businessAccountId, setBusinessAccountId] = useState(config.businessAccountId || "");
  const [accessToken, setAccessToken] = useState("");
  const [showToken, setShowToken] = useState(false);
  const [appSecret, setAppSecret] = useState("");

  const [savingCredentials, setSavingCredentials] = useState(false);
  const [savingSecret, setSavingSecret] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);
  const [businessName, setBusinessName] = useState(config.autoReplyBusinessName || "");
  const [savingAutoReply, setSavingAutoReply] = useState(false);

  const autoReplyOn = config.autoReplyEnabled !== false;
  const fallbackBusinessName = websiteCompanyName || config.verifiedName || "our team";
  const previewName = businessName.trim() || fallbackBusinessName;

  const isConnected = Boolean(config.isActive);

  const postConfig = async (body: Record<string, unknown>) => {
    const res = await fetch("/api/social-settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ platform: "whatsapp", config: body }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.message || json.error || "Request failed");
    const wa = (json.data || json).whatsapp;
    if (wa) setConfig(wa);
    router.refresh();
    return wa as WhatsAppConfig;
  };

  const handleSaveCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d+$/.test(phoneNumberId.trim())) {
      toast.error("Phone Number ID must be numeric. Find it under WhatsApp → API Setup.");
      return;
    }
    if (!accessToken.trim() && !config.hasAccessToken) {
      toast.error("Enter an access token");
      return;
    }
    setSavingCredentials(true);
    try {
      const wa = await postConfig({
        phoneNumberId: phoneNumberId.trim(),
        businessAccountId: businessAccountId.trim(),
        accessToken: accessToken.trim(),
      });
      setAccessToken("");
      toast.success(
        wa?.verifiedName
          ? `Connected to ${wa.verifiedName}${wa.displayPhoneNumber ? ` (${wa.displayPhoneNumber})` : ""}`
          : "WhatsApp number verified and connected",
      );
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSavingCredentials(false);
    }
  };

  const handleSaveSecret = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!appSecret.trim()) {
      toast.error("Enter your Meta app secret");
      return;
    }
    setSavingSecret(true);
    try {
      await postConfig({ phoneNumberId: config.phoneNumberId, appSecret: appSecret.trim() });
      setAppSecret("");
      toast.success("App secret saved");
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSavingSecret(false);
    }
  };

  const handleRegenerate = async () => {
    setRegenerating(true);
    try {
      await postConfig({ regenerateVerifyToken: true });
      toast.success("New verify token generated. Update it in your Meta app and verify again.");
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setRegenerating(false);
    }
  };

  const saveAutoReply = async (patch: { autoReplyEnabled?: boolean; autoReplyBusinessName?: string }) => {
    setSavingAutoReply(true);
    try {
      await postConfig({ action: "auto_reply", ...patch });
      toast.success(
        patch.autoReplyEnabled === undefined
          ? "Auto-reply settings saved"
          : patch.autoReplyEnabled
            ? "Auto-reply switched on"
            : "Auto-reply switched off",
      );
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSavingAutoReply(false);
    }
  };

  const handleDisconnect = async () => {
    setDisconnecting(true);
    try {
      await postConfig({ isActive: false, isConnected: false });
      setConfirmDisconnect(false);
      toast.info("WhatsApp disconnected");
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setDisconnecting(false);
    }
  };

  const steps = [
    { label: "Phone number connected", done: isConnected },
    { label: "App secret saved", done: Boolean(config.hasAppSecret) },
    { label: "Meta verified the callback URL", done: Boolean(config.webhookVerifiedAt) },
    { label: "First message received", done: messagesReceived > 0 },
  ];
  const completed = steps.filter((s) => s.done).length;

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-12">
      <Link
        href="/lead-social-media"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-900 transition"
      >
        <ArrowLeft className="size-4" />
        All integrations
      </Link>

      {/* Page header */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <div className="flex size-14 flex-shrink-0 items-center justify-center rounded-2xl bg-[#25D366] text-white shadow-md">
            <FaWhatsapp className="size-8" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold text-slate-900">WhatsApp Business</h1>
              {isConnected ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                  <span className="size-1.5 rounded-full bg-emerald-500" />
                  Connected
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                  <span className="size-1.5 rounded-full bg-slate-400" />
                  Not connected
                </span>
              )}
            </div>
            {isConnected && (config.verifiedName || config.displayPhoneNumber) ? (
              <p className="mt-1 flex flex-wrap items-center gap-x-2 text-sm text-slate-600">
                <BadgeCheck className="size-4 text-emerald-600" />
                <span className="font-medium text-slate-800">{config.verifiedName}</span>
                {config.displayPhoneNumber && <span>· {config.displayPhoneNumber}</span>}
                {config.lastVerifiedAt && (
                  <span className="text-slate-400">
                    · verified <RelativeTime iso={config.lastVerifiedAt} />
                  </span>
                )}
              </p>
            ) : (
              <p className="mt-1 text-sm text-slate-500">
                Turn WhatsApp messages into leads through the Meta WhatsApp Cloud API.
              </p>
            )}
          </div>
        </div>
        {isConnected && (
          <button
            type="button"
            onClick={() => setConfirmDisconnect(true)}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-rose-200 bg-white px-4 py-2 text-sm font-medium text-rose-600 hover:bg-rose-50 transition"
          >
            <Unplug className="size-4" />
            Disconnect
          </button>
        )}
      </div>

      {config.lastSendError?.message && (
        <div role="alert" className="flex gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4">
          <AlertTriangle className="mt-0.5 size-5 flex-shrink-0 text-rose-600" />
          <div className="text-sm">
            <p className="font-semibold text-rose-900">
              The last auto-reply could not be sent
              {config.lastSendError.at && (
                <span className="font-normal text-rose-700">
                  {" "}· <RelativeTime iso={config.lastSendError.at} />
                </span>
              )}
            </p>
            <p className="mt-0.5 text-rose-800">{config.lastSendError.message}</p>
            <p className="mt-1.5 text-rose-700">{sendErrorHint(config.lastSendError.code)}</p>
          </div>
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { label: "Setup progress", value: `${completed} / ${steps.length}` },
          { label: "Leads from WhatsApp", value: leadsFromWhatsApp.toLocaleString("en-IN") },
          { label: "Messages received", value: messagesReceived.toLocaleString("en-IN") },
          { label: "Last message", value: <RelativeTime iso={recentMessages[0]?.eventAt} /> },
        ].map((s) => (
          <div key={s.label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="text-xs font-medium text-slate-500">{s.label}</div>
            <div className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">{s.value}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {/* Step 1: credentials */}
          <form onSubmit={handleSaveCredentials}>
            <SectionCard
              step={1}
              title="Connect your number"
              description="We check these credentials with Meta before saving them."
              done={isConnected}
              footer={
                <button
                  type="submit"
                  disabled={savingCredentials}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#128C7E] px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-[#0e6f64] transition disabled:opacity-60"
                >
                  {savingCredentials ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <FaWhatsapp className="size-4" />
                  )}
                  {savingCredentials ? "Verifying with Meta…" : isConnected ? "Verify & update" : "Verify & connect"}
                </button>
              }
            >
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <Field
                  id="wa-phone-number-id"
                  label="Phone Number ID"
                  badge="Required"
                  hint="Not the phone number itself. Shown under WhatsApp → API Setup."
                >
                  <input
                    id="wa-phone-number-id"
                    inputMode="numeric"
                    placeholder="e.g. 106540352242922"
                    value={phoneNumberId}
                    onChange={(e) => setPhoneNumberId(e.target.value)}
                    className={inputClass}
                    required
                  />
                </Field>
                <Field
                  id="wa-business-account-id"
                  label="WhatsApp Business Account ID"
                  badge="Optional"
                  hint="Shown on the same API Setup screen."
                >
                  <input
                    id="wa-business-account-id"
                    inputMode="numeric"
                    placeholder="e.g. 102290129340398"
                    value={businessAccountId}
                    onChange={(e) => setBusinessAccountId(e.target.value)}
                    className={inputClass}
                  />
                </Field>
              </div>
              <Field
                id="wa-access-token"
                label="Access token"
                badge={config.hasAccessToken ? "Saved · leave blank to keep" : "Required"}
                hint={
                  <>
                    Use a permanent System User token with <code>whatsapp_business_messaging</code> and{" "}
                    <code>whatsapp_business_management</code>. Temporary tokens from API Setup expire after 24 hours.
                  </>
                }
              >
                <div className="relative">
                  <input
                    id="wa-access-token"
                    type={showToken ? "text" : "password"}
                    autoComplete="off"
                    placeholder={config.hasAccessToken ? "••••••••••••••••••••" : "EAAG…"}
                    value={accessToken}
                    onChange={(e) => setAccessToken(e.target.value)}
                    className={`${inputClass} pr-10`}
                  />
                  <button
                    type="button"
                    aria-label={showToken ? "Hide token" : "Show token"}
                    onClick={() => setShowToken((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    {showToken ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
              </Field>
            </SectionCard>
          </form>

          {/* Step 2: webhook */}
          <SectionCard
            step={2}
            title="Receive messages"
            description="Point Meta's webhook at this CRM so new chats become leads."
            done={Boolean(config.hasAppSecret && config.webhookVerifiedAt)}
          >
            {!isPubliclyReachable && (
              <div className="flex gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                <AlertTriangle className="mt-0.5 size-4 flex-shrink-0 text-amber-600" />
                <p>
                  This callback URL isn&apos;t reachable by Meta. Meta needs a public <strong>https</strong> address,
                  so set this up from your live domain (or a tunnel such as ngrok while testing).
                </p>
              </div>
            )}

            <form onSubmit={handleSaveSecret} className="space-y-2">
              <Field
                id="wa-app-secret"
                label="App secret"
                badge={config.hasAppSecret ? "Saved" : "Required"}
                hint="Meta App Dashboard → App settings → Basic. Messages are only accepted when Meta signs them with this secret."
              >
                <div className="flex gap-2">
                  <input
                    id="wa-app-secret"
                    type="password"
                    autoComplete="off"
                    disabled={!isConnected}
                    placeholder={
                      !isConnected
                        ? "Connect your number first"
                        : config.hasAppSecret
                          ? "••••••••••••••••  (enter a new one to replace)"
                          : "Paste your app secret"
                    }
                    value={appSecret}
                    onChange={(e) => setAppSecret(e.target.value)}
                    className={inputClass}
                  />
                  <button
                    type="submit"
                    disabled={!isConnected || savingSecret || !appSecret.trim()}
                    className="inline-flex flex-shrink-0 items-center gap-2 rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-800 transition disabled:opacity-40"
                  >
                    {savingSecret ? <Loader2 className="size-4 animate-spin" /> : <KeyRound className="size-4" />}
                    Save
                  </button>
                </div>
              </Field>
            </form>

            <div className="space-y-4 rounded-xl border border-slate-200 p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <Webhook className="size-4 text-emerald-600" />
                    Webhook details
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    In your Meta app open <strong>WhatsApp → Configuration → Webhook</strong>, click{" "}
                    <strong>Edit</strong>, paste both values, then subscribe to the <code>messages</code> field.
                  </p>
                </div>
                {config.webhookVerifiedAt ? (
                  <span className="inline-flex flex-shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
                    <CheckCircle2 className="size-3.5" />
                    Verified <RelativeTime iso={config.webhookVerifiedAt} />
                  </span>
                ) : (
                  <span className="inline-flex flex-shrink-0 items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
                    Waiting for Meta
                  </span>
                )}
              </div>
              <CopyValue label="Callback URL" value={webhookUrl} />
              <div className="space-y-1.5">
                <CopyValue label="Verify token" value={config.webhookVerifyToken || ""} />
                <button
                  type="button"
                  onClick={handleRegenerate}
                  disabled={regenerating}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 transition disabled:opacity-50"
                >
                  <RefreshCw className={`size-3 ${regenerating ? "animate-spin" : ""}`} />
                  Generate a new token
                </button>
              </div>
            </div>
          </SectionCard>

          {/* Auto-reply */}
          <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
            <header className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-5">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 flex size-7 flex-shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
                  <Bot className="size-4" />
                </span>
                <div>
                  <h2 className="text-base font-semibold text-slate-900">Auto-reply</h2>
                  <p className="mt-0.5 text-sm text-slate-500">
                    Answer new chats instantly and ask what they need. Answers are saved on the lead.
                  </p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={autoReplyOn}
                aria-label="Auto-reply"
                disabled={savingAutoReply}
                onClick={() => saveAutoReply({ autoReplyEnabled: !autoReplyOn })}
                className={`relative inline-flex h-6 w-11 flex-shrink-0 items-center rounded-full transition disabled:opacity-60 ${
                  autoReplyOn ? "bg-emerald-600" : "bg-slate-300"
                }`}
              >
                <span
                  className={`inline-block size-5 rounded-full bg-white shadow transition-transform ${
                    autoReplyOn ? "translate-x-5" : "translate-x-0.5"
                  }`}
                />
              </button>
            </header>

            <div className="grid grid-cols-1 gap-6 px-6 py-5 md:grid-cols-2">
              <div className="space-y-5">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    saveAutoReply({ autoReplyBusinessName: businessName.trim() });
                  }}
                >
                  <Field
                    id="wa-business-name"
                    label="Business name in replies"
                    hint={
                      websiteCompanyName
                        ? `Leave blank to use your website name, “${websiteCompanyName}”.`
                        : "Leave blank to use your WhatsApp business name."
                    }
                  >
                    <div className="flex gap-2">
                      <input
                        id="wa-business-name"
                        maxLength={60}
                        placeholder={fallbackBusinessName}
                        value={businessName}
                        onChange={(e) => setBusinessName(e.target.value)}
                        className={`${inputClass} font-sans`}
                      />
                      <button
                        type="submit"
                        disabled={savingAutoReply || businessName.trim() === (config.autoReplyBusinessName || "")}
                        className="inline-flex flex-shrink-0 items-center rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-800 transition disabled:opacity-40"
                      >
                        Save
                      </button>
                    </div>
                  </Field>
                </form>

                <div className="space-y-2 text-sm text-slate-600">
                  <p className="font-medium text-slate-800">What it does</p>
                  <ol className="list-decimal space-y-1 pl-5">
                    <li>Greets the customer by name.</li>
                    <li>Asks whether they want to buy, rent or sell.</li>
                    <li>Asks for the area, then the budget (skipped for sellers).</li>
                    <li>Sends a summary and says an advisor will call.</li>
                  </ol>
                  <p className="text-xs text-slate-500">
                    Customers coming from a property or project page are greeted with that listing, and questions it
                    already answers are skipped. If someone doesn&apos;t answer twice, it hands over to your team.
                  </p>
                </div>
              </div>

              <div
                aria-label="Example conversation"
                className={`space-y-2 rounded-xl bg-[#efeae2] p-4 transition ${autoReplyOn ? "" : "opacity-50 grayscale"}`}
              >
                <PreviewBubble from="them">Hi, I&apos;m looking for a property. Can you help me?</PreviewBubble>
                <PreviewBubble from="us">
                  Hi Rahul! 👋 Thanks for contacting {previewName}.
                  <br />
                  <br />
                  Are you looking to <strong>buy</strong>, <strong>rent</strong> or <strong>sell</strong> a property?
                  <PreviewButtons labels={["Buy", "Rent", "Sell"]} />
                </PreviewBubble>
                <PreviewBubble from="them">Buy</PreviewBubble>
                <PreviewBubble from="us">Great! Which area or city are you looking in? 📍</PreviewBubble>
                <PreviewBubble from="them">Baner, Pune</PreviewBubble>
                <PreviewBubble from="us">
                  What&apos;s your budget?
                  <PreviewButtons labels={["Select budget"]} />
                </PreviewBubble>
                <PreviewBubble from="them">₹50 Lakh – ₹1 Crore</PreviewBubble>
                <PreviewBubble from="us">
                  Thank you, Rahul! 🙏 An advisor from {previewName} will contact you shortly.
                </PreviewBubble>
              </div>
            </div>
          </section>

          {/* Recent messages */}
          <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
            <header className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Recent messages</h2>
                <p className="mt-0.5 text-sm text-slate-500">The latest chats received from WhatsApp.</p>
              </div>
              <Link
                href="/leads"
                className="text-sm font-medium text-emerald-700 hover:text-emerald-900 transition"
              >
                View leads →
              </Link>
            </header>
            {recentMessages.length === 0 ? (
              <div className="flex flex-col items-center px-6 py-12 text-center">
                <div className="flex size-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                  <Inbox className="size-6" />
                </div>
                <p className="mt-3 text-sm font-medium text-slate-700">No messages yet</p>
                <p className="mt-1 max-w-sm text-sm text-slate-500">
                  Once the webhook is set up, send a WhatsApp message to your business number to test it.
                </p>
              </div>
            ) : (
              <RecentMessagesList
                initialItems={recentMessages}
                initialCursor={recentMessagesCursor}
                total={messagesReceived}
              />
            )}
          </section>
        </div>

        {/* Sidebar */}
        <aside className="space-y-6">
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-base font-semibold text-slate-900">Setup checklist</h2>
            <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all"
                style={{ width: `${(completed / steps.length) * 100}%` }}
              />
            </div>
            <ol className="mt-5 space-y-3.5">
              {steps.map((s) => (
                <li key={s.label} className="flex items-center gap-2.5 text-sm">
                  {s.done ? (
                    <CheckCircle2 className="size-5 flex-shrink-0 text-emerald-600" />
                  ) : (
                    <Circle className="size-5 flex-shrink-0 text-slate-300" />
                  )}
                  <span className={s.done ? "text-slate-500 line-through decoration-slate-300" : "text-slate-800"}>
                    {s.label}
                  </span>
                </li>
              ))}
            </ol>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-base font-semibold text-slate-900">How it works</h2>
            <ul className="mt-3 space-y-3 text-sm text-slate-600">
              <li>
                <strong className="font-medium text-slate-800">New contact</strong> — the first message from someone
                creates a lead with source <em>WhatsApp</em>.
              </li>
              <li>
                <strong className="font-medium text-slate-800">Returning contact</strong> — later messages are added to
                that lead&apos;s activity timeline.
              </li>
              <li>
                <strong className="font-medium text-slate-800">From your website</strong> — chats started from the
                website&apos;s WhatsApp button are tagged “Website WhatsApp button”, and the property or project they
                came from is added to the lead.
              </li>
              <li>
                <strong className="font-medium text-slate-800">Auto-reply</strong> — the customer&apos;s answers (buy,
                rent or sell, area, budget) appear on the lead under Lead 360°.
              </li>
              <li>
                <strong className="font-medium text-slate-800">Security</strong> — tokens are stored on the server and
                never shown again. Only requests signed by Meta are accepted.
              </li>
            </ul>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-base font-semibold text-slate-900">Where to find these values</h2>
            <dl className="mt-3 space-y-3 text-sm">
              <div>
                <dt className="font-medium text-slate-800">Phone Number ID &amp; Account ID</dt>
                <dd className="text-slate-500">Meta App Dashboard → WhatsApp → API Setup</dd>
              </div>
              <div>
                <dt className="font-medium text-slate-800">Permanent access token</dt>
                <dd className="text-slate-500">Business Settings → Users → System users → Generate token</dd>
              </div>
              <div>
                <dt className="font-medium text-slate-800">App secret</dt>
                <dd className="text-slate-500">Meta App Dashboard → App settings → Basic</dd>
              </div>
            </dl>
            <a
              href="https://developers.facebook.com/apps"
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700 hover:text-emerald-900 transition"
            >
              Open Meta App Dashboard
              <ExternalLink className="size-3.5" />
            </a>
          </section>
        </aside>
      </div>

      <AlertDialog open={confirmDisconnect} onOpenChange={setConfirmDisconnect}>
        <AlertDialogContent className="max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-lg font-bold text-slate-900">Disconnect WhatsApp?</AlertDialogTitle>
            <AlertDialogDescription className="text-sm text-slate-500">
              New WhatsApp messages will stop creating leads, and the saved access token and app secret will be
              deleted. Existing leads and messages are kept.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-4 flex justify-end gap-2">
            <AlertDialogCancel disabled={disconnecting}>Cancel</AlertDialogCancel>
            <button
              type="button"
              onClick={handleDisconnect}
              disabled={disconnecting}
              className="inline-flex h-9 items-center gap-2 rounded-lg bg-rose-600 px-4 text-sm font-semibold text-white hover:bg-rose-700 transition disabled:opacity-60"
            >
              {disconnecting && <Loader2 className="size-4 animate-spin" />}
              Disconnect
            </button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
