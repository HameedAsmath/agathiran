import Link from "next/link";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { ArrowLeft, Mail, Phone } from "lucide-react";
import { requireStaff, can } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getReferenceData, label } from "@/lib/data/reference";
import { getAvatarUrl } from "@/lib/data/avatar";
import { StatusBadge } from "@/components/admin/badges";
import { RoleBadges } from "@/components/admin/role-badge";
import { ApproveButton, StatusActions } from "@/components/admin/user-actions";
import { DocumentReview, RoleManager, TagEditor } from "@/components/admin/user-editors";
import { StartConversation } from "@/components/messages/start-conversation";
import { FlagCard, FlagUserButton } from "@/components/admin/flags";
import { loadFlags } from "@/lib/data/flags";
import { Badge } from "@/components/ui/badge";
import { telLink } from "@/lib/utils";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const supabase = await createClient();
  const { data } = /^[0-9a-f-]{36}$/.test(id)
    ? await supabase.from("profiles").select("full_name").eq("id", id).maybeSingle()
    : { data: null };
  return { title: data?.full_name || "User", robots: { index: false } };
}

const isSelfId = (a: string, b: string) => a === b;

export default async function UserDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const me = await requireStaff(`/admin/users/${id}`);
  if (!can(me, "users.view") && !can(me, "volunteers.view")) redirect("/admin");

  const [t, locale, reference] = await Promise.all([getTranslations(), getLocale(), getReferenceData()]);
  const supabase = await createClient();

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, full_name, email, account_status, engagement_level, created_at, last_login_at, last_seen_at, login_count, onboarding_done_at, avatar_path, approved_at")
    .eq("id", id)
    .maybeSingle();
  if (!profile) notFound();

  const [vol, langs, cats, dists, locs, userRoles, allRoles, tags, assigned, docs, history] = await Promise.all([
    supabase.from("volunteer_profiles").select("*").eq("user_id", id).maybeSingle(),
    supabase.from("volunteer_languages").select("language_code").eq("user_id", id),
    supabase.from("volunteer_categories").select("category_id").eq("user_id", id),
    supabase.from("volunteer_districts").select("district_id").eq("user_id", id),
    supabase.from("volunteer_locations").select("location_id").eq("user_id", id),
    supabase.from("user_roles").select("scope_district_id, roles(key, name, name_ta)").eq("user_id", id),
    supabase.from("roles").select("key, name, is_staff").is("deleted_at", null).order("name"),
    supabase.from("tags").select("id, name").is("deleted_at", null).order("name"),
    supabase.from("user_tag_assignments").select("tag_id").eq("user_id", id),
    can(me, "documents.verify")
      ? supabase.from("uploaded_documents").select("id, original_name, review_status, created_at, mime_type").eq("owner_id", id).is("deleted_at", null).order("created_at", { ascending: false })
      : Promise.resolve({ data: [] as never[] }),
    supabase.from("user_status_history").select("from_status, to_status, reason, created_at").eq("user_id", id).order("created_at", { ascending: false }).limit(10),
  ]);

  // Activity counts for the archive dialog. Service role is used only AFTER the
  // permission check above, and only for counts (no content is read).
  const admin = createAdminClient();
  const count = async (table: "request_interests" | "request_allocations" | "request_comments" | "messages" | "requests", col: string) =>
    (await admin.from(table).select("id", { count: "exact", head: true }).eq(col, id)).count ?? 0;
  const [interests, allocations, comments, messages, requestsCreated, completed] = await Promise.all([
    count("request_interests", "volunteer_id"),
    count("request_allocations", "volunteer_id"),
    count("request_comments", "author_id"),
    count("messages", "sender_id"),
    count("requests", "created_by"),
    (async () => (await admin.from("request_allocations").select("id", { count: "exact", head: true }).eq("volunteer_id", id).eq("status", "completed")).count ?? 0)(),
  ]);
  const flags = can(me, "flags.view") && !isSelfId(me.id, id) ? await loadFlags({ userId: id, limit: 20 }, locale) : [];

  const avatarUrl = await getAvatarUrl(profile.avatar_path, 600);
  const v = vol.data;
  const L = (o: { name_en: string; name_ta: string }) => label(o, locale);
  const district = reference.districts.find((d) => d.id === v?.district_id);
  const fmt = (d: string | null) =>
    d ? new Intl.DateTimeFormat(locale === "ta" ? "ta-IN" : "en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(new Date(d)) : "—";
  const isSelf = me.id === id;

  const rows: Array<[string, React.ReactNode]> = [
    [t("onboarding.fields.area"), [v?.area, district ? L(district) : ""].filter(Boolean).join(", ") || "—"],
    [t("onboarding.fields.categories"), v?.can_help_anything ? t("onboarding.fields.canHelpAnything") : reference.categories.filter((c) => (cats.data ?? []).some((x) => x.category_id === c.id)).map(L).join(", ") || "—"],
    [
      t("onboarding.fields.helpDistricts"),
      [
        ...reference.districts.filter((d) => (dists.data ?? []).some((x) => x.district_id === d.id)).map(L),
        ...reference.locations.filter((l) => (locs.data ?? []).some((x) => x.location_id === l.id)).map(L),
      ].join(", ") || "—",
    ],
    [t("onboarding.fields.languages"), reference.languages.filter((l) => (langs.data ?? []).some((x) => x.language_code === l.code)).map(L).join(", ") || "—"],
    [t("onboarding.fields.weekdays"), v?.available_any_day ? t("onboarding.fields.anyDay") : (v?.available_weekdays ?? []).map((d) => t(`weekdays.d${d}`)).join(", ") || "—"],
    [t("onboarding.fields.education"), v?.highest_education ? t(`education.${v.highest_education}`) : "—"],
    [t("onboarding.fields.subjects"), (v?.subjects ?? []).join(", ") || "—"],
    [t("onboarding.fields.gender"), v?.gender ? t(`onboarding.fields.gender${v.gender === "prefer_not" ? "PreferNot" : v.gender[0].toUpperCase() + v.gender.slice(1)}`) : "—"],
    [t("onboarding.fields.emergencyTitle"), [v?.emergency_contact_name, v?.emergency_contact_phone].filter(Boolean).join(" · ") || "—"],
    [t("admin.joinedByVoice"), v?.joined_by_voice ? t("admin.yes") : t("admin.no")],
  ];

  return (
    <div className="space-y-6">
      <Link href="/admin/users" className="inline-flex min-h-10 items-center gap-1 font-medium text-primary underline-offset-4 hover:underline">
        <ArrowLeft className="size-4" aria-hidden="true" /> {t("admin.backToUsers")}
      </Link>

      <header className="flex flex-col gap-4 rounded-2xl border bg-card p-5 sm:flex-row sm:items-center">
        <span className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary text-3xl font-bold text-primary-foreground">
          {avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL
            <img src={avatarUrl} alt="" className="size-full object-cover" />
          ) : (
            (profile.full_name || "?").charAt(0).toUpperCase()
          )}
        </span>
        <div className="min-w-0 flex-1 space-y-1.5">
          <h1 className="text-2xl font-semibold sm:text-3xl">{profile.full_name || profile.email}</h1>
          <div className="flex flex-wrap gap-2">
            <RoleBadges
              roles={(userRoles.data ?? []).flatMap((r) =>
                r.roles ? [{ key: r.roles.key, label: locale === "ta" && r.roles.name_ta ? r.roles.name_ta : r.roles.name }] : [],
              )}
            />
            <StatusBadge status={profile.account_status} label={t(`admin.status.${profile.account_status}`)} />
            <Badge variant="muted">{t(`admin.engagement.${profile.engagement_level}`)}</Badge>
            {(userRoles.data ?? []).some((r) => r.roles?.key === "super_admin") ? (
              <Badge>{t("admin.fullAccess")}</Badge>
            ) : (
              <Badge variant={v?.verification_status === "verified" ? "default" : "muted"}>{t(`uploads.status.${v?.verification_status ?? "unverified"}`)}</Badge>
            )}
            {!profile.onboarding_done_at ? <Badge variant="accent">{t("admin.profileIncomplete")}</Badge> : null}
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
            {profile.email ? (
              <a href={`mailto:${profile.email}`} className="inline-flex items-center gap-1 underline-offset-4 hover:underline">
                <Mail className="size-4" aria-hidden="true" /> {profile.email}
              </a>
            ) : null}
            {v?.phone ? (
              <a href={telLink(v.phone)} className="inline-flex items-center gap-1 underline-offset-4 hover:underline">
                <Phone className="size-4" aria-hidden="true" /> {v.phone}
              </a>
            ) : can(me, "volunteers.view_contact") ? null : (
              <span className="text-muted-foreground">{t("admin.contactHidden")}</span>
            )}
          </div>
        </div>
        {can(me, "messages.send") && !isSelf && profile.account_status === "active" ? (
          <StartConversation withUserId={id} label={t("messaging.messagePerson")} />
        ) : null}
        {profile.account_status === "pending" && can(me, "users.approve") && !isSelf ? (
          <ApproveButton userId={id} name={profile.full_name || profile.email || ""} size="default" />
        ) : null}
      </header>

      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <section aria-labelledby="vol-title" className="rounded-2xl border bg-card p-5">
          <h2 id="vol-title" className="font-sans text-xl font-semibold">
            {t("admin.volunteerDetails")}
          </h2>
          {v?.bio ? <p className="mt-2 text-muted-foreground">{v.bio}</p> : null}
          <dl className="mt-3 divide-y">
            {rows.map(([k, val]) => (
              <div key={k} className="grid gap-1 py-2.5 sm:grid-cols-[12rem_1fr]">
                <dt className="text-sm font-semibold text-muted-foreground">{k}</dt>
                <dd>{val}</dd>
              </div>
            ))}
          </dl>
        </section>

        <div className="space-y-6">
          <section aria-labelledby="activity-title" className="rounded-2xl border bg-card p-5">
            <h2 id="activity-title" className="font-sans text-xl font-semibold">
              {t("admin.activity")}
            </h2>
            <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
              <div><dt className="text-muted-foreground">{t("admin.col.joined")}</dt><dd className="font-medium">{fmt(profile.created_at)}</dd></div>
              <div><dt className="text-muted-foreground">{t("admin.lastLogin")}</dt><dd className="font-medium">{fmt(profile.last_login_at)}</dd></div>
              <div><dt className="text-muted-foreground">{t("admin.lastSeen")}</dt><dd className="font-medium">{fmt(profile.last_seen_at)}</dd></div>
              <div><dt className="text-muted-foreground">{t("admin.logins")}</dt><dd className="font-medium">{profile.login_count}</dd></div>
              <div><dt className="text-muted-foreground">{t("admin.count.interestsLabel")}</dt><dd className="font-medium">{interests}</dd></div>
              <div><dt className="text-muted-foreground">{t("admin.count.allocationsLabel")}</dt><dd className="font-medium">{allocations}</dd></div>
              <div><dt className="text-muted-foreground">{t("admin.count.completedLabel")}</dt><dd className="font-medium">{completed}</dd></div>
              <div><dt className="text-muted-foreground">{t("admin.filter.engagement")}</dt><dd className="font-medium">{t(`admin.engagement.${profile.engagement_level}`)}</dd></div>
            </dl>
          </section>

          {!isSelf && (can(me, "users.manage") || can(me, "users.archive")) ? (
            <section aria-labelledby="status-title" className="rounded-2xl border bg-card p-5">
              <h2 id="status-title" className="mb-3 font-sans text-xl font-semibold">
                {t("admin.accountStatus")}
              </h2>
              <StatusActions
                userId={id}
                name={profile.full_name || profile.email || ""}
                status={profile.account_status}
                canManage={can(me, "users.manage")}
                canArchive={can(me, "users.archive")}
                counts={{ interests, allocations, comments, messages, requests: requestsCreated }}
              />
              {(history.data ?? []).length ? (
                <ol className="mt-4 space-y-1 border-l-2 pl-4 text-sm">
                  {(history.data ?? []).map((h, i) => (
                    <li key={i}>
                      <span className="font-medium">{t(`admin.status.${h.to_status}`)}</span>
                      <span className="text-muted-foreground"> · {fmt(h.created_at)}</span>
                      {h.reason ? <span className="block text-muted-foreground">“{h.reason}”</span> : null}
                    </li>
                  ))}
                </ol>
              ) : null}
            </section>
          ) : null}
        </div>
      </div>

      {can(me, "flags.view") && !isSelf ? (
        <section aria-labelledby="flags-title" className="space-y-3 rounded-2xl border bg-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="flags-title" className="font-sans text-xl font-semibold">
              {t("flags.sectionTitle")}
            </h2>
            {can(me, "flags.manage") ? <FlagUserButton userId={id} name={profile.full_name || profile.email || ""} /> : null}
          </div>
          <p className="text-sm text-muted-foreground">{t("flags.privacyNote")}</p>
          {flags.length === 0 ? <p className="text-sm">{t("flags.noneForUser")}</p> : null}
          <ul className="space-y-3">
            {flags.map((f) => (
              <li key={f.id}>
                <FlagCard flag={f} canManage={can(me, "flags.manage")} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {can(me, "users.approve") ? (
        <section aria-labelledby="roles-title" className="rounded-2xl border bg-card p-5">
          <h2 id="roles-title" className="mb-3 font-sans text-xl font-semibold">
            {t("admin.rolesTitle")}
          </h2>
          <RoleManager
            status={profile.account_status}
            userId={id}
            isSelf={isSelf}
            isSuperAdmin={me.isSuperAdmin}
            allRoles={allRoles.data ?? []}
            districts={reference.districts.map((d) => ({ id: d.id, name: L(d) }))}
            current={(userRoles.data ?? []).flatMap((r) =>
              r.roles
                ? [{ key: r.roles.key, name: r.roles.name, districtId: r.scope_district_id, district: r.scope_district_id ? L(reference.districts.find((d) => d.id === r.scope_district_id) ?? { name_en: "", name_ta: "" }) : null }]
                : [],
            )}
          />
        </section>
      ) : null}

      {can(me, "tags.assign") ? (
        <section aria-labelledby="tags-title" className="rounded-2xl border bg-card p-5">
          <h2 id="tags-title" className="mb-3 font-sans text-xl font-semibold">
            {t("admin.nav.tags")}
          </h2>
          <TagEditor userId={id} allTags={tags.data ?? []} assigned={(assigned.data ?? []).map((a) => a.tag_id)} />
        </section>
      ) : null}

      {can(me, "documents.verify") ? (
        <section aria-labelledby="docs-title" className="rounded-2xl border bg-card p-5">
          <h2 id="docs-title" className="mb-1 font-sans text-xl font-semibold">
            {t("admin.documentsTitle")}
          </h2>
          <p className="mb-3 text-sm text-muted-foreground">{t("admin.documentsHint")}</p>
          <DocumentReview documents={docs.data ?? []} />
        </section>
      ) : null}
    </div>
  );
}
