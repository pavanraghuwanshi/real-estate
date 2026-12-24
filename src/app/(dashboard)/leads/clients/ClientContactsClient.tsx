"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Copy,
  Loader2,
  Mail,
  Phone,
  Search,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import {
  ExportReportFormat,
  ExportReportMenu,
} from "@/components/ui/ExportReportMenu";
import { exportClientContacts } from "@/lib/export/clientContactsExport";
import type {
  ClientContact,
  ClientContactsPage,
} from "@/services/clientContactsService";

const SOURCE_STYLE: Record<string, string> = {
  WhatsApp: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Website: "bg-blue-50 text-blue-700 border-blue-200",
  Meta: "bg-indigo-50 text-indigo-700 border-indigo-200",
  GoogleAds: "bg-amber-50 text-amber-700 border-amber-200",
  LinkedIn: "bg-sky-50 text-sky-700 border-sky-200",
};

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function copy(text: string, what: string) {
  navigator.clipboard.writeText(text).then(
    () => toast.success(`${what} copied`),
    () => toast.error(`Could not copy ${what.toLowerCase()}`),
  );
}

/** Every client once, with how to reach them: name, phone and email. */
export function ClientContactsClient({
  initial,
  canExport = false,
  generatedBy = "",
}: {
  initial: ClientContactsPage;
  canExport?: boolean;
  generatedBy?: string;
}) {
  const [data, setData] = useState(initial);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [exportingFormat, setExportingFormat] =
    useState<ExportReportFormat | null>(null);

  // Exports every client matching the current search, not just this page.
  const handleExport = async (format: ExportReportFormat) => {
    if (exportingFormat) return;
    setExportingFormat(format);
    try {
      const term = search.trim();
      const all: ClientContact[] = [];
      for (let p = 1; ; p++) {
        const params = new URLSearchParams({ page: String(p), limit: "100" });
        if (term) params.set("search", term);
        const res = await fetch(`/api/leads/clients?${params}`);
        const json = await res.json();
        if (!res.ok || !json.success)
          throw new Error(json.error || "Could not load clients");
        all.push(...json.data.items);
        if (json.data.items.length < 100 || all.length >= json.data.total)
          break;
      }
      if (!all.length) {
        toast.error("No clients to export");
        return;
      }
      exportClientContacts(format, all, {
        generatedBy,
        filterSummary: term ? `Search="${term}"` : "All Clients",
      });
      toast.success(
        `Exported ${all.length} clients to ${format === "excel" ? "Excel" : format.toUpperCase()}`,
      );
    } catch (err: any) {
      toast.error(err.message || "Export failed");
    } finally {
      setExportingFormat(null);
    }
  };
  const first = useRef(true);
  const requestId = useRef(0);

  useEffect(() => {
    // The first page is rendered on the server.
    if (first.current) {
      first.current = false;
      return;
    }
    const id = ++requestId.current;
    const timer = setTimeout(
      async () => {
        setLoading(true);
        try {
          const params = new URLSearchParams({
            page: String(page),
            limit: String(initial.limit),
          });
          if (search.trim()) params.set("search", search.trim());
          const res = await fetch(`/api/leads/clients?${params}`);
          const json = await res.json();
          if (!res.ok || !json.success)
            throw new Error(json.error || "Could not load clients");
          if (id === requestId.current) setData(json.data);
        } catch (err: any) {
          if (id === requestId.current) toast.error(err.message);
        } finally {
          if (id === requestId.current) setLoading(false);
        }
      },
      search ? 300 : 0,
    );
    return () => clearTimeout(timer);
  }, [search, page, initial.limit]);

  const pages = Math.max(1, Math.ceil(data.total / data.limit));
  const from = data.total ? (data.page - 1) * data.limit + 1 : 0;
  const to = Math.min(data.page * data.limit, data.total);

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-12">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Link
            href="/leads"
            className="mb-2 inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800"
          >
            <ArrowLeft className="size-3.5" /> Leads &amp; Enquiries
          </Link>
          <h1 className="flex items-center gap-2.5 text-2xl font-bold text-slate-900">
            <Users className="size-6 text-blue-600" /> Clients
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Everyone who has enquired, listed once with their contact details,
            however many enquiries they made.
          </p>
        </div>
        <div className="flex w-full items-center gap-2 sm:w-auto">
          {canExport && (
            <ExportReportMenu
              onExport={handleExport}
              exportingFormat={exportingFormat}
              disabled={data.total === 0}
            />
          )}
          <div className="relative w-full sm:w-80">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search name, phone or email…"
              className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-9 text-sm outline-none placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30"
            />
            {loading && (
              <Loader2 className="absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-slate-400" />
            )}
          </div>
        </div>
      </div>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left text-sm [&_td]:border [&_td]:border-slate-200 [&_th]:border [&_th]:border-slate-700">
            <thead className="bg-slate-900 text-xs font-semibold uppercase tracking-wide text-white">
              <tr>
                <th className="px-5 py-3.5">Client name</th>
                <th className="px-5 py-3.5">Phone number</th>
                <th className="px-5 py-3.5">Email</th>
                <th className="px-5 py-3.5">Enquiries</th>
                <th className="px-5 py-3.5">Latest enquiry</th>
              </tr>
            </thead>
            <tbody className={loading ? "opacity-60" : ""}>
              {data.items.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-5 py-14 text-center text-sm text-slate-500"
                  >
                    {search
                      ? `No clients match "${search}".`
                      : "No clients yet. They appear here as leads come in."}
                  </td>
                </tr>
              ) : (
                data.items.map((c) => (
                  <ClientRow key={c.key || c.latestLeadId} client={c} />
                ))
              )}
            </tbody>
          </table>
        </div>

        <footer className="flex flex-col gap-3 px-5 py-3 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <span>
            {data.total ? (
              <>
                Showing <strong className="text-slate-800">{from}</strong>–
                <strong className="text-slate-800">{to}</strong> of{" "}
                <strong className="text-slate-800">{data.total}</strong> clients
              </>
            ) : (
              "0 clients"
            )}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={data.page <= 1 || loading}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <ChevronLeft className="size-4" /> Previous
            </button>
            <span className="px-1 font-medium text-slate-700">
              Page {data.page} of {pages}
            </span>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(pages, p + 1))}
              disabled={data.page >= pages || loading}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Next <ChevronRight className="size-4" />
            </button>
          </div>
        </footer>
      </section>
    </div>
  );
}

