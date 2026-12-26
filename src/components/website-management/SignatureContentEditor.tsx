"use client";

/**
 * Website Management → Signature Showcase: everything the "Signature
 * Showcase (3D Ready)" template can show beyond the shared settings
 * (see lib/siteContent): header top bar & menu, home extras, About and
 * Contact extras, footer, and custom pages built from blocks.
 *
 * The editor keeps half-filled rows while typing; empty rows are dropped
 * when the settings are saved (normalizeSiteContent on the server).
 */

import React, { useEffect, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import Swal from "sweetalert2";
import {
  SITE_BLOCK_LABELS,
  SITE_BLOCK_TYPES,
  SITE_LIMITS,
  emptySiteBlock,
  emptySiteItem,
  emptySitePage,
  emptyAboutVertical,
  safeHref,
  sitePagePath,
  sitePresetLinks,
  slugify,
  menuHasLink,
  MENU_HEADING_PATHS,
  type SiteBlockType,
} from "@/lib/siteContent";
import { getSiteText, standardSiteMenu } from "@/lib/siteText";

export type SignatureEditorSection = "header" | "home" | "about" | "contact" | "footer" | "pages";

const inputCls =
  "w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:ring-2 focus:ring-blue-500";
const labelCls = "block text-[11px] font-semibold text-slate-700 mb-1";
const cardCls = "rounded-xl border border-slate-200 bg-white p-4 space-y-3";
const smallBtn =
  "grid size-7 place-items-center rounded-md border border-slate-200 text-slate-500 hover:bg-slate-50 disabled:opacity-30 cursor-pointer";

/** In-app confirmation popup (instead of the browser's confirm box). */
export async function confirmPopup({
  title,
  text,
  confirmText = "Yes, continue",
  danger = false,
}: {
  title: string;
  text: string;
  confirmText?: string;
  danger?: boolean;
}): Promise<boolean> {
  const res = await Swal.fire({
    icon: danger ? "warning" : "question",
    title,
    text,
    showCancelButton: true,
    confirmButtonText: confirmText,
    cancelButtonText: "Cancel",
    confirmButtonColor: danger ? "#dc2626" : "#2563eb",
    cancelButtonColor: "#64748b",
    reverseButtons: true,
    focusCancel: true,
  });
  return res.isConfirmed;
}

/* ------------------------------------------------------------------ */
/* Small building blocks                                               */
/* ------------------------------------------------------------------ */

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className={labelCls}>{label}</label>
      {children}
      {hint && <p className="mt-1 text-[10px] text-slate-400">{hint}</p>}
    </div>
  );
}

function Text({
  value,
  onChange,
  placeholder,
  rows,
}: {
  value: any;
  onChange: (v: string) => void;
  placeholder?: string;
  rows?: number;
}) {
  return rows ? (
    <textarea
      rows={rows}
      value={typeof value === "string" ? value : ""}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className={`${inputCls} resize-y`}
    />
  ) : (
    <input
      type="text"
      value={typeof value === "string" ? value : ""}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className={inputCls}
    />
  );
}

/** One entry per line (empty lines are kept while typing, dropped on save). */
function Lines({
  value,
  onChange,
  placeholder,
  rows = 4,
}: {
  value: any;
  onChange: (v: string[]) => void;
  placeholder?: string;
  rows?: number;
}) {
  const list: string[] = Array.isArray(value) ? value : [];
  return (
    <textarea
      rows={rows}
      value={list.join("\n")}
      onChange={(e) => onChange(e.target.value.split("\n"))}
      placeholder={placeholder}
      className={`${inputCls} resize-y`}
    />
  );
}

function SectionCard({ title, help, children, action }: { title: string; help?: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h4 className="text-sm font-bold text-slate-800">{title}</h4>
          {help && <p className="mt-0.5 text-[11px] text-slate-500">{help}</p>}
        </div>
        {action}
      </div>
      {children}
    </div>
  );
}

function RowTools({
  idx,
  count,
  onMove,
  onRemove,
}: {
  idx: number;
  count: number;
  onMove: (from: number, to: number) => void;
  onRemove: (idx: number) => void;
}) {
  return (
    <div className="flex shrink-0 items-center gap-1">
      <button type="button" className={smallBtn} disabled={idx === 0} onClick={() => onMove(idx, idx - 1)} title="Move up">
        <ArrowUp className="size-3.5" />
      </button>
      <button type="button" className={smallBtn} disabled={idx === count - 1} onClick={() => onMove(idx, idx + 1)} title="Move down">
        <ArrowDown className="size-3.5" />
      </button>
      <button
        type="button"
        className="grid size-7 place-items-center rounded-md border border-rose-200 text-rose-500 hover:bg-rose-50 cursor-pointer"
        onClick={() => onRemove(idx)}
        title="Remove"
      >
        <Trash2 className="size-3.5" />
      </button>
    </div>
  );
}

function AddButton({ onClick, label, disabled }: { onClick: () => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-blue-300 bg-blue-50/50 px-3 py-2 text-xs font-bold text-blue-700 hover:bg-blue-50 disabled:opacity-40 cursor-pointer"
    >
      <Plus className="size-3.5" /> {label}
    </button>
  );
}

function move<T>(list: T[], from: number, to: number): T[] {
  const next = [...list];
  const [it] = next.splice(from, 1);
  next.splice(to, 0, it);
  return next;
}

/** Generic list with add / move / remove. */
function ListEditor<T>({
  items,
  onChange,
  max,
  newItem,
  addLabel,
  empty,
  render,
}: {
  items: T[];
  onChange: (next: T[]) => void;
  max: number;
  newItem: () => T;
  addLabel: string;
  empty?: string;
  render: (item: T, update: (patch: Partial<T>) => void, idx: number) => React.ReactNode;
}) {
  return (
    <div className="space-y-2.5">
      {items.length === 0 && empty && <p className="text-[11px] text-slate-400">{empty}</p>}
      {items.map((item, idx) => (
        <div key={idx} className="flex items-start gap-2 rounded-xl border border-slate-200 bg-white p-3">
          <span className="mt-1.5 w-5 shrink-0 text-center text-[11px] font-bold text-slate-400">{idx + 1}</span>
          <div className="min-w-0 flex-1 space-y-2">
            {render(item, (patch) => {
              const next = [...items];
              next[idx] = { ...(next[idx] as any), ...patch };
              onChange(next);
            }, idx)}
          </div>
          <RowTools
            idx={idx}
            count={items.length}
            onMove={(a, b) => onChange(move(items, a, b))}
            onRemove={(i) => onChange(items.filter((_, j) => j !== i))}
          />
        </div>
      ))}
      <AddButton
        onClick={() => onChange([...items, newItem()])}
        label={items.length >= max ? `Maximum ${max}` : addLabel}
        disabled={items.length >= max}
      />
    </div>
  );
}

/** Link = label + where it goes (website page, custom page, phone, email or any URL). */
/** Warning under a link box whose text is not a link the website can use (it would not be saved). */
function LinkWarning({ href }: { href?: string }) {
  if (!href?.trim() || safeHref(href)) return null;
  return (
    <p className="mt-0.5 text-[10px] font-semibold text-red-600">
      Not a valid link, so it won&apos;t be saved. Pick a page from the list or use https://…, tel:…
      or mailto:…
    </p>
  );
}

function LinkInputs({
  value,
  onChange,
  listId,
  labelPlaceholder = "Button / link text",
}: {
  value: any;
  onChange: (patch: { label?: string; href?: string }) => void;
  listId: string;
  labelPlaceholder?: string;
}) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
      <Text value={value?.label} onChange={(label) => onChange({ label })} placeholder={labelPlaceholder} />
      <div>
        <input
          type="text"
          list={listId}
          value={value?.href || ""}
          onChange={(e) => onChange({ href: e.target.value })}
          placeholder="Link: pick a page or type tel:/https://…"
          className={inputCls}
        />
        <LinkWarning href={value?.href} />
      </div>
    </div>
  );
}

/**
 * Page picker for menu links: a list of the website's pages (and custom
 * pages), plus "Other link…" for a phone, email or web address.
 */
function PagePicker({
  value,
  onChange,
  presets,
  noneLabel = "Choose a page…",
}: {
  value: any;
  onChange: (href: string) => void;
  presets: Array<{ label: string; href: string }>;
  noneLabel?: string;
}) {
  const href = typeof value === "string" ? value : "";
  const known = presets.some((p) => p.href === href);
  const [custom, setCustom] = useState(Boolean(href) && !known);
  const showText = custom || (Boolean(href) && !known);
  return (
    <div className="space-y-1.5">
      <select
        value={showText ? "__custom" : href}
        onChange={(e) => {
          const next = e.target.value;
          if (next === "__custom") {
            setCustom(true);
            if (known) onChange("");
          } else {
            setCustom(false);
            onChange(next);
          }
        }}
        className={`${inputCls} cursor-pointer`}
      >
        <option value="">{noneLabel}</option>
        {presets.map((p) => (
          <option key={p.href} value={p.href}>{p.label}</option>
        ))}
        <option value="__custom">Other link (phone, email, web address)…</option>
      </select>
      {showText && (
        <input
          type="text"
          value={href}
          onChange={(e) => onChange(e.target.value)}
          placeholder="tel:+91…, mailto:…, https://… or /portal-…"
          className={inputCls}
        />
      )}
      <LinkWarning href={href} />
    </div>
  );
}

