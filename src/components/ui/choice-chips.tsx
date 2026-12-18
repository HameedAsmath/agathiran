"use client";

import * as React from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { COLLAPSE_ABOVE, OptionGroup, SELECT_ALL_FROM } from "./option-group";

export type ChipOption<V extends string | number> = { value: V; label: string; description?: string; lang?: string };

/**
 * Multi-select as a group of real checkboxes styled as large chips/cards.
 * Keyboard: Tab to each, Space to toggle. Screen readers hear a labelled group.
 */
export function ChoiceChips<V extends string | number>({
  legend,
  hint,
  error,
  options,
  value,
  onChange,
  layout = "chips",
  name,
  selectAll = "auto",
  collapsible = "auto",
  defaultOpen,
}: {
  legend: string;
  hint?: string;
  error?: string;
  options: ChipOption<V>[];
  value: V[];
  onChange: (next: V[]) => void;
  layout?: "chips" | "cards";
  name: string;
  /** "Select all / Clear" — automatic for 5+ options; turn off where the list has its own "All". */
  selectAll?: boolean | "auto";
  /** Fold long lists into an accordion — automatic above 8 options. */
  collapsible?: boolean | "auto";
  defaultOpen?: boolean;
}) {
  const toggle = (v: V) => onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v]);
  const selected = options.filter((o) => value.includes(o.value));

  return (
    <OptionGroup
      legend={legend}
      hint={hint}
      error={error}
      total={options.length}
      selectedCount={selected.length}
      selectedLabels={selected.map((o) => o.label)}
      onSelectAll={() => onChange(options.map((o) => o.value))}
      onClear={() => onChange([])}
      showSelectAll={selectAll === "auto" ? options.length >= SELECT_ALL_FROM : selectAll}
      collapsible={collapsible === "auto" ? options.length > COLLAPSE_ABOVE : collapsible}
      defaultOpen={defaultOpen ?? false}
    >
      <div className={cn("mt-3", layout === "cards" ? "grid gap-2.5 sm:grid-cols-2" : "flex flex-wrap gap-2")}>
        {options.map((o) => {
          const checked = value.includes(o.value);
          return (
            <label
              key={String(o.value)}
              lang={o.lang}
              className={cn(
                "relative flex cursor-pointer items-start gap-3 rounded-xl border-2 transition-colors",
                "has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring",
                layout === "cards" ? "p-4" : "min-h-11 items-center px-4 py-2",
                checked ? "border-primary bg-primary-soft" : "border-input bg-card hover:bg-secondary",
              )}
            >
              <input type="checkbox" name={name} className="sr-only" checked={checked} onChange={() => toggle(o.value)} />
              <span
                aria-hidden="true"
                className={cn(
                  "flex size-5 shrink-0 items-center justify-center rounded-[5px] border-2",
                  layout === "cards" && "mt-0.5",
                  checked ? "border-primary bg-primary text-primary-foreground" : "border-input",
                )}
              >
                {checked ? <Check className="size-3.5" strokeWidth={3} /> : null}
              </span>
              <span className="flex flex-col">
                <span className="font-medium">{o.label}</span>
                {o.description ? <span className="text-sm text-muted-foreground">{o.description}</span> : null}
              </span>
            </label>
          );
        })}
      </div>
    </OptionGroup>
  );
}

/** Single on/off option rendered as a large tappable row. */
export function ToggleRow({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label
      className={cn(
        "flex cursor-pointer items-start gap-3 rounded-xl border-2 p-4 transition-colors",
        "has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring",
        checked ? "border-primary bg-primary-soft" : "border-input bg-card hover:bg-secondary",
      )}
    >
      <input type="checkbox" className="sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span
        aria-hidden="true"
        className={cn(
          "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-[5px] border-2",
          checked ? "border-primary bg-primary text-primary-foreground" : "border-input",
        )}
      >
        {checked ? <Check className="size-3.5" strokeWidth={3} /> : null}
      </span>
      <span className="flex min-w-0 flex-col [overflow-wrap:anywhere]">
        <span className="font-medium">{label}</span>
        {description ? <span className="text-sm text-muted-foreground">{description}</span> : null}
      </span>
    </label>
  );
}
