/**
 * Turn a stored notification into text in the reader's language.
 * Database functions store an English fallback title/body plus `params`;
 * here we prefer the translated template for each type.
 */
export type StoredNotification = {
  type: string;
  title: string;
  body: string | null;
  params: Record<string, unknown> | null;
  request_title?: string | null;
};

type T = (key: string, values?: Record<string, string>) => string;
type Has = (key: string) => boolean;

export function renderNotification(n: StoredNotification, t: T, has: Has): { title: string; body: string } {
  const p = (n.params ?? {}) as Record<string, string>;
  const values = { actor: p.actor ?? "", request: p.request ?? n.request_title ?? "", when: p.when ?? "" };
  // Admin-written announcements and people's own words are shown as written.
  if (n.type === "announcement") return { title: n.title, body: n.body ?? "" };
  const titleKey = `${n.type}.title`;
  const bodyKey = `${n.type}.body`;
  const title = has(titleKey) ? t(titleKey, values) : n.title;
  const keepBody = n.type === "mention" || n.type === "comment_reply" || n.type === "direct_message";
  const body = keepBody ? (n.body ?? "") : has(bodyKey) ? t(bodyKey, values) : (n.body ?? "");
  return { title, body };
}
