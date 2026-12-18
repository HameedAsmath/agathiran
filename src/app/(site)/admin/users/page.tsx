import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import {
  ChevronLeft,
  ChevronRight,
  ChevronRight as Go,
  SlidersHorizontal,
  Search,
  X,
} from "lucide-react";
import { requireStaff, can } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getReferenceData, label } from "@/lib/data/reference";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Badge } from "@/components/ui/badge";
import { StatusBadge, TagChip } from "@/components/admin/badges";
import { RoleBadges } from "@/components/admin/role-badge";
import { cn } from "@/lib/utils";
import { FilterCheckGroup } from "@/components/ui/filter-check-group";
import type { Database } from "@/types/database";

type Enums = Database["public"]["Enums"];
const PAGE_SIZE = 25;
const STATUSES = ["pending", "active", "disabled", "archived"] as const;
const ENGAGEMENT = [
  "new",
  "active",
  "engaged",
  "low_engagement",
  "inactive",
  "archived",
] as const;
const VERIFICATION = [
  "unverified",
  "pending",
  "verified",
  "rejected_document",
] as const;
const SORTS = [
  "created_desc",
  "created_asc",
  "name_asc",
  "last_seen_desc",
] as const;


type SP = Record<string, string | string[] | undefined>;
const many = (v: string | string[] | undefined) =>
  (v === undefined ? [] : Array.isArray(v) ? v : [v]).filter(Boolean);
const one = (v: string | string[] | undefined) =>
  (Array.isArray(v) ? v[0] : v) ?? "";
