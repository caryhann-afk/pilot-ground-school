// Knowledge test endorsements: one letter-size page per endorsement, signed with the instructor's stored signature.
// Wording follows AC 61-65K (November 14, 2025): A.86 Review of a home-study curriculum (14 CFR 61.35(a)(1)) and
// A.77 Retesting after failure of a knowledge test (14 CFR 61.49). Each endorsement shows the instructor's signature,
// the date, the certificate number, and the recent experience end date or expiration date, as AC 61-65K requires.
import { PDFDocument, StandardFonts, rgb, degrees } from 'pdf-lib';

export const TEST_NAME = 'Private Pilot Airplane (PAR)';
export const ENDORSE_TEXT = {
  knowledge: {
    title: 'Knowledge Test Endorsement',
    ref: 'Review of a home-study curriculum: 14 CFR § 61.35(a)(1)  (AC 61-65K, A.86)',
    body: name => `I certify I have reviewed the home-study curriculum of ${name}. I have determined that they are prepared for the ${TEST_NAME} knowledge test.`,
    bring: 'Bring this page and a government-issued photo ID to the testing center.',
  },
  retest: {
    title: 'Retest Endorsement',
    ref: 'Retesting after failure of a knowledge or practical test: 14 CFR § 61.49  (AC 61-65K, A.77)',
    body: name => `I certify that ${name} has received the additional ground training as required by 14 CFR § 61.49. I have determined that they are proficient to pass the ${TEST_NAME} knowledge test.`,
    bring: 'Bring this page, your failed Airman Knowledge Test Report, and a government-issued photo ID to the testing center.',
  },
};

/* ---------- signature encryption (AES-GCM, key in the SIGNATURE_KEY secret) ---------- */
const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
export const keyReady = env => { try { return !!env.SIGNATURE_KEY && unb64(env.SIGNATURE_KEY).length === 32; } catch { return false; } };
const key = env => crypto.subtle.importKey('raw', unb64(env.SIGNATURE_KEY), 'AES-GCM', false, ['encrypt', 'decrypt']);
export async function sealSignature(env, png) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await key(env), png));
  return { iv: b64(iv), ct: b64(ct) };
}
export async function openSignature(env, row) {
  if (!row || !row.sig_ct || !keyReady(env)) return null;
  try { return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(row.sig_iv) }, await key(env), unb64(row.sig_ct))); } catch { return null; }
}
// A PNG data URL from the signature pad: checks the bytes are really a PNG and not too large.
export function pngFromDataUrl(s) {
  const m = String(s || '').match(/^data:image\/png;base64,([A-Za-z0-9+/=]+)$/); if (!m) return null;
  const u = unb64(m[1]); if (u.length < 100 || u.length > 400000) return null;
  return u[0] === 0x89 && u[1] === 0x50 && u[2] === 0x4E && u[3] === 0x47 ? u : null;
}

/* ---------- instructor line ---------- */
const mdy = ymd => { const m = String(ymd || '').match(/^(\d{4})-(\d{2})-(\d{2})$/); return m ? `${m[2]}-${m[3]}-${m[1]}` : ''; };
export function instructorLine(s) {
  if (!s || !s.cert_number) return { cert: '', date: '' };
  const n = String(s.cert_number).toUpperCase().replace(/\s+/g, '');
  if (s.cert_kind === 'gi') return { cert: n, date: '' };
  return { cert: /CFI$/.test(n) ? n : n + 'CFI', date: s.cert_kind === 'cfi_exp' ? `Exp. ${mdy(s.cert_date)}` : `RE ${mdy(s.cert_date)}` };
}
// Ready to sign: details complete, a signature on file, the key set, turned on, and the CFI date not passed.
export function signerProblems(env, s, today) {
  const out = [];
  if (!s || !s.cert_number) out.push('Enter your instructor certificate number.');
  if (s && s.cert_kind !== 'gi' && !/^\d{4}-\d{2}-\d{2}$/.test(s.cert_date || '')) out.push(s.cert_kind === 'cfi_exp' ? 'Enter your certificate expiration date.' : 'Enter your recent experience (RE) end date.');
  if (s && s.cert_kind !== 'gi' && s.cert_date && s.cert_date < today) out.push(s.cert_kind === 'cfi_exp' ? 'Your certificate expiration date has passed.' : 'Your recent experience (RE) end date has passed.');
  if (!keyReady(env)) out.push('The SIGNATURE_KEY secret is not set in Cloudflare.');
  if (!s || !s.sig_ct) out.push('Save your signature.');
  if (!s || !s.enabled) out.push('Turn on endorsements.');
  return out;
}

