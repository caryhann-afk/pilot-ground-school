import { PDFDocument, StandardFonts, rgb, degrees } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';

// Optional brand images. Drop PNG files with these names into public/brand/ and redeploy.
const BRAND = {
  background: '/brand/certificate-background.png', // full page, 11 x 8.5 in landscape (3300 x 2550 px)
  seal: '/brand/certificate-seal.png',             // square, transparent PNG (about 600 x 600 px)
  signature: '/brand/signature.png',               // transparent PNG of a signature (about 900 x 300 px)
  logo: '/brand/certificate-logo.png',             // transparent PNG for the top of the certificate
};

// Script font for the instructor's signature (Great Vibes, SIL Open Font License; see public/fonts/).
const SIGNATURE_FONT = '/fonts/GreatVibes-Regular.ttf';
async function loadBytes(env, req, path) {
  try { const res = await env.ASSETS.fetch(new Request(new URL(path, req.url))); return res.ok ? new Uint8Array(await res.arrayBuffer()) : null; } catch { return null; }
}
async function loadPng(env, req, path) {
  try {
    const res = await env.ASSETS.fetch(new Request(new URL(path, req.url)));
    if (!res.ok) return null;
    const type = res.headers.get('content-type') || '';
    if (!type.includes('png')) return null;
    return new Uint8Array(await res.arrayBuffer());
  } catch { return null; }
}

// Brand colors (navy and blue).
const NAVY = rgb(0.04, 0.14, 0.24), MAGENTA = rgb(0.075, 0.45, 0.745), INK = rgb(0.04, 0.12, 0.2), MUTED = rgb(0.33, 0.38, 0.45);

