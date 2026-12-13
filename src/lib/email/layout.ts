/** Simple, accessible, email-client-safe HTML layout (inline styles, single column). */
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export function emailLayout(opts: {
  lang: "en" | "ta";
  preheader: string;
  title: string;
  body: string;
  ctaLabel?: string;
  ctaUrl?: string;
  footer: string;
  trustName: string;
}): { html: string; text: string } {
  const html = `<!DOCTYPE html><html lang="${opts.lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(opts.title)}</title></head>
<body style="margin:0;background:#fbf8f1;font-family:'Hind Madurai','Noto Sans Tamil',Arial,sans-serif;color:#12302b">
<span style="display:none;max-height:0;overflow:hidden">${esc(opts.preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#fff;border-radius:16px;border:1px solid #dde6e1">
<tr><td style="background:#0f5f53;border-radius:16px 16px 0 0;padding:18px 24px;color:#fbf8f1;font-size:19px;font-weight:700">${esc(opts.trustName)}</td></tr>
<tr><td style="padding:26px 24px">
<h1 style="margin:0 0 12px;font-size:22px;line-height:1.4">${esc(opts.title)}</h1>
<p style="margin:0 0 22px;font-size:17px;line-height:1.7;white-space:pre-line">${esc(opts.body)}</p>
${opts.ctaUrl && opts.ctaLabel ? `<p style="margin:0 0 22px"><a href="${esc(opts.ctaUrl)}" style="display:inline-block;background:#0f5f53;color:#fff;text-decoration:none;font-weight:700;font-size:17px;padding:13px 26px;border-radius:10px">${esc(opts.ctaLabel)}</a></p>` : ""}
<p style="margin:0;font-size:13px;color:#4b6660">${esc(opts.footer)}</p>
</td></tr></table></td></tr></table></body></html>`;
  const text = `${opts.title}\n\n${opts.body}\n\n${opts.ctaUrl ? `${opts.ctaLabel}: ${opts.ctaUrl}\n\n` : ""}${opts.footer}`;
  return { html, text };
}
