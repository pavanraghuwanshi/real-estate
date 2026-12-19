"use client";

import React, { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import Swal from "sweetalert2";
import { toast } from "sonner";
import {
  Ban,
  BadgeCheck,
  Building2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Globe,
  Loader2,
  Mail,
  MapPin,
  Phone,
  PlusCircle,
  RotateCcw,
  Search,
  Tag,
  Trash2,
  ExternalLink,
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
import { formatGuestPropertyType } from "@/lib/guestProperty";
import type { GuestPropertyListItem } from "@/services/guestPropertyService";

type StatusKey = "ALL" | "Pending" | "Registered" | "Sold" | "Inactive";

interface Props {
  initialItems: GuestPropertyListItem[];
  counts: Record<string, number>;
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

const STATUS_TABS: Array<{ key: StatusKey; label: string }> = [
  { key: "ALL", label: "All" },
  { key: "Pending", label: "New / Pending" },
  { key: "Registered", label: "Registered" },
  { key: "Sold", label: "Sold" },
  { key: "Inactive", label: "Inactive" },
];

const STATUS_STYLES: Record<string, string> = {
  Pending: "bg-amber-100 text-amber-800 border-amber-200",
  Registered: "bg-blue-100 text-blue-800 border-blue-200",
  Sold: "bg-emerald-100 text-emerald-800 border-emerald-200",
  Inactive: "bg-slate-100 text-slate-600 border-slate-200",
};

const formatINR = (value?: number) =>
  value || value === 0
    ? `₹${Number(value).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`
    : "—";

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

function priceLabel(item: GuestPropertyListItem) {
  return item.transactionType === "Sale"
    ? formatINR(item.price)
    : `${formatINR(item.monthlyRent)} / month`;
}

export default function GuestPropertiesClient({ initialItems, counts, pagination }: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const { role } = useAuth();

  const canCreate = hasPermission(role, "properties", "create");
  const canEdit = hasPermission(role, "properties", "edit");
  const canPublish = hasPermission(role, "properties", "publish");
  const canDelete = hasPermission(role, "properties", "delete");

  const [items, setItems] = useState(initialItems);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [selected, setSelected] = useState<GuestPropertyListItem | null>(null);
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
    startTransition(() => router.push(`/guest-properties?${params.toString()}`));
  };

  const replaceItem = (item: GuestPropertyListItem | null) => {
    if (!item) return;
    setItems((prev) => prev.map((p) => (p._id === item._id ? item : p)));
    setSelected((prev) => (prev && prev._id === item._id ? item : prev));
  };

  const callAction = async (
    item: GuestPropertyListItem,
    body: Record<string, unknown>,
  ): Promise<boolean> => {
    setBusyId(item._id);
    try {
      const res = await fetch(`/api/guest-properties/${item._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || "Action failed");
      replaceItem(json.data?.item);
      toast.success(json.data?.message || "Updated");
      router.refresh();
      return true;
    } catch (err: any) {
      toast.error(err.message || "Action failed");
      return false;
    } finally {
      setBusyId(null);
    }
  };

  const handleRegister = async (item: GuestPropertyListItem, publish: boolean) => {
    const confirm = await Swal.fire({
      icon: "question",
      title: publish ? "Publish to website?" : "Add to Properties Inventory?",
      html: publish
        ? `<p style="font-size:13px">"${escapeHtml(item.title)}" will be added to your Properties Inventory and shown live on your website.</p>`
        : `<p style="font-size:13px">"${escapeHtml(item.title)}" will be added to your Properties Inventory (not shown on the website). You can edit it and publish it any time.</p>`,
      showCancelButton: true,
      confirmButtonText: publish ? "Register & Publish" : "Add to Inventory",
      confirmButtonColor: "#2563eb",
    });
    if (!confirm.isConfirmed) return;
    await callAction(item, { action: "register", publish });
  };

  const handleStatus = async (item: GuestPropertyListItem, status: StatusKey) => {
    const labels: Record<string, string> = {
      Sold: "Mark this property as Sold? It will be removed from the website.",
      Inactive: "Mark this property as Inactive? It will be hidden from the website.",
      Registered: "Reactivate this property? It goes back to Registered (you can publish it again).",
      Pending: "Move this property back to Pending review?",
    };
    const confirm = await Swal.fire({
      icon: "warning",
      title: status === "Registered" || status === "Pending" ? "Reactivate" : `Mark ${status}`,
      text: labels[status],
      showCancelButton: true,
      confirmButtonText: "Yes, continue",
      confirmButtonColor: status === "Sold" ? "#059669" : status === "Inactive" ? "#475569" : "#2563eb",
    });
    if (!confirm.isConfirmed) return;
    await callAction(item, { action: "status", status });
  };

  const handleDelete = async (item: GuestPropertyListItem) => {
    const confirm = await Swal.fire({
      icon: "warning",
      title: "Delete submission?",
      text: item.linkedProperty
        ? "The guest submission will be deleted. The registered property stays in your Properties Inventory."
        : "This guest submission will be permanently deleted.",
      showCancelButton: true,
      confirmButtonText: "Delete",
      confirmButtonColor: "#dc2626",
    });
    if (!confirm.isConfirmed) return;
    setBusyId(item._id);
    try {
      const res = await fetch(`/api/guest-properties/${item._id}`, { method: "DELETE" });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || "Delete failed");
      setItems((prev) => prev.filter((p) => p._id !== item._id));
      setSelected(null);
      toast.success("Submission deleted");
      router.refresh();
    } catch (err: any) {
      toast.error(err.message || "Delete failed");
    } finally {
      setBusyId(null);
    }
  };

  const openDetails = (item: GuestPropertyListItem) => {
    setSelected(item);
    setNotesDraft(item.adminNotes || "");
  };

  /* ---------------------------- action buttons ---------------------------- */
  const renderActions = (item: GuestPropertyListItem, compact: boolean) => {
    const busy = busyId === item._id;
    const linked = item.linkedProperty && !item.linkedProperty.isDeleted ? item.linkedProperty : null;
    const btn = compact
      ? "inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold transition disabled:opacity-50 cursor-pointer whitespace-nowrap"
      : "inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition disabled:opacity-50 cursor-pointer";

    if (busy) {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
          <Loader2 className="size-3.5 animate-spin" /> Working…
        </span>
      );
    }

    return (
      <div className={`flex flex-wrap gap-1.5 ${compact ? "" : "gap-2"}`}>
        {item.status === "Pending" && canCreate && canPublish && (
          <button type="button" onClick={() => handleRegister(item, true)}
            className={`${btn} border-blue-600 bg-blue-600 text-white hover:bg-blue-700`}>
            <Globe className="size-3.5" /> Publish to Website
          </button>
        )}
        {item.status === "Pending" && canCreate && (
          <button type="button" onClick={() => handleRegister(item, false)}
            className={`${btn} border-slate-300 bg-white text-slate-700 hover:bg-slate-50`}>
            <PlusCircle className="size-3.5" /> Add to Inventory
          </button>
        )}

        {item.status === "Registered" && linked && canPublish && (
          linked.publishOnWebsite ? (
            <button type="button" onClick={() => callAction(item, { action: "publish", publish: false })}
              className={`${btn} border-slate-300 bg-white text-slate-700 hover:bg-slate-50`}>
              <EyeOff className="size-3.5" /> Unpublish
            </button>
          ) : (
            <button type="button" onClick={() => callAction(item, { action: "publish", publish: true })}
              className={`${btn} border-blue-600 bg-blue-600 text-white hover:bg-blue-700`}>
              <Globe className="size-3.5" /> Publish
            </button>
          )
        )}

        {(item.status === "Registered" || item.status === "Pending") && canEdit && (
          <>
            {item.status === "Registered" && (
              <button type="button" onClick={() => handleStatus(item, "Sold")}
                className={`${btn} border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100`}>
                <BadgeCheck className="size-3.5" /> Mark Sold
              </button>
            )}
            <button type="button" onClick={() => handleStatus(item, "Inactive")}
              className={`${btn} border-slate-300 bg-white text-slate-600 hover:bg-slate-50`}>
              <Ban className="size-3.5" /> Inactive
            </button>
          </>
        )}

        {(item.status === "Sold" || item.status === "Inactive") && canEdit && (
          <button type="button" onClick={() => handleStatus(item, linked ? "Registered" : "Pending")}
            className={`${btn} border-blue-300 bg-blue-50 text-blue-700 hover:bg-blue-100`}>
            <RotateCcw className="size-3.5" /> Reactivate
          </button>
        )}

        {linked && (
          <Link href={`/properties?search=${encodeURIComponent(linked.propertyId)}`}
            className={`${btn} border-slate-300 bg-white text-slate-700 hover:bg-slate-50`}>
            <ExternalLink className="size-3.5" /> {compact ? "Inventory" : "Open in Inventory"}
          </Link>
        )}

        {!compact && canDelete && (
          <button type="button" onClick={() => handleDelete(item)}
            className={`${btn} border-red-200 bg-white text-red-600 hover:bg-red-50`}>
            <Trash2 className="size-3.5" /> Delete
          </button>
        )}
      </div>
    );
  };

  const websiteBadge = (item: GuestPropertyListItem) => {
    const linked = item.linkedProperty && !item.linkedProperty.isDeleted ? item.linkedProperty : null;
    if (!linked) return null;
    return linked.publishOnWebsite ? (
      <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-green-100 text-green-700 border border-green-200">
        <span className="size-1.5 rounded-full bg-green-500" /> Live on website
      </span>
    ) : (
      <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-500 border border-slate-200">
        Not on website
      </span>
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
              placeholder="Search title, owner, phone, city, reference…"
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-8 pr-3 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <button type="submit" className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer">
            Search
          </button>
        </form>
        <div className="text-xs text-slate-600 font-medium flex items-center gap-2">
          {isPending && <Loader2 className="size-3.5 animate-spin" />}
          Showing <span className="font-bold text-slate-900">{pagination.total}</span> submission(s)
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
        {items.length === 0 ? (
          <div className="text-center py-16 px-4">
            <Building2 className="size-10 text-slate-300 mx-auto mb-3" />
            <p className="text-sm font-semibold text-slate-700">No guest properties yet</p>
            <p className="text-xs text-slate-500 mt-1">
              When owners use &quot;Register your property for free&quot; on your website, their
              submissions appear here.
            </p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-900 hover:bg-slate-900">
                {["Property", "Owner / Contact", "Type", "Price", "Location", "Status", "Submitted", "Actions"].map((h) => (
                  <TableHead key={h} className="px-4 py-3 font-semibold text-xs text-white bg-slate-900 border border-slate-700 whitespace-nowrap">
                    {h}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((item) => (
                <TableRow key={item._id} className="hover:bg-slate-50/80 transition align-top">
                  <TableCell className="px-4 py-3 min-w-[240px]">
                    <button type="button" onClick={() => openDetails(item)} className="flex items-start gap-3 text-left cursor-pointer group">
                      <div className="size-14 shrink-0 overflow-hidden rounded-lg bg-slate-100 border border-slate-200">
                        {item.images[0] ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={item.images[0]} alt="" className="size-full object-cover" />
                        ) : (
                          <Building2 className="size-6 m-4 text-slate-300" />
                        )}
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-slate-900 group-hover:text-blue-600 line-clamp-2">{item.title}</div>
                        <div className="text-[11px] font-mono text-slate-500">{item.referenceId}</div>
                        {item.linkedProperty && !item.linkedProperty.isDeleted && (
                          <div className="text-[11px] font-mono text-blue-600">{item.linkedProperty.propertyId}</div>
                        )}
                      </div>
                    </button>
                  </TableCell>
                  <TableCell className="px-4 py-3 whitespace-nowrap">
                    <div className="text-xs font-semibold text-slate-900">{item.ownerName}</div>
                    <a href={`tel:${item.ownerPhone}`} className="text-xs font-mono text-slate-600 hover:text-blue-600">{item.ownerPhone}</a>
                    {item.ownerEmail && <div className="text-[11px] text-slate-400">{item.ownerEmail}</div>}
                    <div className="text-[10px] uppercase tracking-wide text-slate-400 mt-0.5">{item.ownerType}</div>
                  </TableCell>
                  <TableCell className="px-4 py-3 whitespace-nowrap">
                    <div className="text-xs font-medium text-slate-800">{formatGuestPropertyType(item.propertyType)}</div>
                    <div className="text-[11px] text-slate-500">{item.propertyCategory} · {item.transactionType}</div>
                    {item.bedrooms ? <div className="text-[11px] text-slate-500">{item.bedrooms} BHK</div> : null}
                  </TableCell>
                  <TableCell className="px-4 py-3 whitespace-nowrap">
                    <div className="text-xs font-semibold text-slate-900">{priceLabel(item)}</div>
                    {item.isNegotiable && <div className="text-[10px] text-emerald-600 font-semibold">Negotiable</div>}
                    {item.area ? <div className="text-[11px] text-slate-500">{item.area} {item.areaUnit}</div> : null}
                  </TableCell>
                  <TableCell className="px-4 py-3 min-w-[160px]">
                    <div className="text-xs font-medium text-slate-800">{item.city}</div>
                    <div className="text-[11px] text-slate-500 line-clamp-2">{item.address}</div>
                  </TableCell>
                  <TableCell className="px-4 py-3 whitespace-nowrap">
                    <span className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${STATUS_STYLES[item.status]}`}>
                      {item.status}
                    </span>
                    <div>{websiteBadge(item)}</div>
                  </TableCell>
                  <TableCell className="px-4 py-3 whitespace-nowrap text-xs text-slate-500" suppressHydrationWarning>
                    {formatDate(item.createdAt)}
                  </TableCell>
                  <TableCell className="px-4 py-3 min-w-[220px]">
                    <div className="flex flex-col gap-1.5">
                      {renderActions(item, true)}
                      <button type="button" onClick={() => openDetails(item)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:text-blue-800 cursor-pointer self-start">
                        <Eye className="size-3.5" /> View details
                      </button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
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

      {/* Details modal */}
      <Modal
        isOpen={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.title || ""}
        description={selected ? `${selected.referenceId} · submitted ${formatDate(selected.createdAt)}` : undefined}
        maxWidth="4xl"
      >
        {selected && (
          <div className="space-y-5 max-h-[72vh] overflow-y-auto pr-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold border ${STATUS_STYLES[selected.status]}`}>
                {selected.status}
              </span>
              {websiteBadge(selected)}
              {selected.linkedProperty && !selected.linkedProperty.isDeleted && (
                <span className="text-xs font-mono text-blue-600">Inventory ID: {selected.linkedProperty.propertyId}</span>
              )}
            </div>

            {selected.images.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {selected.images.map((src) => (
                  <a key={src} href={src} target="_blank" rel="noreferrer" className="block aspect-[4/3] overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={src} alt="" className="size-full object-cover hover:scale-105 transition-transform" />
                  </a>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-xl border border-slate-200 p-4 space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500">Owner / Contact</h4>
                <p className="text-sm font-semibold text-slate-900">{selected.ownerName} <span className="text-xs font-normal text-slate-500">({selected.ownerType})</span></p>
                <p className="flex items-center gap-1.5 text-xs text-slate-700"><Phone className="size-3.5" /> <a href={`tel:${selected.ownerPhone}`} className="hover:text-blue-600">{selected.ownerPhone}</a></p>
                {selected.ownerWhatsApp && <p className="text-xs text-slate-700">WhatsApp: {selected.ownerWhatsApp}</p>}
                {selected.ownerEmail && <p className="flex items-center gap-1.5 text-xs text-slate-700"><Mail className="size-3.5" /> {selected.ownerEmail}</p>}
              </div>
              <div className="rounded-xl border border-slate-200 p-4 space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500">Location</h4>
                <p className="flex items-start gap-1.5 text-xs text-slate-700"><MapPin className="size-3.5 mt-0.5 shrink-0" />
                  <span>{[selected.address, selected.landmark, selected.city, selected.state, selected.pincode].filter(Boolean).join(", ")}</span>
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 p-4">
              <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500 mb-3 flex items-center gap-1.5"><Tag className="size-3.5" /> Property Details</h4>
              <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-3 text-xs">
                {[
                  ["Category", selected.propertyCategory],
                  ["Type", formatGuestPropertyType(selected.propertyType)],
                  ["For", selected.transactionType],
                  [selected.transactionType === "Sale" ? "Expected Price" : "Monthly Rent", priceLabel(selected)],
                  ["Security Deposit", selected.securityDeposit ? formatINR(selected.securityDeposit) : ""],
                  ["Negotiable", selected.isNegotiable ? "Yes" : "No"],
                  ["Area", selected.area ? `${selected.area} ${selected.areaUnit}` : ""],
                  ["Bedrooms", selected.bedrooms ? String(selected.bedrooms) : ""],
                  ["Bathrooms", selected.bathrooms ? String(selected.bathrooms) : ""],
                  ["Furnishing", selected.furnishing],
                  ["Floor", selected.floorNumber !== undefined ? `${selected.floorNumber}${selected.totalFloors ? ` of ${selected.totalFloors}` : ""}` : ""],
                  ["Facing", selected.facing],
                  ["Parking", selected.parking],
                  ["Age of Property", selected.ageOfProperty],
                  ["Possession", selected.possessionStatus],
                ]
                  .filter(([, v]) => v)
                  .map(([k, v]) => (
                    <div key={k}>
                      <dt className="text-slate-500">{k}</dt>
                      <dd className="font-semibold text-slate-900">{v}</dd>
                    </div>
                  ))}
              </dl>
              {selected.amenities.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {selected.amenities.map((a) => (
                    <span key={a} className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700">{a}</span>
                  ))}
                </div>
              )}
              {selected.description && (
                <p className="mt-4 whitespace-pre-line text-xs leading-relaxed text-slate-700">{selected.description}</p>
              )}
            </div>

            {canEdit && (
              <div className="rounded-xl border border-slate-200 p-4 space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500">Internal Notes</h4>
                <textarea
                  rows={3}
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  placeholder="Verification notes, follow-up details… (not visible to the owner)"
                  className="w-full rounded-lg border border-slate-200 p-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <button
                  type="button"
                  disabled={busyId === selected._id || notesDraft === (selected.adminNotes || "")}
                  onClick={() => callAction(selected, { action: "notes", adminNotes: notesDraft })}
                  className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                >
                  Save notes
                </button>
              </div>
            )}

            <div className="border-t border-slate-100 pt-4">{renderActions(selected, false)}</div>
          </div>
        )}
      </Modal>
    </div>
  );
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);
}
