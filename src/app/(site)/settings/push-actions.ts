"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/session";
import type { ActionResult } from "@/lib/actions/result";
import { isPushConfigured, sendPush } from "@/lib/push/send";

const subSchema = z.object({
  endpoint: z.url().refine((u) => u.startsWith("https://"), "https only").max(1000),
  keys: z.object({ p256dh: z.string().min(20).max(200), auth: z.string().min(8).max(100) }),
  platform: z.enum(["ios", "android", "desktop", "other"]),
  userAgent: z.string().max(400).optional(),
});

export async function savePushSubscriptionAction(input: unknown): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "sessionExpired" };
  const p = subSchema.safeParse(input);
  if (!p.success) return { ok: false, error: "generic" };
  const supabase = await createClient();
  // The same browser may re-subscribe: replace by endpoint (RLS keeps it to the user's own rows).
  await supabase.from("push_subscriptions").delete().eq("endpoint", p.data.endpoint);
  const { error } = await supabase.from("push_subscriptions").insert({
    user_id: user.id,
    endpoint: p.data.endpoint,
    p256dh: p.data.keys.p256dh,
    auth_secret: p.data.keys.auth,
    platform: p.data.platform,
    user_agent: p.data.userAgent?.slice(0, 400),
  });
  if (error) return { ok: false, error: error.code === "RL429" ? "rateLimited" : "generic" };
  await supabase.from("notification_preferences").upsert({ user_id: user.id, push_enabled: true }, { onConflict: "user_id" });
  return { ok: true };
}

export async function removePushSubscriptionAction(endpoint: string): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "sessionExpired" };
  const supabase = await createClient();
  await supabase.from("push_subscriptions").update({ revoked_at: new Date().toISOString() }).eq("endpoint", endpoint.slice(0, 1000)).eq("user_id", user.id);
  return { ok: true };
}

export async function sendTestPushAction(title: string, body: string): Promise<ActionResult<{ sent: number }>> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "sessionExpired" };
  if (!isPushConfigured()) return { ok: false, error: "pushNotConfigured" };
  const supabase = await createClient();
  const { data: subs } = await supabase.from("push_subscriptions").select("id, endpoint, p256dh, auth_secret").eq("user_id", user.id).is("revoked_at", null);
  let sent = 0;
  for (const s of subs ?? []) {
    const r = await sendPush(s, { title: title.slice(0, 80), body: body.slice(0, 160), url: "/notifications", tag: "test" });
    if (r.ok) sent++;
    // That device is gone (uninstalled, or permission removed): stop counting it as connected.
    else if (r.gone) await supabase.from("push_subscriptions").update({ revoked_at: new Date().toISOString() }).eq("id", s.id);
  }
  return sent ? { ok: true, data: { sent } } : { ok: false, error: "pushFailed" };
}
