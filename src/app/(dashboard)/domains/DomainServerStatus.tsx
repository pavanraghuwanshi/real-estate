"use client";

import React from "react";
import { AlertCircle, CheckCircle2, Clock, Loader2, ShieldCheck } from "lucide-react";
import type { DomainItem } from "./DomainsClient";

export interface DomainSetupInfo {
  serverIps: string[];
  ready: boolean;
}

/** What the client has to enter at their domain provider. */
export function DomainSetupHelp({ setup }: { setup: DomainSetupInfo }) {
  if (!setup.ready) {
    return (
      <p className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <span>
          Automatic website and SSL setup is not switched on yet. It needs a one-time installation on the server: see{" "}
          <span className="font-mono text-xs">deploy/domains/README.md</span>.
        </span>
      </p>
    );
  }
  const rows = setup.serverIps.flatMap((ip) => {
    const type = ip.includes(":") ? "AAAA" : "A";
    return [
      { type, name: "@", ip },
      { type, name: "www", ip },
    ];
  });
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
        <ShieldCheck className="h-4 w-4 text-blue-600" aria-hidden="true" />
        DNS records the client adds at their domain provider
      </h2>
      <table className="mt-3 text-left text-sm">
        <thead className="text-xs text-slate-500">
          <tr>
            <th className="pr-8 font-medium">Type</th>
            <th className="pr-8 font-medium">Name</th>
            <th className="font-medium">Value</th>
          </tr>
        </thead>
        <tbody className="font-mono text-slate-900">
          {rows.map((r) => (
            <tr key={`${r.type}-${r.name}-${r.ip}`}>
              <td className="pr-8 pt-1.5">{r.type}</td>
              <td className="pr-8 pt-1.5">{r.name}</td>
              <td className="pt-1.5">{r.ip}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 text-xs text-slate-500">
        For a subdomain such as portal.client.com, only one record with the name “portal”. Old A or AAAA records for the
        same name must be removed.
      </p>
    </section>
  );
}

const LOOK = {
  none: { text: "Not set up here", tone: "border-slate-200 bg-slate-100 text-slate-600", Icon: Clock },
  dns: { text: "Waiting for DNS", tone: "border-amber-200 bg-amber-50 text-amber-800", Icon: Clock },
  queued: { text: "Setting up", tone: "border-blue-200 bg-blue-50 text-blue-700", Icon: Loader2 },
  live: { text: "Live with SSL", tone: "border-emerald-200 bg-emerald-50 text-emerald-700", Icon: CheckCircle2 },
  error: { text: "Problem", tone: "border-red-200 bg-red-50 text-red-700", Icon: AlertCircle },
  removing: { text: "Removing", tone: "border-slate-200 bg-slate-100 text-slate-600", Icon: Loader2 },
} as const;

/** Where a domain stands on the server, with the next step. */
export function DomainServerCell({
  domain,
  busy,
  canSetup,
  onSetup,
}: {
  domain: DomainItem;
  busy: boolean;
  canSetup: boolean;
  onSetup: () => void;
}) {
  const status = domain.serverStatus || "none";
  const { text, tone, Icon } = LOOK[status];
  const stuck =
    status === "queued" &&
    Boolean(domain.serverCheckedAt) &&
    Date.now() - new Date(domain.serverCheckedAt!).getTime() > 10 * 60_000;
  const message = stuck
    ? "The server has not answered for over 10 minutes. Check that the domain helper is running there."
    : domain.serverMessage;
  const action = { none: "Set up", dns: "Check again", error: "Try again", live: "Set up again" }[status as string];
  return (
    <div className="min-w-[190px] max-w-[300px]">
      <div className="flex flex-wrap items-center gap-2">
        <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${tone}`}>
          <Icon className={`h-3 w-3 ${Icon === Loader2 ? "animate-spin" : ""}`} aria-hidden="true" />
          {text}
        </span>
        {canSetup && action && (
          <button
            type="button"
            onClick={onSetup}
            disabled={busy}
            className="text-xs font-semibold text-blue-700 underline-offset-2 hover:underline disabled:opacity-50"
          >
            {busy ? "Checking…" : action}
          </button>
        )}
      </div>
      {domain.serverAlias && status === "live" && (
        <p className="mt-1 text-xs text-slate-500">{domain.serverAlias} opens it too</p>
      )}
      {message && <p className="mt-1 break-words text-xs leading-relaxed text-slate-600">{message}</p>}
    </div>
  );
}
