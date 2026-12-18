"use client";

import * as React from "react";
import { Check, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";

export type SearchOption<V extends string | number> = { value: V; label: string; keywords?: string };

/**
 * Search-and-select for long lists (e.g. 38 districts).
 * Accessible without a custom combobox: a labelled search box filters a group of real
 * checkboxes, and chosen items appear as removable chips. Works by touch, mouse and keyboard.
 */
export function SearchMultiSelect<V extends string | number>({
  legend,
  hint,
  searchLabel,
  searchPlaceholder,
  noResults,
  removeLabel,
  options,
  value,
  onChange,
  name,
}: {
  legend: string;
  hint?: string;
  searchLabel: string;
  searchPlaceholder?: string;
  noResults: string;
  /** e.g. "Remove {label}" — `{label}` is replaced. */
  removeLabel: string;
  options: SearchOption<V>[];
  value: V[];
  onChange: (next: V[]) => void;
  name: string;
}) {
  const id = React.useId();
  const [query, setQuery] = React.useState("");
  const q = query.trim().toLowerCase();
  const shown = q
    ? options.filter((o) => o.label.toLowerCase().includes(q) || (o.keywords ?? "").toLowerCase().includes(q))
    : options;
  const selected = options.filter((o) => value.includes(o.value));
  const toggle = (v: V) => onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v]);

  return (
    <fieldset aria-describedby={hint ? `${id}-hint` : undefined} className="space-y-3">
      <legend className="text-base font-semibold">{legend}</legend>
      {hint ? (
        <p id={`${id}-hint`} className="-mt-1 text-sm text-muted-foreground">
          {hint}
        </p>
      ) : null}

      {selected.length ? (
        <ul className="flex flex-wrap gap-2" aria-label={legend}>
          {selected.map((o) => (
            <li key={String(o.value)}>
              <button
                type="button"
                onClick={() => toggle(o.value)}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-full border-2 border-primary bg-primary-soft px-3 text-sm font-medium"
                aria-label={removeLabel.replace("{label}", o.label)}
              >
                {o.label} <X className="size-4" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      <div className="relative">
        <label htmlFor={`${id}-search`} className="sr-only">
          {searchLabel}
        </label>
        <Search className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <input
          id={`${id}-search`}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={searchPlaceholder}
          autoComplete="off"
          aria-controls={`${id}-list`}
          className="flex min-h-12 w-full rounded-lg border-2 border-input bg-card py-2 pl-10 pr-3 text-base focus-visible:border-ring focus-visible:outline-3 focus-visible:outline-offset-1 focus-visible:outline-ring/40"
        />
      </div>

      <div id={`${id}-list`} className="max-h-64 overflow-y-auto rounded-lg border" role="group" aria-label={searchLabel}>
        {shown.length === 0 ? (
          <p className="p-3 text-sm text-muted-foreground" role="status">
            {noResults}
          </p>
        ) : (
          shown.map((o) => {
            const checked = value.includes(o.value);
            return (
              <label
                key={String(o.value)}
                className={cn(
                  "flex min-h-11 cursor-pointer items-center gap-3 border-b px-3 py-2 last:border-0",
                  "has-[:focus-visible]:outline-3 has-[:focus-visible]:-outline-offset-2 has-[:focus-visible]:outline-ring",
                  checked ? "bg-primary-soft" : "hover:bg-secondary",
                )}
              >
                <input type="checkbox" name={name} className="sr-only" checked={checked} onChange={() => toggle(o.value)} />
                <span
                  aria-hidden="true"
                  className={cn(
                    "flex size-5 shrink-0 items-center justify-center rounded-[5px] border-2",
                    checked ? "border-primary bg-primary text-primary-foreground" : "border-input",
                  )}
                >
                  {checked ? <Check className="size-3.5" strokeWidth={3} /> : null}
                </span>
                <span>{o.label}</span>
              </label>
            );
          })
        )}
      </div>
    </fieldset>
  );
}
