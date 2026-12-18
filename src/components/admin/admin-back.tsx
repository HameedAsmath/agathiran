"use client";

import { usePathname } from "next/navigation";
import { BackButton } from "@/components/layout/back-button";

const UUID = "[0-9a-f-]{36}";
/** Pages that already show their own "back to …" link. */
const OWN_BACK = [new RegExp(`^/admin/users/${UUID}$`), new RegExp(`^/admin/requests/${UUID}(/allocate|/poster)?$`)];

/** Logical parent when there is no in-app page to return to. */
function parentOf(path: string): string {
  const edit = path.match(new RegExp(`^(/admin/requests/${UUID})/edit$`));
  if (edit) return edit[1];
  if (path === "/admin/requests/new") return "/admin/requests";
  return "/admin";
}

/** Back button for admin pages (hidden on the overview and on pages with their own back link). */
export function AdminBack() {
  const path = usePathname();
  if (path === "/admin" || OWN_BACK.some((r) => r.test(path))) return null;
  return <BackButton fallback={parentOf(path)} className="mb-2" />;
}