/**
 * Heading of the page a menu link opens (Properties / Projects pages only):
 * so "Commercial lease" opens with "Commercial spaces for lease", not the
 * standard "Homes for sale". Empty = the page's normal heading.
 */
function MenuPageHeadingInputs({ link, onChange }: { link: any; onChange: (patch: any) => void }) {
  const path = (typeof link?.href === "string" ? link.href : "").split(/[?#]/)[0].replace(/\/+$/, "");
  if (!(MENU_HEADING_PATHS as readonly string[]).includes(path)) return null;
  const filled = Boolean(link?.pageTitle || link?.pageText);
  return (
    <details open={filled} className="group rounded-lg border border-dashed border-slate-200 bg-white/70 px-2.5 py-1.5">
      <summary className="cursor-pointer select-none text-[10px] font-semibold text-blue-600">
        Page heading when opened from this link {filled ? "(set)" : "(optional)"}
      </summary>
      <div className="mt-2 space-y-1.5 pb-1">
        <Text
          value={link?.pageTitle}
          onChange={(pageTitle) => onChange({ pageTitle })}
          placeholder="Big heading, e.g. Commercial spaces for lease (empty = normal heading)"
        />
        <Text
          rows={2}
          value={link?.pageText}
          onChange={(pageText) => onChange({ pageText })}
          placeholder="Line under it (empty = normal text, - = no line)"
        />
      </div>
    </details>
  );
}

type MasterChoice = { value: string; label: string };
type CatalogFilterOptions = {
  propertyTypes: MasterChoice[];
  propertyCategories: string[];
  projectTypes: MasterChoice[];
};

const DEFAULT_PROPERTY_CATEGORIES = [
  "Residential",
  "Commercial",
  "Land",
  "Special Investment",
];

const DEFAULT_PROPERTY_TYPES: MasterChoice[] = [
  { value: "apartment", label: "Apartment" },
  { value: "villa", label: "Villa" },
  { value: "independent_house", label: "Independent House" },
  { value: "penthouse", label: "Penthouse" },
  { value: "studio_apartment", label: "Studio Apartment" },
  { value: "office_space", label: "Office Space" },
  { value: "retail_shop", label: "Retail Shop" },
  { value: "warehouse", label: "Warehouse" },
  { value: "plot", label: "Plot" },
  { value: "commercial_land", label: "Commercial Land" },
  { value: "agricultural_land", label: "Agricultural Land" },
];

const DEFAULT_PROJECT_TYPES: MasterChoice[] = [
  { value: "Residential", label: "Residential" },
  { value: "Commercial", label: "Commercial" },
  { value: "Mixed-Use", label: "Mixed-Use" },
  { value: "Township", label: "Township" },
  { value: "Plotted", label: "Plotted" },
];

function splitCsv(val: string | null): string[] {
  if (!val) return [];
  return val
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

function parseCatalogFilterFromHref(href: string) {
  const raw = (href || "").trim();
  const [pathPart, query = ""] = raw.split("#")[0].split("?");
  const params = new URLSearchParams(query);
  if (params.get("catalog") === "1" && pathPart === "/portal-listings") {
    return {
      isFiltered: true,
      target: "properties" as const,
      propertyTypes: splitCsv(params.get("propertyType")),
      propertyCategories: splitCsv(params.get("category")),
      projectTypes: [] as string[],
    };
  }
  if (params.get("catalog") === "1" && pathPart === "/portal-projects") {
    return {
      isFiltered: true,
      target: "projects" as const,
      propertyTypes: [] as string[],
      propertyCategories: [] as string[],
      projectTypes: splitCsv(params.get("projectType")),
    };
  }
  return {
    isFiltered: false,
    target: "properties" as const,
    propertyTypes: [] as string[],
    propertyCategories: [] as string[],
    projectTypes: [] as string[],
  };
}

function buildCatalogFilterHref(
  target: "properties" | "projects",
  propertyTypes: string[],
  propertyCategories: string[],
  projectTypes: string[],
) {
  const q = new URLSearchParams();
  q.set("catalog", "1");
  if (target === "properties") {
    if (propertyTypes.length > 0) q.set("propertyType", propertyTypes.join(","));
    if (propertyCategories.length > 0) q.set("category", propertyCategories.join(","));
    return `/portal-listings?${q.toString()}`;
  }
  if (projectTypes.length > 0) q.set("projectType", projectTypes.join(","));
  return `/portal-projects?${q.toString()}`;
}

function MenuLinkTargetControl({
  nameLabel,
  nameValue,
  namePlaceholder,
  onChangeName,
  nameBadge,
  href,
  labelText,
  onChangeHref,
  presets,
  noneLabel,
  catalogOptions,
}: {
  nameLabel: React.ReactNode;
  nameValue: string;
  namePlaceholder: string;
  onChangeName: (v: string) => void;
  nameBadge?: React.ReactNode;
  href: string;
  labelText: string;
  onChangeHref: (href: string) => void;
  presets: Array<{ label: string; href: string }>;
  noneLabel?: string;
  catalogOptions: CatalogFilterOptions;
}) {
  const parsed = parseCatalogFilterFromHref(href);
  const [filterEnabled, setFilterEnabled] = useState(parsed.isFiltered);
  const [target, setTarget] = useState<"properties" | "projects">(parsed.target);
  const [selectedPropTypes, setSelectedPropTypes] = useState<string[]>(parsed.propertyTypes);
  const [selectedPropCategories, setSelectedPropCategories] = useState<string[]>(parsed.propertyCategories);
  const [selectedProjTypes, setSelectedProjTypes] = useState<string[]>(parsed.projectTypes);

  useEffect(() => {
    const next = parseCatalogFilterFromHref(href);
    if (next.isFiltered) {
      setFilterEnabled(true);
      setTarget(next.target);
      setSelectedPropTypes(next.propertyTypes);
      setSelectedPropCategories(next.propertyCategories);
      setSelectedProjTypes(next.projectTypes);
    }
  }, [href]);

  const toggleInList = (list: string[], val: string) =>
    list.includes(val) ? list.filter((x) => x !== val) : [...list, val];

  const applyFilter = (
    nextTarget: "properties" | "projects",
    pTypes: string[],
    pCats: string[],
    projTypes: string[],
  ) => {
    onChangeHref(buildCatalogFilterHref(nextTarget, pTypes, pCats, projTypes));
  };

  return (
    <div className="space-y-2.5">
      <div className="grid grid-cols-1 md:grid-cols-[1fr_1.4fr] gap-2.5 items-end">
        <div className="min-w-0">
          <label className="mb-1 block text-[10px] font-semibold text-slate-500">
            {nameLabel} {nameBadge}
          </label>
          <Text value={nameValue} onChange={onChangeName} placeholder={namePlaceholder} />
        </div>

        <div className="min-w-0">
          <div className="mb-1 flex items-center justify-between gap-2">
            <label className="text-[10px] font-semibold text-slate-500 truncate">
              {labelText}
            </label>
            <label className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-[10px] font-semibold text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={filterEnabled}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setFilterEnabled(checked);
                  if (checked) {
                    applyFilter(target, selectedPropTypes, selectedPropCategories, selectedProjTypes);
                  } else {
                    setSelectedPropTypes([]);
                    setSelectedPropCategories([]);
                    setSelectedProjTypes([]);
                    onChangeHref("");
                  }
                }}
                className="size-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
              />
              <span>Show Properties / Projects</span>
            </label>
          </div>

          {!filterEnabled ? (
            <PagePicker
              value={href}
              onChange={onChangeHref}
              presets={presets}
              noneLabel={noneLabel}
            />
          ) : (
            <div className="flex h-[34px] items-center rounded-lg border border-blue-200 bg-blue-50/60 px-2.5 text-[11px] font-medium text-blue-800 truncate">
              Filtered {target === "properties" ? "Properties" : "Projects"} page active
            </div>
          )}
        </div>
      </div>

      {filterEnabled && (
        <div className="rounded-lg border border-blue-200 bg-blue-50/40 p-3 space-y-2.5">
          {/* 2-option selector: Properties or Projects */}
          <div className="flex items-center gap-2">
            {(
              [
                { id: "properties", label: "Properties" },
                { id: "projects", label: "Projects" },
              ] as const
            ).map((opt) => {
              const active = target === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setTarget(opt.id);
                    applyFilter(opt.id, selectedPropTypes, selectedPropCategories, selectedProjTypes);
                  }}
                  className={`px-3 py-1 rounded-md text-[11px] font-semibold border transition cursor-pointer ${
                    active
                      ? "bg-blue-600 text-white border-blue-600"
                      : "bg-white text-slate-700 border-slate-200 hover:border-blue-300"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {target === "properties" ? (
            <div className="space-y-2">
              <div>
                <div className="text-[10px] font-semibold text-slate-700 mb-1">
                  Property Type (from Master Settings) *{" "}
                  <span className="font-normal text-slate-500">(multi-select)</span>
                </div>
                <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto rounded-md border border-slate-200 bg-white p-2">
                  {catalogOptions.propertyTypes.map((opt) => {
                    const checked = selectedPropTypes.includes(opt.value);
                    return (
                      <label
                        key={opt.value}
                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium cursor-pointer transition ${
                          checked
                            ? "border-blue-600 bg-blue-50 text-blue-800"
                            : "border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            const next = toggleInList(selectedPropTypes, opt.value);
                            setSelectedPropTypes(next);
                            applyFilter("properties", next, selectedPropCategories, selectedProjTypes);
                          }}
                          className="size-3 accent-blue-600 cursor-pointer"
                        />
                        {opt.label}
                      </label>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="text-[10px] font-semibold text-slate-700 mb-1">
                  Property Category *{" "}
                  <span className="font-normal text-slate-500">(multi-select)</span>
                </div>
                <div className="flex flex-wrap gap-1.5 rounded-md border border-slate-200 bg-white p-2">
                  {catalogOptions.propertyCategories.map((cat) => {
                    const checked = selectedPropCategories.includes(cat);
                    return (
                      <label
                        key={cat}
                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium cursor-pointer transition ${
                          checked
                            ? "border-blue-600 bg-blue-50 text-blue-800"
                            : "border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            const next = toggleInList(selectedPropCategories, cat);
                            setSelectedPropCategories(next);
                            applyFilter("properties", selectedPropTypes, next, selectedProjTypes);
                          }}
                          className="size-3 accent-blue-600 cursor-pointer"
                        />
                        {cat}
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div>
              <div className="text-[10px] font-semibold text-slate-700 mb-1">
                Project Type (Category) *{" "}
                <span className="font-normal text-slate-500">(multi-select)</span>
              </div>
              <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto rounded-md border border-slate-200 bg-white p-2">
                {catalogOptions.projectTypes.map((opt) => {
                  const checked = selectedProjTypes.includes(opt.value);
                  return (
                    <label
                      key={opt.value}
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium cursor-pointer transition ${
                        checked
                          ? "border-blue-600 bg-blue-50 text-blue-800"
                          : "border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => {
                          const next = toggleInList(selectedProjTypes, opt.value);
                          setSelectedProjTypes(next);
                          applyFilter("projects", selectedPropTypes, selectedPropCategories, next);
                        }}
                        className="size-3 accent-blue-600 cursor-pointer"
                      />
                      {opt.label}
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          <div className="text-[10px] text-slate-500 truncate" title={href}>
            Target URL: <span className="font-mono text-slate-700">{href || "—"}</span>
          </div>
        </div>
      )}
    </div>
  );
}

function MenuEditor({
  menu,
  onChange,
  presets,
  standardNames,
  catalogOptions,
}: {
  menu: any[];
  onChange: (next: any[]) => void;
  presets: Array<{ label: string; href: string }>;
  standardNames: string;
  catalogOptions: CatalogFilterOptions;
}) {
  // Picking a page for a row with no name yet fills in the page's name.
  const nameFor = (href: string) =>
    (presets.find((p) => p.href === href)?.label || "").replace(/^Page: /, "");
  return (
    <ListEditor<any>
      items={menu}
      onChange={onChange}
      max={SITE_LIMITS.menu}
      newItem={() => ({ label: "", href: "", children: [] })}
      addLabel="Add menu item"
      empty={`Standard menu in use${standardNames ? `: ${standardNames}` : ""}.`}
      render={(m: any, update) => {
        const children: any[] = Array.isArray(m.children) ? m.children : [];
        const isDropdown = children.length > 0;
        return (
          <>
            <MenuLinkTargetControl
              nameLabel="Name in the menu"
              nameBadge={isDropdown ? <span className="text-blue-600">(dropdown)</span> : undefined}
              nameValue={m.label || ""}
              namePlaceholder="e.g. Buy, Services, Lease & Rent"
              onChangeName={(label) => update({ label })}
              href={m.href || ""}
              labelText={isDropdown ? "Also opens a page (optional)" : "Opens page"}
              onChangeHref={(href) => update(m.label ? { href } : { href, label: nameFor(href) })}
              presets={presets}
              noneLabel={isDropdown ? "No page, only opens the dropdown" : "Choose a page…"}
              catalogOptions={catalogOptions}
            />
            <MenuPageHeadingInputs link={m} onChange={update} />
            <div className="rounded-lg bg-slate-50 p-2.5">
              <div className="mb-1.5 text-[10px] font-semibold text-slate-500">
                Dropdown pages {isDropdown ? "" : "(add one to turn this item into a dropdown)"}
              </div>
              <ListEditor<any>
                items={children}
                onChange={(next) => update({ children: next })}
                max={SITE_LIMITS.menuChildren}
                newItem={() => ({ label: "", href: "" })}
                addLabel="Add page to dropdown"
                render={(c: any, updateChild) => (
                  <>
                    <MenuLinkTargetControl
                      nameLabel="Dropdown item name"
                      nameValue={c.label || ""}
                      namePlaceholder="Name, e.g. Homes for sale"
                      onChangeName={(label) => updateChild({ label })}
                      href={c.href || ""}
                      labelText="Opens page"
                      onChangeHref={(href) => updateChild(c.label ? { href } : { href, label: nameFor(href) })}
                      presets={presets}
                      catalogOptions={catalogOptions}
                    />
                    <MenuPageHeadingInputs link={c} onChange={updateChild} />
                  </>
                )}
              />
            </div>
          </>
        );
      }}
    />
  );
}

/**
 * Navbar Control → "My own menu": the header menu builder (Signature Showcase).
 * `settings` is the whole website-settings form; `onChange` gets the new menu.
 */
export function NavbarMenuBuilder({
  settings,
  onChange,
}: {
  settings: any;
  onChange: (menu: any[]) => void;
}) {
  const menu: any[] = Array.isArray(settings?.siteContent?.header?.menu) ? settings.siteContent.header.menu : [];
  const pages: any[] = Array.isArray(settings?.siteContent?.pages) ? settings.siteContent.pages : [];
  const presets = sitePresetLinks(
    pages.filter((p) => p?.name).map((p) => ({ name: p.name, slug: slugify(p.slug) || slugify(p.name) })),
  );
  const standardMenu = standardSiteMenu({ ...settings, siteContent: undefined });

  const [catalogOptions, setCatalogOptions] = useState<CatalogFilterOptions>({
    propertyTypes: DEFAULT_PROPERTY_TYPES,
    propertyCategories: DEFAULT_PROPERTY_CATEGORIES,
    projectTypes: DEFAULT_PROJECT_TYPES,
  });

  useEffect(() => {
    let cancelled = false;
    fetch("/api/masters?limit=1000", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (cancelled || !json) return;
        const rows: any[] = Array.isArray(json.data) ? json.data : Array.isArray(json) ? json : [];
        const activePropTypes = rows
          .filter((o) => o?.category === "property_types" && o?.isActive)
          .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
        const activeProjTypes = rows
          .filter((o) => o?.category === "project_types" && o?.isActive)
          .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));

        setCatalogOptions({
          propertyTypes:
            activePropTypes.length > 0
              ? activePropTypes.map((o) => ({
                  value: String(o.value),
                  label:
                    o.value === "na_plot" || String(o.label || "").trim().toLowerCase() === "na plot"
                      ? "Commercial Plot"
                      : String(o.label),
                }))
              : DEFAULT_PROPERTY_TYPES,
          propertyCategories: DEFAULT_PROPERTY_CATEGORIES,
          projectTypes:
            activeProjTypes.length > 0
              ? activeProjTypes.map((o) => ({
                  value: String(o.label),
                  label: String(o.label),
                }))
              : DEFAULT_PROJECT_TYPES,
        });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="text-[11px] text-slate-500 max-w-xl">
          Add as many items as you want, give each a name and choose the page it opens. Add pages under an
          item to turn it into a dropdown. Arrows change the order. Pages you make in the Custom Pages tab appear
          in the page list too.
        </p>
        <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={async () => {
            if (
              menu.length > 0 &&
              !(await confirmPopup({
                title: "Reset to standard items?",
                text: "Your menu will be replaced with the standard items. Your current items will be removed.",
                confirmText: "Yes, reset",
                danger: true,
              }))
            )
              return;
            onChange(standardMenu);
          }}
          className="inline-flex items-center rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
        >
          Reset to standard items
        </button>
        {!menuHasLink(menu, "/portal-blog") && (
          <button
            type="button"
            disabled={menu.length >= SITE_LIMITS.menu}
            title={
              menu.length >= SITE_LIMITS.menu
                ? `The menu is full (${SITE_LIMITS.menu} items). Add Blog inside a dropdown instead.`
                : "Adds a Blog item at the end. You can rename it, move it or put Blog inside a dropdown instead."
            }
            onClick={() =>
              onChange([...menu, { label: getSiteText(settings)("pw_nav_blog") || "Blog", href: "/portal-blog", children: [] }])
            }
            className="inline-flex items-center rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-[11px] font-bold text-blue-700 hover:bg-blue-100 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            + Add Blog
          </button>
        )}
        </div>
      </div>
      <MenuEditor
        menu={menu}
        onChange={onChange}
        presets={presets}
        standardNames={standardMenu.map((m) => (m.children.length ? `${m.label} ▾` : m.label)).join(" · ")}
        catalogOptions={catalogOptions}
      />
    </div>
  );
}

function LinksEditor({
  links,
  onChange,
  max,
  listId,
  addLabel = "Add button",
}: {
  links: any;
  onChange: (next: any[]) => void;
  max: number;
  listId: string;
  addLabel?: string;
}) {
  const list: any[] = Array.isArray(links) ? links : [];
  return (
    <ListEditor<any>
      items={list}
      onChange={onChange}
      max={max}
      newItem={() => ({ label: "", href: "" })}
      addLabel={addLabel}
      render={(l, update) => <LinkInputs value={l} onChange={update} listId={listId} />}
    />
  );
}

function ImageInput({ value, onChange }: { value: any; onChange: (url: string) => void }) {
  const [busy, setBusy] = useState(false);
  const upload = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    try {
      const data = new FormData();
      data.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: data });
      const json = await res.json();
      const url = json?.data?.fileUrl || json?.fileUrl;
      if (!res.ok || !json?.success || !url) throw new Error(json?.error || "Upload failed");
      onChange(url);
      toast.success("Image uploaded");
    } catch (err: any) {
      toast.error(err?.message || "Failed to upload image");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="flex items-center gap-2">
      {value ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={value} alt="" className="size-10 shrink-0 rounded-lg object-cover border border-slate-200" />
      ) : null}
      <input type="text" value={value || ""} onChange={(e) => onChange(e.target.value)} placeholder="Image URL or upload" className={inputCls} />
      <label className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-[11px] font-bold text-slate-700 hover:bg-slate-50">
        {busy ? <Loader2 className="size-3.5 animate-spin" /> : <Upload className="size-3.5" />}
        Upload
        <input type="file" accept="image/*" className="hidden" onChange={(e) => upload(e.target.files?.[0])} />
      </label>
    </div>
  );
}

type ItemField = "value" | "title" | "text" | "tags" | "imageUrl" | "link" | "button";

const ITEM_FIELD_LABELS: Record<ItemField, string> = {
  value: "Number / short label",
  title: "Title",
  text: "Text",
  tags: "Tags (separate with ·)",
  imageUrl: "Picture",
  link: "Button link",
  button: "Button text",
};

function ItemsEditor({
  items,
  onChange,
  fields,
  labels = {},
  max,
  listId,
  addLabel = "Add item",
}: {
  items: any;
  onChange: (next: any[]) => void;
  fields: ItemField[];
  labels?: Partial<Record<ItemField, string>>;
  max: number;
  listId: string;
  addLabel?: string;
}) {
  const list: any[] = Array.isArray(items) ? items : [];
  return (
    <ListEditor<any>
      items={list}
      onChange={onChange}
      max={max}
      newItem={emptySiteItem}
      addLabel={addLabel}
      render={(it, update) => (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {fields.map((f) => {
            const label = labels[f] || ITEM_FIELD_LABELS[f];
            const wide = f === "text" || f === "imageUrl";
            return (
              <div key={f} className={wide ? "sm:col-span-2" : ""}>
                <label className="mb-0.5 block text-[10px] font-semibold text-slate-500">{label}</label>
                {f === "imageUrl" ? (
                  <ImageInput value={it.imageUrl} onChange={(imageUrl) => update({ imageUrl })} />
                ) : f === "link" ? (
                  <>
                    <input
                      type="text"
                      list={listId}
                      value={it.link || ""}
                      onChange={(e) => update({ link: e.target.value })}
                      placeholder="Pick a page or type a URL"
                      className={inputCls}
                    />
                    <LinkWarning href={it.link} />
                  </>
                ) : (
                  <Text value={it[f]} onChange={(v) => update({ [f]: v })} rows={f === "text" ? 3 : undefined} />
                )}
              </div>
            );
          })}
        </div>
      )}
    />
  );
}

/* ------------------------------------------------------------------ */
/* Editor                                                              */
/* ------------------------------------------------------------------ */

export function SignatureContentEditor({
  value,
  onChange,
  section,
  onPreview,
}: {
  value: any;
  onChange: (next: any) => void;
  section: SignatureEditorSection;
  /** Shows a website page in the customizer's draft preview (Custom Pages → Show this page). */
  onPreview?: (path: string) => void;
}) {
  const v = value && typeof value === "object" ? value : {};
  const header = v.header || {};
  const home = v.home || {};
  const about = v.about || {};
  const contact = v.contact || {};
  const footer = v.footer || {};
  const pages: any[] = Array.isArray(v.pages) ? v.pages : [];

  const set = (key: string, patch: Record<string, any>) => onChange({ ...v, [key]: { ...(v[key] || {}), ...patch } });
  const setPages = (next: any[]) => onChange({ ...v, pages: next });
  const setHomeAbout = (patch: Record<string, any>) => set("home", { about: { ...(home.about || {}), ...patch } });

  const listId = "sig-link-presets";
  const presets = sitePresetLinks(
    pages.filter((p) => p?.name).map((p) => ({ name: p.name, slug: slugify(p.slug) || slugify(p.name) })),
  );

  const datalist = (
    <datalist id={listId}>
      {presets.map((p) => (
        <option key={p.href} value={p.href}>{p.label}</option>
      ))}
    </datalist>
  );

  return (
    <div className="space-y-5">
      {datalist}
      <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[11px] leading-relaxed text-amber-800">
        These options are used only by the <b>Signature Showcase (3D Ready)</b> template. Empty fields keep the
        website as it is. Links: pick a website page from the list, or type <code>tel:+91…</code>,{" "}
        <code>mailto:…</code> or a full <code>https://</code> address.
      </div>

      {section === "header" && (
        <>
          <SectionCard
            title="Top bar"
            help="Thin strip above the header, e.g. “Call or WhatsApp: +91 9021015555”. A phone number in the text becomes tappable."
            action={<Toggle on={header.topBarEnabled === true} onClick={() => set("header", { topBarEnabled: !(header.topBarEnabled === true) })} />}
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Text">
                <Text value={header.topBarText} onChange={(topBarText) => set("header", { topBarText })} placeholder="Call or WhatsApp: +91 90210 15555" />
              </Field>
              <Field label="Link (optional)" hint="Leave empty to call the number in the text.">
                <input type="text" list={listId} value={header.topBarLink || ""} onChange={(e) => set("header", { topBarLink: e.target.value })} className={inputCls} placeholder="https://wa.me/919021015555" />
                <LinkWarning href={header.topBarLink} />
              </Field>
            </div>
          </SectionCard>

          <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-[11px] text-blue-800">
            <b>Menu:</b> build your own header menu (names, pages, dropdowns) in the <b>Navbar Control</b> tab.
          </div>

          <p className="text-[11px] text-slate-500">
            Names of the standard menu links and of the List Property / Contact buttons: Navbar
            Control tab. Tagline under the logo: Logo &amp; Brand → Tagline.
          </p>
        </>
      )}

      {section === "home" && (
        <>
          <SectionCard title="Hero buttons" help="Up to two buttons under the hero headline (headline and sub-line: Hero & Banners).">
            <LinksEditor links={home.heroButtons} onChange={(heroButtons) => set("home", { heroButtons })} max={SITE_LIMITS.heroButtons} listId={listId} />
          </SectionCard>

          <SectionCard
            title="Journey cards (“Whatever you need, we're with you”)"
            help="The section with the Buy a home / Rent a home / Invest smartly cards. The switch hides the whole section. Its wording is in Template Text → Home · Journey cards."
            action={
              <Toggle
                on={home.journey?.enabled !== false}
                onClick={() => set("home", { journey: { ...(home.journey || {}), enabled: home.journey?.enabled === false } })}
              />
            }
          >
            <p className="text-[11px] text-slate-500">
              {home.journey?.enabled === false ? "Hidden on the home page." : "Shown on the home page."}
            </p>
          </SectionCard>

          <SectionCard
            title="About section (home page only)"
            help="A short About for the home page, separate from the About page. Once a heading or text is written here, the home section uses only these fields; leave both empty to keep showing the About Us tab text. The switch hides the section."
            action={<Toggle on={home.about?.enabled !== false} onClick={() => setHomeAbout({ enabled: home.about?.enabled === false })} />}
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Small label above the heading">
                <Text value={home.about?.eyebrow} onChange={(eyebrow) => setHomeAbout({ eyebrow })} placeholder="About us" />
              </Field>
              <Field label="Heading">
                <Text value={home.about?.title} onChange={(title) => setHomeAbout({ title })} placeholder="About 9PILLARS" />
              </Field>
            </div>
            <Field label="Text" hint="Leave a blank line between paragraphs.">
              <Text
                rows={5}
                value={home.about?.text}
                onChange={(text) => setHomeAbout({ text })}
                placeholder="9PILLARS is a real estate advisory company, established in 2005 and led by Founder Ashwin Makan, who brings 25+ years of experience in the real estate sector. We help buyers, sellers, investors, corporates, developers and property owners with residential, commercial, industrial and land transactions."
              />
            </Field>
            <Field label="Badges under the text" hint="One per line.">
              <Lines rows={3} value={home.aboutBadges} onChange={(aboutBadges) => set("home", { aboutBadges })} placeholder={"25+ Years of Experience\nEstablished 2005\nRERA Registered"} />
            </Field>
            <Field label="Picture" hint="Empty uses a photo of one of your properties.">
              <ImageInput value={home.about?.imageUrl} onChange={(imageUrl) => setHomeAbout({ imageUrl })} />
            </Field>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Number on the picture (optional)">
                <Text value={home.about?.yearsValue} onChange={(yearsValue) => setHomeAbout({ yearsValue })} placeholder="25+" />
              </Field>
              <Field label="Words under the number">
                <Text value={home.about?.yearsLabel} onChange={(yearsLabel) => setHomeAbout({ yearsLabel })} placeholder="Years of experience" />
              </Field>
            </div>
            <div>
              <label className={labelCls}>Ticked points (optional)</label>
              <ItemsEditor
                items={home.about?.points}
                onChange={(points) => setHomeAbout({ points })}
                fields={["title", "text"]}
                labels={{ title: "Bold words", text: "Text (optional)" }}
                max={SITE_LIMITS.homeAboutPoints}
                listId={listId}
                addLabel="Add point"
              />
            </div>
            <Field label="Button" hint="Empty text keeps the standard “Know more” button to the About page; an empty link opens the About page.">
              <LinkInputs value={home.about?.button} onChange={(patch) => setHomeAbout({ button: { ...(home.about?.button || {}), ...patch } })} listId={listId} labelPlaceholder="Read our story" />
            </Field>
          </SectionCard>

          <SectionCard
            title="Why clients choose us"
            help="Items with a number (e.g. 400+) show as big stat cards; items without a number show as ticked points."
            action={<Toggle on={home.why?.enabled !== false} onClick={() => set("home", { why: { ...(home.why || {}), enabled: home.why?.enabled === false } })} />}
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Section label">
                <Text value={home.why?.eyebrow} onChange={(eyebrow) => set("home", { why: { ...(home.why || {}), eyebrow } })} placeholder="Why us" />
              </Field>
              <Field label="Heading">
                <Text value={home.why?.title} onChange={(title) => set("home", { why: { ...(home.why || {}), title } })} placeholder="Why Clients Choose 9PILLARS" />
              </Field>
            </div>
            <Field label="Subtitle">
              <Text value={home.why?.subtitle} onChange={(subtitle) => set("home", { why: { ...(home.why || {}), subtitle } })} />
            </Field>
            <ItemsEditor
              items={home.why?.items}
              onChange={(items) => set("home", { why: { ...(home.why || {}), items } })}
              fields={["value", "title", "text"]}
              labels={{ value: "Number (optional), e.g. 400+", title: "Bold words (optional)", text: "Text" }}
              max={SITE_LIMITS.whyItems}
              listId={listId}
              addLabel="Add point"
            />
          </SectionCard>

          <SectionCard title="Free listing banner" help="The “Own a property? Register it for free” banner (shown when guest property listing is on). Empty keeps the standard text.">
            <Field label="Heading">
              <Text value={home.register?.title} onChange={(title) => set("home", { register: { ...(home.register || {}), title } })} placeholder="Own a property? Register it for free." />
            </Field>
            <Field label="Text">
              <Text rows={3} value={home.register?.text} onChange={(text) => set("home", { register: { ...(home.register || {}), text } })} />
            </Field>
            <Field label="Button">
              <Text value={home.register?.button} onChange={(button) => set("home", { register: { ...(home.register || {}), button } })} placeholder="Register Your Property, Free" />
            </Field>
          </SectionCard>

          <SectionCard
            title="Closing call to action"
            help="The coloured band near the end of the home page. Filled values replace Template Text → Contact banner. When you add buttons here they replace the standard Contact / phone / WhatsApp buttons."
          >
            <Field label="Heading">
              <Text value={home.cta?.title} onChange={(title) => set("home", { cta: { ...(home.cta || {}), title } })} placeholder="Let’s find your next address." />
            </Field>
            <Field label="Text">
              <Text rows={2} value={home.cta?.text} onChange={(text) => set("home", { cta: { ...(home.cta || {}), text } })} placeholder="Call or WhatsApp us on +91 9021015555." />
            </Field>
            <div>
              <label className={labelCls}>Buttons (optional)</label>
              <p className="mb-2 text-[10px] text-slate-400">e.g. Schedule a Call → tel:+919021015555 · Chat on WhatsApp → https://wa.me/919021015555</p>
              <LinksEditor links={home.cta?.buttons} onChange={(buttons) => set("home", { cta: { ...(home.cta || {}), buttons } })} max={SITE_LIMITS.ctaButtons} listId={listId} />
            </div>
          </SectionCard>
          <p className="text-[11px] text-slate-500">
            Other home content: Group cards → <b>Business Verticals</b>, Mumbai collaboration → <b>Collaborations</b>,
            page title &amp; meta → <b>SEO &amp; Metadata</b>.
          </p>
        </>
      )}

      {section === "about" && (
        <>
          <SectionCard title="Page title for Google" help="Browser tab and Google title of the About page.">
            <Field label="Title">
              <Text value={about.seoTitle} onChange={(seoTitle) => set("about", { seoTitle })} placeholder="About 9PILLARS | Established 2005 | Nagpur" />
            </Field>
            <Field label="Description">
              <Text rows={2} value={about.seoDescription} onChange={(seoDescription) => set("about", { seoDescription })} />
            </Field>
          </SectionCard>
          <SectionCard title="Top of the page" help="Big heading at the top of the About page. Empty uses the About Us tab headline. Not used on the home page.">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Small label">
                <Text value={about.heroEyebrow} onChange={(heroEyebrow) => set("about", { heroEyebrow })} placeholder="Real estate consultants · India · Dubai" />
              </Field>
              <Field label="Heading">
                <Text value={about.heroTitle} onChange={(heroTitle) => set("about", { heroTitle })} placeholder="About 9PILLARS" />
              </Field>
            </div>
          </SectionCard>
          <SectionCard title="About Us (story)" help="The main story card of the About page. Empty text uses the About Us tab story. Not used on the home page.">
            <Field label="Heading">
              <Text value={about.storyTitle} onChange={(storyTitle) => set("about", { storyTitle })} placeholder="About Us" />
            </Field>
            <Field label="Text" hint="Leave a blank line between paragraphs.">
              <Text
                rows={10}
                value={about.storyText}
                onChange={(storyText) => set("about", { storyText })}
                placeholder={"Established in 2005, 9PILLARS is a trusted real estate consulting and property advisory firm…\n\nWe specialise in property buying and selling, corporate leasing, pre-leased investments…\n\nWith our presence across Nagpur, Durg–Bhilai, Raipur, Bhopal, Mumbai, Dubai and Ras Al Khaimah (UAE)…"}
              />
            </Field>
            <Field label="Badges under the story" hint="One per line.">
              <Lines rows={3} value={about.badges} onChange={(badges) => set("about", { badges })} placeholder={"25+ Years of Experience\nEstablished 2005\nRERA Registered"} />
            </Field>
          </SectionCard>
          <SectionCard title="Vision, philosophy & more" help="Cards under the story, e.g. Our Vision and Our Philosophy. When you add cards here they replace the Mission & Vision of the About Us tab.">
            <ItemsEditor
              items={about.statements}
              onChange={(statements) => set("about", { statements })}
              fields={["title", "text"]}
              labels={{ title: "Heading, e.g. Our Vision", text: "Text" }}
              max={SITE_LIMITS.statements}
              listId={listId}
              addLabel="Add card"
            />
          </SectionCard>
          <SectionCard title="What we stand for">
            <Field label="Heading">
              <Text value={about.values?.title} onChange={(title) => set("about", { values: { ...(about.values || {}), title } })} placeholder="What We Stand For" />
            </Field>
            <Field label="Values (one per line)">
              <Lines value={about.values?.chips} onChange={(chips) => set("about", { values: { ...(about.values || {}), chips } })} placeholder={"Customer Service\nTransparency\nHonesty"} />
            </Field>
            <Field label="Text">
              <Text rows={3} value={about.values?.text} onChange={(text) => set("about", { values: { ...(about.values || {}), text } })} />
            </Field>
          </SectionCard>
          <SectionCard
            title="Business verticals"
            help="One master brand, several verticals: each card has a name, tagline, paragraphs, a list (e.g. services) and an optional sub-section (e.g. a collaboration)."
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Small label">
                <Text value={about.verticals?.eyebrow} onChange={(eyebrow) => set("about", { verticals: { ...(about.verticals || {}), eyebrow } })} placeholder="Our Group" />
              </Field>
              <Field label="Heading">
                <Text value={about.verticals?.title} onChange={(title) => set("about", { verticals: { ...(about.verticals || {}), title } })} placeholder="One Master Brand | Multiple Specialised Verticals" />
              </Field>
            </div>
            <Field label="Intro text">
              <Text rows={2} value={about.verticals?.intro} onChange={(intro) => set("about", { verticals: { ...(about.verticals || {}), intro } })} />
            </Field>
            <ListEditor<any>
              items={Array.isArray(about.verticals?.items) ? about.verticals.items : []}
              onChange={(items) => set("about", { verticals: { ...(about.verticals || {}), items } })}
              max={SITE_LIMITS.verticals}
              newItem={emptyAboutVertical}
              addLabel="Add vertical"
              empty="No verticals yet."
              render={(it, update) => (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <Field label="Name">
                      <Text value={it.name} onChange={(name) => update({ name })} placeholder="9PILLARS Corporate Ventures" />
                    </Field>
                    <Field label="Tagline">
                      <Text value={it.tagline} onChange={(tagline) => update({ tagline })} placeholder="Leasing and Rentals, Done Properly." />
                    </Field>
                  </div>
                  <Field label="Logo (optional; otherwise its number is shown)">
                    <ImageInput value={it.logoUrl} onChange={(logoUrl) => update({ logoUrl })} />
                  </Field>
                  <Field label="Text" hint="Leave an empty line between paragraphs.">
                    <Text rows={4} value={it.text} onChange={(text) => update({ text })} />
                  </Field>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <Field label="List heading">
                      <Text value={it.listLabel} onChange={(listLabel) => update({ listLabel })} placeholder="Our services include:" />
                    </Field>
                    <div className="sm:col-span-2">
                      <Field label="List (one per line)">
                        <Lines rows={5} value={it.list} onChange={(list) => update({ list })} placeholder={"Corporate Leasing\nCommercial Leasing\nShop & Retail Leasing"} />
                      </Field>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <Field label="Sub-section heading (optional)">
                      <Text value={it.subTitle} onChange={(subTitle) => update({ subTitle })} placeholder="Strategic Collaboration – Mumbai & Alibaug" />
                    </Field>
                    <div className="sm:col-span-2">
                      <Field label="Sub-section text">
                        <Text rows={3} value={it.subText} onChange={(subText) => update({ subText })} />
                      </Field>
                    </div>
                  </div>
                  <Field label="Button (optional)">
                    <LinkInputs value={it.link} onChange={(patch) => update({ link: { ...(it.link || {}), ...patch } })} listId={listId} labelPlaceholder="e.g. Visit NagpurBhumi.com" />
                  </Field>
                </>
              )}
            />
          </SectionCard>
          <SectionCard title="Our presence">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Heading">
                <Text value={about.presence?.title} onChange={(title) => set("about", { presence: { ...(about.presence || {}), title } })} placeholder="Our Presence" />
              </Field>
              <Field label="Big line">
                <Text value={about.presence?.label} onChange={(label) => set("about", { presence: { ...(about.presence || {}), label } })} placeholder="India & UAE" />
              </Field>
            </div>
            <Field label="Places (one per line)">
              <Lines value={about.presence?.places} onChange={(places) => set("about", { presence: { ...(about.presence || {}), places } })} placeholder={"Nagpur\nDurg–Bhilai\nRaipur\nDubai"} />
            </Field>
          </SectionCard>
          <SectionCard title="Our approach" help="Steps shown in order with arrows between them.">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Small label">
                <Text value={about.approach?.eyebrow} onChange={(eyebrow) => set("about", { approach: { ...(about.approach || {}), eyebrow } })} placeholder="How we work" />
              </Field>
              <Field label="Heading">
                <Text value={about.approach?.title} onChange={(title) => set("about", { approach: { ...(about.approach || {}), title } })} placeholder="Our Approach" />
              </Field>
            </div>
            <Field label="Steps (one per line)">
              <Lines rows={5} value={about.approach?.steps} onChange={(steps) => set("about", { approach: { ...(about.approach || {}), steps } })} placeholder={"Understand Your Requirement\nIdentify the Right Opportunity\nNegotiate on Your Behalf"} />
            </Field>
          </SectionCard>
          <SectionCard title="Founder">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Field label="Label">
                <Text value={about.founder?.eyebrow} onChange={(eyebrow) => set("about", { founder: { ...(about.founder || {}), eyebrow } })} placeholder="Meet the Founder" />
              </Field>
              <Field label="Name">
                <Text value={about.founder?.name} onChange={(name) => set("about", { founder: { ...(about.founder || {}), name } })} placeholder="Ashwin Makan" />
              </Field>
              <Field label="Role">
                <Text value={about.founder?.role} onChange={(role) => set("about", { founder: { ...(about.founder || {}), role } })} placeholder="Founder, 9PILLARS" />
              </Field>
            </div>
            <Field label="Photo">
              <ImageInput value={about.founder?.photoUrl} onChange={(photoUrl) => set("about", { founder: { ...(about.founder || {}), photoUrl } })} />
            </Field>
            <Field label="Biography" hint="Leave an empty line between paragraphs.">
              <Text rows={6} value={about.founder?.bio} onChange={(bio) => set("about", { founder: { ...(about.founder || {}), bio } })} />
            </Field>
          </SectionCard>
          <SectionCard title="Group / company structure">
            <Field label="Heading">
              <Text value={about.group?.title} onChange={(title) => set("about", { group: { ...(about.group || {}), title } })} placeholder="The 9PILLARS Group" />
            </Field>
            <Field label="Text">
              <Text rows={5} value={about.group?.text} onChange={(text) => set("about", { group: { ...(about.group || {}), text } })} />
            </Field>
          </SectionCard>
          <SectionCard title="Memberships & affiliations">
            <Field label="Heading">
              <Text value={about.affiliationsTitle} onChange={(affiliationsTitle) => set("about", { affiliationsTitle })} placeholder="Members of" />
            </Field>
            <Field label="One per line">
              <Lines value={about.affiliations} onChange={(affiliations) => set("about", { affiliations })} placeholder={"Vidarbha Realtors Association\nNational Association of Realtors, India"} rows={3} />
            </Field>
          </SectionCard>
          <SectionCard title="More sections" help="Any other content at the end of the About page: text, cards, steps, FAQ, listings, enquiry form…">
            <BlocksEditor
              blocks={Array.isArray(about.blocks) ? about.blocks : []}
              onChange={(blocks) => set("about", { blocks })}
              listId={listId}
            />
          </SectionCard>
          <SectionCard title="Closing brand line" help="A centred strip at the very end of the page.">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Field label="Name">
                <Text value={about.closing?.title} onChange={(title) => set("about", { closing: { ...(about.closing || {}), title } })} placeholder="9PILLARS" />
              </Field>
              <Field label="Tagline">
                <Text value={about.closing?.tagline} onChange={(tagline) => set("about", { closing: { ...(about.closing || {}), tagline } })} placeholder="Square Foot to Acres" />
              </Field>
              <Field label="Small line">
                <Text value={about.closing?.line} onChange={(line) => set("about", { closing: { ...(about.closing || {}), line } })} placeholder="Real Estate Consultants | India | Dubai" />
              </Field>
            </div>
          </SectionCard>
          <p className="text-[11px] text-slate-500">
            Page heading, story, vision / philosophy (the two cards: name them in the Title boxes) and numbers → <b>About Us</b>; offices → <b>Contact &amp; Map</b> (branch offices); RERA number → <b>RERA Badge</b>.
          </p>
        </>
      )}

      {section === "contact" && (
        <>
          <SectionCard title="Contact person" help="A card on the Contact page with name, phone and email addresses.">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Field label="Name">
                <Text value={contact.person?.name} onChange={(name) => set("contact", { person: { ...(contact.person || {}), name } })} placeholder="Ashwin Makan" />
              </Field>
              <Field label="Role">
                <Text value={contact.person?.role} onChange={(role) => set("contact", { person: { ...(contact.person || {}), role } })} placeholder="Founder, 9PILLARS" />
              </Field>
              <Field label="Phone">
                <Text value={contact.person?.phone} onChange={(phone) => set("contact", { person: { ...(contact.person || {}), phone } })} placeholder="+91 9021015555" />
              </Field>
            </div>
            <Field label="Photo (optional)">
              <ImageInput value={contact.person?.photoUrl} onChange={(photoUrl) => set("contact", { person: { ...(contact.person || {}), photoUrl } })} />
            </Field>
            <Field label={`Email addresses (one per line, up to ${SITE_LIMITS.emails})`}>
              <Lines rows={2} value={contact.person?.emails} onChange={(emails) => set("contact", { person: { ...(contact.person || {}), emails } })} placeholder={"ashwin@9pillars.co.in\ninfo@9pillars.co.in"} />
            </Field>
          </SectionCard>
          <SectionCard title="Affiliated with" help="One per line.">
            <Lines rows={3} value={contact.affiliations} onChange={(affiliations) => set("contact", { affiliations })} placeholder={"Vidarbha Realtors Association\nNational Association of Realtors, India"} />
          </SectionCard>
          <SectionCard title="Form: “I’m looking to” options" help="Chips in the contact form; the chosen one is added to the enquiry.">
            <Field label="Question">
              <Text value={contact.lookingForLabel} onChange={(lookingForLabel) => set("contact", { lookingForLabel })} placeholder="I'm looking to" />
            </Field>
            <Field label="Options (one per line)">
              <Lines value={contact.lookingForOptions} onChange={(lookingForOptions) => set("contact", { lookingForOptions })} placeholder={"Buy\nSell\nLease\nRent\nLayout\nOther"} rows={6} />
            </Field>
          </SectionCard>
          <p className="text-[11px] text-slate-500">
            Phone, email, address and all offices → <b>Contact &amp; Map</b>; page title → <b>SEO &amp; Metadata</b>.
          </p>
        </>
      )}

      {section === "footer" && (
        <>
          <SectionCard title="Closing line">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Big text" hint="Default: Let's find your next address.">
                <Text value={footer.ctaTitle} onChange={(ctaTitle) => set("footer", { ctaTitle })} />
              </Field>
              <Field label="Button" hint="Default: Talk to an advisor">
                <Text value={footer.ctaButton} onChange={(ctaButton) => set("footer", { ctaButton })} />
              </Field>
            </div>
          </SectionCard>
          <SectionCard
            title={`Link columns (up to ${SITE_LIMITS.footerColumns})`}
            help="Replace the standard Explore / Company columns, e.g. Company, Explore, Our Group. The contact column (phone, email, social) always stays."
          >
            <ListEditor<any>
              items={Array.isArray(footer.columns) ? footer.columns : []}
              onChange={(columns) => set("footer", { columns })}
              max={SITE_LIMITS.footerColumns}
              newItem={() => ({ title: "", links: [] })}
              addLabel="Add column"
              empty="Standard columns in use."
              render={(c: any, update) => (
                <>
                  <Text value={c.title} onChange={(title) => update({ title })} placeholder="Column heading, e.g. Our Group" />
                  <LinksEditor links={c.links} onChange={(links) => update({ links })} max={SITE_LIMITS.footerLinks} listId={listId} addLabel="Add link" />
                </>
              )}
            />
          </SectionCard>
          <SectionCard title="Localities" help="Replace the automatic list of localities. One per line; each opens the listings for that place.">
            <Field label="Heading">
              <Text value={footer.localitiesTitle} onChange={(localitiesTitle) => set("footer", { localitiesTitle })} placeholder="Prime localities" />
            </Field>
            <Lines value={footer.localities} onChange={(localities) => set("footer", { localities })} placeholder={"Nagpur\nDharampeth\nAmbazari"} rows={5} />
          </SectionCard>
          <SectionCard title="Bottom links" help="Small links next to the copyright, e.g. Privacy Policy, Terms.">
            <LinksEditor links={footer.bottomLinks} onChange={(bottomLinks) => set("footer", { bottomLinks })} max={SITE_LIMITS.bottomLinks} listId={listId} addLabel="Add link" />
          </SectionCard>
          <p className="text-[11px] text-slate-500">
            Description → <b>Footer Section</b>; copyright → <b>Footer Section</b>; RERA → <b>RERA Badge</b>; social links → <b>Social Platforms</b>.
          </p>
        </>
      )}

      {section === "pages" && <PagesEditor pages={pages} onChange={setPages} listId={listId} onPreview={onPreview} />}
    </div>
  );
}

function Toggle({ on, onClick }: { on: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold border transition cursor-pointer ${
        on ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-slate-100 text-slate-500 border-slate-200"
      }`}
    >
      {on ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
      {on ? "Shown" : "Hidden"}
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Custom pages                                                        */
/* ------------------------------------------------------------------ */

const BLOCK_ITEM_FIELDS: Partial<Record<SiteBlockType, { fields: ItemField[]; labels?: Partial<Record<ItemField, string>>; add: string }>> = {
  cards: { fields: ["title", "text", "tags", "value", "imageUrl", "link", "button"], labels: { value: "Small label (optional)" }, add: "Add card" },
  steps: { fields: ["title", "text"], labels: { text: "Detail (optional)" }, add: "Add step" },
  list: { fields: ["title", "text"], labels: { title: "Bold words (optional)" }, add: "Add point" },
  chips: { fields: ["title"], labels: { title: "Name" }, add: "Add name" },
  faq: { fields: ["title", "text"], labels: { title: "Question", text: "Answer" }, add: "Add question" },
};

function PagesEditor({
  pages,
  onChange,
  listId,
  onPreview,
}: {
  pages: any[];
  onChange: (next: any[]) => void;
  listId: string;
  onPreview?: (path: string) => void;
}) {
  const [openIdx, setOpenIdx] = useState(0);
  const current = pages[openIdx];
  const updatePage = (patch: Record<string, any>) => {
    const next = [...pages];
    next[openIdx] = { ...next[openIdx], ...patch };
    onChange(next);
  };
  const blocks: any[] = Array.isArray(current?.blocks) ? current.blocks : [];
  const setBlocks = (next: any[]) => updatePage({ blocks: next });

  return (
    <div className="space-y-4">
      <SectionCard
        title="Custom pages"
        help="Make extra pages such as Services, a business vertical (e.g. Corporate Ventures) or Layouts. Changes are saved as a draft and shown in the preview on the right; connect pages to the menu in Navbar Control → My own menu (pick “Page: …”), and press Go live when everything is right."
      >
        <div className="flex flex-wrap gap-2">
          {pages.map((p, idx) => (
            <button
              key={p?.id || idx}
              type="button"
              onClick={() => setOpenIdx(idx)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-bold cursor-pointer ${
                idx === openIdx ? "border-slate-900 bg-slate-900 text-white" : "border-slate-200 bg-white text-slate-700 hover:border-slate-400"
              } ${p?.enabled === false ? "opacity-60" : ""}`}
            >
              {p?.name || "Untitled"}
            </button>
          ))}
          <AddButton
            label={pages.length >= SITE_LIMITS.pages ? `Maximum ${SITE_LIMITS.pages}` : "New page"}
            disabled={pages.length >= SITE_LIMITS.pages}
            onClick={() => {
              const page = emptySitePage(`Page ${pages.length + 1}`);
              onChange([...pages, page]);
              setOpenIdx(pages.length);
            }}
          />
        </div>
      </SectionCard>

      {current && (
        <>
          <SectionCard
            title={`Page: ${current.name || "Untitled"}`}
            action={
              <div className="flex items-center gap-2">
                <Toggle on={current.enabled !== false} onClick={() => updatePage({ enabled: current.enabled === false })} />
                <button
                  type="button"
                  onClick={async () => {
                    if (
                      !(await confirmPopup({
                        title: "Delete this page?",
                        text: `The page “${current.name || "Untitled"}” will be deleted.`,
                        confirmText: "Yes, delete",
                        danger: true,
                      }))
                    )
                      return;
                    onChange(pages.filter((_, i) => i !== openIdx));
                    setOpenIdx(Math.max(0, openIdx - 1));
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-50 cursor-pointer"
                >
                  <Trash2 className="size-3.5" /> Delete page
                </button>
              </div>
            }
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Page name (menu & breadcrumb)">
                <Text value={current.name} onChange={(name) => updatePage({ name })} placeholder="Services" />
              </Field>
              <Field label="Web address" hint={`Opens at ${sitePagePath(slugify(current.slug) || slugify(current.name) || "…")}`}>
                <div className="flex items-center gap-1.5">
                  <span className="shrink-0 text-[11px] text-slate-400">/portal-page/</span>
                  <input
                    type="text"
                    value={current.slug || ""}
                    onChange={(e) => updatePage({ slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-") })}
                    onBlur={(e) => updatePage({ slug: slugify(e.target.value) || slugify(current.name) })}
                    className={inputCls}
                    placeholder="services"
                  />
                </div>
              </Field>
              <Field label="Small badge above the heading">
                <Text value={current.badge} onChange={(badge) => updatePage({ badge })} placeholder="A vertical of 9PILLARS" />
              </Field>
              <Field label="Heading">
                <Text value={current.heading} onChange={(heading) => updatePage({ heading })} placeholder="9PILLARS Corporate Ventures" />
              </Field>
            </div>
            <Field label="Sub-line">
              <Text rows={2} value={current.subline} onChange={(subline) => updatePage({ subline })} placeholder="Leasing and rentals, done properly." />
            </Field>
            <Field label="Buttons in the page banner (optional)">
              <LinksEditor links={current.heroButtons} onChange={(heroButtons) => updatePage({ heroButtons })} max={SITE_LIMITS.heroButtons} listId={listId} />
            </Field>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Google title (optional)">
                <Text value={current.seoTitle} onChange={(seoTitle) => updatePage({ seoTitle })} placeholder="Services | 9PILLARS | Real Estate Advisory in Nagpur" />
              </Field>
              <Field label="Google description (optional)">
                <Text value={current.seoDescription} onChange={(seoDescription) => updatePage({ seoDescription })} />
              </Field>
            </div>
            {onPreview && (
              <button
                type="button"
                onClick={() => onPreview(sitePagePath(slugify(current.slug) || slugify(current.name)))}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-700 hover:underline cursor-pointer"
              >
                Show this page in the preview <ExternalLink className="size-3" />
              </button>
            )}
            {current.enabled === false && (
              <p className="text-[10px] text-amber-700">This page is hidden, so it won&apos;t open on the website or in the preview. Switch it to Shown first.</p>
            )}
          </SectionCard>

          <SectionCard title="Page sections" help="Add the sections of this page in order. Each section type has its own fields.">
            <BlocksEditor blocks={blocks} onChange={setBlocks} listId={listId} />
          </SectionCard>
        </>
      )}
    </div>
  );
}

/** Ordered list of page sections (text, cards, steps, FAQ, listings, enquiry form…). */
function BlocksEditor({ blocks, onChange, listId }: { blocks: any[]; onChange: (next: any[]) => void; listId: string }) {
  const [newType, setNewType] = useState<SiteBlockType>("text");
  const setBlocks = onChange;
  return (
    <div className="space-y-3">
      {blocks.length === 0 && <p className="text-[11px] text-slate-400">No sections yet.</p>}
      {blocks.map((b, idx) => (
        <div key={b?.id || idx} className={cardCls}>
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-bold text-slate-800">
              {idx + 1}. {SITE_BLOCK_LABELS[b.type as SiteBlockType]?.label || b.type}
              <span className="ml-2 font-normal text-slate-400">{SITE_BLOCK_LABELS[b.type as SiteBlockType]?.help}</span>
            </div>
            <RowTools
              idx={idx}
              count={blocks.length}
              onMove={(a, c) => setBlocks(move(blocks, a, c))}
              onRemove={(i) => setBlocks(blocks.filter((_, j) => j !== i))}
            />
          </div>
          <BlockEditor
            block={b}
            listId={listId}
            onChange={(patch) => {
              const next = [...blocks];
              next[idx] = { ...next[idx], ...patch };
              setBlocks(next);
            }}
          />
        </div>
      ))}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-dashed border-slate-300 p-3">
        <select value={newType} onChange={(e) => setNewType(e.target.value as SiteBlockType)} className={`${inputCls} w-auto`}>
          {SITE_BLOCK_TYPES.map((t) => (
            <option key={t} value={t}>{SITE_BLOCK_LABELS[t].label}</option>
          ))}
        </select>
        <AddButton
          label={blocks.length >= SITE_LIMITS.blocks ? `Maximum ${SITE_LIMITS.blocks}` : "Add section"}
          disabled={blocks.length >= SITE_LIMITS.blocks}
          onClick={() => setBlocks([...blocks, emptySiteBlock(newType)])}
        />
        <span className="text-[10px] text-slate-400">{SITE_BLOCK_LABELS[newType].help}</span>
      </div>
    </div>
  );
}

function BlockEditor({ block, onChange, listId }: { block: any; onChange: (patch: Record<string, any>) => void; listId: string }) {
  const type = block.type as SiteBlockType;
  const itemCfg = BLOCK_ITEM_FIELDS[type];
  const textLabel =
    type === "chips"
      ? "Names (if you don't add them one by one below, separate with · or commas)"
      : type === "steps"
        ? "Closing line under the steps (optional)"
        : type === "text" || type === "cta"
          ? "Text (leave an empty line between paragraphs)"
          : "Intro text (optional)";
  const filter = block.filter || {};
  const fields: any[] = Array.isArray(block.fields) ? block.fields : [];

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label="Small label (optional)">
          <Text value={block.eyebrow} onChange={(eyebrow) => onChange({ eyebrow })} />
        </Field>
        <Field label="Heading">
          <Text value={block.title} onChange={(title) => onChange({ title })} />
        </Field>
      </div>
      {type !== "listings" && type !== "offices" && type !== "faq" && (
        <Field label={textLabel}>
          <Text rows={type === "text" ? 6 : 3} value={block.text} onChange={(text) => onChange({ text })} />
        </Field>
      )}

      {itemCfg && (
        <ItemsEditor
          items={block.items}
          onChange={(items) => onChange({ items })}
          fields={itemCfg.fields}
          labels={itemCfg.labels}
          max={SITE_LIMITS.blockItems}
          listId={listId}
          addLabel={itemCfg.add}
        />
      )}

      {(type === "text" || type === "cards" || type === "cta") && (
        <Field label="Buttons (optional)">
          <LinksEditor links={block.buttons} onChange={(buttons) => onChange({ buttons })} max={SITE_LIMITS.blockButtons} listId={listId} />
        </Field>
      )}

      {type === "listings" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Transaction">
            <select value={filter.transactionType || ""} onChange={(e) => onChange({ filter: { ...filter, transactionType: e.target.value } })} className={inputCls}>
              <option value="">Any</option>
              <option value="Sale">Sale</option>
              <option value="Rent">Rent</option>
              <option value="Lease">Lease</option>
            </select>
          </Field>
          <Field label="Category" hint="e.g. Residential, Commercial, Land (as in your CRM)">
            <Text value={filter.category} onChange={(category) => onChange({ filter: { ...filter, category } })} />
          </Field>
          <Field label="Property type" hint="e.g. Plot, Layout, Shop (as in your CRM)">
            <Text value={filter.propertyType} onChange={(propertyType) => onChange({ filter: { ...filter, propertyType } })} />
          </Field>
          <Field label="Keyword (optional)">
            <Text value={filter.search} onChange={(search) => onChange({ filter: { ...filter, search } })} />
          </Field>
          <Field label="How many">
            <select value={String(filter.limit || 6)} onChange={(e) => onChange({ filter: { ...filter, limit: Number(e.target.value) } })} className={inputCls}>
              {[3, 6, 9, 12].map((n) => (
                <option key={n} value={n}>{n}</option>
              ))}
            </select>
          </Field>
          <Field label="“View all” button text">
            <Text value={block.submitLabel} onChange={(submitLabel) => onChange({ submitLabel })} placeholder="View all" />
          </Field>
        </div>
      )}

      {type === "enquiry" && (
        <>
          <p className="text-[11px] text-slate-500">Name, phone and email are always asked. Add your own fields below; answers arrive in Website Enquiries.</p>
          <ListEditor<any>
            items={fields}
            onChange={(next) => onChange({ fields: next })}
            max={SITE_LIMITS.fields}
            newItem={() => ({ label: "", type: "text", options: "" })}
            addLabel="Add field"
            render={(f: any, update) => (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <Text value={f.label} onChange={(label) => update({ label })} placeholder="Field name, e.g. Property type" />
                <select value={f.type === "select" ? "select" : "text"} onChange={(e) => update({ type: e.target.value })} className={inputCls}>
                  <option value="text">Free text</option>
                  <option value="select">Choice list</option>
                </select>
                {f.type === "select" ? (
                  <Text value={f.options} onChange={(options) => update({ options })} placeholder="Options, comma separated" />
                ) : (
                  <span />
                )}
              </div>
            )}
          />
          <Field label="Send button text">
            <Text value={block.submitLabel} onChange={(submitLabel) => onChange({ submitLabel })} placeholder="Send enquiry" />
          </Field>
        </>
      )}
    </div>
  );
}
