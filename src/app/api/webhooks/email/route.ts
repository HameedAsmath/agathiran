import { NextResponse, type NextRequest } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { serverEnv } from "@/lib/env.server";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

/**
 * Delivery-status webhook (Brevo or Resend). Configure the provider to call
 *   https://YOUR_SITE/api/webhooks/email?token=EMAIL_WEBHOOK_SECRET
 * An email only counts as "delivered" when this webhook says so.
 */
const BREVO: Record<string, string> = {
  delivered: "delivered", opened: "opened", unique_opened: "opened", hard_bounce: "bounced", soft_bounce: "bounced",
  blocked: "failed", invalid_email: "failed", error: "failed", spam: "complained",
};
const RESEND: Record<string, string> = {
  "email.delivered": "delivered", "email.opened": "opened", "email.bounced": "bounced", "email.complained": "complained", "email.failed": "failed",
};

export async function POST(req: NextRequest) {
  const secret = serverEnv().EMAIL_WEBHOOK_SECRET;
  const token = req.nextUrl.searchParams.get("token") ?? "";
  if (!secret || token.length !== secret.length || !timingSafeEqual(Buffer.from(token), Buffer.from(secret))) {
    return NextResponse.json({ error: "unauthorised" }, { status: 401 });
  }
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }

  let messageId: string | null = null;
  let status: string | undefined;
  if (typeof body.event === "string") {
    messageId = typeof body["message-id"] === "string" ? (body["message-id"] as string) : null;
    status = BREVO[body.event];
  } else if (typeof body.type === "string") {
    const data = (body.data ?? {}) as Record<string, unknown>;
    messageId = typeof data.email_id === "string" ? data.email_id : null;
    status = RESEND[body.type];
  }
  if (!messageId || !status) return NextResponse.json({ ignored: true });

  const db = createAdminClient();
  await db
    .from("email_delivery_logs")
    .update({ status: status as "delivered" | "opened" | "bounced" | "failed" | "complained" })
    .eq("provider_message_id", messageId);
  if (status === "bounced" || status === "failed") {
    await db.from("admin_alerts").upsert(
      { kind: "email_failure", severity: "warning", title: "Some emails could not be delivered", body: "Check Email delivery for details.", dedupe_key: `email_failure:${new Date().toISOString().slice(0, 10)}` },
      { onConflict: "dedupe_key", ignoreDuplicates: true },
    );
  }
  return NextResponse.json({ ok: true });
}
