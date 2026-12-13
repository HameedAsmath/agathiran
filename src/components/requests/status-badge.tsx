import { Archive, CheckCircle2, Clock, FileEdit, Megaphone, XCircle, CircleSlash } from "lucide-react";
import { cn } from "@/lib/utils";

const STYLE = {
  draft: { cls: "bg-muted text-muted-foreground", Icon: FileEdit },
  published: { cls: "bg-primary-soft text-primary", Icon: Megaphone },
  awaiting_completion: { cls: "bg-accent-soft text-accent-foreground dark:text-accent", Icon: Clock },
  completed: { cls: "bg-success/15 text-success", Icon: CheckCircle2 },
  not_completed: { cls: "bg-destructive/10 text-destructive", Icon: CircleSlash },
  cancelled: { cls: "bg-destructive/10 text-destructive", Icon: XCircle },
  archived: { cls: "bg-muted text-muted-foreground", Icon: Archive },
} as const;

/** Request lifecycle status: icon + text, never colour alone. */
export function RequestStatusBadge({ status, label }: { status: keyof typeof STYLE; label: string }) {
  const { cls, Icon } = STYLE[status];
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-sm font-semibold", cls)}>
      <Icon className="size-3.5" aria-hidden="true" /> {label}
    </span>
  );
}
