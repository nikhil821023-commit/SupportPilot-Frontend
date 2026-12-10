/* Pure helpers: no React and no browser APIs, so Node can test them directly. */

export const initials = (name = '') =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((s) => s[0].toUpperCase()).join('') || 'U';

/** A short title for a ticket, taken from the question in its summary. */
export function titleOf(summary) {
  const s = String(summary ?? '');
  const m = s.match(/Customer asked: "(.*)"/);          // greedy, so quotes inside the question survive
  const t = (m ? m[1] : s.split('\n')[0] || '').replace(/\s+/g, ' ').trim();
  if (!t) return 'New conversation';
  return t.length > 110 ? `${t.slice(0, 110)}…` : t;
}

/** Splits "AI summary: ...\n\n<details>" into its two parts. */
export function parseSummary(summary) {
  const s = String(summary ?? '');
  const prefix = 'AI summary: ';
  if (!s.startsWith(prefix)) return { ai: '', details: s.trim() };
  const i = s.indexOf('\n\n');
  const head = i === -1 ? s : s.slice(0, i);
  return { ai: head.slice(prefix.length).trim(), details: i === -1 ? '' : s.slice(i + 2).trim() };
}

export function fmtTime(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const time = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return d.toDateString() === new Date().toDateString()
    ? time
    : `${d.toLocaleDateString([], { day: 'numeric', month: 'short' })}, ${time}`;
}

export const isEmail = (s) => /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/.test(String(s ?? ''));

/* ---- website origins: the same rule the backend enforces ---- */

const ORIGIN_RE = /^https?:\/\/[a-z0-9]([a-z0-9.-]*[a-z0-9])?(:\d{1,5})?$/;

export function normOrigin(raw) {
  if (raw == null || String(raw).length > 200) return null;
  let t = String(raw).trim().toLowerCase();
  while (t.endsWith('/')) t = t.slice(0, -1);
  return ORIGIN_RE.test(t) ? t : null;
}

/** Pasted text (new lines, commas, spaces) becomes { good: [...], bad: [...] }. */
export function parseOrigins(text) {
  const good = [];
  const bad = [];
  for (const part of String(text ?? '').split(/[\s,;]+/).filter(Boolean)) {
    const n = normOrigin(part);
    if (!n) bad.push(part);
    else if (!good.includes(n)) good.push(n);
  }
  return { good, bad };
}

/* ---- colours ---- */

const hexToRgb = (h) => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

export const isHex = (v) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v.trim());

export function mix(a, b, t) {
  const A = hexToRgb(a);
  const B = hexToRgb(b);
  return '#' + A.map((x, i) => Math.round(x + (B[i] - x) * t).toString(16).padStart(2, '0')).join('');
}

/** Readable text colour (dark or white) for a background colour. */
export function onColor(hex) {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.5 ? '#12163a' : '#ffffff';
}

/* ---- embed code ---- */

export const WIDGET_DEFAULTS = { color: '#4f46e5', position: 'right', theme: 'light', title: '', greeting: '' };

const esc = (s) => String(s)
  .replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Only attributes that differ from the defaults are written. Every value is escaped. */
export function buildSnippet(base, key, cfg = {}) {
  const root = String(base ?? '').trim().replace(/\/+$/, '');
  const lines = [`<script src="${esc(root)}/widget.js"`, `        data-key="${esc(key)}"`];
  if (isHex(cfg.color) && cfg.color.trim().toLowerCase() !== WIDGET_DEFAULTS.color) {
    lines.push(`        data-color="${esc(cfg.color.trim().toLowerCase())}"`);
  }
  if (cfg.position === 'left') lines.push('        data-position="left"');
  if (cfg.theme === 'dark' || cfg.theme === 'auto') lines.push(`        data-theme="${cfg.theme}"`);
  if (cfg.title && cfg.title.trim()) lines.push(`        data-title="${esc(cfg.title.trim())}"`);
  if (cfg.greeting && cfg.greeting.trim()) lines.push(`        data-greeting="${esc(cfg.greeting.trim())}"`);
  lines.push('        defer></script>');
  return lines.join('\n');
}

/* ---- temporary passwords ---- */

const PW_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';   // no look-alike characters

export function genPassword(len = 12, rnd = globalThis.crypto) {
  const a = new Uint32Array(len);
  rnd.getRandomValues(a);
  return Array.from(a, (n) => PW_CHARS[n % PW_CHARS.length]).join('');
}

