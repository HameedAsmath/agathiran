"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Camera, FileCheck2, Lock, Upload } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { registerDocumentAction, setAvatarAction } from "@/app/(site)/onboarding/actions";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export type UploadsPanelProps = {
  userId: string;
  avatarUrl: string | null;
  verificationStatus: "unverified" | "pending" | "verified" | "rejected_document";
  documents: Array<{ id: string; kind: string; review_status: string; created_at: string; original_name: string | null }>;
};

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const DOC_TYPES = [...IMAGE_TYPES, "application/pdf"];
const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf" };

function randomId(len = 10) {
  return Array.from(crypto.getRandomValues(new Uint8Array(len)), (b) => (b % 36).toString(36)).join("");
}

export function UploadsPanel({ userId, avatarUrl, verificationStatus, documents }: UploadsPanelProps) {
  const t = useTranslations("uploads");
  const router = useRouter();
  const [preview, setPreview] = React.useState<string | null>(avatarUrl);
  const [busy, setBusy] = React.useState<"avatar" | "doc" | null>(null);
  const avatarInput = React.useRef<HTMLInputElement>(null);
  const docInput = React.useRef<HTMLInputElement>(null);

  async function onAvatar(file: File | undefined) {
    if (!file) return;
    if (!IMAGE_TYPES.includes(file.type)) return toast.error(t("typeImage"));
    if (file.size > 2 * 1024 * 1024) return toast.error(t("tooBig", { mb: 2 }));
    setBusy("avatar");
    try {
      const path = `${userId}/avatar-${randomId()}.${EXT[file.type]}`;
      const { error } = await createClient().storage.from("avatars").upload(path, file, { contentType: file.type });
      if (error) throw error;
      const res = await setAvatarAction(path);
      if (!res.ok) throw new Error(res.error);
      setPreview(URL.createObjectURL(file));
      toast.success(t("photoSaved"));
    } catch {
      toast.error(t("failed"));
    } finally {
      setBusy(null);
      if (avatarInput.current) avatarInput.current.value = "";
    }
  }

  async function onDocument(file: File | undefined) {
    if (!file) return;
    if (!DOC_TYPES.includes(file.type)) return toast.error(t("typeDoc"));
    if (file.size > 5 * 1024 * 1024) return toast.error(t("tooBig", { mb: 5 }));
    setBusy("doc");
    try {
      const path = `${userId}/${crypto.randomUUID()}.${EXT[file.type]}`;
      const { error } = await createClient().storage.from("documents").upload(path, file, { contentType: file.type });
      if (error) throw error;
      const res = await registerDocumentAction({ path, mime: file.type, size: file.size, name: file.name, kind: "address_proof" });
      if (!res.ok) throw new Error(res.error);
      toast.success(t("docSaved"));
      router.refresh();
    } catch {
      toast.error(t("failed"));
    } finally {
      setBusy(null);
      if (docInput.current) docInput.current.value = "";
    }
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <section aria-labelledby="photo-title" className="rounded-xl border p-4">
        <h3 id="photo-title" className="font-sans text-base font-semibold">
          {t("photoTitle")} <span className="font-normal text-muted-foreground">({t("optional")})</span>
        </h3>
        <p className="mt-1 text-sm text-muted-foreground">{t("photoHint")}</p>
        <div className="mt-3 flex items-center gap-3">
          <span className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-secondary">
            {preview ? (
              // eslint-disable-next-line @next/next/no-img-element -- signed/blob URL, not optimisable
              <img src={preview} alt={t("photoAlt")} className="size-full object-cover" />
            ) : (
              <Camera className="size-7 text-muted-foreground" aria-hidden="true" />
            )}
          </span>
          <input
            ref={avatarInput}
            id="avatar-file"
            type="file"
            tabIndex={-1}
            aria-label={t("photoTitle")}
            accept={IMAGE_TYPES.join(",")}
            className="sr-only"
            onChange={(e) => onAvatar(e.target.files?.[0])}
          />
          <Button type="button" variant="outline" loading={busy === "avatar"} onClick={() => avatarInput.current?.click()}>
            <Camera aria-hidden="true" /> {preview ? t("changePhoto") : t("choosePhoto")}
          </Button>
        </div>
      </section>

      <section aria-labelledby="proof-title" className="rounded-xl border p-4">
        <h3 id="proof-title" className="flex items-center gap-2 font-sans text-base font-semibold">
          <Lock className="size-4" aria-hidden="true" /> {t("proofTitle")}{" "}
          <span className="font-normal text-muted-foreground">({t("optional")})</span>
        </h3>
        <p className="mt-1 text-sm text-muted-foreground">{t("proofHint")}</p>
        <p className="mt-2">
          <Badge variant={verificationStatus === "verified" ? "default" : "muted"}>
            <FileCheck2 aria-hidden="true" /> {t(`status.${verificationStatus}`)}
          </Badge>
        </p>
        {documents.length ? (
          <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
            {documents.slice(0, 3).map((d) => (
              <li key={d.id}>
                {d.original_name ?? t("document")} — {t(`status.${d.review_status}`)}
              </li>
            ))}
          </ul>
        ) : null}
        <input
          ref={docInput}
          id="proof-file"
          type="file"
          tabIndex={-1}
          aria-label={t("proofTitle")}
          accept={DOC_TYPES.join(",")}
          className="sr-only"
          onChange={(e) => onDocument(e.target.files?.[0])}
        />
        <Button type="button" variant="outline" className="mt-3" loading={busy === "doc"} onClick={() => docInput.current?.click()}>
          <Upload aria-hidden="true" /> {t("uploadProof")}
        </Button>
      </section>
    </div>
  );
}
