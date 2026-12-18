import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { ArrowLeft, Eye, Lock, Phone } from "lucide-react";
import { requireStaff, can } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getReferenceData } from "@/lib/data/reference";
import { publicEnv } from "@/lib/env";
import {
  RequestPublicView,
  PUBLIC_REQUEST_SELECT,
  type PublicRequestView,
} from "@/components/requests/request-public-view";
import { RequestActions } from "@/components/requests/request-actions";
import { RequestStatusBadge } from "@/components/requests/status-badge";
import { telLink } from "@/lib/utils";
import { getNewOfferCounts } from "@/lib/data/offers";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const supabase = await createClient();
  const { data } = /^[0-9a-f-]{36}$/.test(id)
    ? await supabase.from("requests").select("title").eq("id", id).maybeSingle()
    : { data: null };
  return { title: data?.title ?? "Request", robots: { index: false } };
}

export default async function AdminRequestPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const user = await requireStaff(`/admin/requests/${id}`);
  const [t, locale, reference] = await Promise.all([
    getTranslations(),
    getLocale(),
    getReferenceData(),
  ]);
  const supabase = await createClient();

  const { data } = await supabase
    .from("requests")
    .select(
      `${PUBLIC_REQUEST_SELECT}, status, created_by, created_via, published_at, district_id`,
    )
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle()
    .overrideTypes<
      PublicRequestView & {
        status: string;
        created_by: string | null;
        created_via: string;
        published_at: string | null;
        district_id: number | null;
      },
      { merge: false }
    >();
  if (!data) notFound();

  const [{ data: problems }, { data: priv }, { data: history }, offers] =
    await Promise.all([
      supabase.rpc("request_publish_problems", { p_request: id }),
      supabase
        .from("request_private_details")
        .select("*")
        .eq("request_id", id)
        .maybeSingle(),
      supabase
        .from("request_status_history")
        .select("to_status, note, created_at")
        .eq("request_id", id)
        .order("created_at", { ascending: false })
        .limit(10),
      getNewOfferCounts(),
    ]);

  const isCreator = data.created_by === user.id;
  const publicUrl = `${publicEnv().NEXT_PUBLIC_SITE_URL.replace(/\/$/, "")}/opportunities/${data.slug}`;
  const fmt = (d: string) =>
    new Intl.DateTimeFormat(locale === "ta" ? "ta-IN" : "en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Asia/Kolkata",
    }).format(new Date(d));

  return (
    <div className="space-y-6">
      <Link
        href="/admin/requests"
        className="inline-flex min-h-10 items-center gap-1 font-medium text-primary underline-offset-4 hover:underline"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />{" "}
        {t("requestAdmin.back")}
      </Link>

      <header className="space-y-3 rounded-2xl border bg-card p-5">
        <div className="flex flex-wrap items-center gap-2">
          <RequestStatusBadge
            status={data.status as never}
            label={t(`requestStatus.${data.status}`)}
          />
          <span className="text-sm text-muted-foreground">
            {t(`requestAdmin.via.${data.created_via}`)}
          </span>
        </div>
        <p className="text-2xl font-semibold">{data.title}</p>
        <RequestActions
          id={id}
          status={data.status}
          problems={problems ?? []}
          publicUrl={publicUrl}
          title={data.title}
          newOffers={offers.get(id) ?? 0}
          can={{
            edit:
              can(user, "requests.edit") ||
              (isCreator &&
                data.status === "draft" &&
                can(user, "requests.create")),
            publish: can(user, "requests.publish"),
            archive: can(user, "requests.archive"),
            create: can(user, "requests.create"),
            delete: can(user, "requests.delete"),
          }}
        />
        {data.status === "draft" && (problems ?? []).length ? (
          <p className="text-sm text-muted-foreground">
            {t("requestAdmin.stillNeeded")}:{" "}
            {(problems ?? [])
              .map((p) => t(`requestAdmin.problem.${p}`))
              .join(" · ")}
          </p>
        ) : null}
      </header>

      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <section
          aria-labelledby="preview-title"
          className="rounded-2xl border-2 border-dashed p-5"
        >
          <h2
            id="preview-title"
            className="mb-4 flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-muted-foreground"
          >
            <Eye className="size-4" aria-hidden="true" />{" "}
            {t("requestAdmin.previewTitle")}
          </h2>
          <RequestPublicView
            r={data}
            locale={locale}
            languages={reference.languages}
          />
        </section>

        <div className="space-y-6">
          <section
            aria-labelledby="private-title"
            className="rounded-2xl border bg-card p-5"
          >
            <h2
              id="private-title"
              className="flex items-center gap-2 font-sans text-lg font-semibold"
            >
              <Lock className="size-5 text-primary" aria-hidden="true" />{" "}
              {t("requestForm.sections.private")}
            </h2>
            {priv ? (
              <dl className="mt-3 space-y-2 text-sm">
                {[
                  [t("requestForm.beneficiaryName"), priv.beneficiary_name],
                  [t("requestForm.contactName"), priv.contact_name],
                  [t("requestForm.relationship"), priv.contact_relationship],
                  [t("requestForm.needsNotes"), priv.disability_notes],
                  [t("requestForm.internalNotes"), priv.internal_notes],
                ]
                  .filter(([, v]) => v)
                  .map(([k, v]) => (
                    <div key={k}>
                      <dt className="font-semibold text-muted-foreground">
                        {k}
                      </dt>
                      <dd className="whitespace-pre-line">{v}</dd>
                    </div>
                  ))}
                {priv.contact_phone ? (
                  <div>
                    <dt className="font-semibold text-muted-foreground">
                      {t("requestForm.contactPhone")}
                    </dt>
                    <dd>
                      <a
                        href={telLink(priv.contact_phone)}
                        className="inline-flex items-center gap-1 text-primary underline underline-offset-4"
                      >
                        <Phone className="size-4" aria-hidden="true" />{" "}
                        {priv.contact_phone}
                      </a>
                    </dd>
                  </div>
                ) : null}
              </dl>
            ) : (
              <p className="mt-2 text-sm text-muted-foreground">
                {can(user, "requests.view_private") || isCreator
                  ? t("requestAdmin.noPrivate")
                  : t("requestForm.privateHidden")}
              </p>
            )}
          </section>

          <section
            aria-labelledby="history-title"
            className="rounded-2xl border bg-card p-5"
          >
            <h2 id="history-title" className="font-sans text-lg font-semibold">
              {t("requestAdmin.history")}
            </h2>
            <ol className="mt-3 space-y-1 border-l-2 pl-4 text-sm">
              {(history ?? []).map((h, i) => (
                <li key={i}>
                  <span className="font-medium">
                    {t(`requestStatus.${h.to_status}`)}
                  </span>
                  <span className="text-muted-foreground">
                    {" "}
                    · {fmt(h.created_at)}
                  </span>
                  {h.note ? (
                    <span className="block text-muted-foreground">
                      “{h.note}”
                    </span>
                  ) : null}
                </li>
              ))}
            </ol>
          </section>
        </div>
      </div>
    </div>
  );
}
