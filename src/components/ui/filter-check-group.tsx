"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { COLLAPSE_ABOVE, OptionGroup, SELECT_ALL_FROM } from "./option-group";

/**
 * Checkbox list for search/filter forms that submit with GET: real <input name=… value=…>
 * so the browser sends the choices, plus Select all / Clear and an accordion for long lists.
 */
export function FilterCheckGroup({
  name,
  legend,
  options,
  defaultValues,
  layout = "chips",
  collapsible = "auto",
}: {
  name: string;
  legend: string;
  options: Array<{ value: string; label: string }>;
  defaultValues: string[];
  layout?: "chips" | "list";
  collapsible?: boolean | "auto";
}) {
  const [values, setValues] = React.useState<string[]>(defaultValues);
  const toggle = (v: string) => setValues((cur) => (cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v]));
  const selected = options.filter((o) => values.includes(o.value));

  return (
    <OptionGroup
      legend={legend}
      total={options.length}
      selectedCount={selected.length}
      selectedLabels={selected.map((o) => o.label)}
      onSelectAll={() => setValues(options.map((o) => o.value))}
      onClear={() => setValues([])}
      showSelectAll={options.length >= SELECT_ALL_FROM}
      collapsible={collapsible === "auto" ? options.length > COLLAPSE_ABOVE : collapsible}
      defaultOpen={false}
    >
      <div className={cn("mt-2", layout === "chips" ? "flex flex-wrap gap-2" : "grid max-h-64 grid-cols-1 overflow-y-auto sm:grid-cols-2")}>
        {options.map((o) => (
          <label
            key={o.value}
            className={cn(
              "cursor-pointer has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring",
              layout === "chips"
                ? "inline-flex min-h-10 items-center rounded-full border-2 border-input bg-card px-3.5 text-sm font-medium hover:bg-secondary has-[:checked]:border-primary has-[:checked]:bg-primary-soft"
                : "flex min-h-10 items-center gap-2.5 rounded-md px-2 hover:bg-secondary",
            )}
          >
            <input
              type="checkbox"
              name={name}
              value={o.value}
              checked={values.includes(o.value)}
              onChange={() => toggle(o.value)}
              className={layout === "chips" ? "sr-only" : "size-5 accent-[var(--primary)]"}
            />
            <span>{o.label}</span>
          </label>
        ))}
      </div>
    </OptionGroup>
  );
}
