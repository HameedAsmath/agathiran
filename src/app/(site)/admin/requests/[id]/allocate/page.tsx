import Link from "next/link";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { ArrowLeft } from "lucide-react";
import { requireStaff, can } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { formatDateRange } from "@/lib/format";
import {
  AllocationBoard,
  type BoardAllocation,
  type BoardDate,
  type Suggestion,
} from "@/components/requests/allocation-board";
import { CompletionPanel } from "@/components/requests/completion-panel";
import { RequestStatusBadge } from "@/components/requests/status-badge";
import { MarkOffersSeen } from "@/components/requests/mark-offers-seen";
import { getNewOfferCounts } from "@/lib/data/offers";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("allocation");
  return { title: t("title"), robots: { index: false } };
}

export default async function AllocatePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ date?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const user = await requireStaff(`/admin/requests/${id}/allocate`);
  if (
    !can(user, "allocations.manage") &&
    !can(user, "interests.view") &&
    !can(user, "requests.complete")
  )
    redirect(`/admin/requests/${id}`);
  const [t, locale] = await Promise.all([getTranslations(), getLocale()]);
  const supabase = await createClient();

  const { data: r } = await supabase
    .from("requests")
    .select(
      "id, title, status, volunteers_needed, preferred_gender, last_date, dates:request_dates(id, on_date, volunteers_needed, status)",
    )
    .eq("id", id)
    .maybeSingle();
  if (!r) notFound();

  const today = new Date().toLocaleDateString("en-CA", {
    timeZone: "Asia/Kolkata",
  });
  const dateRows = (r.dates ?? [])
    .filter((d) => d.status !== "cancelled")
    .sort((a, b) => a.on_date.localeCompare(b.on_date));
  const counts = await Promise.all(
    dateRows.map((d) => supabase.rpc("date_allocated_count", { p_date: d.id })),
  );
  const { data: externalAll } = await supabase
    .from("external_assignments")
    .select("id, request_date_id, person_name, person_phone, notes")
    .eq("request_id", id)
    .is("cancelled_at", null);

  const dates: BoardDate[] = dateRows.map((d, i) => ({
    id: d.id,
    label: formatDateRange(d.on_date, d.on_date, locale),
    needed: d.volunteers_needed ?? r.volunteers_needed,
    filled: Number(counts[i]?.data ?? 0),
    external: (externalAll ?? []).filter((e) => e.request_date_id === d.id)
      .length,
    isPast: d.on_date < today,
  }));
  const firstOpen =
    dates.find((d) => !d.isPast && d.filled < d.needed) ??
    dates.find((d) => !d.isPast) ??
    dates[0];
  const selected = dates.find((d) => d.id === sp.date) ?? firstOpen;

  const [{ data: allocRows }, { data: suggestions }] = selected
    ? await Promise.all([
        supabase
          .from("request_allocations")
          .select(
            "id, volunteer_id, status, is_backup, volunteer:profiles!request_allocations_volunteer_id_fkey(full_name), withdrawals:allocation_withdrawals(id, reason, is_late, decided_at)",
          )
          .eq("request_date_id", selected.id)
          .in("status", [
            "proposed",
            "accepted",
            "withdrawal_requested",
            "completed",
            "no_show",
          ])
          .order("allocated_at"),
        can(user, "allocations.manage") || can(user, "interests.view")
          ? supabase.rpc("suggest_volunteers", {
              p_date: selected.id,
              p_limit: 40,
            })
          : Promise.resolve({ data: [] as Suggestion[] }),
      ])
    : [{ data: [] }, { data: [] as Suggestion[] }];

  const allocations: BoardAllocation[] = (allocRows ?? []).map((a) => {
    const open = (a.withdrawals ?? []).find((w) => !w.decided_at);
    return {
      id: a.id,
      volunteerId: a.volunteer_id,
      name: a.volunteer?.full_name || t("allocation.volunteer"),
      status: a.status,
      isBackup: a.is_backup,
      withdrawalId: open?.id ?? null,
      withdrawalReason: open?.reason ?? null,
      isLate: open?.is_late ?? false,
    };
  });

  // Completion check is offered once the dates have passed.
  const needsCompletion =
    can(user, "requests.complete") &&
    (r.status === "awaiting_completion" ||
      (r.status === "published" &&
        r.last_date !== null &&
        r.last_date < today));
  let completionVolunteers: Array<{ allocationId: string; label: string }> = [];
  if (needsCompletion) {
    const { data } = await supabase
      .from("request_allocations")
      .select(
        "id, volunteer:profiles!request_allocations_volunteer_id_fkey(full_name), date:request_dates(on_date)",
      )
      .eq("request_id", id)
      .eq("status", "accepted");
    completionVolunteers = (data ?? []).map((a) => ({
      allocationId: a.id,
      label: `${a.volunteer?.full_name ?? t("allocation.volunteer")} · ${a.date ? formatDateRange(a.date.on_date, a.date.on_date, locale) : ""}`,
    }));
  }

  const newOffers = await getNewOfferCounts();

  return (
    <div className="space-y-5">
      <MarkOffersSeen requestId={id} hadNew={(newOffers.get(id) ?? 0) > 0} />
      <Link
        href={`/admin/requests/${id}`}
        className="inline-flex min-h-10 items-center gap-1 font-medium text-primary underline-offset-4 hover:underline"
      >
        <ArrowLeft className="size-4" aria-hidden="true" /> {r.title}
      </Link>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-3xl font-semibold">{t("allocation.title")}</h1>
        <RequestStatusBadge
          status={r.status}
          label={t(`requestStatus.${r.status}`)}
        />
      </div>
      {needsCompletion ? (
        <CompletionPanel requestId={id} volunteers={completionVolunteers} />
      ) : null}
      {dates.length === 0 || !selected ? (
        <p className="text-muted-foreground">{t("allocation.noDates")}</p>
      ) : (
        <AllocationBoard
          requestId={id}
          dates={dates}
          selectedDateId={selected.id}
          allocations={allocations}
          externals={(externalAll ?? [])
            .filter((e) => e.request_date_id === selected.id)
            .map((e) => ({
              id: e.id,
              name: e.person_name,
              phone: e.person_phone,
              notes: e.notes,
            }))}
          suggestions={(suggestions ?? []) as Suggestion[]}
          canExternal={can(user, "external_assignments.manage")}
          preferredGender={r.preferred_gender}
        />
      )}
    </div>
  );
}
