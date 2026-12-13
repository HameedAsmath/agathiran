import * as React from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

/** Native <select>: the most accessible and phone-friendly picker. */
export const NativeSelect = React.forwardRef<HTMLSelectElement, React.ComponentProps<"select">>(function NativeSelect(
  { className, children, ...props },
  ref,
) {
  return (
    <div className="relative min-w-0 max-w-full">
      <select
        ref={ref}
        data-slot="input"
        className={cn(
          "flex min-h-12 w-full appearance-none rounded-lg border-2 border-input bg-card py-2 pl-3.5 pr-10 text-base text-foreground",
          "focus-visible:border-ring focus-visible:outline-3 focus-visible:outline-offset-1 focus-visible:outline-ring/40 aria-invalid:border-destructive",
          className,
        )}
        {...props}
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
    </div>
  );
});

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.ComponentProps<"textarea">>(function Textarea(
  { className, ...props },
  ref,
) {
  return (
    <textarea
      ref={ref}
      className={cn(
        "flex min-h-24 w-full rounded-lg border-2 border-input bg-card px-3.5 py-2.5 text-base text-foreground",
        "placeholder:text-muted-foreground/80 focus-visible:border-ring focus-visible:outline-3 focus-visible:outline-offset-1 focus-visible:outline-ring/40 aria-invalid:border-destructive",
        className,
      )}
      {...props}
    />
  );
});
