import { Shield, ShieldCheck, UserCog, User } from "lucide-react";
import { cn } from "@/lib/utils";

export type RoleInfo = { key: string; label: string };

/** Most important first. Custom staff roles sit between Admin and Volunteer. */
const ORDER: Record<string, number> = { super_admin: 0, admin: 1, volunteer: 99 };
const rank = (key: string) => ORDER[key] ?? 50;

/**
 * Roles to show for a person: most important first, and "Volunteer" only when it's
 * their only role (everyone else is a volunteer too, so it would just be noise).
 */
export function visibleRoles<T extends { key: string }>(roles: T[]): T[] {
  const sorted = [...roles].sort((a, b) => rank(a.key) - rank(b.key));
  const nonVolunteer = sorted.filter((r) => r.key !== "volunteer");
  return nonVolunteer.length ? nonVolunteer : sorted;
}

const STYLE: Record<string, { cls: string; Icon: typeof Shield }> = {
  super_admin: { cls: "bg-primary text-primary-foreground", Icon: ShieldCheck },
  admin: { cls: "bg-accent text-accent-foreground", Icon: Shield },
  volunteer: { cls: "bg-muted text-muted-foreground", Icon: User },
};
const STAFF = { cls: "bg-primary-soft text-primary border border-primary/30", Icon: UserCog };

/** Role tag: colour + icon + text (never colour alone). */
export function RoleBadge({ role, size = "md", className }: { role: RoleInfo; size?: "sm" | "md"; className?: string }) {
  const { cls, Icon } = STYLE[role.key] ?? STAFF;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-full font-semibold",
        size === "sm" ? "px-2 py-0.5 text-xs" : "px-2.5 py-0.5 text-sm",
        cls,
        className,
      )}
    >
      <Icon className={size === "sm" ? "size-3" : "size-3.5"} aria-hidden="true" />
      {role.label}
    </span>
  );
}

/** The person's role tags, ready to drop into a list or header. */
export function RoleBadges({ roles, size, className }: { roles: RoleInfo[]; size?: "sm" | "md"; className?: string }) {
  const shown = visibleRoles(roles);
  if (!shown.length) return null;
  return (
    <span className={cn("inline-flex flex-wrap gap-1", className)}>
      {shown.map((r) => (
        <RoleBadge key={r.key} role={r} size={size} />
      ))}
    </span>
  );
}