/* ---------------------------------------------------------- knowledge base */

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

export function fmtBytes(n) {
  const v = Number(n);
  if (!Number.isFinite(v) || v < 0) return '';
  if (v < 1024) return `${v} B`;
  if (v < 1048576) return `${(v / 1024).toFixed(v < 10240 ? 1 : 0)} KB`;
  return `${(v / 1048576).toFixed(v < 10485760 ? 1 : 0)} MB`;
}

export function fileKind(name) {
  const m = /\.([A-Za-z0-9]+)$/.exec(String(name ?? ''));
  const ext = m ? m[1].toLowerCase() : '';
  return ['pdf', 'txt', 'md'].includes(ext) ? ext : null;
}

/** Returns an error message, or null when the file can be uploaded. The server checks again. */
export function validateFile(file, max = MAX_UPLOAD_BYTES) {
  if (!file || !file.name) return 'Not a valid file';
  if (!fileKind(file.name)) return 'Only PDF, TXT and MD files are supported';
  if (file.size === 0) return 'The file is empty';
  if (file.size > max) return `Too large (${fmtBytes(file.size)}). The limit is ${fmtBytes(max)}`;
  return null;
}

/** Files whose name (any case) is already uploaded, or repeats inside the same batch, are "dups". */
export function splitDuplicates(files, existingNames) {
  const have = new Set(existingNames.map((n) => String(n).toLowerCase()));
  const seen = new Set();
  const fresh = [];
  const dups = [];
  for (const f of files) {
    const k = f.name.toLowerCase();
    if (have.has(k) || seen.has(k)) dups.push(f);
    else fresh.push(f);
    seen.add(k);
  }
  return { fresh, dups };
}

/** Share of characters that are clearly broken: replacement characters, private-use glyphs, control codes. */
export function garbledRatio(text) {
  const s = String(text ?? '');
  let bad = 0;
  let total = 0;
  for (const ch of s) {
    total++;
    const c = ch.codePointAt(0);
    if (c === 0xfffd || (c >= 0xe000 && c <= 0xf8ff) || (c < 32 && c !== 9 && c !== 10 && c !== 13)) bad++;
  }
  return total === 0 ? 0 : bad / total;
}

/** A heuristic: it catches broken characters, not wrong-but-readable letters. */
export const isGarbled = (text) => garbledRatio(text) > 0.02;

/** Splits text into pieces, marking the parts that contain a word (3+ letters) from the query. */
export function highlight(text, query) {
  const s = String(text ?? '');
  const words = [...new Set(
    String(query ?? '').toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u).filter((w) => w.length >= 3)
  )].slice(0, 8);
  if (!words.length || !s) return [{ text: s, hit: false }];
  const re = new RegExp(`(${words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'giu');
  const out = [];
  let last = 0;
  let m;
  while ((m = re.exec(s)) !== null) {
    if (m.index > last) out.push({ text: s.slice(last, m.index), hit: false });
    out.push({ text: m[0], hit: true });
    last = m.index + m[0].length;
  }
  if (last < s.length) out.push({ text: s.slice(last), hit: false });
  return out;
}

/** Turns the backend's failure messages into something a shop owner can act on. */
export function friendlyDocError(message) {
  const m = String(message ?? '');
  if (/No readable text/i.test(m)) {
    return { title: 'No readable text found', hint: 'This looks like a scanned PDF (an image of text). Upload a text-based PDF, or paste the content into a .txt file.' };
  }
  if (/more than \d+ chunks|too large/i.test(m)) {
    return { title: 'The document is too large', hint: 'Split it into smaller files, for example one per topic.' };
  }
  if (/pages; the limit/i.test(m)) {
    return { title: 'Too many pages', hint: 'Split the PDF into parts of up to 300 pages.' };
  }
  if (/Embedding service|AI service|unavailable/i.test(m)) {
    return { title: 'The AI service was not available', hint: 'Make sure the AI service (Ollama) is running, then click Reprocess.' };
  }
  if (/busy/i.test(m)) {
    return { title: 'The server was busy', hint: 'Wait a minute, then click Reprocess.' };
  }
  return { title: 'Processing failed', hint: 'Click Reprocess to try again. If it keeps failing, re-save the file as a text-based PDF or TXT.' };
}

/** Cosine similarity (0 to 1) as a whole percentage. */
export function matchPct(score) {
  const n = Number(score);
  return Number.isFinite(n) ? Math.max(0, Math.min(100, Math.round(n * 100))) : 0;
}