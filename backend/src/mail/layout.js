import { fileURLToPath } from 'node:url';

// The one HTML frame for every mail, in The Bank Live's look (frontend/src/index.css @theme). Mail clients
// ignore <style> and external CSS unevenly, so everything is tables and inline styles. Fonts are only named,
// never loaded: a web font would send the reader's IP to a third party (constitution, GDPR), so the system
// fonts after them are what most readers see.
export const C = { paper: '#fffdf7', ink: '#000', muted: '#6b6a66', soft: '#ece9df', canvas: '#f2efe5', mint: '#c7fdc1' };
const DISPLAY = `'Inter Tight','Helvetica Neue',Helvetica,Arial,sans-serif`;
export const MONO = `'DM Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,'Courier New',monospace`;
export const LABEL = `font-family:${MONO};font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:${C.muted}`;
export const TEXT = `font-family:${MONO};font-size:14px;line-height:1.6;color:${C.ink}`;
export const NOTE = `${TEXT};font-size:12px;color:${C.muted}`;
export const ROW = `border-bottom:1px solid ${C.soft}`;

// The logo goes inline as a CID attachment, not as a link to the frontend: Outlook (Office 365, FR-013)
// blocks remote images by default, and a CID image shows offline and when the frontend is not reachable from
// the reader (localhost in dev). It is a small copy of frontend/public/logo.png, since the backend image cannot
// see the frontend's files. Mails to freelancers carry The Bank Live's own logo (brand 'bank'), since they are
// the company's mails to its people; internal mails carry The Back Office's. Both are twice their shown size.
const logo = (file, cid, width, alt) => ({ filename: file, path: fileURLToPath(new URL(`./${file}`, import.meta.url)), cid, width, alt });
export const LOGOS = {
  office: logo('logo.png', 'logo@thebackoffice', 220, 'The Back Office'),
  bank: logo('logo-bank.png', 'logo@thebanklive', 218, 'The Bank Live'),
};

const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

// Every value that is not markup written here goes through esc: names, venues, the production manager's text
// and a freelancer's reason are user input and must never become HTML in a colleague's inbox.
export const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (ch) => ENTITIES[ch]);

// Line breaks the writer typed are kept, after escaping, so no <br> can come from the input itself
export const paragraph = (text, style = TEXT) => `<p style="margin:0 0 18px;${style}">${esc(text).replace(/\r?\n/g, '<br>')}</p>`;

// Someone's own words (the personal text, a reason) set apart, so they read as theirs and not the system's
export const quote = (text) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 22px"><tr>` +
  `<td style="border-left:3px solid ${C.ink};padding:4px 0 4px 16px">${paragraph(text, `${TEXT};margin:0`)}</td></tr></table>`;

// A quieter link than button, for a second way on
export const link = (href, text) =>
  `<p style="margin:0 0 18px;${TEXT}"><a href="${esc(href)}" style="color:${C.ink};text-decoration:underline">${esc(text)}&nbsp;&rarr;</a></p>`;

export const label = (text) => `<p style="margin:0 0 8px;${LABEL}">${esc(text)}</p>`;

// href is always built by the server (frontendOrigin + path), never taken from input; esc only keeps it
// a valid attribute. Black like the app's primary button, the arrow means "leads on".
export const button = (href, text) =>
  `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 22px"><tr><td bgcolor="${C.ink}" style="background:${C.ink}">` +
  `<a href="${esc(href)}" style="display:inline-block;padding:14px 22px;font-family:${MONO};font-size:13px;letter-spacing:.08em;` +
  `text-transform:uppercase;color:${C.paper};text-decoration:none">${esc(text)}&nbsp;&rarr;</a></td></tr></table>`;

// A table of rows with a label header, the app's list style: an ink line under the header, soft between rows
export const table = (head, rows) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:0 0 22px">` +
  `<tr>${head.map((h) => `<td style="padding:0 12px 8px 0;border-bottom:1px solid ${C.ink};${LABEL}">${esc(h)}</td>`).join('')}</tr>` +
  rows.join('') +
  `</table>`;

export const cell = (html, extra = '') => `<td valign="top" style="padding:10px 12px 10px 0;${ROW};${TEXT};${extra}">${html}</td>`;

export const muted = (html) => `<span style="color:${C.muted}">${html}</span>`;

// kicker is the small label over the title (the artist, the kind of mail); body is markup from the helpers above
export function layout({ title, kicker, body, brand = 'office' }) {
  const { cid, width, alt } = LOGOS[brand];
  return `<!doctype html>
<html lang="da"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light"><title>${esc(title)}</title></head>
<body style="margin:0;padding:0;background:${C.canvas}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${C.canvas}" style="background:${C.canvas}"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;border:1px solid ${C.ink};border-collapse:collapse">
<tr><td bgcolor="${C.ink}" style="background:${C.ink};padding:22px 28px">
<img src="cid:${cid}" width="${width}" height="63" alt="${alt}" style="display:block;border:0;font-family:${DISPLAY};font-size:22px;font-weight:700;color:${C.paper}">
</td></tr>
<tr><td bgcolor="${C.paper}" style="background:${C.paper};padding:32px 28px 12px">
${kicker ? label(kicker) : ''}<h1 style="margin:0 0 22px;font-family:${DISPLAY};font-size:30px;line-height:1.05;font-weight:600;letter-spacing:-.03em;color:${C.ink}">${esc(title)}</h1>
${body}
</td></tr>
<tr><td style="padding:16px 28px;border-top:1px solid ${C.ink};${LABEL}">The Back Office &middot; The Bank Live</td></tr>
</table>
</td></tr></table>
</body></html>`;
}
