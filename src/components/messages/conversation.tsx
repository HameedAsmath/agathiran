"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Send } from "lucide-react";
import { toast } from "sonner";
import { subscribeToChanges } from "@/lib/supabase/realtime";
import { markConversationReadAction, sendMessageAction } from "@/app/(site)/messages/actions";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/native-select";
import { cn } from "@/lib/utils";

export type MessageView = { id: string; mine: boolean; sender: string; body: string; when: string };

/** Chat thread: new messages arrive live through Supabase Realtime (RLS-protected). */
export function Conversation({ conversationId, messages }: { conversationId: string; messages: MessageView[] }) {
  const t = useTranslations("messaging");
  const te = useTranslations("errors");
  const router = useRouter();
  const [text, setText] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const endRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    void markConversationReadAction(conversationId);
    const unsubscribe = subscribeToChanges(
      `conv-${conversationId}`,
      { event: "INSERT", table: "messages", filter: `conversation_id=eq.${conversationId}` },
      () => {
        router.refresh();
        void markConversationReadAction(conversationId);
      },
    );
    // Phones pause sockets in the background: catch up whenever the page is shown again.
    const onVisible = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      unsubscribe();
    };
  }, [conversationId, router]);

  React.useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body) return;
    setBusy(true);
    const res = await sendMessageAction(conversationId, body).catch(() => null);
    setBusy(false);
    if (!res?.ok) return toast.error(te(res && !res.ok ? res.error : "network"));
    setText("");
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-4">
      <ol aria-label={t("thread")} aria-live="polite" className="space-y-3">
        {messages.length === 0 ? <li className="text-center text-muted-foreground">{t("startHint")}</li> : null}
        {messages.map((m) => (
          <li key={m.id} className={cn("flex", m.mine ? "justify-end" : "justify-start")}>
            <div className={cn("max-w-[85%] rounded-2xl px-4 py-2.5", m.mine ? "rounded-br-sm bg-primary text-primary-foreground" : "rounded-bl-sm bg-secondary")}>
              {!m.mine ? <p className="text-sm font-semibold">{m.sender}</p> : <p className="sr-only">{t("you")}</p>}
              <p className="whitespace-pre-line">{m.body}</p>
              <p className={cn("mt-1 text-xs", m.mine ? "text-primary-foreground/80" : "text-muted-foreground")}>{m.when}</p>
            </div>
          </li>
        ))}
      </ol>
      <div ref={endRef} />
      <form onSubmit={send} className="sticky bottom-0 flex items-end gap-2 border-t bg-background pb-safe pt-3">
        <label htmlFor="msg-body" className="sr-only">
          {t("write")}
        </label>
        <Textarea
          id="msg-body"
          rows={2}
          maxLength={4000}
          value={text}
          placeholder={t("write")}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) void send(e);
          }}
        />
        <Button type="submit" size="icon" loading={busy} aria-label={t("send")} disabled={!text.trim()}>
          <Send aria-hidden="true" />
        </Button>
      </form>
    </div>
  );
}
