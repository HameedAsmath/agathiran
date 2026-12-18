"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

/** Long lists get "Select all" from this many options… */
export const SELECT_ALL_FROM = 5;
/** …and fold away (accordion) above this many. */
export const COLLAPSE_ABOVE = 8;

/**
 * Shared frame for checkbox groups: legend, "n selected", Select all / Clear,
 * and an accordion for long lists (closed by default, opens when there's an error).
 * The legend stays a real <legend>, so screen readers still hear a labelled group.
 */
export function OptionGroup({
  legend,
  hint,
  error,
  total,
  selectedCount,
  selectedLabels,
  onSelectAll,
  onClear,
  showSelectAll,
  collapsible,
  defaultOpen,
  children,
}: {
  legend: string;
  hint?: string;
  error?: string;
  total: number;
  selectedCount: number;
  /** Shown next to the header while the group is closed. */
  selectedLabels?: string[];
  onSelectAll: () => void;
  onClear: () => void;
  showSelectAll: boolean;
  collapsible: boolean;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const t = useTranslations("common");
  const id = React.useId();
  const [open, setOpen] = React.useState(Boolean(defaultOpen) || !collapsible);
  const isOpen = open || Boolean(error);
  const allSelected = total > 0 && selectedCount === total;

  return (
    <fieldset
      aria-describedby={[hint ? `${id}-hint` : "", error ? `${id}-err` : ""].join(" ").trim() || undefined}
      // min-w-0: fieldsets otherwise refuse to shrink below their content (long summaries overflow).
      className={cn("min-w-0", collapsible && "rounded-xl border bg-card")}
    >
      {/* The group's accessible name; the visible title below is the same text. */}
      <legend className="sr-only">{legend}</legend>
      <div className={cn("flex flex-wrap items-center gap-x-3 gap-y-1", collapsible && "px-3 py-2")}>
        <span aria-hidden="true" className="text-base font-semibold">
          {legend}
        </span>
        {selectedCount > 0 ? (
          <span className="rounded-full bg-primary-soft px-2 text-sm font-semibold leading-6 text-primary">
            {allSelected ? t("allSelected") : t("nSelected", { count: selectedCount })}
          </span>
        ) : null}
        <span className="ml-auto flex items-center gap-1">
          {showSelectAll && isOpen ? (
            <button
              type="button"
              onClick={allSelected ? onClear : onSelectAll}
              className="min-h-9 rounded-md px-2 text-sm font-medium text-primary underline-offset-4 hover:underline"
            >
              {allSelected ? t("clearAll") : t("selectAll")}
            </button>
          ) : null}
          {collapsible ? (
            <button
              type="button"
              onClick={() => setOpen((o) => !o)}
              aria-expanded={isOpen}
              aria-controls={`${id}-body`}
              className="inline-flex min-h-9 items-center gap-1 rounded-md px-2 text-sm font-medium hover:bg-secondary"
            >
              {isOpen ? t("hideOptions") : t("showOptions", { count: total })}
              <ChevronDown className={cn("size-4 transition-transform", isOpen && "rotate-180")} aria-hidden="true" />
            </button>
          ) : null}
        </span>
      </div>
      {hint && isOpen ? (
        <p id={`${id}-hint`} className={cn("mt-1 text-sm text-muted-foreground", collapsible && "px-3")}>
          {hint}
        </p>
      ) : null}
      {!isOpen && selectedLabels?.length ? (
        <p className="truncate px-3 pb-2 text-sm text-muted-foreground">{selectedLabels.join(", ")}</p>
      ) : null}
      <div id={`${id}-body`} hidden={!isOpen} className={cn(collapsible && "border-t px-3 pb-3")}>
        {children}
      </div>
      {error ? (
        <p id={`${id}-err`} role="alert" className={cn("mt-2 text-sm font-medium text-destructive", collapsible && "px-3 pb-2")}>
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
