import { describe, expect, it } from "vitest";
import { pickActiveHref } from "@/lib/nav/active";

const admin = [
  { href: "/admin", exact: true },
  { href: "/admin/analytics" },
  { href: "/admin/requests" },
  { href: "/messages?inbox=support" },
  { href: "/admin/users" },
  { href: "/admin/users?staff=1" },
  { href: "/admin/flags" },
];

describe("navigation highlight", () => {
  it("highlights Admins & staff, not Users & volunteers, for ?staff=1", () => {
    expect(pickActiveHref(admin, "/admin/users", "staff=1")).toBe("/admin/users?staff=1");
  });
  it("highlights Users & volunteers for the plain list, its filters and a person's page", () => {
    expect(pickActiveHref(admin, "/admin/users", "")).toBe("/admin/users");
    expect(pickActiveHref(admin, "/admin/users", "status=pending&lang=ta")).toBe("/admin/users");
    expect(pickActiveHref(admin, "/admin/users/1234", "")).toBe("/admin/users");
  });
  it("keeps Overview to its own page only", () => {
    expect(pickActiveHref(admin, "/admin", "")).toBe("/admin");
    expect(pickActiveHref(admin, "/admin/analytics", "")).toBe("/admin/analytics");
  });
  it("matches on whole path segments only", () => {
    expect(pickActiveHref([{ href: "/admin/request" }], "/admin/requests", "")).toBeNull();
  });
  it("highlights the coordinators' inbox only with its parameter", () => {
    expect(pickActiveHref(admin, "/messages", "inbox=support")).toBe("/messages?inbox=support");
    expect(pickActiveHref(admin, "/messages", "")).toBeNull();
  });
  it("never highlights more than one link", () => {
    for (const [p, q] of [["/admin/users", "staff=1"], ["/admin/users", ""], ["/admin", ""]] as const) {
      const hit = pickActiveHref(admin, p, q);
      expect(admin.filter((a) => a.href === hit)).toHaveLength(1);
    }
  });
});
