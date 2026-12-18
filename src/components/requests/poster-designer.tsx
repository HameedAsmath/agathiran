"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import QRCode from "qrcode";
import { Download, FileDown, Save, Share2, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { savePosterAction } from "@/app/(site)/admin/requests/poster-actions";
import {
  FORMATS,
  posterConfigSchema,
  type PosterConfig,
  type PosterData,
} from "@/lib/poster/config";
import {
  renderPoster,
  type PosterStrings,
  type QrMatrix,
} from "@/lib/poster/render";
import { jpegToPdf } from "@/lib/poster/pdf";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Checkbox } from "@/components/ui/checkbox";
import { useAdminAction } from "@/components/admin/use-sensitive-action";
import { cn } from "@/lib/utils";
import { PosterPictures, type PosterImages } from "./poster-pictures";

type Template = { id: string; key: string; name: string; config: PosterConfig };

export function PosterDesigner({
  requestId,
  slug,
  data,
  strings,
  templates,
  initial,
  canManageTemplates,
  images,
  categoryId,
  categoryName,
  isSuperAdmin,
}: {
  requestId: string;
  slug: string;
  data: PosterData;
  strings: PosterStrings;
  templates: Template[];
  initial: PosterConfig;
  canManageTemplates: boolean;
  images: PosterImages;
  categoryId: number;
  categoryName: string;
  isSuperAdmin: boolean;
}) {
  const t = useTranslations("poster");
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const [cfg, setCfg] = React.useState<PosterConfig>(initial);
  const [templateId, setTemplateId] = React.useState(templates[0]?.id ?? "");
  // QR matrix is derived from the URL — computed, not stored in state.
  const qr = React.useMemo<QrMatrix>(() => {
    const m = QRCode.create(data.url, { errorCorrectionLevel: "M" }).modules;
    return { size: m.size, get: (r, c) => Boolean(m.get(r, c)) };
  }, [data.url]);
  const { run, pending, dialog } = useAdminAction();
  const set = <K extends keyof PosterConfig>(k: K, v: PosterConfig[K]) =>
    setCfg((c) => ({ ...c, [k]: v }));

  // The poster picture: resolve the choice to a URL and load it (CORS-enabled so the
  // canvas can still be exported as PNG/PDF).
  const imageUrl =
    cfg.image === "none"
      ? null
      : cfg.image === "builtin"
        ? images.builtinUrl
        : cfg.image === "auto"
          ? images.autoUrl
          : (images.library.find((x) => x.id === cfg.image)?.url ??
            images.autoUrl);
  const [loaded, setLoaded] = React.useState<{
    url: string;
    img: HTMLImageElement;
  } | null>(null);
  React.useEffect(() => {
    if (!imageUrl) return;
    let cancelled = false;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      if (!cancelled) setLoaded({ url: imageUrl, img });
    };
    img.src = imageUrl;
    return () => {
      cancelled = true;
    };
  }, [imageUrl]);
  const picture = imageUrl && loaded?.url === imageUrl ? loaded.img : null;

  // Re-draw whenever settings change (after web fonts load, so Tamil renders correctly).
  React.useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let cancelled = false;
    document.fonts.ready.then(() => {
      if (cancelled) return;
      const { width, height } = FORMATS[cfg.format];
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const font = getComputedStyle(document.body).fontFamily;
      renderPoster(ctx, cfg, data, strings, font, qr, picture);
    });
    return () => {
      cancelled = true;
    };
  }, [cfg, data, strings, qr, picture]);

  const fileBase = `agathiran-${slug}-${cfg.format}`;

  function downloadBlob(blob: Blob, name: string) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  // canvas.toBlob returns undefined and calls back later, so only resolve(null)
  // straight away when there is no canvas at all.
  const toBlob = (type: string, quality?: number) =>
    new Promise<Blob | null>((resolve) => {
      const canvas = canvasRef.current;
      if (!canvas) return resolve(null);
      try {
        canvas.toBlob(resolve, type, quality);
      } catch {
        resolve(null); // e.g. a picture that blocks export
      }
    });

  async function downloadPng() {
    const blob = await toBlob("image/png");
    if (!blob) return toast.error(t("exportFailed"));
    downloadBlob(blob, `${fileBase}.png`);
  }

  async function downloadPdf() {
    const blob = await toBlob("image/jpeg", 0.92);
    if (!blob) return toast.error(t("exportFailed"));
    const { width, height } = FORMATS[cfg.format];
    const pdf = jpegToPdf(
      new Uint8Array(await blob.arrayBuffer()),
      width,
      height,
    );
    downloadBlob(
      new Blob([pdf.slice().buffer], { type: "application/pdf" }),
      `${fileBase}.pdf`,
    );
  }

  async function share() {
    const blob = await toBlob("image/png");
    if (!blob) return toast.error(t("exportFailed"));
    const file = new File([blob], `${fileBase}.png`, { type: "image/png" });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({
          files: [file],
          title: data.title,
          text: `${data.title}\n${data.url}`,
        });
      } catch {
        /* cancelled */
      }
    } else {
      downloadBlob(blob, file.name);
      toast.message(t("shareFallback"));
    }
  }

  function applyTemplate(id: string) {
    setTemplateId(id);
    const tpl = templates.find((x) => x.id === id);
    if (tpl)
      setCfg((c) => ({
        ...tpl.config,
        locale: c.locale,
        format: c.format,
        headlineEn: c.headlineEn,
        headlineTa: c.headlineTa,
        image: c.image,
      }));
  }

  const { width, height } = FORMATS[cfg.format];

  // "Reset" returns a section to the chosen template's settings (or the built-in defaults).
  const base =
    templates.find((x) => x.id === templateId)?.config ??
    posterConfigSchema.parse({});
  const COLOUR_KEYS = [
    "primary",
    "secondary",
    "accent",
    "background",
    "text",
  ] as const;
  const coloursChanged = COLOUR_KEYS.some((k) => cfg[k] !== base[k]);
  const fieldsChanged = (
    Object.keys(base.fields) as (keyof PosterConfig["fields"])[]
  ).some((k) => cfg.fields[k] !== base.fields[k]);
  const designChanged =
    coloursChanged ||
    fieldsChanged ||
    cfg.layout !== base.layout ||
    cfg.pattern !== base.pattern ||
    cfg.fontScale !== base.fontScale ||
    cfg.image !== "auto" ||
    Boolean(cfg.headlineEn || cfg.headlineTa);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_24rem] lg:items-start">
      <div className="space-y-3 lg:sticky lg:top-20">
        <div className="flex justify-center rounded-2xl border bg-secondary/50 p-4">
          <canvas
            ref={canvasRef}
            role="img"
            aria-label={t("previewLabel", { title: data.title })}
            className="h-auto w-full max-w-[min(100%,34rem)] rounded-lg shadow-lg"
            style={{ aspectRatio: `${width} / ${height}` }}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={downloadPng}>
            <Download aria-hidden="true" /> {t("downloadPng")}
          </Button>
          <Button variant="outline" onClick={downloadPdf}>
            <FileDown aria-hidden="true" /> {t("downloadPdf")}
          </Button>
          <Button variant="outline" onClick={share}>
            <Share2 aria-hidden="true" /> {t("share")}
          </Button>
        </div>
        <p className="text-sm text-muted-foreground">{t("privacyNote")}</p>
      </div>

      <section
        aria-label={t("settings")}
        tabIndex={0}
        className="relative space-y-4 rounded-2xl border bg-card p-4 pb-0 focus-visible:outline-2 focus-visible:outline-ring lg:sticky lg:top-20 lg:max-h-[calc(100dvh-6rem)] lg:overflow-y-auto lg:overscroll-contain"
      >
        <div>
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="poster-template" className="font-semibold">
              {t("template")}
            </label>
            {designChanged ? (
              <ResetButton
                label={t("resetAll")}
                text={t("resetAllShort")}
                onClick={() => applyTemplate(templateId)}
              />
            ) : null}
          </div>
          <NativeSelect
            id="poster-template"
            value={templateId}
            onChange={(e) => applyTemplate(e.target.value)}
          >
            {templates.map((tpl) => (
              <option key={tpl.id} value={tpl.id}>
                {tpl.name}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="poster-format" className="font-semibold">
              {t("format")}
            </label>
            <NativeSelect
              id="poster-format"
              value={cfg.format}
              onChange={(e) =>
                set("format", e.target.value as PosterConfig["format"])
              }
            >
              <option value="square">{t("formats.square")}</option>
              <option value="story">{t("formats.story")}</option>
              <option value="a4">{t("formats.a4")}</option>
            </NativeSelect>
          </div>
          <div>
            <label htmlFor="poster-locale" className="font-semibold">
              {t("language")}
            </label>
            <NativeSelect
              id="poster-locale"
              value={cfg.locale}
              onChange={(e) =>
                set("locale", e.target.value as PosterConfig["locale"])
              }
            >
              <option value="both">{t("both")}</option>
              <option value="ta">தமிழ்</option>
              <option value="en">English</option>
            </NativeSelect>
          </div>
          <div>
            <label htmlFor="poster-layout" className="font-semibold">
              {t("layout")}
            </label>
            <NativeSelect
              id="poster-layout"
              value={cfg.layout}
              onChange={(e) =>
                set("layout", e.target.value as PosterConfig["layout"])
              }
            >
              <option value="appeal">{t("layouts.appeal")}</option>
              <option value="classic">{t("layouts.classic")}</option>
              <option value="bold">{t("layouts.bold")}</option>
              <option value="minimal">{t("layouts.minimal")}</option>
            </NativeSelect>
          </div>
          <div>
            <label htmlFor="poster-pattern" className="font-semibold">
              {t("background")}
            </label>
            <NativeSelect
              id="poster-pattern"
              value={cfg.pattern}
              onChange={(e) =>
                set("pattern", e.target.value as PosterConfig["pattern"])
              }
            >
              <option value="dots">{t("patterns.dots")}</option>
              <option value="waves">{t("patterns.waves")}</option>
              <option value="none">{t("patterns.none")}</option>
            </NativeSelect>
          </div>
        </div>
        <fieldset className="relative grid grid-cols-2 gap-3">
          <legend className="mb-1 font-semibold">{t("colours")}</legend>
          {coloursChanged ? (
            <ResetButton
              className="absolute -top-1 right-0"
              label={t("resetColours")}
              text={t("reset")}
              onClick={() =>
                setCfg((c) => ({
                  ...c,
                  primary: base.primary,
                  secondary: base.secondary,
                  accent: base.accent,
                  background: base.background,
                  text: base.text,
                }))
              }
            />
          ) : null}
          {(cfg.layout === "appeal"
            ? ([
                "primary",
                "secondary",
                "accent",
                "background",
                "text",
              ] as const)
            : (["primary", "accent", "background", "text"] as const)
          ).map((c) => (
            <label
              key={c}
              className="flex min-h-11 items-center gap-2 rounded-lg border px-2"
            >
              <input
                type="color"
                value={cfg[c]}
                onChange={(e) => set(c, e.target.value)}
                className="size-8 cursor-pointer rounded border-0 bg-transparent"
              />
              <span className="text-sm">{t(`colour.${c}`)}</span>
            </label>
          ))}
        </fieldset>
        {cfg.layout === "appeal" ? (
          <PosterPictures
            value={cfg.image}
            onChange={(v) => set("image", v as PosterConfig["image"])}
            images={images}
            categoryId={categoryId}
            categoryName={categoryName}
            isSuperAdmin={isSuperAdmin}
          />
        ) : null}
        <div>
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="poster-scale" className="font-semibold">
              {t("textSize")}{" "}
              <span className="font-normal text-muted-foreground">
                {Math.round(cfg.fontScale * 100)}%
              </span>
            </label>
            {cfg.fontScale !== base.fontScale ? (
              <ResetButton
                label={t("resetTextSize")}
                text={t("reset")}
                onClick={() => set("fontScale", base.fontScale)}
              />
            ) : null}
          </div>
          <input
            id="poster-scale"
            type="range"
            min={0.8}
            max={1.3}
            step={0.05}
            value={cfg.fontScale}
            onChange={(e) => set("fontScale", Number(e.target.value))}
            className="w-full accent-[var(--primary)]"
          />
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="poster-head-ta" className="font-semibold">
              {t("headlineTa")}
            </label>
            {cfg.headlineEn || cfg.headlineTa ? (
              <ResetButton
                label={t("resetHeadlines")}
                text={t("reset")}
                onClick={() =>
                  setCfg((c) => ({ ...c, headlineEn: "", headlineTa: "" }))
                }
              />
            ) : null}
          </div>
          <Input
            id="poster-head-ta"
            lang="ta"
            maxLength={80}
            value={cfg.headlineTa}
            placeholder={strings.ta.headline}
            onChange={(e) => set("headlineTa", e.target.value)}
          />
          <label htmlFor="poster-head-en" className="font-semibold">
            {t("headlineEn")}
          </label>
          <Input
            id="poster-head-en"
            maxLength={80}
            value={cfg.headlineEn}
            placeholder={strings.en.headline}
            onChange={(e) => set("headlineEn", e.target.value)}
          />
        </div>
        <fieldset className="relative space-y-2">
          <legend className="mb-1 font-semibold">{t("show")}</legend>
          {fieldsChanged ? (
            <ResetButton
              className="absolute -top-1 right-0"
              label={t("resetFields")}
              text={t("reset")}
              onClick={() => set("fields", { ...base.fields })}
            />
          ) : null}
          <div className="grid grid-cols-2 gap-2">
            <CheckTile
              label={t("allFields")}
              checked={FIELD_KEYS.every((f) => cfg.fields[f])}
              strong
              onChange={(v) =>
                set(
                  "fields",
                  Object.fromEntries(
                    FIELD_KEYS.map((f) => [f, v]),
                  ) as PosterConfig["fields"],
                )
              }
            />
            {FIELD_KEYS.map((f) => (
              <CheckTile
                key={f}
                label={t(`field.${f}`)}
                checked={cfg.fields[f]}
                onChange={(v) => set("fields", { ...cfg.fields, [f]: v })}
              />
            ))}
          </div>
        </fieldset>
        <div className="sticky bottom-0 -mx-4 flex flex-wrap gap-2 border-t bg-card px-4 py-3">
          <Button
            variant="outline"
            loading={pending}
            onClick={() =>
              run(
                () =>
                  savePosterAction({
                    requestId,
                    config: posterConfigSchema.parse(cfg),
                    templateId: null,
                  }),
                t("saved"),
              )
            }
          >
            <Save aria-hidden="true" /> {t("saveForRequest")}
          </Button>
          {canManageTemplates && templateId ? (
            <Button
              variant="ghost"
              loading={pending}
              onClick={() =>
                run(
                  () =>
                    savePosterAction({
                      requestId,
                      config: posterConfigSchema.parse(cfg),
                      templateId,
                    }),
                  t("templateSaved"),
                )
              }
            >
              {t("saveAsTemplate")}
            </Button>
          ) : null}
        </div>
      </section>
      {dialog}
    </div>
  );
}

/** Small "Reset" button; the full action is in its accessible name. */
function ResetButton({
  label,
  text,
  onClick,
  className,
}: {
  label: string;
  text: string;
  onClick: () => void;
  className?: string;
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={cn("h-8 px-2 text-primary", className)}
    >
      <RotateCcw aria-hidden="true" /> {text}
    </Button>
  );
}

const FIELD_KEYS = [
  "date",
  "time",
  "place",
  "needed",
  "contact",
  "qr",
  "logo",
] as const;

/** One checkbox in the two-column "Show on poster" grid. */
function CheckTile({
  label,
  checked,
  onChange,
  strong,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  strong?: boolean;
}) {
  return (
    <label
      className={cn(
        "flex min-h-11 min-w-0 cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-1.5 text-sm has-[[data-state=checked]]:border-primary/60",
        strong && "font-semibold",
      )}
    >
      <Checkbox
        checked={checked}
        onCheckedChange={(v) => onChange(v === true)}
      />
      <span className="min-w-0 break-words">{label}</span>
    </label>
  );
}
