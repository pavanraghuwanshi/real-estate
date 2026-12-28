"use client";

/**
 * "Available types" of the project form: up to 8 kinds of flats, shops,
 * offices, plots… Every field has its own "Show on website" tick, and staff
 * can add details of their own to each type.
 */

import React from "react";
import { Building2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  AREA_TYPES,
  AVAILABILITY_OPTIONS,
  MAX_PROJECT_TYPES,
  TYPE_FIELDS,
  type LabelValue,
  type ProjectConfiguration,
  type TypeField,
} from "@/lib/projectContent";
import type { ProjectFormOptions } from "@/lib/projectDetailsForm";
import { RowList, Select, TextField, WebsiteTick, inputClass, smallButton, type Tick } from "./projectFormFields";

const QUICK_TYPES: Array<[name: string, kind: string]> = [
  ["1 BHK", "Flat"],
  ["2 BHK", "Flat"],
  ["3 BHK", "Flat"],
  ["4 BHK", "Flat"],
  ["Shop", "Commercial"],
  ["Office", "Commercial"],
  ["Showroom", "Commercial"],
  ["Plot", "Plot"],
];
const KINDS = ["Flat", "Villa", "Bungalow", "Row house", "Penthouse", "Studio", "Commercial", "Plot", "Warehouse", "Industrial"];
const EXTRA_LABELS = ["Bedrooms", "Bathrooms", "Balconies", "Parking", "Facing", "Floor", "Frontage", "Ceiling height", "Monthly rent", "Maintenance"];
const MAX_EXTRAS = 12;

const blankType = (name = "", kind = ""): ProjectConfiguration => ({
  name,
  kind,
  areaType: "Carpet area",
  area: "",
  showPrice: true,
  towerFloor: "",
  availability: "Available",
  totalUnits: "",
  availableUnits: "",
  details: "",
  extras: [],
  show: Object.fromEntries(TYPE_FIELDS.map((f) => [f, true])) as Record<TypeField, boolean>,
  showOnWebsite: true,
});

