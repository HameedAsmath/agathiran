import Link from "next/link";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { Inbox, MessageCirclePlus } from "lucide-react";
import { requireUser, can } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { BackButton } from "@/components/layout/back-button";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("messaging");
  return { title: t("title") };
}

export default async function MessagesPage({ searchParams }: { searchParams: Promise<{ inbox?: string }> }) {
  const user = await requireUser("/messages");
  const [t, locale, sp] = await Promise.all([getTranslations("messaging"), getLocale(), searchParams]);
  const staffInbox = can(user, "messages.send") && sp.inbox === "support";
  const supabase = await createClient();
  const { data: convs } = await supabase.rpc("my_conversations", { p_support_inbox: staffInbox });
  const fmt = new Intl.DateTimeFormat(locale === "ta" ? "ta-IN" : "en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });

  return (
    <div className="container-page max-w-3xl space-y-5 py-8 sm:py-12">
      <BackButton fallback={user.isStaff ? "/admin" : "/dashboard"} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold sm:text-4xl">{t("title")}</h1>
        {!user.isStaff ? (
          <Button asChild>
            <Link href="/messages/new">
              <MessageCirclePlus aria-hidden="true" /> {t("writeToCoordinators")}
            </Link>
          </Button>
        ) : null}
      </div>
      {can(user, "messages.send") ? (
        <nav aria-label={t("inboxes")} className="flex gap-2">
          <Link href="/messages" aria-current={!staffInbox ? "page" : undefined} className="inline-flex min-h-11 items-center rounded-full border px-4 font-medium aria-[current=page]:border-primary aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground">
            {t("myConversations")}
          </Link>
          <Link href="/messages?inbox=support" aria-current={staffInbox ? "page" : undefined} className="inline-flex min-h-11 items-center gap-2 rounded-full border px-4 font-medium aria-[current=page]:border-primary aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground">
            <Inbox className="size-4" aria-hidden="true" /> {t("supportInbox")}
          </Link>
        </nav>
      ) : null}

      {(convs ?? []).length === 0 ? (
        <p className="rounded-2xl border border-dashed p-8 text-center text-muted-foreground">{staffInbox ? t("inboxEmpty") : t("empty")}</p>
      ) : (
        <ul className="space-y-2">
          {(convs ?? []).map((c) => (
            <li key={c.id}>
              <Link href={`/messages/${c.id}`} className={`flex gap-3 rounded-xl border p-4 hover:bg-secondary ${c.unread > 0 ? "border-primary/40 bg-primary-soft" : "bg-card"}`}>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2 font-semibold">
                    {c.kind === "support" && !staffInbox ? t("coordinators") : c.other_name}
                    {c.title ? <span className="font-normal text-muted-foreground">· {c.title}</span> : null}
                  </span>
                  {c.last_message ? <span className="block truncate text-muted-foreground">{c.last_message}</span> : null}
                  {c.last_message_at ? <span className="block text-sm text-muted-foreground">{fmt.format(new Date(c.last_message_at))}</span> : null}
                </span>
                {c.unread > 0 ? (
                  <Badge variant="accent" className="self-center">
                    {t("unread", { count: Number(c.unread) })}
                  </Badge>
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
