import { FORMATS, type PosterConfig, type PosterData } from "./config";

/** Extra wording the Appeal layout needs (per language, from the translation files). */
export type AppealStrings = {
  volunteersNeeded: string; // "VOLUNTEERS NEEDED"
  urgent: string; // "URGENT"
  colDate: string;
  colSubject: string;
  colLanguage: string; // "Language & Count"
  time: string; // "Exam time" / "Time"
  venue: string;
  appeal: string; // "Even if you can volunteer for just one day…"
  canHelp: string; // "Can you help? Apply now"
  scanApply: string;
  contacts: string;
  footer: string;
  unitOne: string; // "1 scribe"
  unitMany: string; // "{n} scribes"
  moreDates: string; // "+{n} more dates — scan the QR code"
  timesVary: string; // "Different each day — see the table"
  trust: string;
  tagline: string;
  headline: string; // "{category} volunteers needed" — the Tamil line under the pill
};

type Ctx = CanvasRenderingContext2D;
type Img = CanvasImageSource & { width: number; height: number };
export type QrLike = {
  size: number;
  get: (row: number, col: number) => boolean;
};

// ---------------------------------------------------------------- helpers
function rr(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.min(r, h / 2, w / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function setFont(
  ctx: Ctx,
  size: number,
  weight: number,
  font: string,
  italic = false,
) {
  ctx.font = `${italic ? "italic " : ""}${weight} ${size}px ${font}`;
}

function wrap(ctx: Ctx, value: string, maxWidth: number): string[] {
  const words = value.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

/** Shrink the font until the text fits on one line (down to a floor). */
function fitSize(
  ctx: Ctx,
  value: string,
  maxWidth: number,
  size: number,
  weight: number,
  font: string,
  min: number,
  italic = false,
) {
  let s = size;
  setFont(ctx, s, weight, font, italic);
  while (ctx.measureText(value).width > maxWidth && s > min) {
    s -= 1;
    setFont(ctx, s, weight, font, italic);
  }
  return s;
}

function textBlock(
  ctx: Ctx,
  value: string,
  x: number,
  y: number,
  maxWidth: number,
  size: number,
  o: {
    weight?: number;
    color: string;
    font: string;
    maxLines?: number;
    lh?: number;
    italic?: boolean;
    align?: CanvasTextAlign;
  },
) {
  setFont(ctx, size, o.weight ?? 500, o.font, o.italic);
  ctx.fillStyle = o.color;
  ctx.textBaseline = "top";
  ctx.textAlign = o.align ?? "left";
  const lines = wrap(ctx, value, maxWidth).slice(0, o.maxLines ?? 3);
  const lh = size * (o.lh ?? 1.25);
  lines.forEach((l, i) => ctx.fillText(l, x, y + i * lh));
  ctx.textAlign = "left";
  return y + lines.length * lh;
}

function logo(
  ctx: Ctx,
  cx: number,
  cy: number,
  r: number,
  bg: string,
  fg: string,
  accent: string,
) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.86, 0, Math.PI * 2);
  ctx.fillStyle = bg;
  ctx.fill();
  const s = (r * 1.4) / 48;
  ctx.translate(cx - 24 * s, cy - 26 * s);
  ctx.scale(s, s);
  ctx.strokeStyle = fg;
  ctx.lineWidth = 3.4;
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
  ctx.arc(24, 25, 3.8, 0, Math.PI * 2);
  ctx.fillStyle = accent;
  ctx.fill();
  ctx.restore();
}

function clockIcon(ctx: Ctx, cx: number, cy: number, r: number, color: string) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = r * 0.16;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx, cy - r * 0.55);
  ctx.lineTo(cx, cy);
  ctx.lineTo(cx + r * 0.45, cy + r * 0.3);
  ctx.stroke();
  ctx.restore();
}

function pinIcon(ctx: Ctx, cx: number, cy: number, r: number, color: string) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = r * 0.16;
  ctx.beginPath();
  ctx.arc(cx, cy - r * 0.3, r * 0.75, Math.PI * 0.85, Math.PI * 2.15);
  ctx.lineTo(cx, cy + r);
  ctx.closePath();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy - r * 0.3, r * 0.26, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function heartIcon(ctx: Ctx, cx: number, cy: number, r: number, color: string) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = r * 0.17;
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(cx, cy + r * 0.75);
  ctx.bezierCurveTo(
    cx - r * 1.2,
    cy - r * 0.1,
    cx - r * 0.6,
    cy - r * 1.05,
    cx,
    cy - r * 0.35,
  );
  ctx.bezierCurveTo(
    cx + r * 0.6,
    cy - r * 1.05,
    cx + r * 1.2,
    cy - r * 0.1,
    cx,
    cy + r * 0.75,
  );
  ctx.stroke();
  ctx.restore();
}

