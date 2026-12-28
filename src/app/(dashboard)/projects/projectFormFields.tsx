"use client";

/** Small form controls of the detailed part of the project form. */

import React, { useId, useState } from "react";
import { ArrowDown, ArrowUp, ChevronDown, ExternalLink, Loader2, Plus, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { uploadFileWithProgress } from "@/lib/uploadWithProgress";

export const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20";
export const smallButton =
  "inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-slate-500 disabled:opacity-50 cursor-pointer";

/** State of one field's "Show on website" tick. */
export interface Tick {
  checked: boolean;
  onChange: (v: boolean) => void;
}

export function WebsiteTick({ tick, label, text = "Show on website" }: { tick: Tick; label: string; text?: string }) {
  return (
    <label className="inline-flex shrink-0 cursor-pointer select-none items-center gap-1 text-[11px] font-medium text-slate-600">
      <input
        type="checkbox"
        checked={tick.checked}
        onChange={(e) => tick.onChange(e.target.checked)}
        aria-label={`${text}: ${label}`}
        className="size-3.5 accent-blue-600"
      />
      {text}
    </label>
  );
}

/** Label line above a control, with the website tick on the right. */
export function FieldLabel({
  tick,
  htmlFor,
  children,
}: {
  tick?: Tick;
  htmlFor?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="mb-1 flex items-end justify-between gap-2">
      <label htmlFor={htmlFor} className="text-xs font-semibold text-slate-700">
        {children}
      </label>
      {tick && <WebsiteTick tick={tick} label={React.Children.toArray(children).join("")} />}
    </div>
  );
}

/** Collapsible part of the project form. */
export function Section({
  title,
  hint,
  open,
  children,
}: {
  title: string;
  hint?: string;
  open?: boolean;
  children: React.ReactNode;
}) {
  return (
    <details open={open} className="group rounded-xl border border-slate-200 bg-white">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-3.5 py-3 [&::-webkit-details-marker]:hidden">
        <span>
          <span className="block text-xs font-bold text-slate-800">{title}</span>
          {hint && <span className="block text-[11px] text-slate-500">{hint}</span>}
        </span>
        <ChevronDown className="size-4 shrink-0 text-slate-500 transition-transform group-open:rotate-180" />
      </summary>
      <div className="space-y-4 border-t border-slate-100 p-3.5">{children}</div>
    </details>
  );
}

export function SubTitle({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
      <h4 className="text-xs font-bold text-slate-800">{children}</h4>
      {action}
    </div>
  );
}

export function Field({
  label,
  hint,
  wide,
  tick,
  id,
  children,
}: {
  label: string;
  hint?: string;
  wide?: boolean;
  tick?: Tick;
  id: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`min-w-0 ${wide ? "sm:col-span-2" : ""}`}>
      <FieldLabel tick={tick} htmlFor={id}>
        {label}
      </FieldLabel>
      {children}
      {hint && <p className="mt-1 text-[11px] text-slate-500">{hint}</p>}
    </div>
  );
}

