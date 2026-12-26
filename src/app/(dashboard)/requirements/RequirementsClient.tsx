"use client";

import React, { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Loader2,
  MessageCircle,
  Phone,
  PhoneCall,
  RotateCcw,
  Search,
  UserPlus,
} from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useAuth } from "@/components/providers/AuthProvider";
import { hasPermission } from "@/policies/permissionPolicy";
import type { RequirementListItem } from "@/services/leadIngestionService";

type StatusKey = "ALL" | "New" | "Contacted" | "Closed";

interface Props {
  initialItems: RequirementListItem[];
  counts: Record<string, number>;
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

const STATUS_TABS: Array<{ key: StatusKey; label: string }> = [
  { key: "ALL", label: "All" },
  { key: "New", label: "New" },
  { key: "Contacted", label: "Contacted" },
  { key: "Closed", label: "Closed" },
];

const STATUS_STYLES: Record<string, string> = {
  New: "bg-amber-100 text-amber-800 border-amber-200",
  Contacted: "bg-blue-100 text-blue-800 border-blue-200",
  Closed: "bg-emerald-100 text-emerald-800 border-emerald-200",
};

const formatDate = (iso?: string | null) =>
  iso
    ? new Date(iso).toLocaleString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "—";

/** The visitor's own words: the message without the structured lines put in front of it. */
function detailsText(item: RequirementListItem) {
  const msg = item.message || "";
  if (!item.requirement) return msg;
  return msg
    .split("\n")
    .filter((l) => !/^(Looking to|Property type|Location|Budget): /.test(l))
    .join("\n")
    .trim();
}

export default function RequirementsClient({ initialItems, counts, pagination }: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const { role } = useAuth();
  const canEdit = hasPermission(role, "enquiries", "edit");
  const canConvert = canEdit || hasPermission(role, "leads", "create");

  const [items, setItems] = useState(initialItems);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [convertingId, setConvertingId] = useState<string | null>(null);
  const [selected, setSelected] = useState<RequirementListItem | null>(null);
  const [notesDraft, setNotesDraft] = useState("");
  const [search, setSearch] = useState(searchParams.get("search") || "");

  // Re-sync when the server sends a fresh page (filters, paging, router.refresh)
  const [syncedFrom, setSyncedFrom] = useState(initialItems);
  if (syncedFrom !== initialItems) {
    setSyncedFrom(initialItems);
    setItems(initialItems);
  }

  const currentStatus = (searchParams.get("status") || "ALL") as StatusKey;

  const pushParams = (updates: Record<string, string | null>) => {
    const params = new URLSearchParams(searchParams.toString());
    for (const [k, v] of Object.entries(updates)) {
      if (v === null || v === "") params.delete(k);
      else params.set(k, v);
    }
    startTransition(() => router.push(`/requirements?${params.toString()}`));
  };

  const save = async (item: RequirementListItem, body: Record<string, unknown>) => {
    setBusyId(item.id);
    try {
      const res = await fetch(`/api/requirements/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || "Update failed");
      const next: RequirementListItem = json.data.item;
      setItems((prev) => prev.map((p) => (p.id === next.id ? next : p)));
      setSelected((prev) => (prev && prev.id === next.id ? next : prev));
      toast.success(json.data.message || "Updated");
      router.refresh();
      return true;
    } catch (err: any) {
      toast.error(err.message || "Update failed");
      return false;
    } finally {
      setBusyId(null);
    }
  };

  const convertToLead = async (item: RequirementListItem) => {
    if (item.crmLead || convertingId === item.id) return;
    setConvertingId(item.id);
    try {
      const res = await fetch(`/api/requirements/${item.id}/convert`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Failed to convert to Lead");
      }
      const crmLead = json.data?.crmLead || null;
      if (crmLead) {
        setItems((prev) =>
          prev.map((p) => (p.id === item.id ? { ...p, crmLead } : p)),
        );
        setSelected((prev) =>
          prev && prev.id === item.id ? { ...prev, crmLead } : prev,
        );
      }
      toast.success(json.data?.message || "Converted to Lead");
      router.refresh();
    } catch (err: any) {
      toast.error(err.message || "Failed to convert to Lead");
    } finally {
      setConvertingId(null);
    }
  };

  const renderConvertButton = (item: RequirementListItem, compact: boolean) => {
    if (!canConvert) return null;
    const isConverted = Boolean(item.crmLead);
    const isLoading = convertingId === item.id;
    const cls = compact
      ? "inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold transition"
      : "inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition";

    if (isConverted) {
      return (
        <button
          type="button"
          disabled
          title={`Already converted to Lead: ${item.crmLead?.title || ""}`}
          className={`${cls} border-emerald-200 bg-emerald-50 text-emerald-700 opacity-75 cursor-not-allowed`}
        >
          <CheckCircle2 className={compact ? "size-3" : "size-3.5"} />
          Converted
        </button>
      );
    }

    return (
      <button
        type="button"
        disabled={isLoading}
        onClick={() => convertToLead(item)}
        title="Convert this requirement into a CRM Lead"
        className={`${cls} border-indigo-300 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 disabled:opacity-50 cursor-pointer`}
      >
        {isLoading ? (
          <Loader2 className={`${compact ? "size-3" : "size-3.5"} animate-spin`} />
        ) : (
          <UserPlus className={compact ? "size-3" : "size-3.5"} />
        )}
        {isLoading ? "Converting..." : "Convert to Lead"}
      </button>
    );
  };

  const openDetails = (item: RequirementListItem) => {
    setSelected(item);
    setNotesDraft(item.staffNotes);
  };

  const whatsappHref = (phone: string) => {
    const digits = phone.replace(/\D/g, "");
    return `https://wa.me/${digits.length === 10 ? `91${digits}` : digits}`;
  };

  const renderStatusButtons = (item: RequirementListItem, compact: boolean) => {
    if (!canEdit) return null;
    if (busyId === item.id) {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
          <Loader2 className="size-3.5 animate-spin" /> Saving…
        </span>
      );
    }
    const btn = compact
      ? "inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold transition cursor-pointer whitespace-nowrap"
      : "inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition cursor-pointer";
    return (
      <div className="flex flex-wrap gap-1.5">
        {item.followUpStatus === "New" && (
          <button type="button" onClick={() => save(item, { followUpStatus: "Contacted" })}
            className={`${btn} border-blue-600 bg-blue-600 text-white hover:bg-blue-700`}>
            <PhoneCall className="size-3.5" /> Contacted
          </button>
        )}
        {item.followUpStatus !== "Closed" && (
          <button type="button" onClick={() => save(item, { followUpStatus: "Closed" })}
            className={`${btn} border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100`}>
            <CheckCircle2 className="size-3.5" /> Close
          </button>
        )}
        {item.followUpStatus !== "New" && (
          <button type="button" onClick={() => save(item, { followUpStatus: "New" })}
            className={`${btn} border-slate-300 bg-white text-slate-600 hover:bg-slate-50`}>
            <RotateCcw className="size-3.5" /> Reopen
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Status tabs */}
      <div className="flex flex-wrap gap-2">
        {STATUS_TABS.map((tab) => {
          const active = currentStatus === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => pushParams({ status: tab.key === "ALL" ? null : tab.key, page: "1" })}
              className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${
                active
                  ? "border-blue-600 bg-blue-600 text-white shadow-sm"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {tab.label}
              <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${active ? "bg-white/20" : "bg-slate-100 text-slate-600"}`}>
                {counts[tab.key] ?? 0}
              </span>
            </button>
          );
        })}
      </div>

      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-3.5 border border-slate-200 rounded-xl shadow-xs">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            pushParams({ search: search.trim() || null, page: "1" });
          }}
          className="flex items-center gap-2 w-full sm:max-w-md"
        >
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, phone, location, requirement…"
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-8 pr-3 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <button type="submit" className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer">
            Search
          </button>
        </form>
        <div className="text-xs text-slate-600 font-medium flex items-center gap-2">
          {isPending && <Loader2 className="size-3.5 animate-spin" />}
          Showing <span className="font-bold text-slate-900">{pagination.total}</span> requirement(s)
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
        {items.length === 0 ? (
          <div className="text-center py-16 px-4">
            <ClipboardList className="size-10 text-slate-300 mx-auto mb-3" />
            <p className="text-sm font-semibold text-slate-700">No requirements yet</p>
            <p className="text-xs text-slate-500 mt-1">
              When visitors use &quot;Post Your Requirement&quot; on your website, they appear here.
            </p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-900 hover:bg-slate-900">
                {["Visitor", "Looking for", "Location", "Budget", "Details", "Status", "Posted", "Actions"].map((h) => (
                  <TableHead key={h} className="px-4 py-3 font-semibold text-xs text-white bg-slate-900 border border-slate-700 whitespace-nowrap">
                    {h}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((item) => {
                const r = item.requirement;
                const details = detailsText(item);
                return (
                  <TableRow key={item.id} className="hover:bg-slate-50/80 transition align-top">
                    <TableCell className="px-4 py-3 whitespace-nowrap">
                      <button type="button" onClick={() => openDetails(item)} className="text-left cursor-pointer group">
                        <div className="text-xs font-semibold text-slate-900 group-hover:text-blue-600">{item.name}</div>
                      </button>
                      <a href={`tel:${item.phone}`} className="block text-xs font-mono text-slate-600 hover:text-blue-600">{item.phone}</a>
                      {item.email && <div className="text-[11px] text-slate-400">{item.email}</div>}
                    </TableCell>
                    <TableCell className="px-4 py-3 text-xs text-slate-700 whitespace-nowrap">
                      {r?.lookingTo || r?.propertyType ? (
                        <>
                          {r?.lookingTo && <div className="font-semibold text-slate-900">{r.lookingTo}</div>}
                          {r?.propertyType && <div>{r.propertyType}</div>}
                        </>
                      ) : "—"}
                    </TableCell>
                    <TableCell className="px-4 py-3 text-xs text-slate-700 min-w-[120px]">{r?.location || "—"}</TableCell>
                    <TableCell className="px-4 py-3 text-xs text-slate-700 whitespace-nowrap">{r?.budget || "—"}</TableCell>
                    <TableCell className="px-4 py-3 text-xs text-slate-600 min-w-[200px] max-w-[320px]">
                      <button type="button" onClick={() => openDetails(item)} className="text-left cursor-pointer hover:text-slate-900">
                        <span className="line-clamp-3 whitespace-pre-line">{details || "—"}</span>
                      </button>
                      {item.staffNotes && (
                        <div className="mt-1 text-[11px] text-blue-700 line-clamp-1">Note: {item.staffNotes}</div>
                      )}
                    </TableCell>
                    <TableCell className="px-4 py-3 whitespace-nowrap">
                      <span className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${STATUS_STYLES[item.followUpStatus]}`}>
                        {item.followUpStatus}
                      </span>
                    </TableCell>
                    <TableCell className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">{formatDate(item.createdAt)}</TableCell>
                    <TableCell className="px-4 py-3">
                      <div className="flex flex-col gap-1.5">
                        <div className="flex gap-1.5">
                          <a href={`tel:${item.phone}`} title="Call"
                            className="grid size-7 place-items-center rounded-md border border-slate-300 text-slate-600 hover:bg-slate-50">
                            <Phone className="size-3.5" />
                          </a>
                          <a href={whatsappHref(item.phone)} target="_blank" rel="noopener noreferrer" title="WhatsApp"
                            className="grid size-7 place-items-center rounded-md border border-emerald-300 text-emerald-600 hover:bg-emerald-50">
                            <MessageCircle className="size-3.5" />
                          </a>
                        </div>
                        {renderStatusButtons(item, true)}
                        {renderConvertButton(item, true)}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}

        {/* Pagination */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-slate-200 px-6 py-3.5 bg-slate-50/50">
          <div className="flex items-center gap-1.5 text-xs text-slate-600">
            <span>Rows per page:</span>
            <select
              value={pagination.limit}
              onChange={(e) => pushParams({ limit: e.target.value, page: "1" })}
              className="px-2 py-1 bg-white border border-slate-300 rounded-md text-xs font-semibold text-slate-700 cursor-pointer"
            >
              {[10, 20, 50, 100].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => pushParams({ page: String(Math.max(1, pagination.page - 1)) })}
              disabled={pagination.page <= 1 || isPending}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="size-3.5" /> Previous
            </button>
            <span className="text-xs font-semibold text-slate-700 px-2">
              Page {pagination.page} of {pagination.totalPages || 1}
            </span>
            <button
              type="button"
              onClick={() => pushParams({ page: String(Math.min(pagination.totalPages, pagination.page + 1)) })}
              disabled={pagination.page >= pagination.totalPages || isPending}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
            >
              Next <ChevronRight className="size-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Details */}
      <Modal
        isOpen={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected ? `Requirement from ${selected.name}` : ""}
        description={selected ? `Posted ${formatDate(selected.createdAt)}` : undefined}
        maxWidth="2xl"
      >
        {selected && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {[
                ["Phone", selected.phone],
                ["Email", selected.email || "—"],
                ["Status", selected.followUpStatus],
                ["Looking to", selected.requirement?.lookingTo || "—"],
                ["Property type", selected.requirement?.propertyType || "—"],
                ["Budget", selected.requirement?.budget || "—"],
              ].map(([label, value]) => (
                <div key={label} className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">{label}</div>
                  <div className="text-xs font-semibold text-slate-900 break-words">{value}</div>
                </div>
              ))}
              <div className="col-span-2 sm:col-span-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Location</div>
                <div className="text-xs font-semibold text-slate-900">{selected.requirement?.location || "—"}</div>
              </div>
            </div>

            <div>
              <div className="text-xs font-bold text-slate-700 mb-1">Requirement</div>
              <p className="rounded-lg border border-slate-200 p-3 text-sm text-slate-700 whitespace-pre-line">
                {detailsText(selected) || "—"}
              </p>
            </div>

            {selected.crmLead && (
              <div className="text-xs text-slate-600">
                CRM lead: <Link href="/leads" className="font-semibold text-blue-600 hover:underline">{selected.crmLead.title}</Link>
                <span className="ml-1 text-slate-400">({selected.crmLead.status})</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Staff notes</label>
              <textarea
                rows={3}
                value={notesDraft}
                onChange={(e) => setNotesDraft(e.target.value)}
                disabled={!canEdit}
                maxLength={2000}
                placeholder="e.g. Called on 22 Dec, shared 3 options in Dharampeth…"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-slate-50"
              />
              {canEdit && (
                <button
                  type="button"
                  disabled={busyId === selected.id || notesDraft.trim() === selected.staffNotes}
                  onClick={() => save(selected, { staffNotes: notesDraft })}
                  className="mt-2 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                >
                  Save notes
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 pt-4">
              <a href={`tel:${selected.phone}`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                <Phone className="size-3.5" /> Call
              </a>
              <a href={whatsappHref(selected.phone)} target="_blank" rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50">
                <MessageCircle className="size-3.5" /> WhatsApp
              </a>
              {renderStatusButtons(selected, false)}
              {renderConvertButton(selected, false)}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
