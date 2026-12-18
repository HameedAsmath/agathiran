import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export type Stat = { label: string; value: number | null | undefined; href?: string; hint?: string; icon?: LucideIcon; tone?: "default" | "attention" | "muted" };

/** Grid of big numbers. Every number can link to the filtered list behind it. */
export function StatGrid({ stats, className }: { stats: Stat[]; className?: string }) {
  return (
    <ul className={cn("grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4", className)}>
      {stats
        .filter((s) => s.value !== null && s.value !== undefined)
        .map((s) => {
          const body = (
            <>
              {s.icon ? <s.icon className="size-5 text-primary" aria-hidden="true" /> : null}
              <span className="text-3xl font-bold tabular-nums">{Number(s.value).toLocaleString("en-IN")}</span>
              <span className="text-sm font-medium leading-snug text-muted-foreground">{s.label}</span>
              {s.hint ? <span className="text-xs text-muted-foreground">{s.hint}</span> : null}
            </>
          );
          const cls = cn(
            "flex h-full flex-col gap-1.5 rounded-xl border p-4",
            s.tone === "attention" && Number(s.value) > 0 ? "border-accent bg-accent-soft" : "bg-card",
            s.href && "transition-shadow hover:shadow-md focus-visible:shadow-md",
          );
          return (
            <li key={s.label}>
              {s.href ? (
                <Link href={s.href} className={cls}>
                  {body}
                </Link>
              ) : (
                <div className={cls}>{body}</div>
              )}
            </li>
          );
        })}
    </ul>
  );
}

/**
 * Horizontal bars for one measure across categories (one hue, value printed at the bar end,
 * so identity never depends on colour). Optional second figure is shown as text only.
 */
export function BarList({
  items,
  valueLabel,
  secondaryLabel,
  empty,
}: {
  items: Array<{ key: string | number; label: string; value: number; secondary?: number; href?: string }>;
  valueLabel: string;
  secondaryLabel?: string;
  empty: string;
}) {
  if (!items.length) return <p className="text-muted-foreground">{empty}</p>;
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <ul className="space-y-3">
      {items.map((i) => {
        const row = (
          <>
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
              <span className="font-medium">{i.label}</span>
              <span className="text-sm tabular-nums text-muted-foreground">
                <span className="font-semibold text-foreground">{i.value}</span> {valueLabel}
                {secondaryLabel && i.secondary !== undefined ? ` · ${i.secondary} ${secondaryLabel}` : ""}
              </span>
            </div>
            <div className="mt-1.5 h-2.5 rounded-full bg-secondary" aria-hidden="true">
              <div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(2, (i.value / max) * 100)}%` }} />
            </div>
          </>
        );
        return (
          <li key={i.key}>
            {i.href ? (
              <Link href={i.href} className="block rounded-lg p-1 hover:bg-secondary">
                {row}
              </Link>
            ) : (
              <div className="p-1">{row}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Small column chart for one series over months (small multiples instead of a multi-colour chart).
 * Hover / focus shows the exact value; the same numbers are in the table below.
 */
export function MonthColumns({ title, points }: { title: string; points: Array<{ label: string; value: number }> }) {
  const max = Math.max(1, ...points.map((p) => p.value));
  return (
    <figure className="rounded-xl border bg-card p-4">
      <figcaption className="font-semibold">{title}</figcaption>
      <div className="mt-3 flex h-28 items-end gap-2 border-b" role="list">
        {points.map((p) => (
          <div key={p.label} role="listitem" className="group relative flex h-full flex-1 flex-col justify-end" tabIndex={0} aria-label={`${p.label}: ${p.value}`}>
            <span className="pointer-events-none absolute -top-1 left-1/2 -translate-x-1/2 -translate-y-full rounded-md bg-foreground px-1.5 py-0.5 text-xs font-semibold text-background opacity-0 transition-opacity group-hover:opacity-100 group-focus:opacity-100">
              {p.value}
            </span>
            <div
              className={cn("w-full rounded-t-[4px] bg-primary", p.value === 0 && "bg-border")}
              style={{ height: p.value === 0 ? "2px" : `${(p.value / max) * 100}%` }}
              aria-hidden="true"
            />
          </div>
        ))}
      </div>
      <div className="mt-1 flex gap-2 text-xs text-muted-foreground" aria-hidden="true">
        {points.map((p) => (
          <span key={p.label} className="flex-1 text-center">
            {p.label}
          </span>
        ))}
      </div>
    </figure>
  );
}

/**
 * Compact "label … number" list that skips zeros, so a quiet period doesn't fill the
 * screen with 0s. Each row can link to the list behind the number.
 */
export function FigureList({
  title,
  rows,
  empty,
  note,
}: {
  title: string;
  rows: Array<{ label: string; value: number | null | undefined; href?: string; attention?: boolean }>;
  empty: string;
  note?: string;
}) {
  const shown = rows.filter((r) => Number(r.value ?? 0) > 0);
  return (
    <section className="rounded-xl border bg-card">
      <h3 className="border-b px-4 py-3 font-sans text-lg font-semibold">{title}</h3>
      {shown.length === 0 ? (
        <p className="px-4 py-4 text-muted-foreground">{empty}</p>
      ) : (
        <ul className="divide-y">
          {shown.map((r) => {
            const inner = (
              <>
                <span className="flex-1">{r.label}</span>
                <span
                  className={cn(
                    "min-w-8 rounded-full px-2 text-center text-sm font-bold tabular-nums leading-6",
                    r.attention ? "bg-accent-soft text-accent-foreground dark:text-accent" : "bg-secondary",
                  )}
                >
                  {Number(r.value)}
                </span>
              </>
            );
            return (
              <li key={r.label}>
                {r.href ? (
                  <Link href={r.href} className="flex min-h-11 items-center gap-3 px-4 py-2 hover:bg-secondary/60">
                    {inner}
                  </Link>
                ) : (
                  <div className="flex min-h-11 items-center gap-3 px-4 py-2">{inner}</div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {note ? <p className="border-t px-4 py-2 text-xs text-muted-foreground">{note}</p> : null}
    </section>
  );
}