export async function generateMetadata({ searchParams }: { searchParams: Promise<SP> }): Promise<Metadata> {
  const t = await getTranslations("admin");
  const staffOnly = one((await searchParams).staff) === "1";
  return { title: staffOnly ? t("adminsTitle") : t("usersTitle"), robots: { index: false } };
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("") || "?";

export default async function UsersPage({
  searchParams,
}: {
  searchParams: Promise<SP>;
}) {
  const user = await requireStaff("/admin/users");
  if (!can(user, "users.view") && !can(user, "volunteers.view"))
    redirect("/admin");
  const [t, locale, sp, reference] = await Promise.all([
    getTranslations(),
    getLocale(),
    searchParams,
    getReferenceData(),
  ]);
  const supabase = await createClient();

  // ---- filters from the URL (unknown values are dropped) ----
  const q = one(sp.q).slice(0, 100);
  const statuses = many(sp.status).filter((s): s is Enums["account_status"] =>
    (STATUSES as readonly string[]).includes(s),
  );
  const engagement = many(sp.engagement).filter(
    (s): s is Enums["engagement_level"] =>
      (ENGAGEMENT as readonly string[]).includes(s),
  );
  const verification = many(sp.verification).filter(
    (s): s is Enums["verification_status"] =>
      (VERIFICATION as readonly string[]).includes(s),
  );
  const tagIds = many(sp.tag).filter((s) => /^[0-9a-f-]{36}$/.test(s));
  const tagMode = one(sp.tagMode) === "any" ? "any" : "all";
  const langs = many(sp.lang).filter((s) => /^[a-z]{2,3}$/.test(s));
  const districts = many(sp.district)
    .map(Number)
    .filter((n) => Number.isInteger(n) && n > 0);
  const categories = many(sp.category)
    .map(Number)
    .filter((n) => Number.isInteger(n) && n > 0);
  const role = one(sp.role);
  const staffOnly = one(sp.staff) === "1";
  const sort = (SORTS as readonly string[]).includes(one(sp.sort))
    ? one(sp.sort)
    : "created_desc";
  const page = Math.max(1, Number(one(sp.page)) || 1);

  const [{ data: rows, error }, { data: tags }, { data: roles }, statsRes] =
    await Promise.all([
      supabase.rpc("search_users", {
        p_query: q || undefined,
        p_statuses: statuses.length ? statuses : undefined,
        p_role_keys: /^[a-z][a-z0-9_]{1,40}$/.test(role) ? [role] : undefined,
        p_staff_only: staffOnly,
        p_tag_ids: tagIds.length ? tagIds : undefined,
        p_tag_mode: tagMode,
        p_languages: langs.length ? langs : undefined,
        p_district_ids: districts.length ? districts : undefined,
        p_category_ids: categories.length ? categories : undefined,
        p_engagement: engagement.length ? engagement : undefined,
        p_verification: verification.length ? verification : undefined,
        p_sort: sort,
        p_limit: PAGE_SIZE,
        p_offset: (page - 1) * PAGE_SIZE,
      }),
      supabase
        .from("tags")
        .select("id, name, color")
        .is("deleted_at", null)
        .order("name"),
      supabase
        .from("roles")
        .select("key, name, name_ta")
        .is("deleted_at", null)
        .order("name"),
      can(user, "users.view") && !staffOnly
        ? supabase.rpc("admin_user_stats")
        : Promise.resolve({ data: null }),
    ]);
  const stats = statsRes.data?.[0];
  const roleName = new Map(
    (roles ?? []).map((r) => [
      r.key,
      locale === "ta" && r.name_ta ? r.name_ta : r.name,
    ]),
  );
  const total = Number(rows?.[0]?.total_count ?? 0);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const moreCount =
    engagement.length +
    verification.length +
    tagIds.length +
    langs.length +
    categories.length;

  // ---- links that keep the other filters ----
  const base = new URLSearchParams();
  for (const [k, v] of Object.entries(sp))
    for (const val of many(v)) base.append(k, val);
  const hrefWith = (change: (p: URLSearchParams) => void) => {
    const p = new URLSearchParams(base);
    p.delete("page");
    change(p);
    const s = p.toString();
    return `/admin/users${s ? `?${s}` : ""}`;
  };
  const without = (key: string, value?: string) =>
    hrefWith((p) => {
      if (value === undefined) return p.delete(key);
      const rest = p.getAll(key).filter((v) => v !== value);
      p.delete(key);
      rest.forEach((v) => p.append(key, v));
    });
  const pageHref = (n: number) => {
    const p = new URLSearchParams(base);
    p.set("page", String(n));
    return `/admin/users?${p.toString()}`;
  };

  // Active filter chips (each removable).
  const chips: Array<{ label: string; href: string }> = [
    ...(q ? [{ label: `“${q}”`, href: without("q") }] : []),
    ...districts.map((d) => ({
      label: label(
        reference.districts.find((x) => x.id === d) ?? {
          name_en: "?",
          name_ta: "?",
        },
        locale,
      ),
      href: without("district", String(d)),
    })),
    ...(role
      ? [{ label: roleName.get(role) ?? role, href: without("role") }]
      : []),
    ...engagement.map((e) => ({
      label: t(`admin.engagement.${e}`),
      href: without("engagement", e),
    })),
    ...verification.map((v) => ({
      label: t(`uploads.status.${v}`),
      href: without("verification", v),
    })),
    ...langs.map((l) => ({
      label: label(
        reference.languages.find((x) => x.code === l) ?? {
          name_en: l,
          name_ta: l,
        },
        locale,
      ),
      href: without("lang", l),
    })),
    ...categories.map((c) => ({
      label: label(
        reference.categories.find((x) => x.id === c) ?? {
          name_en: "?",
          name_ta: "?",
        },
        locale,
      ),
      href: without("category", String(c)),
    })),
    ...tagIds.map((id) => ({
      label: (tags ?? []).find((x) => x.id === id)?.name ?? "tag",
      href: without("tag", id),
    })),
  ];

  const tabs: Array<{
    key: string;
    label: string;
    count?: number;
    href: string;
    current: boolean;
  }> = [
    {
      key: "all",
      label: t("admin.statusTabs.all"),
      count: stats?.total,
      href: without("status"),
      current: statuses.length === 0,
    },
    ...STATUSES.map((s) => ({
      key: s,
      label: t(`admin.status.${s}`),
      count: stats
        ? Number(s === "disabled" ? stats.disabled : stats[s])
        : undefined,
      href: hrefWith((p) => p.set("status", s)),
      current: statuses.length === 1 && statuses[0] === s,
    })),
  ];

  const fmtDate = new Intl.DateTimeFormat(locale === "ta" ? "ta-IN" : "en-IN", {
    dateStyle: "medium",
    timeZone: "Asia/Kolkata",
  });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-3xl font-semibold">
          {staffOnly ? t("admin.adminsTitle") : t("admin.usersTitle")}
        </h1>
        <p className="mt-1 text-muted-foreground">{t("admin.usersLead")}</p>
      </div>

      {/* Status tabs */}
      {!staffOnly ? (
        <nav
          aria-label={t("admin.filter.status")}
          className="-mx-1 overflow-x-auto pb-1"
        >
          <ul className="flex gap-2 px-1">
            {tabs.map((tab) => (
              <li key={tab.key}>
                <Link
                  href={tab.href}
                  aria-current={tab.current ? "page" : undefined}
                  className={cn(
                    "inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full border px-4 font-medium",
                    tab.current
                      ? "border-primary bg-primary text-primary-foreground"
                      : "bg-card hover:bg-secondary",
                  )}
                >
                  {tab.label}
                  {tab.count !== undefined ? (
                    <span
                      className={cn(
                        "rounded-full px-2 text-xs font-bold leading-5",
                        tab.current
                          ? "bg-primary-foreground/20"
                          : "bg-secondary",
                      )}
                    >
                      {Number(tab.count)}
                    </span>
                  ) : null}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}

      {/* Filter bar */}
      <form
        method="get"
        className="space-y-3 rounded-xl border bg-card p-3 sm:p-4"
        role="search"
        aria-label={t("admin.searchUsers")}
      >
        {staffOnly ? <input type="hidden" name="staff" value="1" /> : null}
        {statuses.map((s) => (
          <input key={s} type="hidden" name="status" value={s} />
        ))}
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-[repeat(3,minmax(0,1fr))_auto] 2xl:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))_auto]">
          <div className="relative sm:col-span-2 lg:col-span-4 2xl:col-span-1">
            <label htmlFor="q" className="sr-only">
              {t("admin.searchUsers")}
            </label>
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              id="q"
              name="q"
              defaultValue={q}
              placeholder={t("admin.searchPlaceholder")}
              type="search"
              className="pl-10"
            />
          </div>
          <div>
            <label htmlFor="district" className="sr-only">
              {t("onboarding.fields.district")}
            </label>
            <NativeSelect
              id="district"
              name="district"
              defaultValue={districts[0] ? String(districts[0]) : ""}
            >
              <option value="">{t("admin.allDistricts")}</option>
              {reference.districts.map((d) => (
                <option key={d.id} value={d.id}>
                  {label(d, locale)}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div>
            <label htmlFor="role" className="sr-only">
              {t("admin.filter.role")}
            </label>
            <NativeSelect id="role" name="role" defaultValue={role}>
              <option value="">{t("admin.allRoles")}</option>
              {(roles ?? []).map((r) => (
                <option key={r.key} value={r.key}>
                  {roleName.get(r.key)}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div>
            <label htmlFor="sort" className="sr-only">
              {t("admin.filter.sort")}
            </label>
            <NativeSelect id="sort" name="sort" defaultValue={sort}>
              {SORTS.map((s) => (
                <option key={s} value={s}>
                  {t(`admin.sort.${s}`)}
                </option>
              ))}
            </NativeSelect>
          </div>
          <Button type="submit" className="sm:col-span-2 lg:col-span-1">
            <Search aria-hidden="true" /> {t("admin.search")}
          </Button>
        </div>

        <details className="group" open={moreCount > 0}>
          <summary className="inline-flex min-h-10 cursor-pointer list-none items-center gap-2 rounded-lg px-2 font-medium text-primary hover:bg-secondary">
            <SlidersHorizontal className="size-4" aria-hidden="true" />{" "}
            {t("admin.moreFilters")}
            {moreCount ? <Badge>{moreCount}</Badge> : null}
          </summary>
          <div className="mt-3 grid gap-4 border-t pt-4 lg:grid-cols-2">
            <FilterCheckGroup
              name="engagement"
              legend={t("admin.filter.engagement")}
              defaultValues={engagement}
              options={ENGAGEMENT.map((s) => ({ value: s, label: t(`admin.engagement.${s}`) }))}
            />
            <FilterCheckGroup
              name="verification"
              legend={t("admin.filter.verification")}
              defaultValues={verification}
              options={VERIFICATION.map((s) => ({ value: s, label: t(`uploads.status.${s}`) }))}
            />
            <FilterCheckGroup
              name="lang"
              legend={t("onboarding.fields.languages")}
              defaultValues={langs}
              options={reference.languages.map((l) => ({ value: l.code, label: label(l, locale) }))}
            />
            <FilterCheckGroup
              name="category"
              legend={t("onboarding.fields.categories")}
              defaultValues={categories.map(String)}
              options={reference.categories.map((c) => ({ value: String(c.id), label: label(c, locale) }))}
            />
            {(tags ?? []).length ? (
              <div className="space-y-2">
                <FilterCheckGroup
                  name="tag"
                  legend={t("admin.filter.tags")}
                  defaultValues={tagIds}
                  options={(tags ?? []).map((tag) => ({ value: tag.id, label: tag.name }))}
                />
                {(tags ?? []).length > 1 ? (
                  <div className="w-full sm:w-64">
                    <label htmlFor="tagMode" className="sr-only">
                      {t("admin.filter.tagMode")}
                    </label>
                    <NativeSelect id="tagMode" name="tagMode" defaultValue={tagMode}>
                      <option value="all">{t("admin.filter.tagAll")}</option>
                      <option value="any">{t("admin.filter.tagAny")}</option>
                    </NativeSelect>
                  </div>
                ) : null}
              </div>
            ) : null}
            <div className="lg:col-span-2">
              <Button type="submit" variant="outline">
                {t("admin.applyFilters")}
              </Button>
            </div>
          </div>
        </details>
      </form>

      {/* Result count + active filters */}
      <div className="flex flex-wrap items-center gap-2">
        <p role="status" className="mr-1 font-medium">
          {error
            ? t("errors.generic")
            : t("admin.resultCount", { count: total })}
        </p>
        {chips.map((c) => (
          <Link
            key={c.href + c.label}
            href={c.href}
            className="inline-flex min-h-9 items-center gap-1 rounded-full border bg-card px-3 text-sm hover:bg-secondary"
            aria-label={t("admin.removeFilter", { label: c.label })}
          >
            {c.label} <X className="size-3.5" aria-hidden="true" />
          </Link>
        ))}
        {chips.length ? (
          <Link
            href={staffOnly ? "/admin/users?staff=1" : "/admin/users"}
            className="text-sm font-medium text-primary underline-offset-4 hover:underline"
          >
            {t("admin.clearFilters")}
          </Link>
        ) : null}
      </div>

      {/* Phones: cards */}
      <ul className="space-y-2 md:hidden">
        {(rows ?? []).map((r) => (
          <li key={r.id}>
            <Link
              href={`/admin/users/${r.id}`}
              className="flex items-start gap-3 rounded-xl border bg-card p-3 hover:bg-secondary/50"
            >
              <span
                className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary-soft text-sm font-bold text-primary"
                aria-hidden="true"
              >
                {initials(r.full_name || r.email || "")}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">
                  {r.full_name || r.email}
                </span>
                <span className="block truncate text-sm text-muted-foreground">
                  {[r.area, locale === "ta" ? r.district_ta : r.district_en]
                    .filter(Boolean)
                    .join(", ") || r.email}
                </span>
                <span className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  <StatusBadge
                    status={r.account_status}
                    label={t(`admin.status.${r.account_status}`)}
                  />
                  <RoleBadges
                    size="sm"
                    roles={r.roles.map((k: string) => ({ key: k, label: roleName.get(k) ?? k }))}
                  />
                  {(
                    r.tags as Array<{ id: string; name: string; color: string }>
                  ).map((tag) => (
                    <TagChip key={tag.id} name={tag.name} color={tag.color} />
                  ))}
                </span>
              </span>
              <Go
                className="mt-2 size-5 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
            </Link>
          </li>
        ))}
      </ul>

      {/* Larger screens: table (whole row opens the person) */}
      <div className="hidden overflow-x-auto rounded-xl border bg-card md:block">
        <table className="w-full text-left">
          <caption className="sr-only">{t("admin.usersTitle")}</caption>
          <thead className="border-b bg-secondary/60 text-sm">
            <tr>
              <th scope="col" className="px-4 py-3">
                {t("admin.col.name")}
              </th>
              <th scope="col" className="px-4 py-3">
                {t("admin.col.place")}
              </th>
              <th scope="col" className="px-4 py-3">
                {t("admin.col.status")}
              </th>
              <th scope="col" className="px-4 py-3">
                {t("admin.col.roles")}
              </th>
              <th scope="col" className="px-4 py-3">
                {t("admin.col.joined")}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {(rows ?? []).map((r) => (
              <tr key={r.id} className="relative hover:bg-secondary/40">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <span
                      className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary-soft text-sm font-bold text-primary"
                      aria-hidden="true"
                    >
                      {initials(r.full_name || r.email || "")}
                    </span>
                    <div className="min-w-0">
                      <Link
                        href={`/admin/users/${r.id}`}
                        className="font-semibold after:absolute after:inset-0 hover:underline"
                      >
                        {r.full_name || "—"}
                      </Link>
                      <div className="truncate text-sm text-muted-foreground">
                        {r.email}
                      </div>
                      {r.phone ? (
                        <div className="text-sm text-muted-foreground">
                          {r.phone}
                        </div>
                      ) : null}
                      {(
                        r.tags as Array<{
                          id: string;
                          name: string;
                          color: string;
                        }>
                      ).length ? (
                        <div className="mt-1 flex flex-wrap gap-1">
                          {(
                            r.tags as Array<{
                              id: string;
                              name: string;
                              color: string;
                            }>
                          ).map((tag) => (
                            <TagChip
                              key={tag.id}
                              name={tag.name}
                              color={tag.color}
                            />
                          ))}
                        </div>
                      ) : null}
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 text-sm">
                  {[r.area, locale === "ta" ? r.district_ta : r.district_en]
                    .filter(Boolean)
                    .join(", ") || "—"}
                </td>
                <td className="px-4 py-3">
                  <StatusBadge
                    status={r.account_status}
                    label={t(`admin.status.${r.account_status}`)}
                  />
                  <div className="mt-1 text-xs text-muted-foreground">
                    {r.roles.includes("super_admin")
                      ? t("admin.fullAccess")
                      : t(`uploads.status.${r.verification_status}`)}
                  </div>
                </td>
                <td className="px-4 py-3">
                  {r.roles.length ? (
                    <RoleBadges
                      size="sm"
                      roles={r.roles.map((k: string) => ({ key: k, label: roleName.get(k) ?? k }))}
                    />
                  ) : (
                    "—"
                  )}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-sm">
                  {fmtDate.format(new Date(r.created_at))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {pages > 1 ? (
        <nav
          aria-label={t("admin.pagination")}
          className="flex items-center justify-between gap-2"
        >
          <Button
            asChild
            variant="outline"
            aria-disabled={page <= 1}
            className={page <= 1 ? "pointer-events-none opacity-50" : ""}
          >
            <Link href={pageHref(page - 1)}>
              <ChevronLeft aria-hidden="true" /> {t("admin.previous")}
            </Link>
          </Button>
          <span className="text-sm">{t("admin.pageOf", { page, pages })}</span>
          <Button
            asChild
            variant="outline"
            aria-disabled={page >= pages}
            className={page >= pages ? "pointer-events-none opacity-50" : ""}
          >
            <Link href={pageHref(page + 1)}>
              {t("admin.next")} <ChevronRight aria-hidden="true" />
            </Link>
          </Button>
        </nav>
      ) : null}
    </div>
  );
}
