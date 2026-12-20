import "server-only";
import { createClient } from "@/lib/supabase/server";
import { publicEnv } from "@/lib/env";
import { isPushConfigured } from "@/lib/push/send";
import { ALL_ON, PREF_KEYS, type NotificationPrefs } from "@/lib/push/device";

export type PushInfo = {
  /** Public key for this site, or undefined when notifications aren't set up on the server. */
  vapidKey: string | undefined;
  /** This person's connected browsers, so the page can tell whether this device is one of them. */
  endpoints: string[];
  hasPhone: boolean;
  prefs: NotificationPrefs;
};

export async function getPushInfo(userId: string): Promise<PushInfo> {
  const supabase = await createClient();
  const [{ data: subs }, { data: row }] = await Promise.all([
    supabase.from("push_subscriptions").select("endpoint, platform").eq("user_id", userId).is("revoked_at", null),
    supabase.from("notification_preferences").select("*").eq("user_id", userId).maybeSingle(),
  ]);
  const prefs = { ...ALL_ON };
  if (row) for (const k of PREF_KEYS) prefs[k] = row[k];
  return {
    vapidKey: isPushConfigured() ? publicEnv().NEXT_PUBLIC_VAPID_PUBLIC_KEY : undefined,
    endpoints: (subs ?? []).map((s) => s.endpoint),
    hasPhone: (subs ?? []).some((s) => s.platform === "ios" || s.platform === "android"),
    prefs,
  };
}