export function TextField({
  label,
  hint,
  wide,
  value,
  onChange,
  multiline,
  suggestions,
  tick,
  ...rest
}: {
  label: string;
  tick?: Tick;
  hint?: string;
  wide?: boolean;
  value: string;
  onChange: (v: string) => void;
  /** Number of rows; makes it a text area. */
  multiline?: number;
  suggestions?: string[];
  placeholder?: string;
  type?: string;
  min?: number;
}) {
  const id = useId();
  const listId = `${id}-list`;
  return (
    <Field id={id} tick={tick} label={label} hint={hint} wide={wide || Boolean(multiline)}>
      {multiline ? (
        <textarea
          id={id}
          rows={multiline}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={rest.placeholder}
          className={inputClass}
        />
      ) : (
        <>
          <input
            {...rest}
            id={id}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            list={suggestions?.length ? listId : undefined}
            className={inputClass}
          />
          {suggestions && suggestions.length > 0 && (
            <datalist id={listId}>
              {suggestions.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          )}
        </>
      )}
    </Field>
  );
}

/** One entry per line. Keeps what is typed; blank lines are dropped when saving. */
export function LinesField(props: {
  label: string;
  tick?: Tick;
  hint?: string;
  rows?: number;
  value: string[];
  onChange: (v: string[]) => void;
  placeholder?: string;
}) {
  return (
    <TextField
      label={props.label}
      tick={props.tick}
      hint={props.hint || "One per line."}
      multiline={props.rows || 5}
      value={props.value.join("\n")}
      onChange={(v) => props.onChange(v.split("\n"))}
      placeholder={props.placeholder}
    />
  );
}

export function Toggle({
  label,
  hint,
  checked,
  onChange,
  disabled,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <label className={`flex items-start gap-2.5 ${disabled ? "opacity-60" : "cursor-pointer"}`}>
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 size-4 shrink-0 accent-blue-600"
      />
      <span>
        <span className="block text-xs font-medium text-slate-800">{label}</span>
        {hint && <span className="block text-[11px] text-slate-500">{hint}</span>}
      </span>
    </label>
  );
}

const isImage = (accept: string) => accept.startsWith("image");

/** Upload or replace one file; the saved link can also be pasted. */
export function FileField({
  label,
  value,
  onChange,
  accept,
  tick,
}: {
  label: string;
  tick?: Tick;
  value: string;
  onChange: (url: string) => void;
  accept: "image/*" | "application/pdf" | "application/pdf,image/*";
}) {
  const [progress, setProgress] = useState<number | null>(null);
  const upload = async (file: File | undefined) => {
    if (!file) return;
    setProgress(0);
    try {
      onChange((await uploadFileWithProgress(file, setProgress)).fileUrl);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setProgress(null);
    }
  };
  return (
    <div className="min-w-0">
      <FieldLabel tick={tick}>{label}</FieldLabel>
      <div className="flex flex-wrap items-center gap-2">
        {value && isImage(accept) && (
          <img src={value} alt="" className="h-10 w-14 rounded border border-slate-200 object-cover" />
        )}
        {value && !isImage(accept) && (
          <a
            href={value}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
          >
            Open file <ExternalLink className="size-3" />
          </a>
        )}
        <label className={`${smallButton} focus-within:ring-2 focus-within:ring-blue-500/30`}>
          {progress === null ? <Upload className="size-3.5" /> : <Loader2 className="size-3.5 animate-spin" />}
          {progress === null ? (value ? "Replace" : "Upload") : `${progress}%`}
          <input
            type="file"
            accept={accept}
            disabled={progress !== null}
            className="sr-only"
            onChange={(e) => {
              void upload(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </label>
        {value && (
          <button type="button" onClick={() => onChange("")} className="text-xs font-semibold text-red-600 cursor-pointer">
            Remove
          </button>
        )}
      </div>
    </div>
  );
}

/** Upload several pictures at once. */
export function MultiUpload({ onUploaded }: { onUploaded: (urls: string[]) => void }) {
  const [busy, setBusy] = useState("");
  const upload = async (files: File[]) => {
    const urls: string[] = [];
    for (const [i, file] of files.entries()) {
      setBusy(`${i + 1} / ${files.length}`);
      try {
        urls.push((await uploadFileWithProgress(file)).fileUrl);
      } catch (err) {
        toast.error(`${file.name}: ${err instanceof Error ? err.message : "upload failed"}`);
      }
    }
    setBusy("");
    if (urls.length) onUploaded(urls);
  };
  return (
    <label className={smallButton}>
      {busy ? <Loader2 className="size-3.5 animate-spin" /> : <Upload className="size-3.5" />}
      {busy ? `Uploading ${busy}` : "Upload pictures"}
      <input
        type="file"
        accept="image/*"
        multiple
        disabled={Boolean(busy)}
        className="sr-only"
        onChange={(e) => {
          const files = Array.from(e.target.files || []);
          e.target.value = "";
          void upload(files);
        }}
      />
    </label>
  );
}

/** Editable list; every row has its own website tick, and can be moved or removed. */
export function RowList<T extends { showOnWebsite: boolean }>({
  rows,
  onChange,
  blank,
  addLabel,
  empty,
  max,
  rowTick,
  gridClass = "sm:grid-cols-2 lg:grid-cols-4",
  children,
}: {
  rows: T[];
  onChange: (rows: T[]) => void;
  blank: T;
  addLabel: string;
  empty: string;
  /** No more rows can be added from here on. */
  max?: number;
  /** Text of the row's own tick, when its fields have ticks too. */
  rowTick?: string;
  gridClass?: string;
  children: (row: T, set: (patch: Partial<T>) => void) => React.ReactNode;
}) {
  const move = (from: number, to: number) => {
    const next = [...rows];
    next.splice(to, 0, ...next.splice(from, 1));
    onChange(next);
  };
  const icon =
    "rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-30 cursor-pointer";
  return (
    <div className="space-y-3">
      {rows.length === 0 && <p className="text-xs text-slate-500">{empty}</p>}
      {rows.map((row, i) => (
        <div key={i} className="flex gap-2 rounded-lg border border-slate-200 bg-white p-3">
          <div className="min-w-0 flex-1 space-y-2.5">
            <WebsiteTick
              label={`row ${i + 1}`}
              text={rowTick}
              tick={{
                checked: row.showOnWebsite,
                onChange: (showOnWebsite) => onChange(rows.map((r, j) => (j === i ? { ...r, showOnWebsite } : r))),
              }}
            />
            <div className={`grid gap-3 ${gridClass}`}>
              {children(row, (patch) => onChange(rows.map((r, j) => (j === i ? { ...r, ...patch } : r))))}
            </div>
          </div>
          <div className="flex shrink-0 flex-col">
            <button type="button" aria-label="Move up" disabled={i === 0} onClick={() => move(i, i - 1)} className={icon}>
              <ArrowUp className="size-4" />
            </button>
            <button
              type="button"
              aria-label="Move down"
              disabled={i === rows.length - 1}
              onClick={() => move(i, i + 1)}
              className={icon}
            >
              <ArrowDown className="size-4" />
            </button>
            <button
              type="button"
              aria-label="Remove"
              onClick={() => onChange(rows.filter((_, j) => j !== i))}
              className={`${icon} hover:!text-red-600`}
            >
              <Trash2 className="size-4" />
            </button>
          </div>
        </div>
      ))}
      {(max === undefined || rows.length < max) && (
        <button type="button" onClick={() => onChange([...rows, { ...blank }])} className={smallButton}>
          <Plus className="size-3.5" /> {addLabel}
        </button>
      )}
    </div>
  );
}

export function Select({
  label,
  value,
  onChange,
  options,
  hint,
  tick,
}: {
  label: string;
  tick?: Tick;
  value: string;
  onChange: (v: string) => void;
  options: Array<string | { value: string; label: string }>;
  hint?: string;
}) {
  const id = useId();
  return (
    <Field id={id} tick={tick} label={label} hint={hint}>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={inputClass}>
        {options.map((o) => {
          const opt = typeof o === "string" ? { value: o, label: o } : o;
          return (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          );
        })}
      </select>
    </Field>
  );
}
