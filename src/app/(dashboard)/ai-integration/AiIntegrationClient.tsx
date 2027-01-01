"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CheckCircle, CreditCard, ExternalLink, KeyRound, Loader2, Sparkles, Trash2, X } from "lucide-react";
import { Toaster, toast } from "sonner";
import { SearchSelect } from "@/components/ui/SearchSelect";
import {
  AI_PROVIDERS,
  getAiProvider,
  type AiConnectionInfo,
  type AiModelOption,
  type AiProvider,
} from "@/lib/ai/providers";

const INPUT =
  "w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500";
const LINK_BUTTON =
  "inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition";
const PRIMARY =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed";

async function api(url: string, init?: RequestInit) {
  const res = await fetch(url, init);
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.success) throw new Error(json?.error || "Something went wrong. Please try again.");
  return json.data;
}

const message = (error: unknown) => (error instanceof Error ? error.message : "Something went wrong");

export function AiIntegrationClient({ isSuperAdmin }: { isSuperAdmin: boolean }) {
  const [agencies, setAgencies] = useState<Array<{ id: string; name: string }>>([]);
  const [adminId, setAdminId] = useState("");
  const [connection, setConnection] = useState<AiConnectionInfo | null>(null);
  // saved platforms that are not in use
  const [others, setOthers] = useState<AiConnectionInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [provider, setProvider] = useState<AiProvider | null>(null);
  const [apiKey, setApiKey] = useState("");
  const [baseUrl, setBaseUrl] = useState("");
  const [models, setModels] = useState<AiModelOption[] | null>(null);
  const [model, setModel] = useState("");
  const [busy, setBusy] = useState<"" | "models" | "save" | "remove" | "use">("");
  const loadRequest = useRef(0);

  const saved = [...(connection ? [connection] : []), ...others];
  const savedFor = (p: AiProvider | null) => saved.find((c) => c.provider === p?.id);
  const show = (data: { connection: AiConnectionInfo | null; others: AiConnectionInfo[] }) => {
    setConnection(data.connection);
    setOthers(data.others);
  };
  const query = adminId ? `?adminId=${encodeURIComponent(adminId)}` : "";
  const ready = !isSuperAdmin || Boolean(adminId);

  const choose = (next: AiProvider | null, same?: AiConnectionInfo) => {
    setProvider(next);
    setApiKey("");
    setModels(null);
    setModel(same?.model ?? "");
    setBaseUrl(same?.baseUrl ?? "");
  };

  const load = useCallback(async () => {
    const request = ++loadRequest.current;
    setLoading(true);
    setLoadError("");
    show({ connection: null, others: [] });
    choose(null);
    try {
      const data = await api(`/api/ai-settings${query}`);
      if (request !== loadRequest.current) return; // another agency was chosen meanwhile
      if (data.agencies) setAgencies(data.agencies);
      show(data);
    } catch (error) {
      if (request === loadRequest.current) setLoadError(message(error));
    } finally {
      if (request === loadRequest.current) setLoading(false);
    }
  }, [query]);

  useEffect(() => {
    void load();
  }, [load]);

  const open = provider !== null;
  useEffect(() => {
    if (!open || busy) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setProvider(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, busy]);

  const send = (action: "models" | "save") =>
    api("/api/ai-settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, provider: provider?.id, apiKey, baseUrl, model, adminId: adminId || undefined }),
    });

  /** Opens a saved platform with its models ready, so the key is not needed again. */
  const edit = async (p: AiProvider, current: AiConnectionInfo) => {
    choose(p, current);
    setBusy("models");
    try {
      const { models: found } = await api("/api/ai-settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "models", provider: p.id, baseUrl: current.baseUrl, adminId: adminId || undefined }),
      });
      setModels(found);
    } catch (error) {
      toast.error(message(error));
    } finally {
      setBusy("");
    }
  };

  const activate = async (p: AiProvider) => {
    setBusy("use");
    try {
      show(
        await api("/api/ai-settings", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "use", provider: p.id, adminId: adminId || undefined }),
        }),
      );
      toast.success(`The AI Assistant now uses ${p.name}`);
    } catch (error) {
      toast.error(message(error));
    } finally {
      setBusy("");
    }
  };

  const checkKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy("models");
    try {
      const { models: found } = (await send("models")) as { models: AiModelOption[] };
      setModels(found);
      if (!found.some((m) => m.id === model)) setModel(found[0]?.id ?? "");
      toast.success("Key accepted. Now choose a model.");
    } catch (error) {
      setModels(null);
      toast.error(message(error));
    } finally {
      setBusy("");
    }
  };

  const save = async () => {
    setBusy("save");
    try {
      const data = await send("save");
      show(data);
      choose(null);
      toast.success("AI connected. “Create with AI Assistant” is ready in Projects.");
    } catch (error) {
      toast.error(message(error));
    } finally {
      setBusy("");
    }
  };

  const remove = async (p: AiProvider) => {
    if (!window.confirm(`Disconnect ${p.name}? Its saved API key will be deleted.`)) return;
    setBusy("remove");
    try {
      show(await api(`/api/ai-settings${query ? `${query}&` : "?"}provider=${p.id}`, { method: "DELETE" }));
      toast.success(`${p.name} disconnected`);
    } catch (error) {
      toast.error(message(error));
    } finally {
      setBusy("");
    }
  };

  const connected = getAiProvider(connection?.provider);
  const editing = savedFor(provider);
  const hasSavedKey = Boolean(editing) && (provider?.id !== "custom" || editing?.baseUrl === baseUrl.trim());

  return (
    <div className="space-y-5">
      <Toaster position="top-right" richColors closeButton />
      <div>
        <h1 className="flex items-center gap-2 text-xl font-bold text-slate-900">
          <Sparkles className="size-5 text-blue-600" /> AI Integration
        </h1>
        <p className="mt-1 max-w-2xl text-xs text-slate-500">
          Connect your own AI account and create projects from a brochure. You buy credit directly from the AI platform,
          and it bills your account.
        </p>
      </div>

      {isSuperAdmin && (
        <div className="max-w-sm">
          <label className="mb-1 block text-xs font-semibold text-slate-700">Set up for agency</label>
          <SearchSelect
            value={adminId}
            onChange={(value) => setAdminId(value)}
            placeholder="Choose an agency"
            options={agencies.map((a) => ({ value: a.id, label: a.name }))}
          />
        </div>
      )}

      {loadError && (
        <div className="flex items-center justify-between rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
          {loadError}
          <button type="button" onClick={() => void load()} className="font-semibold underline cursor-pointer">
            Try again
          </button>
        </div>
      )}
      {loading && (
        <p className="flex items-center gap-2 text-xs text-slate-500">
          <Loader2 className="size-3.5 animate-spin" /> Loading…
        </p>
      )}

      {ready && !loading && !loadError && (
        <>
          {connection && connected && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
              <div className="flex items-start gap-3">
                <CheckCircle className="mt-0.5 size-5 shrink-0 text-emerald-600" />
                <div className="text-xs text-slate-600">
                  <p className="text-sm font-semibold text-slate-900">{connected.name} is in use</p>
                  <p className="mt-0.5 break-all">
                    Model: {connection.model} · Key ending in {connection.keyLast4}
                    {connection.lastUsedAt && ` · Last used ${new Date(connection.lastUsedAt).toLocaleDateString("en-IN")}`}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {!isSuperAdmin && (
                  <Link href="/projects" className={LINK_BUTTON}>
                    Go to Projects
                  </Link>
                )}
                {connected.billingUrl && (
                  <a href={connected.billingUrl} target="_blank" rel="noopener noreferrer" className={LINK_BUTTON}>
                    <CreditCard className="size-3.5" /> Billing
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => void remove(connected)}
                  disabled={Boolean(busy)}
                  className={`${LINK_BUTTON} text-red-600 cursor-pointer disabled:opacity-50`}
                >
                  <Trash2 className="size-3.5" /> Disconnect
                </button>
              </div>
            </div>
          )}

          <section>
            <h2 className="mb-2 text-sm font-semibold text-slate-800">
              {saved.length ? "AI platforms" : "Choose an AI platform"}
            </h2>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {AI_PROVIDERS.map((p) => {
                const mine = savedFor(p);
                const inUse = connection?.provider === p.id;
                return (
                <div
                  key={p.id}
                  className={`flex flex-col rounded-xl border bg-white p-4 ${
                    provider?.id === p.id ? "border-blue-500 ring-2 ring-blue-100" : "border-slate-200"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-900">{p.name}</p>
                    {mine && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          inUse ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {inUse ? "In use" : "Saved"}
                      </span>
                    )}
                  </div>
                  <p className="mb-3 mt-1 flex-1 break-all text-xs text-slate-500">
                    {mine ? `${mine.model} · key ending in ${mine.keyLast4}` : p.description}
                  </p>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                    <button
                      type="button"
                      disabled={Boolean(busy)}
                      onClick={() => (mine ? void edit(p, mine) : choose(p))}
                      className={PRIMARY}
                    >
                      {mine ? "Edit" : "Set up"}
                    </button>
                    {mine && !inUse && (
                      <>
                        <button type="button" disabled={Boolean(busy)} onClick={() => void activate(p)} className={`${LINK_BUTTON} cursor-pointer disabled:opacity-50`}>
                          Use this
                        </button>
                        <button
                          type="button"
                          aria-label={`Disconnect ${p.name}`}
                          disabled={Boolean(busy)}
                          onClick={() => void remove(p)}
                          className="cursor-pointer text-slate-400 hover:text-red-600 disabled:opacity-50"
                        >
                          <Trash2 className="size-4" />
                        </button>
                      </>
                    )}
                    {!mine && p.keyUrl && (
                      <a href={p.keyUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline">
                        Get API key <ExternalLink className="size-3" />
                      </a>
                    )}
                    {p.billingUrl && (
                      <a href={p.billingUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline">
                        Buy credit <ExternalLink className="size-3" />
                      </a>
                    )}
                  </div>
                </div>
                );
              })}
            </div>
          </section>

          {provider && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
              <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="ai-setup-title"
                className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
              >
                <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 p-4">
                  <h2 id="ai-setup-title" className="flex items-center gap-2 text-sm font-bold text-slate-800">
                    <KeyRound className="size-4 text-blue-600" /> {editing ? "Edit" : "Set up"} {provider.name}
                  </h2>
                  <button
                    type="button"
                    aria-label="Close"
                    disabled={Boolean(busy)}
                    onClick={() => choose(null)}
                    className="cursor-pointer text-slate-400 hover:text-slate-600 disabled:opacity-50"
                  >
                    <X className="size-4" />
                  </button>
                </div>
                <div className="overflow-y-auto p-5">
                {provider.keyUrl && !editing && (
                  <ol className="list-decimal space-y-1 pl-4 text-xs text-slate-600">
                    <li>
                      Sign in or create an account on{" "}
                      <a href={provider.keyUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-blue-600 hover:underline">
                        {provider.name}
                      </a>
                      .
                    </li>
                    <li>
                      Add credit or a payment method on its{" "}
                      <a href={provider.billingUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-blue-600 hover:underline">
                        billing page
                      </a>
                      . A chat subscription does not include API credit.
                      {provider.id === "gemini" && " To try Gemini's free tier, skip this step."}
                    </li>
                    <li>Create an API key, copy it and paste it below.</li>
                  </ol>
                )}

                <form onSubmit={checkKey} className="mt-4 space-y-3">
                  {provider.id === "custom" && (
                    <div>
                      <label htmlFor="ai-base-url" className="mb-1 block text-xs font-semibold text-slate-700">
                        API address
                      </label>
                      <input
                        id="ai-base-url"
                        type="url"
                        required
                        placeholder="https://api.example.com/v1"
                        value={baseUrl}
                        onChange={(e) => {
                          setBaseUrl(e.target.value);
                          setModels(null);
                        }}
                        className={INPUT}
                      />
                    </div>
                  )}
                  <div>
                    <label htmlFor="ai-key" className="mb-1 block text-xs font-semibold text-slate-700">
                      API key
                    </label>
                    <div className="flex gap-2">
                      <input
                        id="ai-key"
                        type="password"
                        autoFocus={provider.id !== "custom" && !editing}
                        autoComplete="new-password"
                        spellCheck={false}
                        required={!hasSavedKey}
                        placeholder={hasSavedKey ? `Saved key ending in ${editing?.keyLast4} (leave empty to keep it)` : provider.keyPlaceholder}
                        value={apiKey}
                        onChange={(e) => {
                          setApiKey(e.target.value);
                          setModels(null);
                        }}
                        className={INPUT}
                      />
                      <button type="submit" disabled={Boolean(busy)} className={`${PRIMARY} shrink-0`}>
                        {busy === "models" && <Loader2 className="size-3.5 animate-spin" />}
                        Check key
                      </button>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-500">The key is stored encrypted and is never shown again.</p>
                  </div>
                </form>

                {models && (
                  <div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Model</label>
                      {models.length > 0 ? (
                        <SearchSelect
                          value={model}
                          onChange={(value) => setModel(value)}
                          placeholder="Choose a model"
                          options={models.map((m) => ({ value: m.id, label: m.name === m.id ? m.id : `${m.name} (${m.id})` }))}
                        />
                      ) : (
                        <input
                          aria-label="Model"
                          placeholder="Model name from the platform's documentation"
                          value={model}
                          onChange={(e) => setModel(e.target.value)}
                          className={INPUT}
                        />
                      )}
                      <p className="mt-1 text-[11px] text-slate-500">
                        {provider.readsPdf
                          ? "Stronger models read brochures more accurately but cost more. The platform's website lists prices."
                          : "Choose a model that can see pictures (“vision”), or scanned brochures cannot be read."}
                      </p>
                    </div>
                    <button type="button" onClick={() => void save()} disabled={Boolean(busy) || !model.trim()} className={PRIMARY}>
                      {busy === "save" && <Loader2 className="size-3.5 animate-spin" />}
                      {busy === "save" ? "Testing, up to 40 seconds…" : "Test & Save"}
                    </button>
                  </div>
                )}
                </div>
              </div>
            </div>
          )}

          <p className="max-w-2xl text-[11px] text-slate-500">
            Brochures and text you give the AI Assistant are sent to the connected platform and handled under its privacy terms.
          </p>
        </>
      )}
    </div>
  );
}
