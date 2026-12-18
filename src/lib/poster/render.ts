import { FORMATS, type PosterConfig, type PosterData } from "./config";
import { renderAppeal, type AppealStrings } from "./appeal";

/** Labels in both languages are passed in (from the translation files). */
type BaseStrings = {
  headline: string;
  needed: string;
  scan: string;
  contact: string;
  urgent: string;
  trust: string;
  tagline: string;
};
export type PosterStrings = {
  en: BaseStrings & { appeal: AppealStrings };
  ta: BaseStrings & { appeal: AppealStrings };
};

export type QrMatrix = {
  size: number;
  get: (row: number, col: number) => boolean;
};

type Ctx = CanvasRenderingContext2D;

function wrap(ctx: Ctx, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** Draw wrapped text; returns the y below the block. */
function text(
  ctx: Ctx,
  value: string,
  x: number,
  y: number,
  maxWidth: number,
  size: number,
  opts: {
    weight?: number;
    color: string;
    font: string;
    maxLines?: number;
    lineHeight?: number;
  },
) {
  ctx.font = `${opts.weight ?? 500} ${size}px ${opts.font}`;
  ctx.fillStyle = opts.color;
  ctx.textBaseline = "top";
  const lines = wrap(ctx, value, maxWidth).slice(0, opts.maxLines ?? 6);
  const lh = size * (opts.lineHeight ?? 1.35);
  lines.forEach((l, i) => ctx.fillText(l, x, y + i * lh));
  return y + lines.length * lh;
}

function roundRect(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawLogo(
  ctx: Ctx,
  x: number,
  y: number,
  s: number,
  primary: string,
  accent: string,
  fg: string,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s / 48, s / 48);
  roundRect(ctx, 0, 0, 48, 48, 14);
  ctx.fillStyle = primary;
  ctx.fill();
  ctx.strokeStyle = fg;
  ctx.lineWidth = 3.2;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(11, 29);
  ctx.bezierCurveTo(14.5, 35, 19, 38, 24, 38);
  ctx.bezierCurveTo(29, 38, 33.5, 35, 37, 29);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(15, 27.5);
  ctx.bezierCurveTo(15, 23, 19, 19.5, 24, 15);
  ctx.bezierCurveTo(29, 19.5, 33, 23, 33, 27.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(24, 25, 3.6, 0, Math.PI * 2);
  ctx.fillStyle = accent;
  ctx.fill();
  ctx.restore();
}

function drawPattern(
  ctx: Ctx,
  w: number,
  h: number,
  kind: PosterConfig["pattern"],
  color: string,
) {
  if (kind === "none") return;
  ctx.save();
  ctx.globalAlpha = 0.08;
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  if (kind === "dots") {
    for (let y = 30; y < h; y += 46)
      for (let x = 30 + ((y / 46) % 2) * 23; x < w; x += 46) {
        ctx.beginPath();
        ctx.arc(x, y, 4, 0, Math.PI * 2);
        ctx.fill();
      }
  } else {
    ctx.lineWidth = 6;
    for (let y = 60; y < h; y += 90) {
      ctx.beginPath();
      for (let x = 0; x <= w; x += 20) ctx.lineTo(x, y + Math.sin(x / 60) * 16);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function formatDate(iso: string, locale: "en" | "ta") {
  return new Intl.DateTimeFormat(locale === "ta" ? "ta-IN" : "en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "Asia/Kolkata",
  }).format(new Date(`${iso}T00:00:00+05:30`));
}
function formatTime(t: string, locale: "en" | "ta") {
  const [h, m] = t.split(":").map(Number);
  return new Intl.DateTimeFormat(locale === "ta" ? "ta-IN" : "en-IN", {
    hour: "numeric",
    minute: m ? "2-digit" : undefined,
    timeZone: "UTC",
  }).format(new Date(Date.UTC(2000, 0, 1, h, m)));
}

/** Draw the poster. Pure function of its inputs — easy to preview and export. */
export function renderPoster(
  ctx: Ctx,
  cfg: PosterConfig,
  data: PosterData,
  s: PosterStrings,
  font: string,
  qr: QrMatrix | null,
  image: (CanvasImageSource & { width: number; height: number }) | null = null,
) {
  if (cfg.layout === "appeal") {
    renderAppeal(
      ctx,
      cfg,
      data,
      { en: s.en.appeal, ta: s.ta.appeal },
      font,
      cfg.fields.qr ? qr : null,
      image,
    );
    return;
  }
  const { width: W, height: H } = FORMATS[cfg.format];
  const k = cfg.fontScale * (W / 1080);
  const pad = 70 * (W / 1080);
  const dark = cfg.layout === "minimal";
  const bg = cfg.background;
  const fg = cfg.text;
  const primary = cfg.primary;
  const accent = cfg.accent;
  const langs: Array<"en" | "ta"> =
    cfg.locale === "both" ? ["ta", "en"] : [cfg.locale];
  const main = langs[0];

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  drawPattern(ctx, W, H, cfg.pattern, dark ? accent : primary);

  // ---- Header band
  const headerH =
    (cfg.layout === "bold" ? 360 : 170) *
    (W / 1080) *
    (cfg.format === "story" ? 1.15 : 1);
  if (cfg.layout !== "minimal") {
    ctx.fillStyle = primary;
    ctx.fillRect(0, 0, W, headerH);
  }
  let y = pad * 0.7;
  const headerFg = cfg.layout === "minimal" ? fg : "#ffffff";
  if (cfg.fields.logo)
    drawLogo(
      ctx,
      pad,
      y,
      84 * k,
      cfg.layout === "minimal" ? primary : "#ffffff22",
      accent,
      headerFg,
    );
  const nameX = cfg.fields.logo ? pad + 104 * k : pad;
  text(
    ctx,
    main === "ta" ? s.ta.trust : s.en.trust,
    nameX,
    y + 4 * k,
    W - nameX - pad,
    34 * k,
    { weight: 700, color: headerFg, font },
  );
  text(
    ctx,
    main === "ta" ? s.ta.tagline : s.en.tagline,
    nameX,
    y + 48 * k,
    W - nameX - pad,
    24 * k,
    { weight: 500, color: headerFg, font },
  );

  if (data.urgent) {
    ctx.font = `700 ${26 * k}px ${font}`;
    const label = `⚠ ${main === "ta" ? s.ta.urgent : s.en.urgent}`;
    const tw = ctx.measureText(label).width + 36 * k;
    roundRect(ctx, W - pad - tw, y + 6 * k, tw, 52 * k, 26 * k);
    ctx.fillStyle = "#c2410c";
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.textBaseline = "middle";
    ctx.fillText(label, W - pad - tw + 18 * k, y + 32 * k);
  }

  // ---- Headline(s)
  y = cfg.layout === "bold" ? 170 * (W / 1080) : headerH + pad * 0.7;
  const headColor = cfg.layout === "bold" ? "#ffffff" : primary;
  for (const l of langs) {
    const custom = l === "ta" ? cfg.headlineTa : cfg.headlineEn;
    const headline = custom || (l === "ta" ? s.ta.headline : s.en.headline);
    const big = cfg.format === "square" ? 64 : 76;
    y =
      text(
        ctx,
        headline,
        pad,
        y,
        W - pad * 2,
        (l === main ? big : big * 0.68) * k,
        {
          weight: 700,
          color: headColor,
          font,
          maxLines: 2,
          lineHeight: l === "ta" ? 1.4 : 1.15,
        },
      ) +
      8 * k;
  }
  if (cfg.layout === "bold") y = Math.max(y, headerH) + pad * 0.5;
  y =
    text(ctx, data.title, pad, y + 6 * k, W - pad * 2, 40 * k, {
      weight: 600,
      color: fg,
      font,
      maxLines: 2,
    }) +
    24 * k;

  // ---- Dates card
  const cardX = pad;
  const cardW = W - pad * 2;
  const qrSize =
    cfg.fields.qr && qr
      ? (cfg.format === "square" ? 190 : 230) * (W / 1080)
      : 0;
  // Footer: left column = "volunteers needed" pill + coordinator contact; right = QR.
  const leftH =
    (cfg.fields.needed ? 90 * k : 0) + (cfg.fields.contact ? 95 * k : 0);
  const footerH = Math.max(qrSize + 40 * k, leftH + 10 * k, 60 * k);
  const footerTop = H - pad - footerH;
  const reserved = cfg.fields.place && data.placeEn ? 60 * k : 0;
  const maxDates = Math.max(
    1,
    Math.floor((footerTop - y - reserved - 50 * k) / (58 * k)),
  );
  const shown = data.dates.slice(0, maxDates);
  if (cfg.fields.date && shown.length) {
    const cardH =
      shown.length * 58 * k +
      40 * k +
      (data.dates.length > shown.length ? 44 * k : 0);
    roundRect(ctx, cardX, y, cardW, cardH, 28 * k);
    ctx.fillStyle = dark ? "#ffffff12" : "#ffffffcc";
    ctx.fill();
    ctx.strokeStyle = dark ? "#ffffff30" : `${primary}40`;
    ctx.lineWidth = 2;
    ctx.stroke();
    let ly = y + 22 * k;
    for (const d of shown) {
      const parts = [formatDate(d.date, main)];
      if (cfg.fields.time && d.start)
        parts.push(
          d.end
            ? `${formatTime(d.start, main)} – ${formatTime(d.end, main)}`
            : formatTime(d.start, main),
        );
      if (d.subject) parts.push(d.subject);
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(cardX + 34 * k, ly + 20 * k, 8 * k, 0, Math.PI * 2);
      ctx.fill();
      text(
        ctx,
        parts.join("  ·  "),
        cardX + 60 * k,
        ly,
        cardW - 90 * k,
        34 * k,
        { weight: 600, color: fg, font, maxLines: 1 },
      );
      ly += 58 * k;
    }
    if (data.dates.length > shown.length)
      text(
        ctx,
        `+ ${data.dates.length - shown.length}`,
        cardX + 60 * k,
        ly,
        cardW,
        30 * k,
        { weight: 600, color: fg, font },
      );
    y += cardH + 30 * k;
  }

  // ---- Place and volunteers
  if (cfg.fields.place && data.placeEn)
    y =
      text(ctx, `📍 ${data.placeEn}`, pad, y, W - pad * 2, 36 * k, {
        weight: 500,
        color: fg,
        font,
        maxLines: 2,
      }) +
      14 * k;

  // ---- Footer: contact + QR
  let fy = footerTop + 10 * k;
  if (cfg.fields.needed) {
    const label = main === "ta" ? s.ta.needed : s.en.needed;
    ctx.font = `700 ${34 * k}px ${font}`;
    const tw = ctx.measureText(label).width + 50 * k;
    roundRect(
      ctx,
      pad,
      fy,
      Math.min(tw, W - pad * 2 - qrSize - 30 * k),
      64 * k,
      32 * k,
    );
    ctx.fillStyle = accent;
    ctx.fill();
    ctx.fillStyle = "#2a1a07";
    ctx.textBaseline = "middle";
    ctx.fillText(label, pad + 25 * k, fy + 32 * k);
    fy += 90 * k;
  }
  if (cfg.fields.contact) {
    text(
      ctx,
      main === "ta" ? s.ta.contact : s.en.contact,
      pad,
      fy,
      W - pad * 2 - qrSize - 20 * k,
      28 * k,
      { weight: 600, color: fg, font },
    );
    text(
      ctx,
      `${data.contactName} · +91 ${data.contactPhone}`,
      pad,
      fy + 42 * k,
      W - pad * 2 - qrSize - 20 * k,
      34 * k,
      { weight: 700, color: primary, font },
    );
  }
  if (qrSize && qr) {
    const qx = W - pad - qrSize;
    const qy = H - pad - qrSize - 34 * k;
    roundRect(
      ctx,
      qx - 12 * k,
      qy - 12 * k,
      qrSize + 24 * k,
      qrSize + 24 * k,
      18 * k,
    );
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    const cell = qrSize / qr.size;
    ctx.fillStyle = "#000000";
    for (let r = 0; r < qr.size; r++)
      for (let c = 0; c < qr.size; c++)
        if (qr.get(r, c))
          ctx.fillRect(
            qx + c * cell,
            qy + r * cell,
            Math.ceil(cell),
            Math.ceil(cell),
          );
    const scan = main === "ta" ? s.ta.scan : s.en.scan;
    let captionSize = 24 * k;
    ctx.font = `600 ${captionSize}px ${font}`;
    while (
      ctx.measureText(scan).width > qrSize + 16 * k &&
      captionSize > 14 * k
    ) {
      captionSize -= 1;
      ctx.font = `600 ${captionSize}px ${font}`;
    }
    ctx.fillStyle = fg;
    ctx.textBaseline = "top";
    ctx.fillText(
      scan,
      qx + (qrSize - ctx.measureText(scan).width) / 2,
      qy + qrSize + 18 * k,
    );
  }
}
