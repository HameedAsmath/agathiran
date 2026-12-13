"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { startConversationAction } from "@/app/(site)/messages/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/** Volunteer: "Write to coordinators" (topic optional). Staff: message a specific member. */
export function StartConversation({ withUserId, label, askTopic }: { withUserId?: string; label: string; askTopic?: boolean }) {
  const t = useTranslations("messaging");
  const te = useTranslations("errors");
  const router = useRouter();
  const [topic, setTopic] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  async function start() {
    setBusy(true);
    const res = await startConversationAction(withUserId ?? null, topic).catch(() => null);
    setBusy(false);
    if (!res?.ok || !res.data) return toast.error(te(res && !res.ok ? res.error : "network"));
    router.push(`/messages/${res.data.id}`);
  }

  return (
    <div className="space-y-3">
      {askTopic ? (
        <div>
          <label htmlFor="conv-topic" className="font-semibold">
            {t("topic")}
          </label>
          <Input id="conv-topic" maxLength={160} value={topic} placeholder={t("topicPlaceholder")} onChange={(e) => setTopic(e.target.value)} />
        </div>
      ) : null}
      <Button onClick={start} loading={busy}>
        <MessageCircle aria-hidden="true" /> {label}
      </Button>
    </div>
  );
}
