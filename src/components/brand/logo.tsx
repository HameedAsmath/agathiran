import { cn } from "@/lib/utils";

/**
 * Agathiran mark: two hands forming a shelter around a light — "help that lifts".
 * Decorative by default; the visible wordmark next to it carries the name.
 */
export function LogoMark({ className, title }: { className?: string; title?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      className={cn("size-10", className)}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      <rect width="48" height="48" rx="14" className="fill-primary" />
      <path
        d="M11 29c3.5 6 8 9 13 9s9.5-3 13-9"
        fill="none"
        strokeWidth="3.2"
        strokeLinecap="round"
        className="stroke-primary-foreground"
      />
      <path
        d="M15 27.5c0-4.5 4-8 9-12.5 5 4.5 9 8 9 12.5"
        fill="none"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="stroke-primary-foreground"
      />
      <circle cx="24" cy="25" r="3.6" className="fill-accent" />
    </svg>
  );
}
