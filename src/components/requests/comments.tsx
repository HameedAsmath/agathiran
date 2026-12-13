"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { CornerDownRight, MessageCircle, Pencil, Send, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { editCommentAction, postCommentAction, searchMembersAction } from "@/app/(site)/opportunities/comment-actions";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/native-select";

export type CommentView = {
  id: string;
  parentId: string | null;
  authorId: string;
  authorName: string;
  authorIsStaff: boolean;
  body: string;
  when: string;
  edited: boolean;
};

export function Comments({
  requestId,
  slug,
  comments,
  me,
  canModerate,
}: {
  requestId: string;
  slug: string;
  comments: CommentView[];
  me: string;
  canModerate: boolean;
}) {
  const t = useTranslations("comments");
  const top = comments.filter((c) => !c.parentId);
  const replies = (id: string) => comments.filter((c) => c.parentId === id);

  return (
    <section aria-labelledby="comments-title" className="space-y-4 rounded-2xl border bg-card p-5">
      <h2 id="comments-title" className="flex items-center gap-2 font-sans text-xl font-semibold">
        <MessageCircle className="size-5 text-primary" aria-hidden="true" /> {t("title", { count: comments.length })}
      </h2>
      <p className="text-sm text-muted-foreground">
        {t("privacyHint")}{" "}
        <Link href="/messages/new" className="font-semibold text-primary underline underline-offset-4">
          {t("contactUs")}
        </Link>
      </p>
      <Composer requestId={requestId} slug={slug} />
      {top.length === 0 ? <p className="text-muted-foreground">{t("empty")}</p> : null}
      <ul className="space-y-4">
        {top.map((c) => (
          <li key={c.id}>
            <CommentItem c={c} slug={slug} me={me} canModerate={canModerate} />
            <ul className="mt-2 space-y-2 border-l-2 pl-4">
              {replies(c.id).map((r) => (
                <li key={r.id}>
                  <CommentItem c={r} slug={slug} me={me} canModerate={canModerate} />
                </li>
              ))}
              <li>
                <Composer requestId={requestId} slug={slug} parentId={c.id} compact />
              </li>
            </ul>
          </li>
        ))}
      </ul>
    </section>
  );
}

function CommentItem({ c, slug, me, canModerate }: { c: CommentView; slug: string; me: string; canModerate: boolean }) {
  const t = useTranslations("comments");
  const router = useRouter();
  const [editing, setEditing] = React.useState(false);
  const [text, setText] = React.useState(c.body);
  const mine = c.authorId === me;

  async function save(remove = false) {
    const res = await editCommentAction({ id: c.id, slug, body: text, remove });
    if (!res.ok) return toast.error(t("failed"));
    setEditing(false);
    router.refresh();
  }

  return (
    <article id={`c-${c.id}`} className="scroll-mt-24 rounded-xl bg-secondary/60 p-3">
      <p className="flex flex-wrap items-center gap-2 text-sm">
        <span className="font-semibold">{c.authorName}</span>
        {c.authorIsStaff ? <Badge variant="accent">{t("coordinator")}</Badge> : null}
        <span className="text-muted-foreground">
          {c.when}
          {c.edited ? ` · ${t("edited")}` : ""}
        </span>
      </p>
      {editing ? (
        <div className="mt-2 space-y-2">
          <label htmlFor={`edit-${c.id}`} className="sr-only">
            {t("edit")}
          </label>
          <Textarea id={`edit-${c.id}`} rows={2} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} />
          <div className="flex gap-2">
            <Button size="sm" onClick={() => save()}>
              {t("save")}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>
              {t("cancel")}
            </Button>
          </div>
        </div>
      ) : (
        <p className="mt-1 whitespace-pre-line">{c.body}</p>
      )}
      {(mine || canModerate) && !editing ? (
        <div className="mt-1 flex gap-1">
          {mine ? (
            <Button variant="ghost" size="sm" onClick={() => setEditing(true)} aria-label={t("editNamed")}>
              <Pencil aria-hidden="true" />
            </Button>
          ) : null}
          <Button
            variant="ghost"
            size="sm"
            aria-label={t("deleteNamed")}
            onClick={() => {
              if (window.confirm(t("confirmDelete"))) void save(true);
            }}
          >
            <Trash2 aria-hidden="true" />
          </Button>
        </div>
      ) : null}
    </article>
  );
}

