import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { ChevronLeft, ChevronRight, Filter, Search } from "lucide-react";
import { requireStaff, can } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getReferenceData, label } from "@/lib/data/reference";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Badge } from "@/components/ui/badge";
import { StatusBadge, TagChip } from "@/components/admin/badges";
import type { Database } from "@/types/database";

type Enums = Database["public"]["Enums"];
const PAGE_SIZE = 25;
const STATUSES = ["pending", "active", "disabled", "archived"] as const;
const ENGAGEMENT = ["new", "active", "engaged", "low_engagement", "inactive", "archived"] as const;
const VERIFICATION = ["unverified", "pending", "verified", "rejected_document"] as const;
const SORTS = ["created_desc", "created_asc", "name_asc", "last_seen_desc"] as const;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin");
  return { title: t("usersTitle"), robots: { index: false } };
}

type SP = Record<string, string | string[] | undefined>;
const many = (v: string | string[] | undefined) => (v === undefined ? [] : Array.isArray(v) ? v : [v]).filter(Boolean);
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function UsersPage({ searchParams }: { searchParams: Promise<SP> }) {
  const user = await requireStaff("/admin/users");
  if (!can(user, "users.view") && !can(user, "volunteers.view")) redirect("/admin");
  const [t, locale, sp, reference] = await Promise.all([getTranslations(), getLocale(), searchParams, getReferenceData()]);
  const supabase = await createClient();

  const q = one(sp.q).slice(0, 100);
  const statuses = many(sp.status).filter((s): s is Enums["account_status"] => (STATUSES as readonly string[]).includes(s));
  const engagement = many(sp.engagement).filter((s): s is Enums["engagement_level"] => (ENGAGEMENT as readonly string[]).includes(s));
  const verification = many(sp.verification).filter((s): s is Enums["verification_status"] => (VERIFICATION as readonly string[]).includes(s));
  const tagIds = many(sp.tag).filter((s) => /^[0-9a-f-]{36}$/.test(s));
  const tagMode = one(sp.tagMode) === "any" ? "any" : "all";
  const langs = many(sp.lang).filter((s) => /^[a-z]{2,3}$/.test(s));
  const districts = many(sp.district).map(Number).filter((n) => Number.isInteger(n) && n > 0);
  const categories = many(sp.category).map(Number).filter((n) => Number.isInteger(n) && n > 0);
  const role = one(sp.role);
  const staffOnly = one(sp.staff) === "1";
  const sort = (SORTS as readonly string[]).includes(one(sp.sort)) ? one(sp.sort) : "created_desc";
  const page = Math.max(1, Number(one(sp.page)) || 1);

  const [{ data: rows, error }, { data: tags }, { data: roles }] = await Promise.all([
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
    supabase.from("tags").select("id, name, color").is("deleted_at", null).order("name"),
    supabase.from("roles").select("key, name, name_ta").is("deleted_at", null).order("name"),
  ]);

  const total = Number(rows?.[0]?.total_count ?? 0);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const activeFilters =
    statuses.length + engagement.length + verification.length + tagIds.length + langs.length + districts.length + categories.length + (role ? 1 : 0) + (staffOnly ? 1 : 0);

  const pageHref = (p: number) => {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(sp)) for (const val of many(v)) if (k !== "page") params.append(k, val);
    params.set("page", String(p));
    return `/admin/users?${params.toString()}`;
  };

  const Check = ({ name, value, checked, children }: { name: string; value: string; checked: boolean; children: React.ReactNode }) => (
    <label className="flex min-h-10 cursor-pointer items-center gap-2.5 rounded-md px-2 hover:bg-secondary">
      <input type="checkbox" name={name} value={value} defaultChecked={checked} className="size-5 accent-[var(--primary)]" />
      <span>{children}</span>
    </label>
  );

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-3xl font-semibold">{staffOnly ? t("admin.adminsTitle") : t("admin.usersTitle")}</h1>
        <p className="mt-1 text-muted-foreground">{t("admin.usersLead")}</p>
      </div>

      <form method="get" className="space-y-3" role="search" aria-label={t("admin.searchUsers")}>
        <div className="flex gap-2">
          <label htmlFor="q" className="sr-only">
            {t("admin.searchUsers")}
          </label>
          <Input id="q" name="q" defaultValue={q} placeholder={t("admin.searchPlaceholder")} type="search" />
          <Button type="submit">
            <Search aria-hidden="true" /> <span className="hidden sm:inline">{t("admin.search")}</span>
          </Button>
        </div>
        {staffOnly ? <input type="hidden" name="staff" value="1" /> : null}

        <details className="rounded-xl border bg-card" open={activeFilters > 0}>
          <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 px-4 font-semibold">
            <Filter className="size-5" aria-hidden="true" /> {t("admin.filters")}
            {activeFilters ? <Badge>{activeFilters}</Badge> : null}
          </summary>
          <div className="grid gap-5 border-t p-4 md:grid-cols-2 xl:grid-cols-3">
            <fieldset>
              <legend className="mb-1 font-semibold">{t("admin.filter.status")}</legend>
              {STATUSES.map((s) => (
                <Check key={s} name="status" value={s} checked={statuses.includes(s)}>
                  {t(`admin.status.${s}`)}
                </Check>
              ))}
            </fieldset>
            <fieldset>
              <legend className="mb-1 font-semibold">{t("admin.filter.engagement")}</legend>
              {ENGAGEMENT.map((s) => (
                <Check key={s} name="engagement" value={s} checked={engagement.includes(s)}>
                  {t(`admin.engagement.${s}`)}
                </Check>
              ))}
            </fieldset>
            <fieldset>
              <legend className="mb-1 font-semibold">{t("admin.filter.verification")}</legend>
              {VERIFICATION.map((s) => (
                <Check key={s} name="verification" value={s} checked={verification.includes(s)}>
                  {t(`uploads.status.${s}`)}
                </Check>
              ))}
            </fieldset>
            <fieldset>
              <legend className="mb-1 font-semibold">{t("admin.filter.tags")}</legend>
              {(tags ?? []).length === 0 ? <p className="text-sm text-muted-foreground">{t("admin.noTags")}</p> : null}
              {(tags ?? []).map((tag) => (
                <Check key={tag.id} name="tag" value={tag.id} checked={tagIds.includes(tag.id)}>
                  {tag.name}
                </Check>
              ))}
              <div className="mt-2">
                <label htmlFor="tagMode" className="text-sm font-medium">
                  {t("admin.filter.tagMode")}
                </label>
                <NativeSelect id="tagMode" name="tagMode" defaultValue={tagMode}>
                  <option value="all">{t("admin.filter.tagAll")}</option>
                  <option value="any">{t("admin.filter.tagAny")}</option>
                </NativeSelect>
              </div>
            </fieldset>
            <fieldset>
              <legend className="mb-1 font-semibold">{t("onboarding.fields.languages")}</legend>
              {reference.languages.map((l) => (
                <Check key={l.code} name="lang" value={l.code} checked={langs.includes(l.code)}>
                  {label(l, locale)}
                </Check>
              ))}
            </fieldset>
            <fieldset>
              <legend className="mb-1 font-semibold">{t("onboarding.fields.categories")}</legend>
              {reference.categories.map((c) => (
                <Check key={c.id} name="category" value={String(c.id)} checked={categories.includes(c.id)}>
                  {label(c, locale)}
                </Check>
              ))}
            </fieldset>
            <div className="space-y-3">
              <div>
                <label htmlFor="district" className="font-semibold">
                  {t("onboarding.fields.district")}
                </label>
                <NativeSelect id="district" name="district" defaultValue={districts[0] ? String(districts[0]) : ""}>
                  <option value="">{t("admin.filter.any")}</option>
                  {reference.districts.map((d) => (
                    <option key={d.id} value={d.id}>
                      {label(d, locale)}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div>
                <label htmlFor="role" className="font-semibold">
                  {t("admin.filter.role")}
                </label>
                <NativeSelect id="role" name="role" defaultValue={role}>
                  <option value="">{t("admin.filter.any")}</option>
                  {(roles ?? []).map((r) => (
                    <option key={r.key} value={r.key}>
                      {locale === "ta" && r.name_ta ? r.name_ta : r.name}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div>
                <label htmlFor="sort" className="font-semibold">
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
            </div>
          </div>
          <div className="flex gap-2 border-t p-4">
            <Button type="submit">{t("admin.applyFilters")}</Button>
            <Button asChild variant="ghost">
              <Link href={staffOnly ? "/admin/users?staff=1" : "/admin/users"}>{t("admin.clearFilters")}</Link>
            </Button>
          </div>
        </details>
      </form>

      <p role="status" className="font-medium">
        {error ? t("errors.generic") : t("admin.resultCount", { count: total })}
      </p>

      {/* Phones: cards. Larger screens: table. */}
      <ul className="space-y-3 md:hidden">
        {(rows ?? []).map((r) => (
          <li key={r.id} className="rounded-xl border bg-card p-4">
            <Link href={`/admin/users/${r.id}`} className="font-semibold underline-offset-4 hover:underline">
              {r.full_name || r.email}
            </Link>
            <p className="text-sm text-muted-foreground">{[r.area, locale === "ta" ? r.district_ta : r.district_en].filter(Boolean).join(", ") || r.email}</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <StatusBadge status={r.account_status} label={t(`admin.status.${r.account_status}`)} />
              {r.is_staff ? <Badge variant="accent">{t("admin.staff")}</Badge> : null}
              {(r.tags as Array<{ id: string; name: string; color: string }>).map((tag) => (
                <TagChip key={tag.id} name={tag.name} color={tag.color} />
              ))}
            </div>
          </li>
        ))}
      </ul>

      <div className="hidden overflow-x-auto rounded-xl border bg-card md:block">
        <table className="w-full text-left">
          <caption className="sr-only">{t("admin.usersTitle")}</caption>
          <thead className="border-b bg-secondary/60 text-sm">
            <tr>
              <th scope="col" className="px-4 py-3">{t("admin.col.name")}</th>
              <th scope="col" className="px-4 py-3">{t("admin.col.place")}</th>
              <th scope="col" className="px-4 py-3">{t("admin.col.status")}</th>
              <th scope="col" className="px-4 py-3">{t("admin.col.roles")}</th>
              <th scope="col" className="px-4 py-3">{t("admin.col.tags")}</th>
              <th scope="col" className="px-4 py-3">{t("admin.col.joined")}</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {(rows ?? []).map((r) => (
              <tr key={r.id} className="align-top hover:bg-secondary/40">
                <td className="px-4 py-3">
                  <Link href={`/admin/users/${r.id}`} className="font-semibold underline-offset-4 hover:underline">
                    {r.full_name || "—"}
                  </Link>
                  <div className="text-sm text-muted-foreground">{r.email}</div>
                  {r.phone ? <div className="text-sm text-muted-foreground">{r.phone}</div> : null}
                </td>
                <td className="px-4 py-3 text-sm">{[r.area, locale === "ta" ? r.district_ta : r.district_en].filter(Boolean).join(", ") || "—"}</td>
                <td className="px-4 py-3">
                  <StatusBadge status={r.account_status} label={t(`admin.status.${r.account_status}`)} />
                  <div className="mt-1 text-xs text-muted-foreground">{t(`uploads.status.${r.verification_status}`)}</div>
                </td>
                <td className="px-4 py-3 text-sm">{r.roles.join(", ") || "—"}</td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-1">
                    {(r.tags as Array<{ id: string; name: string; color: string }>).map((tag) => (
                      <TagChip key={tag.id} name={tag.name} color={tag.color} />
                    ))}
                  </div>
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-sm">
                  {new Intl.DateTimeFormat(locale === "ta" ? "ta-IN" : "en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" }).format(new Date(r.created_at))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {pages > 1 ? (
        <nav aria-label={t("admin.pagination")} className="flex items-center justify-between gap-2">
          <Button asChild variant="outline" aria-disabled={page <= 1} className={page <= 1 ? "pointer-events-none opacity-50" : ""}>
            <Link href={pageHref(page - 1)}>
              <ChevronLeft aria-hidden="true" /> {t("admin.previous")}
            </Link>
          </Button>
          <span className="text-sm">{t("admin.pageOf", { page, pages })}</span>
          <Button asChild variant="outline" aria-disabled={page >= pages} className={page >= pages ? "pointer-events-none opacity-50" : ""}>
            <Link href={pageHref(page + 1)}>
              {t("admin.next")} <ChevronRight aria-hidden="true" />
            </Link>
          </Button>
        </nav>
      ) : null}
    </div>
  );
}
