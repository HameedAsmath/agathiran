"use client";

import type { RealtimePostgresChangesPayload } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";

type Spec = { event: "INSERT" | "UPDATE" | "DELETE" | "*"; table: string; filter?: string };

/**
 * Subscribe to row changes as the signed-in user.
 * The session is loaded and handed to Realtime *before* joining; joining earlier registers the
 * listener with the anonymous key, and row-level security then silently hides every change.
 * Returns an unsubscribe function (safe to call before the join finishes).
 */
export function subscribeToChanges(
  name: string,
  spec: Spec,
  onChange: (payload: RealtimePostgresChangesPayload<Record<string, unknown>>) => void,
): () => void {
  const supabase = createClient();
  let cancelled = false;
  let channel: ReturnType<typeof supabase.channel> | null = null;

  void (async () => {
    const { data } = await supabase.auth.getSession();
    if (cancelled || !data.session) return;
    await supabase.realtime.setAuth(data.session.access_token);
    if (cancelled) return;
    // Unique topic: React may mount twice, and a reused topic can attach to a closing channel.
    channel = supabase
      .channel(`${name}-${crypto.randomUUID()}`)
      .on("postgres_changes", { event: spec.event, schema: "public", table: spec.table, filter: spec.filter }, onChange)
      .subscribe((status, err) => {
        if (process.env.NODE_ENV !== "production" && (status === "CHANNEL_ERROR" || status === "TIMED_OUT")) {
          console.warn("[realtime]", name, status, err?.message);
        }
      });
  })();

  return () => {
    cancelled = true;
    if (channel) void supabase.removeChannel(channel);
  };
}