function phoneIcon(ctx: Ctx, cx: number, cy: number, r: number, color: string) {
  // Classic handset: a thick curved grip with an earpiece and mouthpiece at each end.
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-Math.PI / 4);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineCap = "round";
  ctx.lineWidth = r * 0.42;
  ctx.beginPath();
  ctx.arc(0, r * 0.55, r * 0.95, Math.PI * 1.18, Math.PI * 1.82);
  ctx.stroke();
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(side * r * 0.82, r * 0.02);
    ctx.rotate(side * 0.5);
    rr(ctx, -r * 0.3, -r * 0.05, r * 0.6, r * 0.42, r * 0.14);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

/** Slanted banner (parallelogram) with text; returns its height. */
function ribbon(
  ctx: Ctx,
  x: number,
  y: number,
  maxW: number,
  label: string,
  size: number,
  bg: string,
  fg: string,
  font: string,
  italic = true,
) {
  const s = fitSize(
    ctx,
    label,
    maxW - size * 1.4,
    size,
    800,
    font,
    size * 0.6,
    italic,
  );
  const tw = ctx.measureText(label).width;
  const h = s * 1.45;
  const w = Math.min(maxW, tw + s * 1.3);
  const skew = h * 0.28;
  ctx.beginPath();
  ctx.moveTo(x + skew, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w - skew, y + h);
  ctx.lineTo(x, y + h);
  ctx.closePath();
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.fillStyle = fg;
  ctx.textBaseline = "middle";
  ctx.fillText(label, x + (w - tw) / 2, y + h / 2 + s * 0.04);
  return h;
}