// Sample and test certificates never carry a real person's name or signature: the instructor is always this made-up name.
export const SAMPLE_INSTRUCTOR = 'Dana Whitfield';
export async function buildCertificatePdf(env, req, cert) {
  if (isSample(cert)) cert = { ...cert, instructor_name: SAMPLE_INSTRUCTOR };
  const school = env.SCHOOL_NAME || 'Private Pilot Ground School';
  const pdf = await PDFDocument.create();
  pdf.setTitle(`Certificate ${cert.cert_no}`);
  pdf.setAuthor(school);
  pdf.registerFontkit(fontkit);
  const page = pdf.addPage([792, 612]);
  const W = 792, H = 612;
  const serifB = await pdf.embedFont(StandardFonts.TimesRomanBold);
  const serifI = await pdf.embedFont(StandardFonts.TimesRomanItalic);
  const sans = await pdf.embedFont(StandardFonts.Helvetica);
  const sansB = await pdf.embedFont(StandardFonts.HelveticaBold);

  const bg = await loadPng(env, req, BRAND.background);
  if (bg) {
    const img = await pdf.embedPng(bg);
    page.drawImage(img, { x: 0, y: 0, width: W, height: H });
  } else {
    // Default frame: double navy rule with a dashed brand-blue inner line.
    page.drawRectangle({ x: 24, y: 24, width: W - 48, height: H - 48, borderColor: NAVY, borderWidth: 3 });
    page.drawRectangle({ x: 34, y: 34, width: W - 68, height: H - 68, borderColor: NAVY, borderWidth: 0.75 });
    page.drawRectangle({ x: 44, y: 44, width: W - 88, height: H - 88, borderColor: MAGENTA, borderWidth: 0.75, borderDashArray: [6, 4] });
  }

  const center = (text, y, font, size, color = INK) => {
    const w = font.widthOfTextAtSize(text, size);
    page.drawText(text, { x: (W - w) / 2, y, size, font, color });
  };
  const fit = (text, font, max, start) => { let s = start; while (s > 14 && font.widthOfTextAtSize(text, s) > max) s -= 1; return s; };

  let top = H - 92;
  const logo = await loadPng(env, req, BRAND.logo);
  if (logo) {
    // The logo carries the school name, so the text name line is skipped.
    const img = await pdf.embedPng(logo); const h = 100; const w = img.width / img.height * h;
    page.drawImage(img, { x: (W - w) / 2, y: H - 152, width: w, height: h });
    top = H - 144;
  } else {
    center(school.toUpperCase(), top, sansB, 13, NAVY);
  }
  { const hd = cert.heading || 'Certificate of Completion'; center(hd, top - 50, serifB, fit(hd, serifB, W - 140, 40), INK); }
  center('This certifies that', top - 92, serifI, 16, MUTED);
  const nameSize = fit(cert.name, serifB, W - 200, 34);
  center(cert.name, top - 136, serifB, nameSize, INK);
  page.drawLine({ start: { x: 196, y: top - 146 }, end: { x: W - 196, y: top - 146 }, thickness: 0.75, color: NAVY });
  const lines = cert.lines || ['has completed ground training for the FAA Private Pilot Airplane knowledge test,',
    'covering the Areas of Operation and Tasks in the Private Pilot Airplane ACS (FAA-S-ACS-6C),',
    `and passed a 60-question practice examination with a score of ${cert.exam_pct}%.`];
  lines.forEach((ln, i) => center(ln, top - 174 - i * 18, sans, fit(ln, sans, W - 140, 12.5), INK));

  const date = new Date(cert.issued_at).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: env.TIMEZONE || 'America/New_York' });
  // Signature block (left) and date block (right)
  const lineY = 150;
  const sig = isSample(cert) ? null : await loadPng(env, req, BRAND.signature);
  if (sig) { const img = await pdf.embedPng(sig); const h = 42; const w = Math.min(img.width / img.height * h, 220); page.drawImage(img, { x: 110 + (220 - w) / 2, y: lineY + 4, width: w, height: h }); }
  else if (cert.instructor_name) {
    // No signature image: write the instructor's name in a script font on the line, like a signature.
    const fontBytes = await loadBytes(env, req, SIGNATURE_FONT);
    if (fontBytes) {
      const script = await pdf.embedFont(fontBytes, { subset: true });
      let sz = 34; while (sz > 16 && script.widthOfTextAtSize(cert.instructor_name, sz) > 215) sz -= 1;
      const w = script.widthOfTextAtSize(cert.instructor_name, sz);
      page.drawText(cert.instructor_name, { x: 110 + (220 - w) / 2, y: lineY + 6, size: sz, font: script, color: rgb(0.07, 0.16, 0.36) });
    }
  }
  page.drawLine({ start: { x: 110, y: lineY }, end: { x: 330, y: lineY }, thickness: 0.75, color: INK });
  const inst = cert.instructor_name || 'Instructor';
  page.drawText(inst, { x: 110 + (220 - sans.widthOfTextAtSize(inst, 11)) / 2, y: lineY - 16, size: 11, font: sans, color: INK });
  page.drawText('Instructor', { x: 110 + (220 - sans.widthOfTextAtSize('Instructor', 9)) / 2, y: lineY - 30, size: 9, font: sans, color: MUTED });
  page.drawText(date, { x: W - 330 + (220 - sans.widthOfTextAtSize(date, 12)) / 2, y: lineY + 6, size: 12, font: sans, color: INK });
  page.drawLine({ start: { x: W - 330, y: lineY }, end: { x: W - 110, y: lineY }, thickness: 0.75, color: INK });
  page.drawText('Date of completion', { x: W - 330 + (220 - sans.widthOfTextAtSize('Date of completion', 9)) / 2, y: lineY - 16, size: 9, font: sans, color: MUTED });

  const seal = await loadPng(env, req, BRAND.seal);
  if (seal) { const img = await pdf.embedPng(seal); const sz = 120; page.drawImage(img, { x: W / 2 - sz / 2, y: lineY - 56, width: sz, height: sz }); }
  else {
    page.drawCircle({ x: W / 2, y: lineY + 4, size: 38, borderColor: NAVY, borderWidth: 2 });
    page.drawCircle({ x: W / 2, y: lineY + 4, size: 30, borderColor: MAGENTA, borderWidth: 1, borderDashArray: [4, 3] });
    const t = 'PRIVATE'; page.drawText(t, { x: W / 2 - sansB.widthOfTextAtSize(t, 10) / 2, y: lineY + 1, size: 10, font: sansB, color: NAVY });
  }

  const origin = new URL(req.url).origin;
  const foot = `Certificate No. ${cert.cert_no}   ·   Verify at ${origin}/verify/${cert.cert_no}`;
  center(foot, 74, sans, 8.5, MUTED);
  center('This is a training certificate. It is not an FAA airman certificate, rating, or endorsement, and does not authorize operation of any aircraft.', 62, sans, 7.5, MUTED);
  center(cert.course ? 'This course is optional training beyond the FAA knowledge test. Not affiliated with or endorsed by the FAA.' : 'Completion does not guarantee a passing score on the FAA knowledge test. Not affiliated with or endorsed by the FAA.', 52, sans, 7.5, MUTED);
  if (isSample(cert)) {
    // Practice students made in test mode get a clearly marked sample.
    const wm = 'SAMPLE \u00b7 NOT VALID', size = 64, bold = await pdf.embedFont(StandardFonts.HelveticaBold);
    const w = bold.widthOfTextAtSize(wm, size);
    page.drawText(wm, { x: W / 2 - (w / 2) * Math.cos(Math.PI / 7.2), y: H / 2 - (w / 2) * Math.sin(Math.PI / 7.2) - 10, size, font: bold, color: rgb(0.75, 0.15, 0.15), opacity: 0.22, rotate: degrees(25) });
    const top = 'SAMPLE CERTIFICATE. NOT ISSUED TO A REAL STUDENT.';
    page.drawText(top, { x: W / 2 - bold.widthOfTextAtSize(top, 9) / 2, y: H - 22, size: 9, font: bold, color: rgb(0.7, 0.12, 0.12) });
  }
  return await pdf.save();
}

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export const isSample = cert => /^(SAMPLE|TEST)-/.test(cert.cert_no);
export function verifyPage(env, cert, no) {
  const school = esc(env.SCHOOL_NAME || 'Private Pilot Ground School');
  const body = cert && isSample(cert)
    ? `<p class="bad">Sample certificate, not valid</p><h1>${esc(cert.name)}</h1><p>This sample was made in ${school}'s test mode for a practice student. It was not issued to a real student and does not show course completion.</p>`
    : cert
    ? `<p class="ok">Valid certificate</p><h1>${esc(cert.name)}</h1>
       <dl><dt>Certificate No.</dt><dd>${esc(cert.cert_no)}</dd>
       <dt>Completed</dt><dd>${esc(new Date(cert.issued_at).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: env.TIMEZONE || 'America/New_York' }))}</dd>
       ${cert.course ? `<dt>Course</dt><dd>${esc(cert.course)}</dd>` : ''}
       <dt>${esc(cert.scoreLabel || 'Practice exam score')}</dt><dd>${cert.exam_pct}%</dd>
       ${cert.instructor_name ? `<dt>Instructor</dt><dd>${esc(cert.instructor_name)}</dd>` : ''}</dl>
       <p class="fine">Issued by ${school} ${cert && cert.course ? 'for an optional training course' : 'for private pilot knowledge test preparation'}. This is not an FAA airman certificate and does not guarantee a passing score on the FAA knowledge test. <a href="/terms">Terms of Use</a></p>`
    : `<p class="bad">Not found</p><h1>No certificate matches ${esc(no || 'that number')}</h1><p>Check the number printed at the bottom of the certificate.</p>`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Verify certificate · ${school}</title><link rel="icon" href="/brand/icon-v2-favicon-64.png">
<style>:root{--bg:#EFF1E8;--card:#FAFBF6;--ink:#18212C;--muted:#56606C;--line:#D2D6C8;--blue:#1373BE;--good:#2D7A4C;--bad:#B03737}
@media (prefers-color-scheme:dark){:root{--bg:#0F151D;--card:#17202B;--ink:#E5E9EE;--muted:#9AA6B3;--line:#2A3542;--blue:#5AA9EE;--good:#62C98E;--bad:#EE8080}}
body{margin:0;background:var(--bg);color:var(--ink);font:17px/1.5 system-ui,sans-serif;padding:48px 16px}
.card{max-width:520px;margin:0 auto;background:var(--card);border:1px solid var(--line);border-radius:12px;padding:28px}
.school{font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--blue);font-size:13px}
h1{margin:6px 0 18px;font-size:30px;line-height:1.15}.ok{color:var(--good);font-weight:700;margin:18px 0 0}.bad{color:var(--bad);font-weight:700;margin:18px 0 0}
dl{display:grid;grid-template-columns:auto 1fr;gap:6px 16px;margin:0}dt{color:var(--muted)}dd{margin:0;font-weight:600}.fine{color:var(--muted);font-size:13px;margin-top:22px}</style></head>
<body><main class="card"><div class="school">${school}</div>${body}</main></body></html>`;
}
