"use client";

/**
 * Website Management → Home Sections: edit the extra home page sections
 * (Latest Properties, Our Services, Business Verticals, Strategic
 * Collaborations, Our Presence, Clients & Partners). Every list can be added
 * to, edited, re-ordered and cleared; each section can be switched off.
 * They show on all three home templates (see components/portal/HomeExtraSections).
 */

import React, { useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Building2,
  Eye,
  EyeOff,
  Globe,
  Handshake,
  Loader2,
  MapPin,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  Users,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import {
  DEFAULT_LATEST_SECTION,
  HOME_LIST_SECTION_KEYS,
  HOME_LIST_SECTION_META,
  HOME_SERVICE_ICONS,
  normalizeHomeSections,
  safeLink,
  type HomeListSectionKey,
  type HomeSectionItem,
} from "@/lib/homeSections";

export type EditorKey = "latestProperties" | HomeListSectionKey;

const SECTION_TABS: Array<{ key: EditorKey; label: string; Icon: LucideIcon }> = [
  { key: "latestProperties", label: "Latest Properties", Icon: Building2 },
  { key: "services", label: "Our Services", Icon: Wrench },
  { key: "verticals", label: "Business Verticals", Icon: Sparkles },
  { key: "collaborations", label: "Collaborations", Icon: Handshake },
  { key: "presence", label: "Our Presence", Icon: Globe },
  { key: "clients", label: "Clients & Partners", Icon: Users },
];

const ICON_LABELS: Record<string, string> = {
  home: "Home",
  building: "Building",
  key: "Key",
  handshake: "Handshake",
  landmark: "Landmark",
  briefcase: "Briefcase",
  factory: "Factory / industrial",
  map: "Map / land",
  scale: "Legal / scale",
  wallet: "Finance / wallet",
  chart: "Investment / growth",
  shield: "Shield / verified",
  users: "People",
  hammer: "Construction",
  globe: "Global / NRI",
  sparkles: "Premium",
};

const inputCls =
  "w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:ring-2 focus:ring-blue-500";
const labelCls = "block text-[11px] font-semibold text-slate-700 mb-1";

/** Saved settings merged over the defaults, keeping half-filled items while editing. */
function withEditorDefaults(raw: any) {
  const defaults = normalizeHomeSections({});
  const r = raw && typeof raw === "object" ? raw : {};
  const out: Record<string, any> = {
    latestProperties: { ...defaults.latestProperties, ...(r.latestProperties || {}) },
  };
  for (const key of HOME_LIST_SECTION_KEYS) {
    out[key] = {
      ...defaults[key],
      ...(r[key] || {}),
      items: Array.isArray(r[key]?.items) ? r[key].items : [],
    };
  }
  return out;
}

export function HomeSectionsEditor({
  value,
  onChange,
  only,
}: {
  value: any;
  onChange: (next: any) => void;
  /** Edit just this section (its own Customizer tab), without the section switcher. */
  only?: EditorKey;
}) {
  const [picked, setPicked] = useState<EditorKey>("latestProperties");
  const active: EditorKey = only || picked;
  const setActive = setPicked;
  const [uploading, setUploading] = useState<string | null>(null);
  const sections = withEditorDefaults(value);

  const setSection = (key: EditorKey, patch: Record<string, any>) =>
    onChange({ ...sections, [key]: { ...sections[key], ...patch } });

  const setItems = (key: HomeListSectionKey, items: HomeSectionItem[]) => setSection(key, { items });

  const uploadImage = async (key: HomeListSectionKey, idx: number, file?: File) => {
    if (!file) return;
    const id = `${key}-${idx}`;
    setUploading(id);
    try {
      const data = new FormData();
      data.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: data });
      const json = await res.json();
      const fileUrl = json?.data?.fileUrl || json?.fileUrl;
      if (!res.ok || !json?.success || !fileUrl) throw new Error(json?.error || "Upload failed");
      const items = [...sections[key].items];
      items[idx] = { ...items[idx], imageUrl: fileUrl };
      setItems(key, items);
      toast.success("Image uploaded");
    } catch (err: any) {
      toast.error(err?.message || "Failed to upload image");
    } finally {
      setUploading(null);
    }
  };

  const toggle = (key: EditorKey) => (
    <button
      type="button"
      onClick={() => setSection(key, { enabled: !sections[key].enabled })}
      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold border transition cursor-pointer ${
        sections[key].enabled
          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
          : "bg-slate-100 text-slate-500 border-slate-200"
      }`}
    >
      {sections[key].enabled ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
      {sections[key].enabled ? "Shown on website" : "Hidden"}
    </button>
  );

  const headingFields = (key: EditorKey, subtitleDefault?: string) => (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
      <div>
        <label className={labelCls}>Small label above heading</label>
        <input
          type="text"
          maxLength={60}
          value={sections[key].eyebrow || ""}
          onChange={(e) => setSection(key, { eyebrow: e.target.value })}
          className={inputCls}
        />
      </div>
      <div>
        <label className={labelCls}>Section heading</label>
        <input
          type="text"
          maxLength={100}
          value={sections[key].title || ""}
          onChange={(e) => setSection(key, { title: e.target.value })}
          className={inputCls}
        />
      </div>
      <div>
        <label className={labelCls}>{subtitleDefault ? "Subheading" : "Subtitle (optional)"}</label>
        {subtitleDefault ? (
          <textarea
            rows={2}
            maxLength={300}
            value={sections[key].subtitle ?? ""}
            placeholder={`Empty — default: ${subtitleDefault}`}
            onChange={(e) => setSection(key, { subtitle: e.target.value })}
            className={inputCls}
          />
        ) : (
          <input
            type="text"
            maxLength={300}
            value={sections[key].subtitle || ""}
            onChange={(e) => setSection(key, { subtitle: e.target.value })}
            className={inputCls}
          />
        )}
        {subtitleDefault && (
          <p className="mt-1 text-[10px] text-slate-400">Empty uses the default shown · write - to hide it.</p>
        )}
      </div>
    </div>
  );

  const renderList = (key: HomeListSectionKey) => {
    const meta = HOME_LIST_SECTION_META[key];
    const items: HomeSectionItem[] = sections[key].items;
    // Clients shown as the scrolling "Logos only" strip: each entry is just a logo
    // (name / type / link are kept but hidden, and come back with the card style).
    const logoOnly = key === "clients" && sections.clients.display === "marquee";
    const itemLabel = logoOnly ? "Logo" : meta.itemLabel;
    const update = (idx: number, patch: Partial<HomeSectionItem>) => {
      const next = [...items];
      next[idx] = { ...next[idx], ...patch };
      setItems(key, next);
    };
    const move = (idx: number, dir: -1 | 1) => {
      const target = idx + dir;
      if (target < 0 || target >= items.length) return;
      const next = [...items];
      [next[idx], next[target]] = [next[target], next[idx]];
      setItems(key, next);
    };
    const add = () => {
      if (items.length >= meta.maxItems) return;
      setItems(key, [
        ...items,
        { title: "", subtitle: "", description: "", imageUrl: "", link: "", ...(meta.fields.icon ? { icon: "home" as const } : {}) },
      ]);
    };

    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">{meta.label}</h3>
            <p className="text-xs text-slate-500">
              {meta.help} ({items.length}/{meta.maxItems})
            </p>
          </div>
          {toggle(key)}
        </div>

        {headingFields(key)}

        {key === "clients" && (
          <div>
            <span className={labelCls}>Display style</span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(
                [
                  {
                    id: "cards",
                    title: "Name & logo cards",
                    help: "Each client as a tile with its logo (or name) and type, in a grid.",
                  },
                  {
                    id: "marquee",
                    title: "Logos only · scrolling",
                    help: "Only the logos, moving slowly from right to left in a loop (about 4–5 visible at a time).",
                  },
                ] as const
              ).map((opt) => {
                const isActive = (sections.clients.display || "cards") === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSection("clients", { display: opt.id })}
                    className={`text-left p-3 rounded-xl border transition cursor-pointer ${
                      isActive
                        ? "border-blue-500 bg-blue-50 ring-2 ring-blue-500/20"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <span className={`block text-xs font-bold ${isActive ? "text-blue-700" : "text-slate-800"}`}>
                      {opt.title}
                    </span>
                    <span className="mt-0.5 block text-[11px] text-slate-500">{opt.help}</span>
                  </button>
                );
              })}
            </div>
            {sections.clients.display === "marquee" && (
              <p className="mt-1.5 text-[10px] text-slate-400">
                Just upload the logos below. Entries without a logo are left out of the strip.
              </p>
            )}
          </div>
        )}

        <div className="flex items-center justify-between border-t border-slate-200 pt-4">
          <span className="text-xs font-bold text-slate-700">{itemLabel} list</span>
          <button
            type="button"
            disabled={items.length >= meta.maxItems}
            onClick={add}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 disabled:cursor-not-allowed rounded-lg transition cursor-pointer"
          >
            <Plus className="size-3.5" />
            Add {itemLabel}
          </button>
        </div>

        {items.length === 0 && (
          <div className="p-6 rounded-xl border border-dashed border-slate-300 bg-slate-50 text-center text-xs text-slate-500">
            Nothing added yet. Click &ldquo;Add {itemLabel}&rdquo;. The section appears on the website once it has at least one item.
          </div>
        )}

        <div className="space-y-3">
          {items.map((item, idx) => (
            <div key={idx} className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 truncate">
                  {itemLabel} #{idx + 1}
                  {item.title && !logoOnly ? ` — ${item.title}` : ""}
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => move(idx, -1)}
                    disabled={idx === 0}
                    title="Move up"
                    className="p-1 rounded text-slate-500 hover:bg-slate-200 disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowUp className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => move(idx, 1)}
                    disabled={idx === items.length - 1}
                    title="Move down"
                    className="p-1 rounded text-slate-500 hover:bg-slate-200 disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowDown className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setItems(key, items.filter((_, i) => i !== idx))}
                    className="ml-1 inline-flex items-center gap-1 text-[11px] font-semibold text-red-600 hover:text-red-700 cursor-pointer"
                  >
                    <Trash2 className="size-3.5" />
                    Remove
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {!logoOnly && (
                <div>
                  <label className={labelCls}>{meta.fields.title}</label>
                  <input
                    type="text"
                    maxLength={120}
                    value={item.title || ""}
                    onChange={(e) => update(idx, { title: e.target.value })}
                    className={inputCls}
                  />
                </div>
                )}
                {meta.fields.subtitle && !logoOnly && (
                  <div>
                    <label className={labelCls}>{meta.fields.subtitle}</label>
                    <input
                      type="text"
                      maxLength={160}
                      value={item.subtitle || ""}
                      onChange={(e) => update(idx, { subtitle: e.target.value })}
                      className={inputCls}
                    />
                  </div>
                )}
                {meta.fields.icon && (
                  <div>
                    <label className={labelCls}>Icon (used when there is no picture)</label>
                    <select
                      value={item.icon || "home"}
                      onChange={(e) => update(idx, { icon: e.target.value as HomeSectionItem["icon"] })}
                      className={inputCls}
                    >
                      {HOME_SERVICE_ICONS.map((ic) => (
                        <option key={ic} value={ic}>
                          {ICON_LABELS[ic] || ic}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                {meta.fields.description && (
                  <div className="md:col-span-2">
                    <label className={labelCls}>{meta.fields.description}</label>
                    <textarea
                      rows={2}
                      maxLength={600}
                      value={item.description || ""}
                      onChange={(e) => update(idx, { description: e.target.value })}
                      className={`${inputCls} resize-y`}
                    />
                  </div>
                )}
                {meta.fields.image && (
                  <div className={logoOnly ? "md:col-span-2" : undefined}>
                    <label className={labelCls}>{meta.fields.image}</label>
                    <div className="flex items-center gap-2">
                      {item.imageUrl ? (
                        <img
                          src={item.imageUrl}
                          alt=""
                          className={`${logoOnly ? "h-14 w-24" : "size-10"} shrink-0 rounded-lg border border-slate-200 bg-white object-contain`}
                        />
                      ) : (
                        <span className="grid size-10 shrink-0 place-items-center rounded-lg border border-dashed border-slate-300 bg-white text-slate-300">
                          <MapPin className="size-4" />
                        </span>
                      )}
                      <input
                        type="url"
                        value={item.imageUrl || ""}
                        onChange={(e) => update(idx, { imageUrl: e.target.value })}
                        placeholder="Upload or paste image URL"
                        className={inputCls}
                      />
                      <label className="inline-flex shrink-0 items-center gap-1 px-2.5 py-2 text-[11px] font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 cursor-pointer">
                        {uploading === `${key}-${idx}` ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : (
                          <Upload className="size-3.5" />
                        )}
                        Upload
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            uploadImage(key, idx, e.target.files?.[0]);
                            e.target.value = "";
                          }}
                        />
                      </label>
                    </div>
                  </div>
                )}
                {meta.fields.link && !logoOnly && (
                  <div>
                    <label className={labelCls}>{meta.fields.link}</label>
                    <input
                      type="text"
                      value={item.link || ""}
                      onChange={(e) => update(idx, { link: e.target.value })}
                      placeholder="https://..."
                      className={inputCls}
                    />
                    {item.link?.trim() && !safeLink(item.link) && (
                      <p className="mt-0.5 text-[10px] font-semibold text-red-600">
                        Not a valid link, so it won&apos;t be saved. Use https://…, a page like
                        /portal-listings, tel:… or mailto:…
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 text-xs text-blue-800">
        {only ? (
          <>
            This section appears on the home page of <b>all three templates</b>. It is shown once it
            is switched on and has at least one item. Click <b>Save</b> to publish.
          </>
        ) : (
          <>
        These sections appear on the home page of <b>all three templates</b>, in this order:
        Latest Properties (after the property listings), then Our Services → Business Verticals →
        Strategic Collaborations → Our Presence → Clients &amp; Partners. A section is shown only
        when it is switched on and has at least one item. Click <b>Save</b> to publish.
          </>
        )}
      </div>

      {!only && (
      <div className="flex flex-wrap gap-1.5">
        {SECTION_TABS.map(({ key, label, Icon }) => {
          const isActive = active === key;
          const count = key === "latestProperties" ? null : sections[key].items.length;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setActive(key)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs border transition cursor-pointer ${
                isActive
                  ? "bg-slate-900 text-white border-slate-900 font-bold"
                  : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
              }`}
            >
              <Icon className="size-3.5" />
              {label}
              {count !== null && (
                <span
                  className={`rounded-full px-1.5 text-[10px] font-bold ${
                    isActive ? "bg-white/20" : "bg-slate-100 text-slate-500"
                  }`}
                >
                  {count}
                </span>
              )}
              {!sections[key].enabled && <EyeOff className="size-3 opacity-60" />}
            </button>
          );
        })}
      </div>
      )}

      {active === "latestProperties" ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Latest Properties (For Sale / For Rent)</h3>
              <p className="text-xs text-slate-500">
                Filled automatically with your newest published properties from the CRM, with All, For Sale
                and For Rent tabs (All opens first). Nothing to add by hand: publish properties on the website and they
                show here.
              </p>
            </div>
            {toggle("latestProperties")}
          </div>
          {headingFields("latestProperties", DEFAULT_LATEST_SECTION.subtitle)}
          <div className="max-w-xs">
            <label className={labelCls}>Properties per tab</label>
            <select
              value={sections.latestProperties.limit || 6}
              onChange={(e) => setSection("latestProperties", { limit: Number(e.target.value) })}
              className={inputCls}
            >
              {[3, 6, 9, 12].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </div>
        </div>
      ) : (
        renderList(active)
      )}
    </div>
  );
}
