import { CheckCircle2, Clock, Ban, Archive } from "lucide-react";
import { cn } from "@/lib/utils";

const STATUS_STYLE = {
  pending: { cls: "bg-accent-soft text-accent-foreground dark:text-accent", Icon: Clock },
  active: { cls: "bg-primary-soft text-primary", Icon: CheckCircle2 },
  disabled: { cls: "bg-destructive/10 text-destructive", Icon: Ban },
  archived: { cls: "bg-muted text-muted-foreground", Icon: Archive },
} as const;

/** Status with icon + text (never colour alone). */
export function StatusBadge({ status, label }: { status: keyof typeof STATUS_STYLE; label: string }) {
  const { cls, Icon } = STATUS_STYLE[status];
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-sm font-semibold", cls)}>
      <Icon className="size-3.5" aria-hidden="true" /> {label}
    </span>
  );
}

const TAG_COLORS: Record<string, string> = {
  teal: "border-teal-600/40 text-teal-800 dark:text-teal-300",
  amber: "border-amber-600/40 text-amber-800 dark:text-amber-300",
  blue: "border-blue-600/40 text-blue-800 dark:text-blue-300",
  rose: "border-rose-600/40 text-rose-800 dark:text-rose-300",
  violet: "border-violet-600/40 text-violet-800 dark:text-violet-300",
  slate: "border-slate-600/40 text-slate-800 dark:text-slate-300",
  green: "border-green-600/40 text-green-800 dark:text-green-300",
};

export const TAG_COLOR_KEYS = Object.keys(TAG_COLORS);

export function TagChip({ name, color }: { name: string; color: string }) {
  return (
    <span className={cn("inline-flex items-center rounded-full border bg-card px-2 py-0.5 text-xs font-semibold", TAG_COLORS[color] ?? TAG_COLORS.slate)}>
      # {name}
    </span>
  );
}