function ClientRow({ client: c }: { client: ClientContact }) {
  const waDigits = c.phone.replace(/\D/g, "");
  return (
    <tr className="align-top hover:bg-slate-50/60">
      <td className="px-5 py-4">
        <div className="flex items-start gap-3">
          <div className="flex size-9 flex-shrink-0 items-center justify-center rounded-full bg-blue-50 text-sm font-semibold text-blue-700">
            {c.name.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="break-words font-semibold text-slate-900">{c.name}</p>
            <div className="mt-1 flex flex-wrap gap-1">
              {c.sources.map((s) => (
                <span
                  key={s}
                  className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                    SOURCE_STYLE[s] ||
                    "bg-slate-50 text-slate-600 border-slate-200"
                  }`}
                >
                  {s}
                </span>
              ))}
            </div>
          </div>
        </div>
      </td>
      <td className="px-5 py-4">
        {c.phone ? (
          <div className="flex items-center gap-2">
            <a
              href={`tel:${c.phone.replace(/[^\d+]/g, "")}`}
              className="inline-flex items-center gap-1.5 font-medium text-slate-800 hover:text-blue-700"
            >
              <Phone className="size-3.5 text-slate-400" />
              {c.phone}
            </a>
            <button
              type="button"
              onClick={() => copy(c.phone, "Phone number")}
              aria-label={`Copy ${c.phone}`}
              className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <Copy className="size-3.5" />
            </button>
            {c.whatsapp && waDigits.length >= 10 && (
              <a
                href={`https://wa.me/${waDigits}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-medium text-emerald-700 hover:text-emerald-900"
              >
                WhatsApp
              </a>
            )}
          </div>
        ) : (
          <span className="text-slate-400">—</span>
        )}
      </td>
      <td className="px-5 py-4">
        {c.emails.length ? (
          <div className="space-y-1">
            {c.emails.map((email) => (
              <div key={email} className="flex items-center gap-2">
                <a
                  href={`mailto:${email}`}
                  className="inline-flex items-center gap-1.5 break-all text-slate-800 hover:text-blue-700"
                >
                  <Mail className="size-3.5 flex-shrink-0 text-slate-400" />
                  {email}
                </a>
                <button
                  type="button"
                  onClick={() => copy(email, "Email")}
                  aria-label={`Copy ${email}`}
                  className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <Copy className="size-3.5" />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <span className="text-slate-400">—</span>
        )}
      </td>
      <td className="px-5 py-4">
        <span className="inline-flex min-w-7 items-center justify-center rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
          {c.enquiries}
        </span>
        {c.enquiries > 1 && (
          <p className="mt-1 text-xs text-slate-400">
            since {formatDate(c.firstEnquiryAt)}
          </p>
        )}
      </td>
      <td className="whitespace-nowrap px-5 py-4 text-slate-600">
        {formatDate(c.lastEnquiryAt)}
      </td>
    </tr>
  );
}