function fmtDate(iso: string, locale: "en" | "ta") {
  const d = new Date(`${iso}T00:00:00+05:30`);
  const date = new Intl.DateTimeFormat(locale === "ta" ? "ta-IN" : "en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(d);
  const day = new Intl.DateTimeFormat(locale === "ta" ? "ta-IN" : "en-US", {
    weekday: "short",
    timeZone: "Asia/Kolkata",
  }).format(d);
  return `${date} (${day})`;
}

function fmtTime(t: string) {
  const [h, m] = t.split(":").map(Number);
  const ap = h >= 12 ? "PM" : "AM";
  const hh = ((h + 11) % 12) + 1;
  return `${hh}.${String(m).padStart(2, "0")} ${ap}`;
}

const unit = (s: AppealStrings, n: number) =>
  n === 1 ? s.unitOne : s.unitMany.replace("{n}", String(n));

// ---------------------------------------------------------------- layout
/**
 * "Appeal" poster: header · picture with banners · schedule table · time & venue ·
 * appeal strip · QR call-to-action · contacts · footer. Sections shrink or drop in a
 * fixed order when space is short (square format), never overlapping.
 */
export function renderAppeal(
  ctx: Ctx,
  cfg: PosterConfig,
  data: PosterData,
  strings: { en: AppealStrings; ta: AppealStrings },
  font: string,
  qr: QrLike | null,
  image: Img | null,
) {
  const { width: W, height: H } = FORMATS[cfg.format];
  const u = (W / 1080) * cfg.fontScale; // text scale
  const g = W / 1080; // geometry scale
  const square = cfg.format === "square";
  const pad = 44 * g;
  const main: "en" | "ta" = cfg.locale === "ta" ? "ta" : "en";
  const S = strings[main];
  const navy = cfg.primary;
  const orange = cfg.secondary;
  const yellow = cfg.accent;
  const ink = cfg.text;
  const white = "#ffffff";

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = cfg.background;
  ctx.fillRect(0, 0, W, H);

  // ---- 1. Header band
  const headH = (square ? 112 : 136) * g;
  ctx.fillStyle = navy;
  ctx.fillRect(0, 0, W, headH);
  const lr = headH * 0.34;
  let hx = pad;
  if (cfg.fields.logo) {
    logo(ctx, pad + lr, headH / 2, lr, navy, white, yellow);
    hx = pad + lr * 2 + 22 * g;
    ctx.fillStyle = "#ffffff55";
    ctx.fillRect(hx - 10 * g, headH * 0.24, 2 * g, headH * 0.52);
    hx += 8 * g;
  }
  const trust =
    main === "ta" ? strings.ta.trust : strings.en.trust.toUpperCase();
  const ts = fitSize(ctx, trust, W - hx - pad, 44 * u, 800, font, 24 * u);
  ctx.fillStyle = white;
  ctx.textBaseline = "alphabetic";
  ctx.fillText(trust, hx, headH * 0.5);
  setFont(ctx, Math.min(28 * u, ts * 0.66), 600, font, true);
  ctx.fillStyle = "#e9eef7";
  ctx.fillText(S.tagline, hx, headH * 0.5 + ts * 0.85);
  // swoosh under the header
  ctx.save();
  ctx.strokeStyle = "#2e8b7e";
  ctx.lineWidth = 10 * g;
  ctx.beginPath();
  ctx.moveTo(W * 0.38, headH + 4 * g);
  ctx.quadraticCurveTo(W * 0.7, headH + 40 * g, W, headH - 18 * g);
  ctx.stroke();
  ctx.restore();

  // ---- budget the remaining space (in px)
  const footerH = 54 * g;
  const contactsH = cfg.fields.contact && data.contacts.length ? 84 * g : 0;
  const qrBlockH = cfg.fields.qr && qr ? (square ? 150 : 190) * g : 0;
  const appealFull = 104 * g;
  const appealH0 = square ? 0 : appealFull;
  const cardsH =
    cfg.fields.time || cfg.fields.place ? (square ? 132 : 176) * g : 0;
  const gap = (square ? 14 : 20) * g;
  const heroH = (square ? 300 : cfg.format === "a4" ? 400 : 440) * g;
  const fixed =
    headH +
    heroH +
    cardsH +
    appealH0 +
    qrBlockH +
    contactsH +
    footerH +
    gap * 7;
  const tableSpace = H - fixed;

  // ---- 2. Hero: picture on the right, banners + title on the left
  let y = headH + gap * 0.6;
  const heroTop = y;
  if (image && image.width > 0) {
    const iw = W * 0.56;
    const ih = heroH;
    const ix = W - iw;
    const scale = Math.max(iw / image.width, ih / image.height);
    const sw = iw / scale;
    const sh = ih / scale;
    const sx = (image.width - sw) / 2;
    const sy = (image.height - sh) / 2;
    ctx.save();
    rr(ctx, ix, heroTop, iw + 40 * g, ih, 36 * g);
    ctx.clip();
    ctx.drawImage(image, sx, sy, sw, sh, ix, heroTop, iw, ih);
    // soften the left edge into the background so the banners read clearly
    const fade = ctx.createLinearGradient(ix, 0, ix + iw * 0.45, 0);
    fade.addColorStop(0, cfg.background);
    fade.addColorStop(1, `${cfg.background}00`);
    ctx.fillStyle = fade;
    ctx.fillRect(ix, heroTop, iw * 0.45, ih);
    ctx.restore();
  }
  const leftW = image ? W * 0.62 : W - pad * 2;
  const category = main === "ta" ? data.categoryTa : data.categoryEn;
  const line1 = (
    data.urgent ? `${S.urgent} ${category}` : category
  ).toUpperCase();
  y += 18 * g;
  y +=
    ribbon(
      ctx,
      pad,
      y,
      leftW,
      line1,
      (square ? 50 : 62) * u,
      orange,
      white,
      font,
    ) +
    10 * g;
  y +=
    ribbon(
      ctx,
      pad + 26 * g,
      y,
      leftW - 26 * g,
      S.volunteersNeeded.toUpperCase(),
      (square ? 36 : 44) * u,
      yellow,
      navy,
      font,
    ) +
    18 * g;
  // title pill
  const titleSize = (square ? 28 : 32) * u;
  setFont(ctx, titleSize, 700, font, true);
  const pillW = Math.min(
    leftW * 0.92,
    Math.max(
      ...wrap(ctx, data.title, leftW * 0.92 - 48 * g).map(
        (l) => ctx.measureText(l).width,
      ),
    ) +
      48 * g,
  );
  const titleLines = wrap(ctx, data.title, pillW - 48 * g).slice(0, 2);
  const pillH = titleLines.length * titleSize * 1.25 + 26 * g;
  rr(ctx, pad, y, pillW, pillH, 28 * g);
  ctx.fillStyle = "#1f6f66";
  ctx.fill();
  ctx.fillStyle = white;
  ctx.textBaseline = "top";
  ctx.textAlign = "center";
  titleLines.forEach((l, i) =>
    ctx.fillText(l, pad + pillW / 2, y + 13 * g + i * titleSize * 1.25),
  );
  ctx.textAlign = "left";
  y += pillH + 16 * g;
  // Tamil (or chosen-language) appeal line with an accent bar
  // Second-language line (as in the bilingual reference). Single-language posters show it
  // only when a custom headline was typed, since the banners already say the same thing.
  const second =
    cfg.locale === "both"
      ? cfg.headlineTa || strings.ta.headline
      : cfg.locale === "ta"
        ? cfg.headlineTa
        : cfg.headlineEn;
  const remainingHero = heroTop + heroH - y;
  if (second && remainingHero > 40 * g) {
    const sz = (square ? 26 : 32) * u;
    const endY = textBlock(ctx, second, pad + 22 * g, y, leftW - 30 * g, sz, {
      weight: 700,
      color: navy,
      font,
      maxLines: 2,
      lh: 1.3,
    });
    ctx.fillStyle = orange;
    ctx.fillRect(pad, y, 7 * g, endY - y);
  }
  y = heroTop + heroH + gap;

  const firstTimed = data.dates.find((d) => d.start);
  const varyTimes = data.dates.some(
    (d) => d.start !== firstTimed?.start || d.end !== firstTimed?.end,
  );

  // ---- 3. Schedule table
  if (cfg.fields.date && data.dates.length) {
    const tx = pad;
    const tw = W - pad * 2;
    const headRow = (square ? 50 : 60) * g;
    // Without a language column the last column is short, so the middle one gets the room.
    const hasLang = data.dates.some((d) => d.languageEn || d.languageTa);
    const cols = (hasLang ? [0.36, 0.26, 0.38] : [0.33, 0.41, 0.26]).map(
      (p) => p * tw,
    );
    const cellSize = (square ? 24 : 28) * u;
    const minSize = (square ? 17 : 19) * u;
    // Rows get a second line when days have different times (shown under the date)
    // or when a middle-column detail (e.g. a travel route) is too long for one line.
    const tooWide = data.dates.some((d) => {
      setFont(ctx, minSize, 700, font);
      return ctx.measureText(d.subject || "").width > cols[1] - 20 * g;
    });
    const twoLine = varyTimes || tooWide;
    const rowH = (twoLine ? (square ? 60 : 72) : square ? 44 : 52) * g;
    const fitRows = Math.max(
      1,
      Math.floor((tableSpace - headRow - 4 * g) / rowH),
    );
    const overflow = data.dates.length > fitRows;
    const rows = overflow ? Math.max(1, fitRows - 1) : data.dates.length;
    const tableH = headRow + rowH * (rows + (overflow ? 1 : 0));
    ctx.save();
    rr(ctx, tx, y, tw, tableH, 18 * g);
    ctx.clip();
    ctx.fillStyle = white;
    ctx.fillRect(tx, y, tw, tableH);
    ctx.fillStyle = navy;
    ctx.fillRect(tx, y, tw, headRow);
    const heads = [S.colDate, S.colSubject, S.colLanguage];
    let cx = tx;
    heads.forEach((h, i) => {
      const s = fitSize(ctx, h, cols[i] - 20 * g, 26 * u, 700, font, 16 * u);
      ctx.fillStyle = white;
      ctx.textBaseline = "middle";
      ctx.textAlign = "center";
      setFont(ctx, s, 700, font);
      ctx.fillText(h, cx + cols[i] / 2, y + headRow / 2);
      cx += cols[i];
    });
    for (let r = 0; r < rows; r++) {
      const d = data.dates[r];
      const ry = y + headRow + r * rowH;
      ctx.fillStyle = r % 2 ? "#e6eef8" : white;
      ctx.fillRect(tx, ry, tw, rowH);
      const lang = main === "ta" ? d.languageTa : d.languageEn;
      const time = d.start
        ? `${fmtTime(d.start)}${d.end ? ` – ${fmtTime(d.end)}` : ""}`
        : "";
      const cells = [
        {
          t: fmtDate(d.date, main),
          sub: varyTimes ? time : "",
          c: ink,
          w: 700,
        },
        { t: d.subject || "—", sub: "", c: ink, w: 700 },
        {
          t: lang ? `${lang} – ${unit(S, d.needed)}` : unit(S, d.needed),
          sub: "",
          c: navy,
          w: 800,
        },
      ];
      let x0 = tx;
      cells.forEach((cell, i) => {
        const maxW = cols[i] - 20 * g;
        const cxm = x0 + cols[i] / 2;
        ctx.textBaseline = "middle";
        ctx.textAlign = "center";
        const s1 = fitSize(ctx, cell.t, maxW, cellSize, cell.w, font, minSize);
        setFont(ctx, s1, cell.w, font);
        let lines = [cell.t];
        if (ctx.measureText(cell.t).width > maxW)
          lines = wrap(ctx, cell.t, maxW).slice(0, 2);
        if (cell.sub) {
          // main text above, the day's time below in a smaller size
          ctx.fillStyle = cell.c;
          ctx.fillText(lines[0], cxm, ry + rowH * 0.36);
          setFont(ctx, minSize * 0.95, 600, font);
          ctx.fillStyle = "#4a5568";
          ctx.fillText(cell.sub, cxm, ry + rowH * 0.72);
        } else {
          ctx.fillStyle = cell.c;
          const lh = s1 * 1.15;
          const top = ry + rowH / 2 - ((lines.length - 1) * lh) / 2;
          lines.forEach((l, k) => ctx.fillText(l, cxm, top + k * lh));
        }
        x0 += cols[i];
      });
    }
    if (overflow) {
      const ry = y + headRow + rows * rowH;
      ctx.fillStyle = "#fff4e0";
      ctx.fillRect(tx, ry, tw, rowH);
      const msg = S.moreDates.replace("{n}", String(data.dates.length - rows));
      const s = fitSize(ctx, msg, tw - 40 * g, 24 * u, 700, font, 14 * u);
      setFont(ctx, s, 700, font);
      ctx.fillStyle = orange;
      ctx.textBaseline = "middle";
      ctx.textAlign = "center";
      ctx.fillText(msg, tx + tw / 2, ry + rowH / 2);
    }
    ctx.textAlign = "left";
    // column dividers
    ctx.strokeStyle = "#d4dbe6";
    ctx.lineWidth = 1.5 * g;
    let dx = tx;
    for (let i = 0; i < 2; i++) {
      dx += cols[i];
      ctx.beginPath();
      ctx.moveTo(dx, y + 8 * g);
      ctx.lineTo(dx, y + tableH - 8 * g);
      ctx.stroke();
    }
    ctx.restore();
    rr(ctx, tx, y, tw, tableH, 18 * g);
    ctx.strokeStyle = navy;
    ctx.lineWidth = 2.5 * g;
    ctx.stroke();
    y += tableH + gap;
  }

  // Decide the appeal strip's height now (square: only if it fits), then spread any
  // leftover room evenly between the remaining sections so nothing bunches up.
  const rest =
    (cardsH ? cardsH + gap : 0) +
    (qrBlockH ? qrBlockH + gap : 0) +
    (contactsH ? contactsH + gap * 0.6 : 0);
  const spare = H - footerH - y - rest;
  const appealH = square
    ? spare >= 64 * g + gap
      ? Math.min(appealFull, spare - gap)
      : 0
    : appealFull;
  const sections = [cardsH, appealH, qrBlockH, contactsH].filter(
    Boolean,
  ).length;
  const extra = Math.max(0, spare - (appealH ? appealH + gap : 0));
  const step = sections ? Math.min(extra / (sections + 1), 40 * g) : 0;
  y += step;

  // ---- 4. Time and venue cards
  if (cardsH) {
    const both =
      cfg.fields.time && cfg.fields.place && (data.venueName || data.placeEn);
    const cw = both ? (W - pad * 2 - 18 * g) / 2 : W - pad * 2;
    const drawCard = (
      x: number,
      label: string,
      chipColor: string,
      icon: "clock" | "pin",
      lines: Array<{ t: string; size: number; weight: number; color: string }>,
    ) => {
      ctx.save();
      ctx.shadowColor = "#0000001a";
      ctx.shadowBlur = 16 * g;
      ctx.shadowOffsetY = 4 * g;
      rr(ctx, x, y, cw, cardsH, 22 * g);
      ctx.fillStyle = white;
      ctx.fill();
      ctx.restore();
      const ir = (square ? 18 : 24) * g;
      if (icon === "clock")
        clockIcon(ctx, x + 26 * g + ir, y + 28 * g + ir, ir, navy);
      else pinIcon(ctx, x + 26 * g + ir, y + 28 * g + ir, ir, chipColor);
      const tx0 = x + 26 * g + ir * 2 + 18 * g;
      const chipSize = (square ? 20 : 24) * u;
      setFont(ctx, chipSize, 700, font);
      const chipW = ctx.measureText(label).width + 28 * g;
      rr(ctx, tx0, y + 22 * g, chipW, chipSize * 1.6, chipSize);
      ctx.fillStyle = chipColor;
      ctx.fill();
      ctx.fillStyle = white;
      ctx.textBaseline = "middle";
      ctx.fillText(label, tx0 + 14 * g, y + 22 * g + chipSize * 0.8);
      let ly = y + 22 * g + chipSize * 1.6 + 10 * g;
      for (const l of lines) {
        ly =
          textBlock(ctx, l.t, tx0, ly, cw - (tx0 - x) - 20 * g, l.size, {
            weight: l.weight,
            color: l.color,
            font,
            maxLines: 2,
            lh: 1.2,
          }) +
          2 * g;
        if (ly > y + cardsH - 12 * g) break;
      }
    };
    let cx0 = pad;
    if (cfg.fields.time) {
      const first = firstTimed;
      const t = first?.start
        ? `${fmtTime(first.start)}${first.end ? ` – ${fmtTime(first.end)}` : ""}`
        : "—";
      // Different times on different days are listed in the table instead.
      drawCard(cx0, S.time, "#1f6f66", "clock", [
        varyTimes
          ? {
              t: S.timesVary,
              size: (square ? 22 : 26) * u,
              weight: 700,
              color: navy,
            }
          : { t, size: (square ? 26 : 32) * u, weight: 800, color: navy },
      ]);
      cx0 += cw + 18 * g;
    }
    if (cfg.fields.place && (data.venueName || data.placeEn)) {
      drawCard(cx0, S.venue, orange, "pin", [
        {
          t: data.venueName || data.placeEn || "",
          size: (square ? 24 : 28) * u,
          weight: 800,
          color: ink,
        },
        ...(data.venueAddress
          ? [
              {
                t: data.venueAddress,
                size: (square ? 18 : 22) * u,
                weight: 500,
                color: "#4a5568",
              },
            ]
          : []),
      ]);
    }
    y += cardsH + gap + step;
  }

  // ---- 5. Appeal strip (always on tall formats; on square only when it fits)
  if (appealH) {
    ctx.beginPath();
    ctx.moveTo(pad * 0.6, y + 6 * g);
    ctx.lineTo(W - pad * 0.6, y);
    ctx.lineTo(W - pad * 0.6 - 10 * g, y + appealH);
    ctx.lineTo(pad * 0.6 + 6 * g, y + appealH - 4 * g);
    ctx.closePath();
    ctx.fillStyle = orange;
    ctx.fill();
    heartIcon(ctx, pad + 40 * g, y + appealH / 2, 22 * g, white);
    // Largest size (up to 27) at which the text fits in two lines inside the strip; centred.
    const aw = W - pad * 2 - 110 * g;
    let asz = 27 * u;
    let alines: string[] = [];
    for (; asz > 12 * u; asz -= 1) {
      setFont(ctx, asz, 700, font, true);
      alines = wrap(ctx, S.appeal, aw);
      if (alines.length <= 2 && alines.length * asz * 1.3 <= appealH - 16 * g)
        break;
    }
    textBlock(
      ctx,
      S.appeal,
      pad + 90 * g,
      y + (appealH - alines.length * asz * 1.3) / 2,
      aw,
      asz,
      { weight: 700, color: white, font, maxLines: 2, italic: true, lh: 1.3 },
    );
    y += appealH + gap + step;
  }

  // ---- 6. QR + call to action
  if (qrBlockH && qr) {
    const qs = qrBlockH - 10 * g;
    rr(ctx, pad, y, qs, qs, 14 * g);
    ctx.fillStyle = white;
    ctx.fill();
    const inner = qs - 20 * g;
    const cell = inner / qr.size;
    ctx.fillStyle = "#000000";
    for (let r = 0; r < qr.size; r++)
      for (let c = 0; c < qr.size; c++)
        if (qr.get(r, c))
          ctx.fillRect(
            pad + 10 * g + c * cell,
            y + 10 * g + r * cell,
            Math.ceil(cell),
            Math.ceil(cell),
          );
    const tx0 = pad + qs + 28 * g;
    const tw0 = W - tx0 - pad;
    let ty = y + (square ? 14 : 22) * g;
    const cs = fitSize(
      ctx,
      S.canHelp,
      tw0,
      (square ? 34 : 44) * u,
      800,
      font,
      20 * u,
    );
    setFont(ctx, cs, 800, font);
    ctx.fillStyle = navy;
    ctx.textBaseline = "top";
    ctx.fillText(S.canHelp, tx0, ty);
    ty += cs * 1.3;
    if (cfg.locale === "both") {
      const ts2 = fitSize(
        ctx,
        strings.ta.canHelp,
        tw0,
        (square ? 26 : 32) * u,
        700,
        font,
        16 * u,
      );
      setFont(ctx, ts2, 700, font);
      ctx.fillStyle = orange;
      ctx.fillText(strings.ta.canHelp, tx0, ty);
      ty += ts2 * 1.4;
    }
    textBlock(ctx, S.scanApply, tx0, ty, tw0, (square ? 18 : 22) * u, {
      weight: 500,
      color: "#4a5568",
      font,
      maxLines: 2,
    });
    y += qrBlockH + gap + step;
  }

  // ---- 7. Contacts bar
  if (contactsH) {
    rr(ctx, pad, y, W - pad * 2, contactsH, contactsH / 2);
    ctx.fillStyle = navy;
    ctx.fill();
    const cr = contactsH * 0.32;
    ctx.beginPath();
    ctx.arc(pad + contactsH / 2, y + contactsH / 2, cr, 0, Math.PI * 2);
    ctx.fillStyle = white;
    ctx.fill();
    phoneIcon(ctx, pad + contactsH / 2, y + contactsH / 2, cr * 0.75, navy);
    ctx.fillStyle = "#ffffff55";
    ctx.fillRect(
      pad + contactsH + 6 * g,
      y + contactsH * 0.25,
      2 * g,
      contactsH * 0.5,
    );
    // Build "Contacts: Name – number | Name – number" and fit it to the bar.
    const parts: Array<{ t: string; c: string }> = [
      { t: `${S.contacts}: `, c: white },
    ];
    data.contacts.forEach((p, i) => {
      if (i) parts.push({ t: "  |  ", c: white });
      parts.push({ t: p.name, c: yellow }, { t: ` – ${p.phone}`, c: white });
    });
    const full = parts.map((p) => p.t).join("");
    const avail = W - pad * 2 - contactsH - 40 * g;
    const fs = fitSize(ctx, full, avail, 30 * u, 700, font, 14 * u);
    setFont(ctx, fs, 700, font);
    let px = pad + contactsH + 24 * g;
    ctx.textBaseline = "middle";
    for (const p of parts) {
      ctx.fillStyle = p.c;
      ctx.fillText(p.t, px, y + contactsH / 2);
      px += ctx.measureText(p.t).width;
    }
    y += contactsH + gap * 0.6;
  }

  // ---- 8. Footer
  const fy = H - footerH;
  const fsz = fitSize(ctx, S.footer, W * 0.6, 22 * u, 700, font, 12 * u, true);
  setFont(ctx, fsz, 700, font, true);
  const fw = ctx.measureText(S.footer).width;
  ctx.fillStyle = navy;
  ctx.textBaseline = "middle";
  ctx.fillText(S.footer, (W - fw) / 2, fy + footerH * 0.32);
  ctx.fillStyle = orange;
  ctx.fillRect(
    W * 0.12,
    fy + footerH * 0.32,
    (W - fw) / 2 - W * 0.12 - 18 * g,
    2 * g,
  );
  ctx.fillRect(
    (W + fw) / 2 + 18 * g,
    fy + footerH * 0.32,
    (W - fw) / 2 - W * 0.12 - 18 * g,
    2 * g,
  );
  ctx.fillRect(0, H - 12 * g, W, 12 * g);
}
