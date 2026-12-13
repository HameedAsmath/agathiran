"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import QRCode from "qrcode";
import { Download, FileDown, Save, Share2 } from "lucide-react";
import { toast } from "sonner";
import { savePosterAction } from "@/app/(site)/admin/requests/poster-actions";
import { FORMATS, posterConfigSchema, type PosterConfig, type PosterData } from "@/lib/poster/config";
import { renderPoster, type PosterStrings, type QrMatrix } from "@/lib/poster/render";
import { jpegToPdf } from "@/lib/poster/pdf";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { ToggleRow } from "@/components/ui/choice-chips";
import { useAdminAction } from "@/components/admin/use-sensitive-action";

type Template = { id: string; key: string; name: string; config: PosterConfig };

export function PosterDesigner({
  requestId,
  slug,
  data,
  strings,
  templates,
  initial,
  canManageTemplates,
}: {
  requestId: string;
  slug: string;
  data: PosterData;
  strings: PosterStrings;
  templates: Template[];
  initial: PosterConfig;
  canManageTemplates: boolean;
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
  const set = <K extends keyof PosterConfig>(k: K, v: PosterConfig[K]) => setCfg((c) => ({ ...c, [k]: v }));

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
      renderPoster(ctx, cfg, data, strings, font, qr);
    });
    return () => {
      cancelled = true;
    };
  }, [cfg, data, strings, qr]);

  const fileBase = `agathiran-${slug}-${cfg.format}`;

  function downloadBlob(blob: Blob, name: string) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  const toBlob = (type: string, quality?: number) =>
    new Promise<Blob | null>((resolve) => canvasRef.current?.toBlob(resolve, type, quality) ?? resolve(null));

  async function downloadPng() {
    const blob = await toBlob("image/png");
    if (blob) downloadBlob(blob, `${fileBase}.png`);
  }

  async function downloadPdf() {
    const blob = await toBlob("image/jpeg", 0.92);
    if (!blob) return;
    const { width, height } = FORMATS[cfg.format];
    const pdf = jpegToPdf(new Uint8Array(await blob.arrayBuffer()), width, height);
    downloadBlob(new Blob([pdf.slice().buffer], { type: "application/pdf" }), `${fileBase}.pdf`);
  }

  async function share() {
    const blob = await toBlob("image/png");
    if (!blob) return;
    const file = new File([blob], `${fileBase}.png`, { type: "image/png" });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: data.title, text: `${data.title}\n${data.url}` });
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
    if (tpl) setCfg((c) => ({ ...tpl.config, locale: c.locale, format: c.format, headlineEn: c.headlineEn, headlineTa: c.headlineTa }));
  }

  const { width, height } = FORMATS[cfg.format];

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
      <div className="space-y-3">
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

      <div className="space-y-4 rounded-2xl border bg-card p-4">
        <div>
          <label htmlFor="poster-template" className="font-semibold">
            {t("template")}
          </label>
          <NativeSelect id="poster-template" value={templateId} onChange={(e) => applyTemplate(e.target.value)}>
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
            <NativeSelect id="poster-format" value={cfg.format} onChange={(e) => set("format", e.target.value as PosterConfig["format"])}>
              <option value="square">{t("formats.square")}</option>
              <option value="story">{t("formats.story")}</option>
              <option value="a4">{t("formats.a4")}</option>
            </NativeSelect>
          </div>
          <div>
            <label htmlFor="poster-locale" className="font-semibold">
              {t("language")}
            </label>
            <NativeSelect id="poster-locale" value={cfg.locale} onChange={(e) => set("locale", e.target.value as PosterConfig["locale"])}>
              <option value="both">{t("both")}</option>
              <option value="ta">தமிழ்</option>
              <option value="en">English</option>
            </NativeSelect>
          </div>
          <div>
            <label htmlFor="poster-layout" className="font-semibold">
              {t("layout")}
            </label>
            <NativeSelect id="poster-layout" value={cfg.layout} onChange={(e) => set("layout", e.target.value as PosterConfig["layout"])}>
              <option value="classic">{t("layouts.classic")}</option>
              <option value="bold">{t("layouts.bold")}</option>
              <option value="minimal">{t("layouts.minimal")}</option>
            </NativeSelect>
          </div>
          <div>
            <label htmlFor="poster-pattern" className="font-semibold">
              {t("background")}
            </label>
            <NativeSelect id="poster-pattern" value={cfg.pattern} onChange={(e) => set("pattern", e.target.value as PosterConfig["pattern"])}>
              <option value="dots">{t("patterns.dots")}</option>
              <option value="waves">{t("patterns.waves")}</option>
              <option value="none">{t("patterns.none")}</option>
            </NativeSelect>
          </div>
        </div>
        <fieldset className="grid grid-cols-2 gap-3">
          <legend className="mb-1 font-semibold">{t("colours")}</legend>
          {(["primary", "accent", "background", "text"] as const).map((c) => (
            <label key={c} className="flex min-h-11 items-center gap-2 rounded-lg border px-2">
              <input type="color" value={cfg[c]} onChange={(e) => set(c, e.target.value)} className="size-8 cursor-pointer rounded border-0 bg-transparent" />
              <span className="text-sm">{t(`colour.${c}`)}</span>
            </label>
          ))}
        </fieldset>
        <div>
          <label htmlFor="poster-scale" className="font-semibold">
            {t("textSize")}
          </label>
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
          <label htmlFor="poster-head-ta" className="font-semibold">
            {t("headlineTa")}
          </label>
          <Input id="poster-head-ta" lang="ta" maxLength={80} value={cfg.headlineTa} placeholder={strings.ta.headline} onChange={(e) => set("headlineTa", e.target.value)} />
          <label htmlFor="poster-head-en" className="font-semibold">
            {t("headlineEn")}
          </label>
          <Input id="poster-head-en" maxLength={80} value={cfg.headlineEn} placeholder={strings.en.headline} onChange={(e) => set("headlineEn", e.target.value)} />
        </div>
        <fieldset className="space-y-2">
          <legend className="mb-1 font-semibold">{t("show")}</legend>
          {(["date", "time", "place", "needed", "contact", "qr", "logo"] as const).map((f) => (
            <ToggleRow key={f} label={t(`field.${f}`)} checked={cfg.fields[f]} onChange={(v) => set("fields", { ...cfg.fields, [f]: v })} />
          ))}
        </fieldset>
        <div className="flex flex-wrap gap-2 border-t pt-3">
          <Button
            variant="outline"
            loading={pending}
            onClick={() => run(() => savePosterAction({ requestId, config: posterConfigSchema.parse(cfg), templateId: null }), t("saved"))}
          >
            <Save aria-hidden="true" /> {t("saveForRequest")}
          </Button>
          {canManageTemplates && templateId ? (
            <Button
              variant="ghost"
              loading={pending}
              onClick={() => run(() => savePosterAction({ requestId, config: posterConfigSchema.parse(cfg), templateId }), t("templateSaved"))}
            >
              {t("saveAsTemplate")}
            </Button>
          ) : null}
        </div>
      </div>
      {dialog}
    </div>
  );
}
