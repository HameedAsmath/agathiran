import "server-only";
import { serverEnv } from "@/lib/env.server";

/**
 * Email provider abstraction. Swap providers with EMAIL_PROVIDER — no code changes.
 * "accepted" means the provider took the message; delivery is confirmed later by webhook.
 */
export type EmailMessage = { to: string; subject: string; html: string; text: string; tag?: string };
export type EmailResult = { ok: true; provider: string; messageId: string | null } | { ok: false; provider: string; error: string };

function parseFrom(from: string): { name: string; email: string } {
  const m = from.match(/^(.*)<([^>]+)>$/);
  return m ? { name: m[1].trim().replace(/^"|"$/g, ""), email: m[2].trim() } : { name: "Agathiran Trust", email: from.trim() };
}

async function post(url: string, headers: Record<string, string>, body: unknown): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);
  try {
    return await fetch(url, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body), signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function sendEmail(msg: EmailMessage): Promise<EmailResult> {
  const env = serverEnv();
  const from = parseFrom(env.EMAIL_FROM);
  try {
    switch (env.EMAIL_PROVIDER) {
      case "brevo": {
        if (!env.BREVO_API_KEY) return { ok: false, provider: "brevo", error: "not_configured" };
        const res = await post("https://api.brevo.com/v3/smtp/email", { "api-key": env.BREVO_API_KEY }, {
          sender: from,
          to: [{ email: msg.to }],
          subject: msg.subject,
          htmlContent: msg.html,
          textContent: msg.text,
          tags: msg.tag ? [msg.tag] : undefined,
        });
        if (!res.ok) return { ok: false, provider: "brevo", error: `http_${res.status}` };
        const body = (await res.json()) as { messageId?: string };
        return { ok: true, provider: "brevo", messageId: body.messageId ?? null };
      }
      case "resend": {
        if (!env.RESEND_API_KEY) return { ok: false, provider: "resend", error: "not_configured" };
        const res = await post("https://api.resend.com/emails", { authorization: `Bearer ${env.RESEND_API_KEY}` }, {
          from: env.EMAIL_FROM,
          to: [msg.to],
          subject: msg.subject,
          html: msg.html,
          text: msg.text,
          tags: msg.tag ? [{ name: "type", value: msg.tag }] : undefined,
        });
        if (!res.ok) return { ok: false, provider: "resend", error: `http_${res.status}` };
        const body = (await res.json()) as { id?: string };
        return { ok: true, provider: "resend", messageId: body.id ?? null };
      }
      case "mailpit": {
        // Local development: the Supabase stack's mail viewer (http://127.0.0.1:54324).
        const res = await post(`${env.MAILPIT_URL}/api/v1/send`, {}, {
          From: { Email: from.email, Name: from.name },
          To: [{ Email: msg.to }],
          Subject: msg.subject,
          HTML: msg.html,
          Text: msg.text,
          Tags: msg.tag ? [msg.tag] : [],
        });
        if (!res.ok) return { ok: false, provider: "mailpit", error: `http_${res.status}` };
        const body = (await res.json()) as { ID?: string };
        return { ok: true, provider: "mailpit", messageId: body.ID ?? null };
      }
      default:
        console.info(`[email:console] to=${msg.to.replace(/(.).+(@.+)/, "$1***$2")} subject="${msg.subject}"`);
        return { ok: true, provider: "console", messageId: null };
    }
  } catch (e) {
    return { ok: false, provider: env.EMAIL_PROVIDER, error: e instanceof Error ? e.name : "unknown" };
  }
}
