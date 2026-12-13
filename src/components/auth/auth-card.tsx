import * as React from "react";
import { LogoMark } from "@/components/brand/logo";

export function AuthCard({
  title,
  lead,
  children,
  footer,
}: {
  title: string;
  lead?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border bg-card p-6 shadow-sm sm:p-8">
      <LogoMark className="size-12" />
      <h1 className="mt-5 text-3xl font-semibold">{title}</h1>
      {lead ? <p className="mt-2 text-muted-foreground">{lead}</p> : null}
      <div className="mt-6">{children}</div>
      {footer ? <div className="mt-6 border-t pt-5 text-center">{footer}</div> : null}
    </div>
  );
}

/** Form-level error/info region announced to screen readers. */
export function FormAlert({ tone = "error", children }: { tone?: "error" | "info" | "success"; children: React.ReactNode }) {
  const styles = {
    error: "border-destructive/40 bg-destructive/10 text-destructive",
    info: "border-info/40 bg-info/10 text-foreground",
    success: "border-success/40 bg-success/10 text-foreground",
  }[tone];
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`rounded-lg border p-3.5 text-base font-medium ${styles}`}>
      {children}
    </div>
  );
}
