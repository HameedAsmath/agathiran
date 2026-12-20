import "server-only";
import { sendNotification, setVapidDetails } from "web-push";
import { serverEnv } from "@/lib/env.server";
import { publicEnv } from "@/lib/env";

let configured = false;

export function isPushConfigured(): boolean {
  return Boolean(publicEnv().NEXT_PUBLIC_VAPID_PUBLIC_KEY && serverEnv().VAPID_PRIVATE_KEY);
}

function configure() {
  if (configured) return;
  setVapidDetails(serverEnv().VAPID_SUBJECT, publicEnv().NEXT_PUBLIC_VAPID_PUBLIC_KEY!, serverEnv().VAPID_PRIVATE_KEY!);
  configured = true;
}

export type PushResult = { ok: true } | { ok: false; gone: boolean; status: number | null };

/** Send one Web Push message. `gone` = subscription expired (404/410) and should be removed. */
export async function sendPush(
  sub: { endpoint: string; p256dh: string; auth_secret: string },
  payload: { title: string; body: string; url: string; tag?: string; lang?: string },
): Promise<PushResult> {
  configure();
  try {
    await sendNotification(
      { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth_secret } },
      JSON.stringify(payload),
      // "high" so a sleeping phone shows it straight away instead of when it next wakes up.
      { TTL: 60 * 60 * 24, urgency: "high" },
    );
    return { ok: true };
  } catch (e) {
    const status = typeof e === "object" && e && "statusCode" in e ? Number((e as { statusCode: number }).statusCode) : null;
    return { ok: false, gone: status === 404 || status === 410, status };
  }
}
