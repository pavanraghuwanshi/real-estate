"use client";

/**
 * A styled dropdown for the public website, used instead of the browser's
 * native <select> (whose open list cannot be styled). The list opens in a
 * portal, so it is never clipped by a parent with overflow hidden.
 *
 * Keyboard: Enter / Space / ArrowDown open it; ArrowUp / ArrowDown / Home /
 * End move; Enter selects; Escape closes; typing a letter jumps to the first
 * option starting with it.
 */

import React, { useId, useRef, useState } from "react";
import * as Popover from "@radix-ui/react-popover";
import { Check, ChevronDown } from "lucide-react";

export interface StyledSelectOption {
  value: string;
  label: string;
}

interface StyledSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: StyledSelectOption[];
  /** Shown when no option matches the value. */
  placeholder?: string;
  ariaLabel?: string;
  /**
   * "bare": text only, for fields that already have their own box (filter bar).
   * "boxed": a full bordered control (forms, sort menus).
   */
  variant?: "bare" | "boxed";
  className?: string;
  /** Adds a hidden input so the browser's form validation still requires a choice. */
  required?: boolean;
  name?: string;
  id?: string;
}

export function StyledSelect({
  value,
  onChange,
  options,
  placeholder = "Select",
  ariaLabel,
  variant = "boxed",
  className = "",
  required,
  name,
  id,
}: StyledSelectProps) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const listRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const optionIdPrefix = `ss${useId().replace(/:/g, "")}`;

  const selectedIndex = options.findIndex((o) => o.value === value);
  const selected = selectedIndex >= 0 ? options[selectedIndex] : undefined;

  const openList = (nextOpen: boolean) => {
    if (nextOpen) setActiveIndex(selectedIndex >= 0 ? selectedIndex : 0);
    setOpen(nextOpen);
  };

  const choose = (index: number) => {
    const option = options[index];
    if (!option) return;
    onChange(option.value);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const moveTo = (index: number) => {
    if (!options.length) return;
    const next = (index + options.length) % options.length;
    setActiveIndex(next);
    listRef.current
      ?.querySelector<HTMLElement>(`[data-index="${next}"]`)
      ?.scrollIntoView({ block: "nearest" });
  };

  const onListKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      moveTo(activeIndex + 1);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      moveTo(activeIndex - 1);
    } else if (e.key === "Home") {
      e.preventDefault();
      moveTo(0);
    } else if (e.key === "End") {
      e.preventDefault();
      moveTo(options.length - 1);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      choose(activeIndex);
    } else if (e.key === "Tab") {
      setOpen(false);
    } else if (e.key.length === 1 && /\S/.test(e.key)) {
      const letter = e.key.toLowerCase();
      const start = activeIndex + 1;
      for (let i = 0; i < options.length; i += 1) {
        const index = (start + i) % options.length;
        if (options[index].label.toLowerCase().startsWith(letter)) {
          moveTo(index);
          break;
        }
      }
    }
  };

  const triggerCls =
    variant === "bare"
      ? "group flex w-full items-center justify-between gap-2 bg-transparent text-left text-sm font-semibold text-slate-900 focus:outline-none cursor-pointer"
      : "group flex w-full items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-left text-sm font-semibold text-slate-900 shadow-sm transition-all hover:border-slate-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/15 data-[state=open]:border-slate-900 data-[state=open]:ring-2 data-[state=open]:ring-slate-900/10 cursor-pointer";

  return (
    <Popover.Root open={open} onOpenChange={openList}>
      <Popover.Trigger asChild>
        <button
          ref={triggerRef}
          id={id}
          type="button"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-label={ariaLabel}
          onKeyDown={(e) => {
            if (!open && e.key === "ArrowDown") {
              e.preventDefault();
              openList(true);
            }
          }}
          className={`${triggerCls} ${className}`}
        >
          <span className={`truncate ${selected ? "" : "font-medium text-slate-400"}`}>
            {selected ? selected.label : placeholder}
          </span>
          <ChevronDown
            className="size-4 shrink-0 text-slate-400 transition-transform duration-200 group-hover:text-slate-700 group-data-[state=open]:rotate-180 group-data-[state=open]:text-slate-900"
            aria-hidden="true"
          />
        </button>
      </Popover.Trigger>

      {required && (
        <input
          tabIndex={-1}
          aria-hidden="true"
          required
          name={name}
          value={value}
          onChange={() => {}}
          onFocus={() => triggerRef.current?.focus()}
          className="pointer-events-none absolute h-px w-px opacity-0"
        />
      )}

      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={10}
          collisionPadding={12}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            listRef.current?.focus();
            listRef.current
              ?.querySelector<HTMLElement>(`[data-index="${activeIndex}"]`)
              ?.scrollIntoView({ block: "nearest" });
          }}
          className="styled-select-panel z-[9999] min-w-[var(--radix-popover-trigger-width)] max-w-[min(22rem,calc(100vw-24px))] overflow-hidden rounded-2xl border border-slate-200/80 bg-white/95 p-1.5 shadow-[0_24px_60px_-18px_rgba(15,23,42,0.35)] backdrop-blur-xl"
        >
          <div
            ref={listRef}
            role="listbox"
            tabIndex={-1}
            aria-label={ariaLabel}
            aria-activedescendant={activeIndex >= 0 ? `${optionIdPrefix}-opt-${activeIndex}` : undefined}
            onKeyDown={onListKeyDown}
            className="max-h-72 overflow-y-auto overscroll-contain focus:outline-none [scrollbar-width:thin]"
          >
            {options.map((option, index) => {
              const isSelected = option.value === value;
              const isActive = index === activeIndex;
              return (
                <div
                  key={`${option.value}-${index}`}
                  id={`${optionIdPrefix}-opt-${index}`}
                  data-index={index}
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => choose(index)}
                  className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors ${
                    isSelected
                      ? "bg-slate-900 font-semibold text-white"
                      : isActive
                        ? "bg-slate-100 font-medium text-slate-900"
                        : "font-medium text-slate-600"
                  }`}
                >
                  <span className="truncate">{option.label}</span>
                  {isSelected && <Check className="size-4 shrink-0" aria-hidden="true" />}
                </div>
              );
            })}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