function Composer({ requestId, slug, parentId, compact }: { requestId: string; slug: string; parentId?: string; compact?: boolean }) {
  const t = useTranslations("comments");
  const router = useRouter();
  const [open, setOpen] = React.useState(!compact);
  const [text, setText] = React.useState("");
  const [mentions, setMentions] = React.useState<Array<{ id: string; name: string }>>([]);
  const [suggestions, setSuggestions] = React.useState<Array<{ id: string; name: string; staff: boolean }>>([]);
  const [busy, setBusy] = React.useState(false);
  const id = React.useId();
  const ref = React.useRef<HTMLTextAreaElement>(null);

  // Look up names after "@" (e.g. "@Pri").
  function onChange(value: string) {
    setText(value);
    const caret = ref.current?.selectionStart ?? value.length;
    const m = value.slice(0, caret).match(/@([\p{L}\p{M}]{1,30})$/u);
    if (m) void searchMembersAction(m[1]).then(setSuggestions);
    else setSuggestions([]);
  }

  function pick(s: { id: string; name: string }) {
    const caret = ref.current?.selectionStart ?? text.length;
    const before = text.slice(0, caret).replace(/@([\p{L}\p{M}]{1,30})$/u, `@${s.name} `);
    setText(before + text.slice(caret));
    setMentions((m) => (m.some((x) => x.id === s.id) ? m : [...m, s]));
    setSuggestions([]);
    ref.current?.focus();
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    setBusy(true);
    const stillMentioned = mentions.filter((m) => text.includes(`@${m.name}`)).map((m) => m.id);
    const res = await postCommentAction({ requestId, slug, body: text, parentId: parentId ?? null, mentions: stillMentioned }).catch(() => null);
    setBusy(false);
    if (!res?.ok) return toast.error(t(res?.error === "wf_not_active" ? "notActive" : "failed"));
    setText("");
    setMentions([]);
    if (compact) setOpen(false);
    router.refresh();
  }

  if (!open) {
    return (
      <Button variant="ghost" size="sm" onClick={() => setOpen(true)}>
        <CornerDownRight aria-hidden="true" /> {t("reply")}
      </Button>
    );
  }

  return (
    <form onSubmit={submit} className="relative space-y-2">
      <label htmlFor={id} className={compact ? "sr-only" : "font-semibold"}>
        {compact ? t("replyLabel") : t("askLabel")}
      </label>
      <Textarea
        ref={ref}
        id={id}
        rows={compact ? 2 : 3}
        maxLength={2000}
        value={text}
        placeholder={t("placeholder")}
        aria-describedby={`${id}-hint`}
        onChange={(e) => onChange(e.target.value)}
      />
      <p id={`${id}-hint`} className="text-xs text-muted-foreground">
        {t("mentionHint")}
      </p>
      {suggestions.length ? (
        <ul role="listbox" aria-label={t("mentionList")} className="absolute z-20 mt-1 w-64 rounded-xl border bg-popover p-1 shadow-lg">
          {suggestions.map((s) => (
            <li key={s.id} role="option" aria-selected={false}>
              <button type="button" onClick={() => pick(s)} className="flex min-h-11 w-full items-center gap-2 rounded-lg px-3 text-left hover:bg-secondary">
                {s.name}
                {s.staff ? <Badge variant="accent">{t("coordinator")}</Badge> : null}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <Button type="submit" size={compact ? "sm" : "default"} loading={busy} disabled={!text.trim()}>
        <Send aria-hidden="true" /> {compact ? t("sendReply") : t("post")}
      </Button>
    </form>
  );
}
