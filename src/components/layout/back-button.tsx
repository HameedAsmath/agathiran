"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * In-app navigation history (this tab only), so "Back" can return to the previous page
 * inside the app — and never leaves the site when the page was opened from outside
 * (a notification, email link or bookmark).
 */
const KEY = "agt_nav";
let poppedState = false;

function read(): string[] {
  try {
    const v = JSON.parse(sessionStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string").slice(-30) : [];
  } catch {
    return [];
  }
}

function write(stack: string[]) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(stack.slice(-30)));
  } catch {
    /* storage unavailable (private mode): Back falls back to the parent page */
  }
}

/** Mounted once in the root providers: records each page the person visits. */
export function NavHistoryTracker() {
  const pathname = usePathname();
  React.useEffect(() => {
    const onPop = () => {
      poppedState = true;
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  React.useEffect(() => {
    let stack = read();
    if (poppedState) {
      // Browser back/forward: trim the stack to where we landed.
      poppedState = false;
      const i = stack.lastIndexOf(pathname);
      stack = i >= 0 ? stack.slice(0, i + 1) : [...stack, pathname];
    } else if (stack[stack.length - 1] !== pathname) {
      stack.push(pathname);
    }
    write(stack);
  }, [pathname]);
  return null;
}

/**
 * "← Back": returns to the previous in-app page, otherwise goes to `fallback`.
 * A real link to `fallback` underneath, so it also works before JavaScript loads.
 */
export function BackButton({ fallback, label, className }: { fallback: string; label?: string; className?: string }) {
  const t = useTranslations("common");
  const router = useRouter();
  return (
    <a
      href={fallback}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        e.preventDefault();
        const stack = read();
        if (stack.length > 1) router.back();
        else router.push(fallback);
      }}
      className={cn(
        "inline-flex min-h-11 items-center gap-2 rounded-lg px-2 font-medium text-muted-foreground no-underline hover:bg-secondary hover:text-foreground",
        "-ml-2",
        className,
      )}
    >
      <ArrowLeft className="size-5" aria-hidden="true" /> {label ?? t("back")}
    </a>
  );
}