/* ---------- the PDF ---------- */
const INK = rgb(0.05, 0.08, 0.12), MUTED = rgb(0.35, 0.39, 0.45), NAVY = rgb(0.04, 0.14, 0.25), RED = rgb(0.72, 0.13, 0.13);
function wrap(text, font, size, max) {
  const words = text.split(/\s+/), lines = []; let line = '';
  for (const w of words) { const t = line ? line + ' ' + w : w; if (font.widthOfTextAtSize(t, size) > max && line) { lines.push(line); line = w; } else line = t; }
  if (line) lines.push(line); return lines;
}
// e: { end_no, kind, student_name, instructor_name, instructor_cert, instructor_date, issued_at, revoked_at }
// sig: decrypted PNG bytes, or null. sample: draw SAMPLE marks (practice students and the instructor's preview).
export async function buildEndorsementPdf(env, origin, e, sig, sample) {
  const T = ENDORSE_TEXT[e.kind], school = env.SCHOOL_NAME || 'Private Pilot Ground School';
  const pdf = await PDFDocument.create();
  pdf.setTitle(`${T.title} ${e.end_no}`); pdf.setAuthor(e.instructor_name || school);
  const W = 612, H = 792, L = 72, R = W - 72, page = pdf.addPage([W, H]);
  const sans = await pdf.embedFont(StandardFonts.Helvetica), bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const serif = await pdf.embedFont(StandardFonts.TimesRoman);
  const text = (t, x, y, size, font = sans, color = INK) => page.drawText(t, { x, y, size, font, color });
  const date = new Date(e.issued_at).toLocaleDateString('en-US', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: env.TIMEZONE || 'America/New_York' }).replace(/\//g, '-');

  text(school.toUpperCase(), L, H - 70, 9, bold, NAVY);
  text(T.title, L, H - 100, 24, bold, INK);
  text(`${TEST_NAME} knowledge test`, L, H - 124, 13, sans, MUTED);
  page.drawLine({ start: { x: L, y: H - 140 }, end: { x: R, y: H - 140 }, thickness: 1, color: NAVY });
  text(T.ref, L, H - 168, 10, bold, INK);

  let y = H - 210;
  for (const ln of wrap(T.body(e.student_name), serif, 15, R - L)) { text(ln, L, y, 15, serif); y -= 22; }

  // Signature block, in the AC 61-65K order: signature, date, certificate number, RE or expiration date.
  const sy = y - 120;
  if (sig) {
    const img = await pdf.embedPng(sig), h = 64, w = Math.min(img.width / img.height * h, 260);
    page.drawImage(img, { x: L, y: sy + 4, width: w, height: h });
    // Tie the drawn signature to this one page: a fine line of the endorsement number runs through it.
    const tag = `${e.end_no} · ${e.end_no} · ${e.end_no}`;
    page.drawText(tag, { x: L + 2, y: sy + 30, size: 5, font: sans, color: rgb(0.55, 0.6, 0.68), opacity: 0.55 });
  }
  page.drawLine({ start: { x: L, y: sy }, end: { x: L + 270, y: sy }, thickness: 0.8, color: INK });
  text('Instructor signature', L, sy - 13, 9, sans, MUTED);
  page.drawLine({ start: { x: L + 300, y: sy }, end: { x: R, y: sy }, thickness: 0.8, color: INK });
  text(date, L + 302, sy + 6, 13, sans);
  text('Date', L + 300, sy - 13, 9, sans, MUTED);

  const rows = [['Instructor', e.instructor_name || ''], ['Certificate No.', e.instructor_cert || ''], ...(e.instructor_date ? [[e.instructor_date.startsWith('Exp') ? 'Expiration date' : 'Recent experience end date', e.instructor_date.replace(/^(RE|Exp\.)\s*/, '')]] : [])];
  let ry = sy - 44;
  for (const [k, v] of rows) { text(k, L, ry, 10, sans, MUTED); text(v, L + 150, ry, 12, bold); ry -= 20; }
  text(`/s/ ${date}  ${e.instructor_name || ''}  ${e.instructor_cert || ''}${e.instructor_date ? '  ' + e.instructor_date : ''}`, L, ry - 4, 9, sans, MUTED);

  ry -= 44;
  page.drawRectangle({ x: L, y: ry - 30, width: R - L, height: 46, color: rgb(0.95, 0.96, 0.98), borderColor: rgb(0.82, 0.85, 0.9), borderWidth: 0.6 });
  for (const [i, ln] of wrap(T.bring, sans, 10.5, R - L - 24).entries()) text(ln, L + 12, ry - 2 - i * 14, 10.5, sans);

  const foot = `Endorsement No. ${e.end_no}   ·   Check it at ${origin}/verify/${e.end_no}`;
  text(foot, (W - sans.widthOfTextAtSize(foot, 8.5)) / 2, 72, 8.5, sans, MUTED);
  const fine = 'One endorsement per page. Valid only for the person named above. Altered or copied signatures are not valid.';
  text(fine, (W - sans.widthOfTextAtSize(fine, 7.5)) / 2, 58, 7.5, sans, MUTED);

  if (sample || e.revoked_at) {
    const wm = e.revoked_at ? 'REVOKED · NOT VALID' : 'SAMPLE · NOT VALID', size = 60, w = bold.widthOfTextAtSize(wm, size);
    page.drawText(wm, { x: W / 2 - (w / 2) * Math.cos(Math.PI / 5), y: H / 2 - (w / 2) * Math.sin(Math.PI / 5), size, font: bold, color: RED, opacity: 0.22, rotate: degrees(36) });
    const top = e.revoked_at ? 'THIS ENDORSEMENT WAS REVOKED BY THE INSTRUCTOR.' : 'SAMPLE ENDORSEMENT. NOT ISSUED TO A REAL STUDENT.';
    text(top, (W - bold.widthOfTextAtSize(top, 9)) / 2, H - 30, 9, bold, RED);
  }
  return await pdf.save();
}

