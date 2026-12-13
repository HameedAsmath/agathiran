import "server-only";
import { getTranslations } from "next-intl/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { publicEnv } from "@/lib/env";
import { serverEnv } from "@/lib/env.server";
import { sendEmail } from "@/lib/email/provider";
import { emailLayout } from "@/lib/email/layout";
import { isPushConfigured, sendPush } from "@/lib/push/send";
import { channelsFor, DEFAULT_PREFS, type Prefs } from "./channels";
import { renderNotification } from "./render";

/**
 * Deliver pending notifications by email and Web Push (in-app needs no delivery).
 * Runs from the /api/jobs/dispatch route, called every minute by pg_cron (+ pg_net)
 * and right after actions that create notifications. Safe to run concurrently:
 * each notification is claimed with a conditional update before sending.
 */
export async function dispatchPending(limit = 50): Promise<{ processed: number; emails: number; pushes: number; skipped: number }> {
  const db = createAdminClient();
  const site = publicEnv().NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  const stats = { processed: 0, emails: 0, pushes: 0, skipped: 0 };

  const since = new Date(Date.now() - 2 * 864e5).toISOString();
  const { data: pending } = await db
    .from("notifications")
    .select("id, user_id, type, title, body, link_path, params, created_at, request:requests(title)")
    .is("dispatched_at", null)
    .gte("created_at", since)
    .order("created_at")
    .limit(limit);
  if (!pending?.length) return stats;

  // Daily email budget (stay inside the provider's free tier).
  const dayStart = new Date(new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }) + "T00:00:00+05:30").toISOString();
  const { count: sentToday } = await db.from("email_delivery_logs").select("id", { count: "exact", head: true }).gte("created_at", dayStart).neq("status", "skipped");
  let emailBudget = Math.max(0, serverEnv().EMAIL_DAILY_LIMIT - (sentToday ?? 0));

  const userIds = [...new Set(pending.map((n) => n.user_id))];
  const [{ data: profiles }, { data: prefRows }, { data: subs }] = await Promise.all([
    db.from("profiles").select("id, email, preferred_locale, account_status").in("id", userIds),
    db.from("notification_preferences").select("*").in("user_id", userIds),
    db.from("push_subscriptions").select("id, user_id, endpoint, p256dh, auth_secret").in("user_id", userIds).is("revoked_at", null),
  ]);

  const translators = {
    en: await getTranslations({ locale: "en", namespace: "notif" }),
    ta: await getTranslations({ locale: "ta", namespace: "notif" }),
  };
  const common = {
    en: await getTranslations({ locale: "en", namespace: "notifEmail" }),
    ta: await getTranslations({ locale: "ta", namespace: "notifEmail" }),
  };
  const pushOn = isPushConfigured();

  for (const n of pending) {
    // Claim it (another dispatcher run may be processing the same batch).
    const { data: claimed } = await db.from("notifications").update({ dispatched_at: new Date().toISOString() }).eq("id", n.id).is("dispatched_at", null).select("id");
    if (!claimed?.length) continue;
    stats.processed++;

    const profile = profiles?.find((p) => p.id === n.user_id);
    if (!profile || profile.account_status !== "active") continue;
    const locale = profile.preferred_locale === "ta" ? "ta" : "en";
    const prefs: Prefs = { ...DEFAULT_PREFS, ...(prefRows?.find((r) => r.user_id === n.user_id) ?? {}) };
    const params = (n.params ?? {}) as Record<string, unknown>;
    const channels = channelsFor(n.type, prefs, Array.isArray(params.channels) ? (params.channels as string[]) : undefined);
    const t = translators[locale];
    const text = renderNotification({ ...n, params: params as Record<string, unknown>, request_title: n.request?.title }, (k, v) => t(k, v), (k) => t.has(k));
    const url = `${site}${n.link_path ?? "/notifications"}`;

    if (channels.email && profile.email) {
      if (emailBudget <= 0) {
        stats.skipped++;
        await db.from("email_delivery_logs").insert({ user_id: profile.id, to_email: profile.email, template: n.type, subject: text.title, provider: "budget", status: "skipped", error: "daily_limit", notification_id: n.id });
      } else {
        emailBudget--;
        const c = common[locale];
        const mail = emailLayout({
          lang: locale,
          preheader: text.body.slice(0, 90),
          title: text.title,
          body: text.body,
          ctaLabel: c("open"),
          ctaUrl: url,
          footer: c("footer"),
          trustName: c("trust"),
        });
        const res = await sendEmail({ to: profile.email, subject: text.title, html: mail.html, text: mail.text, tag: n.type });
        stats.emails += res.ok ? 1 : 0;
        await db.from("email_delivery_logs").insert({
          user_id: profile.id,
          to_email: profile.email,
          template: n.type,
          subject: text.title,
          provider: res.provider,
          provider_message_id: res.ok ? res.messageId : null,
          status: res.ok ? "accepted" : "failed",
          error: res.ok ? null : res.error,
          notification_id: n.id,
          attempts: 1,
        });
        if (!res.ok) {
          await db.from("admin_alerts").upsert(
            { kind: "email_failure", severity: "warning", title: "Some emails could not be sent", body: `Provider: ${res.provider} (${res.error})`, dedupe_key: `email_failure:${new Date().toISOString().slice(0, 10)}` },
            { onConflict: "dedupe_key", ignoreDuplicates: true },
          );
        }
      }
    }

    if (channels.push && pushOn) {
      for (const s of subs?.filter((x) => x.user_id === n.user_id) ?? []) {
        const res = await sendPush(s, { title: text.title, body: text.body.slice(0, 180), url: n.link_path ?? "/notifications", tag: n.type, lang: locale });
        await db.from("push_delivery_logs").insert({ subscription_id: s.id, notification_id: n.id, status: res.ok ? "accepted" : "failed", http_status: res.ok ? 201 : res.status });
        if (res.ok) {
          stats.pushes++;
          await db.from("push_subscriptions").update({ last_success_at: new Date().toISOString(), failure_count: 0 }).eq("id", s.id);
        } else if (res.gone) {
          await db.from("push_subscriptions").update({ revoked_at: new Date().toISOString() }).eq("id", s.id);
        }
      }
    }
  }
  return stats;
}
