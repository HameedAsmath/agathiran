"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  Check,
  ImageOff,
  ImagePlus,
  RotateCcw,
  Sparkles,
  Star,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import {
  deletePosterImageAction,
  registerPosterImageAction,
  setPosterImageDefaultAction,
} from "@/app/(site)/admin/requests/poster-actions";
import { useAdminAction } from "@/components/admin/use-sensitive-action";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type LibraryImage = {
  id: string;
  label: string;
  url: string;
  categoryId: number | null;
  isDefault: boolean;
};
export type PosterImages = {
  library: LibraryImage[];
  autoUrl: string;
  builtinUrl: string;
};

const TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

/** One picture choice (thumbnail button). */
function Tile({
  on,
  onPick,
  label,
  url,
  badge,
  icon,
}: {
  on: boolean;
  onPick: () => void;
  label: string;
  url: string | null;
  badge?: string;
  icon?: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onPick}
      aria-pressed={on}
      className={cn(
        "relative flex aspect-[4/3] flex-col items-center justify-center overflow-hidden rounded-lg border-2 text-xs font-medium",
        on
          ? "border-primary ring-2 ring-primary/30"
          : "border-input hover:border-primary/50",
      )}
    >
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element -- small thumbnails; next/image adds nothing here
        <img
          src={url}
          alt=""
          className="absolute inset-0 size-full object-cover"
        />
      ) : (
        <span className="flex flex-col items-center gap-1 text-muted-foreground">
          {icon}
        </span>
      )}
      <span className="absolute inset-x-0 bottom-0 truncate bg-black/60 px-1 py-0.5 text-white">
        {label}
      </span>
      {badge ? (
        <span className="absolute left-1 top-1 rounded bg-accent px-1 text-[10px] font-bold text-accent-foreground">
          {badge}
        </span>
      ) : null}
      {on ? (
        <span className="absolute right-1 top-1 flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
          <Check className="size-3.5" aria-hidden="true" />
        </span>
      ) : null}
    </button>
  );
}

/**
 * Choose the poster's picture. Everyone with poster access can pick; only a Super Admin
 * can upload, set defaults or delete (enforced by the database and storage policies).
 */
export function PosterPictures({
  value,
  onChange,
  images,
  categoryId,
  categoryName,
  isSuperAdmin,
}: {
  value: string;
  onChange: (v: string) => void;
  images: PosterImages;
  categoryId: number;
  categoryName: string;
  isSuperAdmin: boolean;
}) {
  const t = useTranslations("poster.picture");
  const router = useRouter();
  const { run, pending, dialog } = useAdminAction();
  const fileRef = React.useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = React.useState(false);
  const selectedLib = images.library.find((x) => x.id === value);

  async function upload(file: File | undefined) {
    if (!file) return;
    const ext = TYPES[file.type];
    if (!ext) return toast.error(t("wrongType"));
    if (file.size > 3 * 1024 * 1024) return toast.error(t("tooBig"));
    setUploading(true);
    try {
      const path = `${crypto.randomUUID()}.${ext}`;
      const { error } = await createClient()
        .storage.from("poster-art")
        .upload(path, file, {
          contentType: file.type,
          cacheControl: "31536000",
        });
      if (error) throw error;
      const res = await registerPosterImageAction({
        path,
        label: file.name.replace(/\.[^.]+$/, "").slice(0, 80),
      });
      if (!res.ok || !res.data) throw new Error(res.ok ? "no id" : res.error);
      toast.success(t("uploaded"));
      onChange(res.data.id);
      router.refresh();
    } catch {
      toast.error(t("uploadFailed"));
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <fieldset className="relative space-y-2">
      <legend className="mb-1 font-semibold">{t("title")}</legend>
      {value !== "auto" ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-label={t("reset")}
          title={t("reset")}
          onClick={() => onChange("auto")}
          className="absolute -top-1 right-0 h-8 px-2 text-primary"
        >
          <RotateCcw aria-hidden="true" /> {t("resetShort")}
        </Button>
      ) : null}
      <div className="grid grid-cols-3 gap-2">
        <Tile
          on={value === "auto"}
          onPick={() => onChange("auto")}
          label={t("auto")}
          url={images.autoUrl}
          icon={<Sparkles className="size-5" />}
        />
        <Tile
          on={value === "none"}
          onPick={() => onChange("none")}
          label={t("none")}
          url={null}
          icon={<ImageOff className="size-5" />}
        />
        <Tile
          on={value === "builtin"}
          onPick={() => onChange("builtin")}
          label={t("builtin")}
          url={images.builtinUrl}
        />
        {images.library.map((img) => (
          <Tile
            key={img.id}
            on={value === img.id}
            onPick={() => onChange(img.id)}
            label={img.label || t("untitled")}
            url={img.url}
            badge={img.categoryId === categoryId ? t("kindDefault") : undefined}
          />
        ))}
      </div>
      <p className="text-xs text-muted-foreground">{t("autoHint")}</p>

      {isSuperAdmin ? (
        <div className="space-y-2 rounded-lg border border-dashed p-2">
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            tabIndex={-1}
            aria-label={t("upload")}
            onChange={(e) => upload(e.target.files?.[0])}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            loading={uploading}
            onClick={() => fileRef.current?.click()}
          >
            <ImagePlus aria-hidden="true" /> {t("upload")}
          </Button>
          <p className="text-xs text-muted-foreground">{t("uploadHint")}</p>
          {selectedLib ? (
            <div className="flex flex-wrap gap-1.5">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={pending}
                onClick={async () => {
                  const res = await run(
                    () =>
                      setPosterImageDefaultAction({
                        id: selectedLib.id,
                        scope: "category",
                        categoryId,
                      }),
                    t("savedDefault"),
                  );
                  if (res?.ok) router.refresh();
                }}
              >
                <Star aria-hidden="true" />{" "}
                {t("makeKindDefault", { kind: categoryName })}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={pending}
                onClick={async () => {
                  if (!window.confirm(t("confirmDelete"))) return;
                  const res = await run(
                    () => deletePosterImageAction(selectedLib.id),
                    t("deleted"),
                  );
                  if (res?.ok) {
                    onChange("auto");
                    router.refresh();
                  }
                }}
              >
                <Trash2 aria-hidden="true" /> {t("delete")}
              </Button>
            </div>
          ) : null}
        </div>
      ) : null}
      {dialog}
    </fieldset>
  );
}