/* ---------- public check page ---------- */
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export function endorsementVerifyHtml(env, e, no) {
  const school = esc(env.SCHOOL_NAME || 'Private Pilot Ground School');
  const d = t => new Date(t).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: env.TIMEZONE || 'America/New_York' });
  const body = !e ? `<p class="bad">Not found</p><h1>No endorsement matches ${esc(no || 'that number')}</h1><p>Check the number printed at the bottom of the page.</p>`
    : /^SAMPLE/.test(e.end_no) ? `<p class="bad">Sample, not valid</p><h1>${esc(e.student_name)}</h1><p>This sample was made in test mode for a practice student.</p>`
    : `<p class="${e.revoked_at ? 'bad' : 'ok'}">${e.revoked_at ? 'Revoked by the instructor' : 'Valid endorsement'}</p><h1>${esc(e.student_name)}</h1>
       <dl><dt>Endorsement</dt><dd>${esc(ENDORSE_TEXT[e.kind].title)}</dd><dt>Test</dt><dd>${esc(e.test_name)} knowledge test</dd>
       <dt>Issued</dt><dd>${esc(d(e.issued_at))}</dd><dt>Instructor</dt><dd>${esc(e.instructor_name || '')}</dd><dt>Certificate No.</dt><dd>${esc(e.instructor_cert || '')}</dd>
       ${e.revoked_at ? `<dt>Revoked</dt><dd>${esc(d(e.revoked_at))}</dd>` : ''}</dl>
       <p class="fine">Issued through ${school}. The signed page itself is the endorsement; this page confirms it was issued and has not been revoked.</p>`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>Check an endorsement · ${school}</title><link rel="icon" href="/brand/icon-v2-favicon-64.png">
<style>:root{--bg:#EFF1E8;--card:#FAFBF6;--ink:#18212C;--muted:#56606C;--line:#D2D6C8;--blue:#1373BE;--good:#2D7A4C;--bad:#B03737}
@media (prefers-color-scheme:dark){:root{--bg:#0F151D;--card:#17202B;--ink:#E5E9EE;--muted:#9AA6B3;--line:#2A3542;--blue:#5AA9EE;--good:#62C98E;--bad:#EE8080}}
body{margin:0;background:var(--bg);color:var(--ink);font:17px/1.5 system-ui,sans-serif;padding:48px 16px}
.card{max-width:520px;margin:0 auto;background:var(--card);border:1px solid var(--line);border-radius:12px;padding:28px}
.school{font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--blue);font-size:13px}
h1{margin:6px 0 18px;font-size:30px;line-height:1.15}.ok{color:var(--good);font-weight:700;margin:18px 0 0}.bad{color:var(--bad);font-weight:700;margin:18px 0 0}
dl{display:grid;grid-template-columns:auto 1fr;gap:6px 16px;margin:0}dt{color:var(--muted)}dd{margin:0;font-weight:600}.fine{color:var(--muted);font-size:13px;margin-top:22px}</style></head>
<body><main class="card"><div class="school">${school}</div>${body}</main></body></html>`;
}