export function ProjectTypesField({
  value,
  onChange,
  inventory,
}: {
  value: ProjectConfiguration[];
  onChange: (rows: ProjectConfiguration[]) => void;
  inventory: ProjectFormOptions["inventory"];
}) {
  const full = value.length >= MAX_PROJECT_TYPES;

  const addInventory = () => {
    const kept = value.filter((r) => r.name.trim() || r.kind.trim());
    const have = new Set(kept.map((r) => r.name.trim().toLowerCase()));
    const missing = inventory.filter((r) => r.name && !have.has(r.name.toLowerCase()));
    if (!missing.length) {
      toast.info("Every unit type from the inventory is already listed.");
      return;
    }
    const added = missing.slice(0, Math.max(0, MAX_PROJECT_TYPES - kept.length));
    // CRM prices stay hidden until someone approves them
    if (added.length) onChange([...kept, ...added.map((r) => ({ ...blankType(), ...r, showPrice: false }))]);
    if (added.length < missing.length) {
      toast.warning(`${added.length} added. ${missing.length - added.length} left out: ${MAX_PROJECT_TYPES} types is the limit.`);
    } else {
      toast.success(`${added.length} added. Tick “Show on website” at the prices you approve.`);
    }
  };

  return (
    <div className="space-y-3 rounded-xl border border-blue-200 bg-blue-50/40 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Building2 className="size-4 text-blue-600" />
          <div>
            <h4 className="text-xs font-bold text-slate-800">
              Available types ({value.length} of {MAX_PROJECT_TYPES})
            </h4>
            <p className="text-[11px] text-slate-500">
              Flats, shops, offices, plots: area, number of units, price. Only ticked fields appear on the website.
            </p>
          </div>
        </div>
        {inventory.length > 0 && (
          <button type="button" onClick={addInventory} disabled={full} className={smallButton}>
            Add from unit inventory
          </button>
        )}
      </div>

      {!full && (
        <div className="flex flex-wrap gap-1.5">
          {QUICK_TYPES.map(([name, kind]) => (
            <button key={name} type="button" onClick={() => onChange([...value, blankType(name, kind)])} className={smallButton}>
              <Plus className="size-3" /> {name}
            </button>
          ))}
        </div>
      )}

      <RowList
        rows={value}
        onChange={onChange}
        blank={blankType()}
        addLabel="Add another type"
        empty="No types yet. Pick one above, or add your own."
        max={MAX_PROJECT_TYPES}
        rowTick="Show this type on website"
        gridClass="sm:grid-cols-2"
      >
        {(row, setRow) => {
          const tick = (field: TypeField): Tick => ({
            checked: row.show[field],
            onChange: (checked) => setRow({ show: { ...row.show, [field]: checked } }),
          });
          const setExtra = (i: number, patch: Partial<LabelValue>) =>
            setRow({ extras: row.extras.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
          return (
            <>
              <TextField
                label="Type name"
                placeholder="e.g. 2 BHK, Ground floor shop"
                hint={row.name.trim() || row.kind.trim() ? undefined : "Needed: a type without a name is not saved."}
                value={row.name}
                onChange={(name) => setRow({ name })}
              />
              <TextField
                label="Used as"
                tick={tick("kind")}
                placeholder="e.g. Flat, Commercial"
                suggestions={KINDS}
                value={row.kind}
                onChange={(kind) => setRow({ kind })}
              />
              <TextField
                label="Area"
                tick={tick("area")}
                placeholder="e.g. 850 – 920 sq.ft"
                value={row.area}
                onChange={(area) => setRow({ area })}
              />
              <Select label="Area type" value={row.areaType} onChange={(areaType) => setRow({ areaType })} options={[...AREA_TYPES]} />
              <TextField
                label="Total count"
                tick={tick("totalUnits")}
                type="number"
                min={0}
                placeholder="e.g. 40"
                value={row.totalUnits}
                onChange={(totalUnits) => setRow({ totalUnits })}
              />
              <TextField
                label="Available count"
                tick={tick("availableUnits")}
                type="number"
                min={0}
                placeholder="e.g. 12"
                value={row.availableUnits}
                onChange={(availableUnits) => setRow({ availableUnits })}
              />
              <TextField
                label="Price from (₹)"
                tick={{ checked: row.showPrice, onChange: (showPrice) => setRow({ showPrice }) }}
                type="number"
                min={0}
                value={row.price ? String(row.price) : ""}
                onChange={(v) => setRow({ price: v ? Number(v) : undefined })}
              />
              <Select
                label="Availability"
                tick={tick("availability")}
                value={row.availability}
                onChange={(availability) => setRow({ availability })}
                options={[...AVAILABILITY_OPTIONS]}
              />
              <TextField
                label="Tower / floor"
                tick={tick("towerFloor")}
                wide
                placeholder="e.g. Tower A, 2–14"
                value={row.towerFloor}
                onChange={(towerFloor) => setRow({ towerFloor })}
              />
              <TextField
                label="Details"
                tick={tick("details")}
                multiline={2}
                placeholder="e.g. Road-facing shops with separate entrance"
                value={row.details}
                onChange={(details) => setRow({ details })}
              />
              <div className="space-y-2 sm:col-span-2">
                {row.extras.map((x, i) => (
                  <div key={i} className="flex flex-wrap items-center gap-2">
                    <input
                      aria-label="Name of the detail"
                      placeholder="e.g. Parking"
                      list="project-type-extras"
                      value={x.label}
                      onChange={(e) => setExtra(i, { label: e.target.value })}
                      className={`${inputClass} !w-auto min-w-0 flex-1 basis-32`}
                    />
                    <input
                      aria-label="Value of the detail"
                      placeholder="e.g. 1 covered"
                      value={x.value}
                      onChange={(e) => setExtra(i, { value: e.target.value })}
                      className={`${inputClass} !w-auto min-w-0 flex-1 basis-32`}
                    />
                    <WebsiteTick
                      label={x.label || `detail ${i + 1}`}
                      tick={{ checked: x.showOnWebsite, onChange: (showOnWebsite) => setExtra(i, { showOnWebsite }) }}
                    />
                    <button
                      type="button"
                      aria-label={`Remove ${x.label || `detail ${i + 1}`}`}
                      onClick={() => setRow({ extras: row.extras.filter((_, j) => j !== i) })}
                      className="rounded p-1.5 text-slate-500 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                ))}
                {row.extras.length < MAX_EXTRAS && (
                  <button
                    type="button"
                    onClick={() => setRow({ extras: [...row.extras, { label: "", value: "", showOnWebsite: true }] })}
                    className={smallButton}
                  >
                    <Plus className="size-3.5" /> Add any other detail
                  </button>
                )}
              </div>
            </>
          );
        }}
      </RowList>
      <datalist id="project-type-extras">
        {EXTRA_LABELS.map((l) => (
          <option key={l} value={l} />
        ))}
      </datalist>
    </div>
  );
}
