import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { ArrowLeft } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { Conversation, type MessageView } from "@/components/messages/conversation";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("messaging");
  return { title: t("title"), robots: { index: false } };
}

export default async function ConversationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const user = await requireUser(`/messages/${id}`);
  const [t, locale] = await Promise.all([getTranslations("messaging"), getLocale()]);
  const supabase = await createClient();

  // RLS returns nothing unless the user is a member (or coordinator for the support inbox).
  const { data: conv } = await supabase.from("conversations").select("id, kind, title").eq("id", id).maybeSingle();
  if (!conv) notFound();
  const { data: rows } = await supabase
    .from("messages")
    .select("id, sender_id, body, created_at")
    .eq("conversation_id", id)
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .limit(150);
  const senderIds = [...new Set((rows ?? []).map((m) => m.sender_id).filter((x): x is string => Boolean(x)))];
  const { data: people } = senderIds.length ? await supabase.from("member_directory").select("id, display_name, is_staff").in("id", senderIds) : { data: [] };
  const fmt = new Intl.DateTimeFormat(locale === "ta" ? "ta-IN" : "en-IN", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Kolkata" });

  const messages: MessageView[] = (rows ?? []).reverse().map((m) => {
    const who = people?.find((p) => p.id === m.sender_id);
    return {
      id: m.id,
      mine: m.sender_id === user.id,
      sender: who ? `${who.display_name}${who.is_staff ? ` · ${t("coordinator")}` : ""}` : t("someone"),
      body: m.body,
      when: fmt.format(new Date(m.created_at)),
    };
  });

  return (
    <div className="container-page max-w-3xl space-y-4 py-6 sm:py-10">
      <Link href={user.isStaff && conv.kind === "support" ? "/messages?inbox=support" : "/messages"} className="inline-flex min-h-10 items-center gap-1 font-medium text-primary underline-offset-4 hover:underline">
        <ArrowLeft className="size-4" aria-hidden="true" /> {t("allMessages")}
      </Link>
      <h1 className="text-2xl font-semibold">{conv.kind === "support" && !user.isStaff ? t("coordinators") : (conv.title ?? t("conversation"))}</h1>
      <Conversation conversationId={id} messages={messages} />
    </div>
  );
}
