import { PAGES, staticPageHtml, SITEMAP_PATHS } from './content/pages.js';
import { mailReady, anyoneMode, sendMail, alertUser, alertOwner, cfApiReady, verifiedAt, requestVerification } from './mail.js';
import { avalaraReady, avalaraEnv, requestW9, resendW9, w9Status, create1099Nec } from './avalara.js';
import { AREAS, ACS_ELEMENTS, lessonOfCode } from './content/lessons.js';
import { ACS_AREAS } from './content/acs.js';
const ACS_AREA_NAMES = Object.fromEntries(ACS_AREAS.map(a => [a.id, a.name]));
import { Q as BASE_Q } from './content/questions.js';
import { FQ } from './content/figure-questions.js';
import { EXTRAS } from './content/extras.js';
import { FLASH } from './content/flashcards.js';
import { DEEP } from './content/deep.js';
import { NIGHT } from './content/night.js';
const Q = [...BASE_Q, ...FQ];
import { COMPLETION, EXAM, INVITE_DAYS, RESET_HOURS, SESSION_DAYS, ACCESS_DAYS, REACTIVATE_DAYS, REACTIVATE_CODE_DAYS, REVIEW_DAYS, REVIEW_MAX_CODES, MAX_ACCESS_DAYS, GUIDE_VERSION, taskQuizSize, SAMPLE_TEST, PRACTICE_TESTS, REFUND_DAYS, COMMISSION_PCT, W9_THRESHOLD_CENTS, COURSE_PRICE_USD, COURSE_VIDEOS, GROUP_MIN, GROUP_TIERS, GROUP_QUOTE_MIN, groupSeatPrice } from './config.js';
import { buildCertificatePdf, verifyPage, SAMPLE_INSTRUCTOR } from './cert.js';
import { buildRecord, buildRecordPdf, recordsCsv } from './record.js';
import { TEST_NAME, keyReady, sealSignature, openSignature, pngFromDataUrl, instructorLine, signerProblems, buildEndorsementPdf, endorsementVerifyHtml } from './endorse.js';
import { sandboxRoute, isSandboxUser, betaNames } from './sandbox.js';
import { termsVersion, SHORT_NOTICE, termsPage, termsHtmlBody } from './terms.js';

// Working name until the brand is chosen. The SCHOOL_NAME variable in wrangler.jsonc overrides it on the site.
const BRAND = 'Private Pilot Ground School';

/* ---------------- content indexes ---------------- */
// Lessons (TASKS, ids G1, G2 …) are grouped in stages (AREAS). Questions and FAA test report codes use ACS codes
// (PA.I.A.K1); lessonOfCode() maps an ACS code to the lesson that teaches it.
const TASKS = [];
const KTEXT = {};
for (const [el, v] of Object.entries(ACS_ELEMENTS)) KTEXT['PA.' + el] = v.text;
AREAS.forEach(a => a.tasks.forEach(t => { TASKS.push({ id: t.id, title: t.title, area: a.id, hours: t.hours, num: t.num }); }));
const TASK_IDS = TASKS.map(t => t.id);
const EXTRAS_K = {}; AREAS.forEach(a => a.tasks.forEach(t => { EXTRAS_K[t.id] = t.k.map(k => k[0]); }));
// Stored attempts reference questions by id = permanent number - 1, so ids never shift when questions are added.
Q.forEach(q => { q.id = q.n - 1; q.task = lessonOfCode(q.c); q.area = q.c.split('.')[1]; q.stage = (TASKS.find(t => t.id === q.task) || {}).area || null;
  if (!KTEXT[q.c]) throw new Error(`Q-${q.n}: ${q.c} is not an ACS element`); });
const QBYID = new Map(Q.map(q => [q.id, q]));
if (QBYID.size !== Q.length) throw new Error('Duplicate question numbers in the question bank');
const QID = id => QBYID.get(id);
Object.entries(PRACTICE_TESTS).forEach(([k, t]) => { if (t.qs.some(n => !QBYID.has(n - 1))) throw new Error('Practice test ' + k + ' lists a question that does not exist'); });

/* ---------------- lesson add-ons ---------------- */
// "Check yourself" questions: one per lesson section (every <h3>), shown at the end of that section, so every
// screen of a step-through lesson ends with a question. Picked once at startup so a lesson always shows the same checks.
// A question matches a section by its ACS code; among matches, the one sharing the most words with the section wins.
// Sections with the fewest matching questions are filled first so a scarce question is not used up elsewhere.
// extras.js can pin a question to a section with checkQ: { sectionIdx: questionNumber }.
const kOf = c => String(c).replace(/^PA\./, '');   // 'PA.I.A.K1' → 'I.A.K1', the form used in lesson headings
const SECTION_CODES = {};   // task -> [[codes in heading 0], [codes in heading 1], …]
const LESSON_CHECKS = {};   // task -> [{ after, n, q, o }]
const CHECK_NS = new Map(); // question number -> task
const expandCodes = raw => { const m = raw.match(/^(.*[KR]\d+)([a-z])[–-](?:.*[KR]\d+)?([a-z])$/); if (!m) return [raw.replace(/[–-].*$/, '')];
  const out = []; for (let c = m[2].charCodeAt(0); c <= m[3].charCodeAt(0); c++) out.push(m[1] + String.fromCharCode(c)); return out; };
const covers = (q, c) => kOf(q.c) === c || (kOf(q.c).slice(0, -1) === c && /[a-z]$/.test(kOf(q.c))) || kOf(q.c).startsWith(c + '.');
const wordsOf = t => (String(t).toLowerCase().match(/[a-z0-9]{4,}/g) || []);
AREAS.forEach(a => a.tasks.forEach(t => {
  const heads = [...t.body.matchAll(/<h3>([\s\S]*?)<\/h3>/g)].map(m => m[1]);
  SECTION_CODES[t.id] = heads.map(h => [...h.matchAll(/<span class="code">([^<]+)<\/span>/g)].map(x => x[1].replace(/[–-].*$/, '')));
  const codes = heads.map(h => [...h.replace(/<\/span>\s*[–-]\s*<span class="code">/g, '–').matchAll(/<span class="code">([^<]+)<\/span>/g)].flatMap(x => expandCodes(x[1])));
  const texts = t.body.split(/<h3>/).slice(1).map(x => wordsOf(x.replace(/<[^>]+>/g, ' ')));
  const headWords = heads.map(h => wordsOf(h.replace(/<span[\s\S]*?<\/span>/g, ' ')));
  // Never use a question from the free sample test or the fixed practice tests, so those stay unseen.
  const sample = new Set([...SAMPLE_TEST, ...Object.values(PRACTICE_TESTS).flatMap(x => x.qs)]), used = new Set(), pick = {};
  const pool = Q.filter(q => q.task === t.id && !q.fig && !sample.has(q.n));
  const pinned = (EXTRAS[t.id] || {}).checkQ || {};
  Object.entries(pinned).forEach(([i, n]) => { const q = Q.find(x => x.n === n);
    if (!q || sample.has(n)) throw new Error(`checkQ for ${t.id} section ${i}: Q-${n} is missing or is in the sample test or a practice test`);
    pick[+i] = q; used.add(n); });
  const cands = i => pool.filter(q => !used.has(q.n) && codes[i].some(c => covers(q, c)));
  const score = (q, i) => { const w = new Set(wordsOf(`${q.q} ${q.a[0]} ${q.e || ''}`));
    return (codes[i].includes(kOf(q.c)) ? 1000 : 0) + headWords[i].filter(x => w.has(x)).length * 20 + texts[i].filter(x => w.has(x)).length; };
  const order = codes.map((_, i) => i).filter(i => !pick[i]).sort((x, y) => cands(x).length - cands(y).length);
  order.forEach(i => { const c = cands(i).sort((x, y) => score(y, i) - score(x, i))[0]; if (c) { pick[i] = c; used.add(c.n); } });
  LESSON_CHECKS[t.id] = Object.keys(pick).map(Number).sort((x, y) => x - y).map(i => {
    const q = pick[i]; CHECK_NS.set(q.n, t.id);
    const k = q.a.length, rot = q.n % k, idx = [...Array(k).keys()].map(j => (j + rot) % k);
    return { after: i, n: q.n, q: q.q, o: idx.map(j => q.a[j]), order: idx };
  });
}));
const lessonExtras = t => ({ ...(EXTRAS[t.id] || {}), checks: (LESSON_CHECKS[t.id] || []).map(({ order, ...c }) => c) });
const FLASH_IDS = new Set(Object.entries(FLASH).flatMap(([t, cards]) => cards.map((c, i) => c && `${t}-${i + 1}`).filter(Boolean)));

/* ---------------- helpers ---------------- */
const now = () => Date.now();
const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers } });
const err = (status, message) => json({ error: message }, status);
class HttpError extends Error { constructor(status, msg) { super(msg); this.status = status; } }
const fail = (status, msg) => { throw new HttpError(status, msg); };

const enc = new TextEncoder();
const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
const randomBytes = n => crypto.getRandomValues(new Uint8Array(n));
async function sha256(s) { return hex(await crypto.subtle.digest('SHA-256', enc.encode(s))); }

async function hashPassword(password, saltB64) {
  const salt = saltB64 ? Uint8Array.from(atob(saltB64), c => c.charCodeAt(0)) : randomBytes(16);
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 100000 }, key, 256);
  return { hash: b64(bits), salt: b64(salt) };
}
function safeEqual(a, b) {
  if (a.length !== b.length) return false;
  let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function makeCode(len = 8) {
  const b = randomBytes(len); let s = '';
  for (let i = 0; i < len; i++) s += CODE_ALPHABET[b[i] % CODE_ALPHABET.length];
  if (s.startsWith('TEST')) return makeCode(len); // TEST- is reserved for practice codes made in beta test mode
  return s.slice(0, 4) + '-' + s.slice(4);
}
const TEST_CODE_MSG = 'That is a practice code from beta test mode. Practice codes cannot be used on real accounts.';
const isTestCode = c => /^TEST-/.test(c);
const normCode = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^(.{4})(.+)$/, '$1-$2');
function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const uid = () => hex(randomBytes(12));

function validEmail(e) { return typeof e === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) && e.length <= 200; }
function validPassword(p) { return typeof p === 'string' && p.length >= 10 && p.length <= 200; }
function cleanName(n) { n = String(n || '').trim().replace(/\s+/g, ' '); if (n.length < 2 || n.length > 80) fail(400, 'Enter your full name (2 to 80 characters).'); return n; }

/* ---------------- sessions ---------------- */
function getCookie(req, name) {
  const c = req.headers.get('cookie') || '';
  const m = c.match(new RegExp('(?:^|; )' + name + '=([^;]+)'));
  return m ? m[1] : null;
}
function cookieHeader(req, value, maxAge) {
  const secure = new URL(req.url).protocol === 'https:' ? '; Secure' : '';
  return `gs_session=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}
async function createSession(env, req, userId) {
  const token = hex(randomBytes(32));
  await env.DB.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?,?,?)')
    .bind(await sha256(token), userId, now() + SESSION_DAYS * 864e5).run();
  return cookieHeader(req, token, SESSION_DAYS * 86400);
}
async function currentUser(env, req) {
  const token = getCookie(req, 'gs_session');
  if (!token) return null;
  const row = await env.DB.prepare(
    `SELECT u.*, s.return_to AS session_return_to, s.token_hash AS session_hash FROM sessions s JOIN users u ON u.id = s.user_id LEFT JOIN users o ON o.id = u.practice_owner
     WHERE s.token_hash = ? AND s.expires_at > ? AND u.active = 1 AND (u.practice_owner IS NULL OR o.active = 1)`)   // a practice profile stops working when its owner is turned off
    .bind(await sha256(token), now()).first();
  if (row && (!row.last_seen || now() - row.last_seen > 300000)) {
    await env.DB.prepare('UPDATE users SET last_seen = ? WHERE id IN (?, ?)').bind(now(), row.id, row.practice_owner || row.id).run();
  }
  return row;
}
const publicUser = u => ({ id: u.id, name: u.name, email: u.email, role: u.role, beta: !!u.beta_link_id,
  taxAckNeeded: u.role === 'instructor' && !u.practice_owner && !isSandboxUser(u) && !u.tax_ack_at, commissionOptOut: !!u.commission_opt_out,
  canReset: u.role === 'super' || u.role === 'instructor' || !!u.beta_link_id || !!u.practice_owner,
  getsCertificate: u.role === 'student' && !u.beta_link_id,
  sandbox: isSandboxUser(u), testMode: u.role === 'super' ? !!u.test_mode : !!(u.beta_link_id && u.role === 'student'),
  practice: !!u.practice_owner, profile: u.practice_profile || null, faaResult: u.faa_result || null, faaResultAt: u.faa_result_at || null });
const isStaff = u => u.role === 'super' || u.role === 'instructor';
const canResetOwn = u => isStaff(u) || !!u.beta_link_id || !!u.practice_owner;
// Course certificates are for students only. Instructors and beta testers are already certificated pilots.
const getsCertificate = u => u.role === 'student' && !u.beta_link_id;

/* ---------------- progress & completion ---------------- */
// Sections in each optional course, including the closing practice or final quiz screen (must match the screens in public/app.js).
const EXTRA_SECTIONS = { night: NIGHT.sections.length + 1, usng: 8, capgrid: 6 };
async function progressFor(env, userId) {
  const reads = await env.DB.prepare('SELECT task_id FROM lesson_reads WHERE user_id = ?').bind(userId).all();
  const read = {}; reads.results.forEach(r => { read[r.task_id] = true; });
  const tq = await env.DB.prepare(
    `SELECT scope_id, MAX(pct) AS best, COUNT(*) AS n FROM attempts WHERE user_id = ? AND kind='quiz' AND scope='task' AND finished_at IS NOT NULL GROUP BY scope_id`)
    .bind(userId).all();
  const taskBest = {}; tq.results.forEach(r => { taskBest[r.scope_id] = r.best; });
  const ex = await env.DB.prepare(
    `SELECT scope, pct, total, correct, finished_at, id FROM attempts WHERE user_id = ? AND kind='exam' AND finished_at IS NOT NULL ORDER BY finished_at DESC`)
    .bind(userId).all();
  const exams = ex.results;
  const bestFull = exams.filter(e => e.scope === 'full').reduce((m, e) => Math.max(m, e.pct), -1);
  const lessonsDone = TASK_IDS.filter(t => read[t]).length;
  const tasksPassed = TASK_IDS.filter(t => (taskBest[t] ?? -1) >= COMPLETION.taskQuizMinPct).length;
  const req = {
    lessons: { done: lessonsDone, total: TASK_IDS.length, met: !COMPLETION.requireAllLessonsRead || lessonsDone === TASK_IDS.length },
    quizzes: { done: tasksPassed, total: TASK_IDS.length, min: COMPLETION.taskQuizMinPct, met: tasksPassed === TASK_IDS.length },
    exam: { best: bestFull < 0 ? null : bestFull, min: COMPLETION.examMinPct, met: bestFull >= COMPLETION.examMinPct },
  };
  const cert = await env.DB.prepare('SELECT cert_no, issued_at FROM certificates WHERE user_id = ?').bind(userId).first();
  const g = await env.DB.prepare('SELECT guide_ack_at, guide_ack_version FROM users WHERE id = ?').bind(userId).first();
  const oq = await env.DB.prepare(`SELECT scope, scope_id, picks_json, total FROM attempts WHERE user_id = ? AND kind='quiz' AND scope IN ('task','area') AND finished_at IS NULL`).bind(userId).all();
  const openQuizzes = {}; // "task:I.B" -> { answered, total }
  oq.results.forEach(r => { const answered = JSON.parse(r.picks_json || '[]').filter(x => x !== null).length; openQuizzes[r.scope + ':' + r.scope_id] = { answered, total: r.total }; });
  const guide = { version: GUIDE_VERSION, ackAt: g && g.guide_ack_version === GUIDE_VERSION ? g.guide_ack_at : null, acked: !!(g && g.guide_ack_version === GUIDE_VERSION && g.guide_ack_at) };
  const nr = await env.DB.prepare(`SELECT best_pct FROM course_results WHERE user_id=? AND course='night'`).bind(userId).first();
  const nc = await env.DB.prepare(`SELECT 1 FROM course_certs WHERE user_id=? AND course='night'`).bind(userId).first();
  const courses = { night: { best: nr ? nr.best_pct : null, passPct: NIGHT.passPct, cert: !!nc } };
  return { courses, read, taskBest, exams: exams.slice(0, 30), req, eligible: req.lessons.met && req.quizzes.met && req.exam.met, certificate: cert || null, guide, openQuizzes };
}

/* ---------------- access ---------------- */
// Days chosen on a code at generation time; falls back to the default if missing or out of range.
const accessDaysFrom = (v, dflt) => { const n = parseInt(v); return n >= 1 && n <= MAX_ACCESS_DAYS ? n : dflt; };
// Lifetime access: course access never expires (the access_until column is kept but no longer used).
const isExpired = () => false;
const REVIEW_OPEN = 9e15;   // FAA test report codes stay until the student reports a new result or clears them
async function accessFor(env, u) {
  const rows = (await env.DB.prepare('SELECT code, task_id, created_at, expires_at FROM review_codes WHERE user_id=? AND expires_at>? ORDER BY created_at').bind(u.id, now()).all()).results;
  const unlocked = {};
  rows.forEach(r => { unlocked[r.task_id] = Math.max(unlocked[r.task_id] || 0, r.expires_at); });
  // Lessons open in order for students. Everything up to one past the furthest completed lesson is open,
  // so a student never loses a lesson they already reached. Staff (who hold certificates) are not limited.
  const orderLocked = {};
  if (u.role === 'student' && !isSandboxUser(u) && COMPLETION.sequentialLessons) {
    const reads = new Set((await env.DB.prepare('SELECT task_id FROM lesson_reads WHERE user_id=?').bind(u.id).all()).results.map(r => r.task_id));
    const best = {}; (await env.DB.prepare(`SELECT scope_id, MAX(pct) AS b FROM attempts WHERE user_id=? AND kind='quiz' AND scope='task' AND finished_at IS NOT NULL GROUP BY scope_id`).bind(u.id).all()).results.forEach(r => { best[r.scope_id] = r.b; });
    let last = -1; TASK_IDS.forEach((t, i) => { if (reads.has(t) && (best[t] ?? -1) >= COMPLETION.taskQuizMinPct) last = i; });
    TASK_IDS.forEach((t, i) => { if (i > last + 1) orderLocked[t] = TASK_IDS[i - 1]; });
  }
  return {
    orderLocked,                                // task id -> the lesson that must be completed first
    until: null,
    expired: isExpired(u),
    unlocked,                                   // task id -> open until (from FAA test report codes)
    reviewCodes: [...new Set(rows.map(r => r.code))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).map(c => ({ c, k: KTEXT[c] || '', task: lessonOfCode(c) })),
    reviewUntil: rows.length ? Math.max(...rows.map(r => r.expires_at)) : null,
  };
}
// Can this user open this task's lesson and quiz right now?
const canUseTask = (u, acc, taskId) => (acc.unlocked[taskId] || 0) > now() || (!isExpired(u) && !(acc.orderLocked || {})[taskId]);
const lockReason = (u, acc, taskId) => (acc.unlocked[taskId] || 0) > now() ? null : isExpired(u) ? 'expired' : (acc.orderLocked || {})[taskId] ? 'order' : null;
const orderMsg = (acc, taskId) => { const prev = acc.orderLocked[taskId], t = TASKS.find(x => x.id === prev); return `Finish lesson ${prev}${t ? ' ' + t.title : ''} first: read it and pass its section quiz at ${COMPLETION.taskQuizMinPct}%.`; };
const taskLockMsg = (u, acc, taskId) => lockReason(u, acc, taskId) === 'order' ? orderMsg(acc, taskId) : EXPIRED_MSG;
const EXPIRED_MSG = 'Your course access has ended. Enter a reactivation code from your instructor, or the codes from your FAA test report, to reopen material. Your progress is saved.';

// Parse ACS codes from pasted FAA test report text. Accepts element codes (PA.I.C.K2a, PA.I.H.R3) and task codes (PA.I.C).
function parseAcsCodes(text) {
  const found = String(text || '').toUpperCase().replace(/\s+/g, ' ').match(/PA\.\s?[IVX]{1,4}\.\s?[A-N](?:\.\s?[KR]\d{1,2}[A-Z]?)?/g) || [];
  const out = []; const bad = [];
  for (let raw of found) {
    raw = raw.replace(/\s/g, '');
    const m = raw.match(/^PA\.([IVX]{1,4})\.([A-N])(?:\.([KR])(\d{1,2})([A-Z]?))?$/);
    const acsTask = m[1] + '.' + m[2];
    const code = m[3] ? `PA.${acsTask}.${m[3]}${m[4]}${(m[5] || '').toLowerCase()}` : `PA.${acsTask}`;
    if (m[3] && !KTEXT[code]) { bad.push(raw); continue; }
    const task = lessonOfCode(code);   // the lesson that teaches it
    if (!task || !TASK_IDS.includes(task)) { bad.push(raw); continue; }
    if (!out.some(o => o.code === code)) out.push({ code, task });
  }
  return { codes: out, bad: [...new Set(bad)] };
}

/* ---------------- question delivery & grading ---------------- */
function packQuestions(qs, withRef = false) {
  const key = []; const out = [];
  qs.forEach(q => {
    const order = shuffle([0, 1, 2].slice(0, q.a.length));
    key.push({ qid: q.id, order, correctIndex: order.indexOf(0) });
    out.push({ n: q.n, c: q.c, k: KTEXT[q.c] || '', q: q.q, fig: q.fig || null, opts: order.map(i => q.a[i]), ...(withRef ? { r: q.r } : {}) });
  });
  return { key, out };
}
// Rebuild the questions of a saved quiz in the same order, with the same answer order.
function packFromKey(key, withRef = false) {
  return key.map(k => { const q = QID(k.qid);
    return { n: q.n, c: q.c, k: KTEXT[q.c] || '', q: q.q, fig: q.fig || null, opts: k.order.map(i => q.a[i]), ...(withRef ? { r: q.r } : {}) }; });
}
function reviewFor(key, picks) {
  return key.map((k, i) => {
    const q = QID(k.qid); const p = picks[i];
    return { c: q.c, q: q.q, correct: p === k.correctIndex };
  });
}

/* ---------------- instructor share links ---------------- */
async function ensureShareSlug(env, u) {
  const cur = await env.DB.prepare('SELECT share_slug FROM users WHERE id=?').bind(u.id).first();
  if (cur && cur.share_slug) return cur.share_slug;
  const base = String(u.name || 'instructor').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'instructor';
  for (let i = 0; i < 50; i++) { const slug = i ? `${base}-${i + 1}` : base;
    if (['api', 'join', 'beta', 'terms', 'verify'].includes(slug)) continue;
    const r = await env.DB.prepare('UPDATE users SET share_slug=? WHERE id=? AND share_slug IS NULL AND NOT EXISTS (SELECT 1 FROM users WHERE share_slug=?)').bind(slug, u.id, slug).run();
    if (r.meta.changes) return slug; }
  const slug = base + '-' + hex(randomBytes(3)); await env.DB.prepare('UPDATE users SET share_slug=? WHERE id=?').bind(slug, u.id).run(); return slug;
}
// /i/<slug>: count the visit, then open the start page with the instructor noted. A purchase made after that credits the instructor.
async function shareRedirect(env, url) {
  const slug = url.pathname.slice(3).replace(/\/$/, '').toLowerCase();
  const u = /^[a-z0-9-]{2,40}$/.test(slug) ? await env.DB.prepare(`SELECT id FROM users WHERE share_slug=? AND role IN ('instructor','super') AND active=1 AND practice_owner IS NULL`).bind(slug).first() : null;
  const to = new URL('/', url);
  if (u) { to.searchParams.set('ref', slug);
    await env.DB.prepare('INSERT INTO share_visits (user_id, day, n) VALUES (?,?,1) ON CONFLICT(user_id, day) DO UPDATE SET n=n+1').bind(u.id, new Date().toISOString().slice(0, 10)).run(); }
  return Response.redirect(to.href, 302);
}

/* ---------------- search engines ---------------- */
// Only the real public address (SITE_URL) is indexed; any other host (workers.dev, previews) says noindex so it never
// competes with the real site. The start page's canonical and social links always point at SITE_URL.
// App pages opened by a personal code link; any other unknown address gets the 404 page (public/404.html).
const CODE_PATH = /^\/(join|beta|reset-password|reactivate)\/[A-Za-z0-9-]{4,40}\/?$/;
async function seoRoute(req, env, url) {
  const site = (env.SITE_URL || url.origin).replace(/\/$/, ''), siteHost = new URL(site).hostname, primary = url.hostname === siteHost || url.hostname === 'www.' + siteHost;
  if (url.pathname === '/robots.txt') return new Response(primary
    ? `User-agent: *\nAllow: /\nAllow: /api/config\nDisallow: /api/\nDisallow: /course-video/\nDisallow: /join/\nDisallow: /beta/\nDisallow: /reset-password/\nDisallow: /reactivate/\nDisallow: /verify/\n\nSitemap: ${site}/sitemap.xml\n`
    : 'User-agent: *\nDisallow: /\n', { headers: { 'content-type': 'text/plain; charset=utf-8' } });
  if (url.pathname === '/sitemap.xml') {
    const u = (path, freq, pri) => `<url><loc>${site}${path}</loc><changefreq>${freq}</changefreq><priority>${pri}</priority></url>`;
    return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[u('/', 'weekly', '1.0'), ...SITEMAP_PATHS.map(p => u(p, 'monthly', p.startsWith('/guides/') ? '0.8' : '0.7')), u('/terms', 'monthly', '0.3')].join('\n')}\n</urlset>\n`, { headers: { 'content-type': 'application/xml; charset=utf-8' } });
  }
  const path = url.pathname.replace(/\/$/, '') || '/', page = PAGES[path], canon = site + (page ? path : '/');
  // Personal links (invite, beta, reset codes) open the app but must never appear in search results.
  const privateLink = CODE_PATH.test(url.pathname);
  const res = await env.ASSETS.fetch(new Request(new URL('/', url), req));
  let rw = new HTMLRewriter()
    .on('link[data-seo="canonical"]', { element: e => e.setAttribute('href', canon) })
    .on('meta[data-seo="url"]', { element: e => e.setAttribute('content', canon) })
    .on('meta[data-seo="image"]', { element: e => e.setAttribute('content', site + '/brand/og-image.png') })
    .on('meta[name="robots"]', { element: e => { if (!primary || privateLink) e.setAttribute('content', 'noindex, nofollow'); } })
    // Each deploy gets new style and script addresses, so no browser keeps showing an old version of the site.
    .on('link[href="/app.css"]', { element: e => e.setAttribute('href', '/app.css?v=' + assetVer(env)) })
    .on('script[src="/app.js"]', { element: e => e.setAttribute('src', '/app.js?v=' + assetVer(env)) });
  // The start page: search engines and AI tools read the page before its script runs, so it carries the course facts
  // (the script replaces this with the full start page) and structured data with the current price and counts.
  if (path === '/' && !privateLink) rw = rw
    .on('main#app', { element: e => e.setInnerContent(landingFacts(env, site), { html: true }) })
    .on('script[type="application/ld+json"]', { element: e => e.setInnerContent(landingLd(env, site), { html: true }) });
  if (page) {
    const t = page.title.replace(/ · [^·]+$/, '');
    rw = rw.on('title', { element: e => e.setInnerContent(page.title) })
      .on('meta[name="description"], meta[property="og:description"], meta[name="twitter:description"]', { element: e => e.setAttribute('content', page.description) })
      .on('meta[property="og:title"], meta[name="twitter:title"]', { element: e => e.setAttribute('content', t) })
      .on('meta[property="og:type"]', { element: e => e.setAttribute('content', page.guide ? 'article' : 'website') })
      .on('script[type="application/ld+json"]', { element: e => e.remove() })
      .on('body', { element: e => e.setAttribute('data-page', path) });
    if (page.kind === 'static') rw = rw.on('main#app', { element: e => e.setInnerContent(staticPageHtml(path), { html: true }) });
    else if (page.prerender) rw = rw.on('main#app', { element: e => e.setInnerContent(`<article class="static-page">${page.prerender}</article>`, { html: true }) });
  }
  const out = rw.transform(res);
  const h = new Headers(out.headers); if (!primary || privateLink) h.set('x-robots-tag', 'noindex'); h.set('cache-control', 'no-cache');
  return new Response(out.body, { status: out.status, headers: h });
}

/* ---------------- knowledge test endorsements ---------------- */
const todayYmd = env => new Date().toLocaleDateString('en-CA', { timeZone: env.TIMEZONE || 'America/New_York' });
// The instructor who signs endorsements: the super instructor.
async function signerRow(env) {
  return await env.DB.prepare(`SELECT e.*, u.name FROM instructor_endorse e JOIN users u ON u.id=e.user_id WHERE u.role='super' AND u.practice_owner IS NULL ORDER BY u.id LIMIT 1`).first();
}
// What a student can claim. Knowledge test: every course requirement met and the FAA test guide acknowledged.
// Retest (after reporting a failed test): FAA test report codes entered, every lesson in that review plan passed again
// on its section quiz after the failed result, and a full practice exam at the course score after it.
async function endorseStatus(env, user) {
  if (!getsCertificate(user)) return null;
  const practice = !!user.practice_owner, signer = practice ? null : await signerRow(env);
  const signerOk = practice || (signer && !signerProblems(env, signer, todayYmd(env)).length);
  const off = 'Endorsements are not available from the course yet. Ask your flight or ground instructor.';
  const list = (await env.DB.prepare('SELECT end_no,kind,student_name,issued_at,revoked_at,fail_at FROM endorsements WHERE user_id=? ORDER BY issued_at DESC').bind(user.id).all()).results;
  const prog = await progressFor(env, user.id);
  const live = k => list.find(e => e.kind === k && !e.revoked_at);
  let knowledge = null, retest = null;
  if (user.faa_result !== 'failed') {
    const had = live('knowledge');
    knowledge = had ? { state: 'issued', endNo: had.end_no, issuedAt: had.issued_at }
      : !prog.eligible ? { state: 'locked', why: 'Finish the course: every lesson, every section quiz, and a full practice exam at ' + COMPLETION.examMinPct + '%.' }
      : !prog.guide.acked ? { state: 'locked', why: 'Read and acknowledge the FAA knowledge test guide.' }
      : !signerOk ? { state: 'off', why: off } : { state: 'ready' };
  } else {
    const failAt = user.faa_result_at, had = list.find(e => e.kind === 'retest' && e.fail_at === failAt && !e.revoked_at);
    const tasks = (await env.DB.prepare('SELECT DISTINCT task_id FROM review_codes WHERE user_id=? AND created_at>=? AND expires_at>?').bind(user.id, failAt, now()).all()).results.map(r => r.task_id).filter(t => TASK_IDS.includes(t));
    const qs = (await env.DB.prepare(`SELECT scope_id, MAX(pct) AS best FROM attempts WHERE user_id=? AND kind='quiz' AND scope='task' AND finished_at>? GROUP BY scope_id`).bind(user.id, failAt).all()).results;
    const best = Object.fromEntries(qs.map(r => [r.scope_id, r.best]));
    const ex = await env.DB.prepare(`SELECT MAX(pct) AS best FROM attempts WHERE user_id=? AND kind='exam' AND scope='full' AND finished_at>?`).bind(user.id, failAt).first();
    const plan = tasks.map(t => ({ task: t, title: (TASKS.find(x => x.id === t) || {}).title || t, done: (best[t] ?? -1) >= COMPLETION.taskQuizMinPct, best: best[t] ?? null }));
    const exam = { best: ex && ex.best != null ? ex.best : null, min: COMPLETION.examMinPct, done: !!(ex && ex.best >= COMPLETION.examMinPct) };
    retest = had ? { state: 'issued', endNo: had.end_no, issuedAt: had.issued_at, plan, exam }
      : !tasks.length ? { state: 'locked', why: 'Enter the ACS codes from your FAA test report to get your review plan.', plan, exam }
      : !plan.every(x => x.done) || !exam.done ? { state: 'locked', why: 'Finish your review plan: pass each lesson\'s section quiz again and score ' + COMPLETION.examMinPct + '% on a full practice exam.', plan, exam }
      : !signerOk ? { state: 'off', why: off, plan, exam } : { state: 'ready', plan, exam };
  }
  return { knowledge, retest, list, name: user.name, practice };
}

/* ---------------- start page facts for search engines and AI answers ---------------- */
// Everything here is generated from the live course (counts, price, settings), so it never goes out of date.
function courseFacts(env) {
  const forSale = publicPayments(env).mode === 'live', price = forSale ? (env.COURSE_PRICE || `$${COURSE_PRICE_USD}`) : null;
  return { price, lessons: TASK_IDS.length, videos: COURSE_VIDEOS, questions: Q.length, flashcards: FLASH_IDS.size, refundDays: REFUND_DAYS, group: groupPricing(env) };
}
function landingFacts(env, site) {
  const f = courseFacts(env), g = f.group, e = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  return `<article class="static-page landing-facts">
<h1>${e(env.SCHOOL_NAME || BRAND)}: FAA private pilot ground school and knowledge test prep</h1>
<p>An online ground school for the FAA Private Pilot Airplane (PAR) knowledge test, built lesson by lesson on the FAA's own test standard (the Private Pilot for Airplane Category Airman Certification Standards, FAA-S-ACS-6C), with the same testing supplement figures you are handed at the testing center.</p>
${f.price ? `<p><b>Price: ${e(f.price)} one-time.</b> No subscription. Course access doesn't expire, for as long as the course is offered. Full refund within ${f.refundDays} days, as long as no completion certificate has been issued.</p>` : ''}
<h2>What's in the course</h2><ul>
<li>${f.lessons} ground lessons in the order you meet them in flight training, covering every knowledge and risk management element in the FAA Private Pilot ACS, taught one screen at a time with memory hooks and common test traps</li>
<li>${f.questions} practice questions, each tagged with the ACS code the FAA prints on your test report</li>
<li>Full 60-question practice exams with a 2.5-hour limit, plus 20-question exams</li>
<li>${f.flashcards} flashcards, one deck per lesson</li>
<li>Questions answered by an instructor, from the end of any lesson</li>
<li>A step-by-step guide to the knowledge test: your endorsement, FTN, booking the test with PSI, and what comes next</li>
<li>A course completion certificate with its own verification page to show your flight instructor when you ask for your knowledge test endorsement</li></ul>
<h2>Group pricing</h2><p>Training ${g.min} or more people? ${g.tiers.map(t => `${t.min}–${t.max} people: $${t.perSeat} each`).join('; ')}; ${g.quoteMin} or more by quote. <a href="${site}/group-pricing">See group pricing</a>.</p>
<p><a href="${site}/faq">FAQ</a> · <a href="${site}/guides">Guides</a></p>
</article><p class="loading">Loading…</p>`;
}
function landingLd(env, site) {
  const f = courseFacts(env), org = site + '/#org', name = env.SCHOOL_NAME || BRAND;
  const faq = [[`Is ${name} built on the FAA's own test standard?`, 'Yes. Every lesson follows a task in the Private Pilot Airplane Airman Certification Standards (FAA-S-ACS-6C), and every practice question is tagged with the same code the FAA prints on your test report.'],
    ['How much does it cost?', f.price ? `${f.price}, one-time. No subscription, and course access doesn't expire, for as long as the course is offered.` : 'Course access doesn\'t expire, for as long as the course is offered.'],
    ['What does a practice exam look like?', 'Full practice exams are 60 questions with a 2.5-hour limit, like the FAA PAR test, and results list the ACS codes you missed.'],
    ['Is there group pricing for flight schools and organizations?', `Yes. Groups of ${f.group.min} or more people get a discount per person and one shared sign-up link.`]];
  const course = { '@type': 'Course', name: 'FAA Private Pilot Airplane Knowledge Test Prep',
    description: `Online ground school for the FAA Private Pilot Airplane (PAR) knowledge test: ${f.lessons} lessons following the Private Pilot ACS (FAA-S-ACS-6C), ${f.questions} practice questions coded to the ACS, full 60-question practice exams, FAA testing supplement figures, ${f.flashcards} flashcards, and instructor answers.`,
    provider: { '@id': org }, educationalLevel: 'Beginner', inLanguage: 'en-US',
    teaches: ['Pilot qualifications and regulations', 'Airworthiness', 'Aviation weather', 'Cross-country flight planning', 'Airspace', 'Performance and limitations', 'Aircraft systems', 'Human factors', 'Navigation', 'Emergency operations'],
    hasCourseInstance: { '@type': 'CourseInstance', courseMode: 'Online', courseWorkload: 'PT40H' } };
  if (f.price) course.offers = { '@type': 'Offer', category: 'Paid', price: String(COURSE_PRICE_USD), priceCurrency: 'USD', availability: 'https://schema.org/InStock', url: site + '/' };
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': [
    { '@type': 'Organization', '@id': org, name, url: site + '/', logo: site + '/brand/certificate-logo.png' },
    { '@type': 'WebSite', '@id': site + '/#site', name, url: site + '/', publisher: { '@id': org } }, course,
    { '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }] }).replace(/</g, '\\u003c');
}
const assetVer = env => String((env.CF_VERSION_METADATA && env.CF_VERSION_METADATA.id) || 'dev').slice(0, 8);

/* ---------------- router ---------------- */
export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    // www.<site> → <site>, so search engines and links settle on one address.
    if (env.SITE_URL && url.hostname === 'www.' + new URL(env.SITE_URL).hostname) { const to = new URL(url); to.hostname = url.hostname.slice(4); return Response.redirect(to.href, 301); }
    try {
      if (url.pathname.startsWith('/verify/')) return await verifyRoute(env, url);
      // Plain addresses for Stripe's public details (it rejects links with #).
      if (url.pathname === '/privacy') return Response.redirect(url.origin + '/terms#privacy', 302);
      if (url.pathname === '/support') return Response.redirect(url.origin + '/#/ask', 302);
      if (url.pathname === '/terms') return new Response(termsPage(env), { headers: { 'content-type': 'text/html; charset=utf-8' } });
      if (url.pathname.startsWith('/i/')) return await shareRedirect(env, url);
      // Lesson videos are course content: signed-in users only (files live in public/course-video).
      if (url.pathname.startsWith('/course-video/')) {
        if (!(await currentUser(env, req))) return new Response('Sign in to watch this video.', { status: 401 });
        const r = await env.ASSETS.fetch(req), h = new Headers(r.headers); h.set('cache-control', 'private, no-cache'); h.set('x-robots-tag', 'noindex'); h.set('accept-ranges', 'bytes');
        // Phones (iPhone especially) ask for a video in pieces. If the file came back whole, cut out the piece asked for.
        const rg = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get('range') || '');
        if (rg && r.status === 200 && (rg[1] || rg[2])) {
          const buf = await r.arrayBuffer(), size = buf.byteLength;
          let start = rg[1] ? +rg[1] : Math.max(0, size - +rg[2]), end = rg[1] && rg[2] ? Math.min(+rg[2], size - 1) : size - 1;
          if (start >= size || start > end) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${size}` } });
          h.set('content-range', `bytes ${start}-${end}/${size}`); h.set('content-length', String(end - start + 1)); h.delete('etag');
          return new Response(buf.slice(start, end + 1), { status: 206, headers: h });
        }
        return new Response(r.body, { status: r.status, headers: h });
      }
      if (CODE_PATH.test(url.pathname)) return await seoRoute(req, env, url);
      if (url.pathname === '/robots.txt' || url.pathname === '/sitemap.xml' || url.pathname === '/' || url.pathname === '/index.html' || PAGES[url.pathname.replace(/\/$/, '')]) return await seoRoute(req, env, url);
      if (url.pathname === '/api/webhooks/stripe' && req.method === 'POST') return await stripeWebhook(req, env);
      if (url.pathname.startsWith('/api/')) {
        if (req.method !== 'GET' && req.method !== 'HEAD') {
          const ct = req.headers.get('content-type') || '';
          if (!ct.includes('application/json')) return err(415, 'Requests must be JSON.');
        }
        return await api(req, env, url);
      }
      return env.ASSETS.fetch(req);
    } catch (e) {
      if (e instanceof HttpError) return err(e.status, e.message);
      console.error(e);
      return err(500, 'Something went wrong on the server. Try again in a moment.');
    }
  }
};

async function body(req) { try { return await req.json(); } catch { fail(400, 'The request body was not valid JSON.'); } }

async function api(req, env, url) {
  const p = url.pathname.replace(/^\/api/, '');
  const m = req.method;

  /* ----- public ----- */
  if (p === '/config' && m === 'GET') {
    const sup = await env.DB.prepare(`SELECT COUNT(*) AS n FROM users WHERE role='super'`).first();
    return json({ payments: publicPayments(env), coursePrice: env.COURSE_PRICE || '', refundDays: REFUND_DAYS, group: groupPricing(env), schoolName: env.SCHOOL_NAME || BRAND, counts: { videos: COURSE_VIDEOS, lessons: TASK_IDS.length, questions: Q.length, flashcards: FLASH_IDS.size, figures: Q.filter(q => q.fig).length, practiceTests: Object.keys(PRACTICE_TESTS).length, sample: SAMPLE_TEST.length }, completion: COMPLETION, needsSetup: sup.n === 0, termsVersion: termsVersion(env), notice: SHORT_NOTICE, accessDays: ACCESS_DAYS, reviewDays: REVIEW_DAYS, reactivateDays: REACTIVATE_DAYS, maxAccessDays: MAX_ACCESS_DAYS,
      exam: { areas: Object.entries(EXAM.full.counts).map(([id, n]) => ({ id, name: ACS_AREA_NAMES[id] || id, n })), full: { minutes: EXAM.full.minutes, n: Object.values(EXAM.full.counts).reduce((a, b) => a + b, 0) }, short: { minutes: EXAM.short.minutes, n: Object.values(EXAM.short.counts).reduce((a, b) => a + b, 0) },
        tests: Object.entries(PRACTICE_TESTS).map(([id, t]) => ({ id, name: t.name, minutes: t.minutes, n: t.qs.length })) } });
  }
  if (p === '/terms' && m === 'GET') return json({ version: termsVersion(env), html: termsHtmlBody(env) });
  if (p === '/setup' && m === 'POST') return setup(req, env);
  if (p === '/register' && m === 'POST') return register(req, env);
  if (p === '/checkout' && m === 'POST') return startCheckout(req, env, url);
  if (p === '/claim/check' && m === 'POST') {
    const b = await body(req), { purchase } = await findClaimable(env, b);
    // No instructor tag on the payment: let the buyer say which instructor (if any) referred them.
    let instructors = null, suggested = null;
    if (!purchase.referrer_id) {
      instructors = (await env.DB.prepare(`SELECT id, name FROM users WHERE role='instructor' AND active=1 AND practice_owner IS NULL ORDER BY name`).all()).results;
      if (typeof b.ref === 'string' && /^[a-z0-9-]{2,40}$/.test(b.ref)) { const r = instructors.length ? await env.DB.prepare(`SELECT id FROM users WHERE share_slug=? AND role='instructor' AND active=1 AND practice_owner IS NULL`).bind(b.ref).first() : null; if (r) suggested = r.id; }
      if (!instructors.length) instructors = null;
    }
    return json({ ok: true, email: purchase.email, name: purchase.name || '', order: purchase.order_number, instructors, suggested });
  }
  if (p === '/claim' && m === 'POST') return claimPurchase(req, env);
  if (p === '/group-request' && m === 'POST') return groupRequest(req, env);
  { let gp; if ((gp = p.match(/^\/gpay\/([a-f0-9]{32})$/)) && m === 'GET') return groupPayInfo(env, gp[1], url);
    if ((gp = p.match(/^\/gpay\/([a-f0-9]{32})\/checkout$/)) && m === 'POST') return groupPayCheckout(env, gp[1], url); }
  let gm0;
  if (p === '/visitor-question' && m === 'POST') return visitorQuestion(req, env);
  if ((gm0 = p.match(/^\/ref\/([a-z0-9-]{2,40})$/)) && m === 'GET') {
    const u = await env.DB.prepare(`SELECT name FROM users WHERE share_slug=? AND role IN ('instructor','super') AND active=1 AND practice_owner IS NULL`).bind(gm0[1]).first();
    return json(u ? { name: u.name } : { name: null });
  }
  if (p === '/reviews' && m === 'GET') {
    const rows = (await env.DB.prepare(`SELECT t.rating, t.body, t.name_style, t.location, t.reviewed_at, u.name FROM testimonials t JOIN users u ON u.id=t.user_id WHERE t.status='approved' AND t.consent=1 AND t.practice=0 ORDER BY t.reviewed_at DESC LIMIT 12`).all()).results;
    return json({ reviews: rows.map(r => ({ rating: r.rating, body: r.body, location: r.location, name: reviewName(r.name, r.name_style) })) });
  }
  if ((gm0 = p.match(/^\/visitor-answer\/([a-f0-9]{32})$/)) && m === 'GET') {
    const v = await env.DB.prepare(`SELECT v.question, v.answer, v.status, v.created_at, v.answered_at, u.name AS answered_by FROM visitor_questions v LEFT JOIN users u ON u.id=v.answered_by WHERE v.token=?`).bind(gm0[1]).first();
    if (!v) fail(404, 'We could not find that question. Check the link.');
    return json({ question: v.question, answer: v.status === 'answered' ? v.answer : null, answeredBy: v.status === 'answered' ? (v.answered_by || '').split(' ')[0] : null, askedAt: v.created_at, answeredAt: v.answered_at, closed: v.status === 'closed' });
  }
  let gm;
  if ((gm = p.match(/^\/group-join\/([A-Za-z0-9-]{6,20})$/)) && m === 'GET') {
    const g = await env.DB.prepare('SELECT org, seats, used, closed_at FROM groups WHERE code=?').bind(normCode(gm[1])).first();
    return json(g ? { group: true, org: g.org, full: g.used >= g.seats, closed: !!g.closed_at } : { group: false });
  }
  if ((gm = p.match(/^\/invite-role\/([A-Za-z0-9-]{6,20})$/)) && m === 'GET') {
    // The sign-up page explains the instructor role before an instructor registers. Only a valid, unused instructor code says so.
    const c = await env.DB.prepare('SELECT role, used_by, revoked, expires_at FROM invite_codes WHERE code=?').bind(normCode(gm[1])).first();
    const ok = c && c.role === 'instructor' && !c.used_by && !c.revoked && c.expires_at > now();
    return json(ok ? { role: 'instructor', rate: COMMISSION_PCT, refundDays: REFUND_DAYS } : { role: null });
  }
  if ((gm = p.match(/^\/lead\/([a-f0-9]{32})$/)) && m === 'GET') return groupLeaderView(env, gm[1]);
  if (p === '/group-status' && m === 'POST') {
    const b = await body(req), g = await env.DB.prepare('SELECT * FROM groups WHERE code=?').bind(normCode(b.code)).first();
    const email = String(b.email || '').trim().toLowerCase();
    if (!g || !email || String(g.contact_email || '').toLowerCase() !== email) fail(404, 'No group matches that code and email. Use the coordinator email we have on file for your group.');
    return json({ org: g.org, seats: g.seats, used: g.used, left: Math.max(0, g.seats - g.used), closed: !!g.closed_at, created: g.created_at });
  }
  let bm;
  if ((bm = p.match(/^\/beta\/([a-z0-9]{24})$/)) && m === 'GET') {
    const l = await env.DB.prepare('SELECT * FROM beta_links WHERE id=?').bind(bm[1]).first();
    if (!l || l.closed_at || l.ended_at) return json({ valid: false });
    const t = await betaTester(env, l.id);
    if (t) return json(t.pending ? { valid: false, pending: true } : t.active ? { valid: true, returning: true } : { valid: false });
    return json(l.expires_at < now() || l.uses >= l.max_uses ? { valid: false } : { valid: true, name: l.note || '' });
  }
  if ((bm = p.match(/^\/beta\/([a-z0-9]{24})\/enter$/)) && m === 'POST') return betaEnter(req, env, bm[1]);
  if ((bm = p.match(/^\/beta\/([a-z0-9]{24})\/register$/)) && m === 'POST') return betaRegister(req, env, bm[1]);
  if (p === '/login' && m === 'POST') return login(req, env);
  // Free sample test: public, no account, the same 20 questions every time. Answers are graded here, never sent ahead.
  if (p === '/sample-test' && m === 'GET') return json({ questions: sampleQuestions().map(({ q, order }) => ({ n: q.n, c: q.c, k: KTEXT[q.c] || '', q: q.q, fig: q.fig || null, opts: order.map(i => q.a[i]) })), passPct: 70 });
  if (p === '/sample-test/grade' && m === 'POST') {
    const b = await body(req), qs = sampleQuestions();
    const picks = qs.map((_, i) => { const v = Array.isArray(b.picks) ? b.picks[i] : null; return Number.isInteger(v) && v >= 0 && v < 3 ? v : null; });
    const results = qs.map(({ q, order }, i) => { const correctIndex = order.indexOf(0); return { n: q.n, c: q.c, correct: picks[i] === correctIndex, correctIndex, pick: picks[i], explanation: q.e, reference: q.r }; });
    const correct = results.filter(r => r.correct).length;
    return json({ correct, total: qs.length, pct: Math.round(correct / qs.length * 100), passPct: 70, results });
  }
  if (p === '/reset' && m === 'POST') return resetWithCode(req, env);
  if (p === '/logout' && m === 'POST') {
    const token = getCookie(req, 'gs_session');
    if (token) await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256(token)).run();
    return json({ ok: true }, 200, { 'set-cookie': cookieHeader(req, '', 0) });
  }

  /* ----- signed in ----- */
  const user = await currentUser(env, req);
  if (!user) return err(401, 'Please sign in.');
  let mm;

  if (p === '/me' && m === 'GET') return json({ user: { ...publicUser(user), testOwnerRole: user.practice_owner ? ((await env.DB.prepare('SELECT role FROM users WHERE id=?').bind(user.practice_owner).first()) || {}).role || null : null }, termsCurrent: !!user.practice_owner || user.terms_version === termsVersion(env), progress: await progressFor(env, user.id), access: await accessFor(env, user), questions: await questionCounts(env, user), voice: await voiceStatus(env, user), w9Alerts: user.role === 'super' && !user.practice_owner ? await w9AlertCount(env) : 0 });

  /* ----- questions to the instructor ----- */
  if (p === '/my-questions' && m === 'GET') {
    if (user.role !== 'student') return json({ questions: [] });
    const task = url.searchParams.get('task');
    const rows = (await env.DB.prepare(`SELECT * FROM questions WHERE student_id=? ${task ? 'AND task_id=?' : ''} ORDER BY updated_at DESC LIMIT 100`).bind(...(task ? [user.id, task] : [user.id])).all()).results;
    return json({ questions: await withMessages(env, rows, user) });
  }
  if (p === '/my-questions' && m === 'POST') {
    if (user.role !== 'student') fail(403, 'Only students send questions to an instructor.');
    const b = await body(req);
    if (!TASK_IDS.includes(b.task)) fail(400, 'Unknown section.');
    const msg = cleanMessage(b.message);
    const day = await env.DB.prepare('SELECT COUNT(*) AS n FROM questions WHERE student_id=? AND created_at>?').bind(user.id, now() - 864e5).first();
    if (day.n >= 30) fail(429, 'You have asked a lot of questions today. Try again tomorrow.');
    const t = now();
    const r = await env.DB.prepare('INSERT INTO questions (student_id,task_id,status,created_at,updated_at,student_seen_at) VALUES (?,?,?,?,?,?)').bind(user.id, b.task, 'open', t, t, t).run();
    await env.DB.prepare('INSERT INTO question_messages (question_id,user_id,body,created_at) VALUES (?,?,?,?)').bind(r.meta.last_row_id, user.id, msg, t).run();
    await quietly(async () => { const inst = user.instructor_id ? await env.DB.prepare('SELECT * FROM users WHERE id=? AND active=1').bind(user.instructor_id).first() : null;
      const to = inst || await env.DB.prepare(`SELECT * FROM users WHERE role='super' AND active=1 AND practice_owner IS NULL ORDER BY id LIMIT 1`).first();
      await alertUser(env, to, `New question from ${user.name}`, [`${user.name} sent a question from lesson ${b.task}:`, msg.length > 400 ? msg.slice(0, 400) + '…' : msg], '/#/questions'); });
    return json({ ok: true, id: r.meta.last_row_id });
  }
  if ((mm = p.match(/^\/my-questions\/(\d+)\/(reply|seen)$/)) && m === 'POST') {
    const q = await env.DB.prepare('SELECT * FROM questions WHERE id=? AND student_id=?').bind(+mm[1], user.id).first();
    if (!q) fail(404, 'Question not found.');
    const t = now();
    if (mm[2] === 'seen') { await env.DB.prepare('UPDATE questions SET student_seen_at=? WHERE id=?').bind(t, q.id).run(); return json({ ok: true }); }
    const msg = cleanMessage((await body(req)).message);
    await env.DB.batch([
      env.DB.prepare('INSERT INTO question_messages (question_id,user_id,body,created_at) VALUES (?,?,?,?)').bind(q.id, user.id, msg, t),
      env.DB.prepare(`UPDATE questions SET status='open', updated_at=?, student_seen_at=? WHERE id=?`).bind(t, t, q.id),
    ]);
    return json({ ok: true });
  }
  if (p === '/email-alerts' && (m === 'GET' || m === 'POST')) {
    if (!isStaff(user) || user.practice_owner || isSandboxUser(user)) fail(403, 'Email alerts are for instructors.');
    let msg = null;
    if (m === 'POST') { const b = await body(req);
      if (typeof b.on === 'boolean') await env.DB.prepare('UPDATE users SET email_alerts=? WHERE id=?').bind(b.on ? 1 : 0, user.id).run();
      if ((b.on === true || b.verify === true) && !anyoneMode(env) && !user.email_verified_at && cfApiReady(env)) {
        try { const v = await requestVerification(env, user.email);
          if (v.verified) await env.DB.prepare('UPDATE users SET email_verified_at=? WHERE id=?').bind(v.verified, user.id).run();
          else await env.DB.prepare('UPDATE users SET email_verify_sent_at=? WHERE id=?').bind(now(), user.id).run(); }
        catch (e) { msg = 'Cloudflare could not add your address: ' + e.message; } }
      if (b.test === true) { const u2 = await env.DB.prepare('SELECT * FROM users WHERE id=?').bind(user.id).first();
        msg = (await alertUser(env, { ...u2, email_alerts: 1 }, `${env.SCHOOL_NAME || BRAND} test email`, [`This is a test email alert from ${env.SCHOOL_NAME || BRAND}. Alerts are working.`], '/')) ? 'Test email sent. Check your inbox.' : 'The test email could not be sent. Your address may not be verified yet.'; }
    }
    if (!anyoneMode(env) && cfApiReady(env)) { const u0 = await env.DB.prepare('SELECT email_verified_at, email_verify_sent_at FROM users WHERE id=?').bind(user.id).first();
      if (!u0.email_verified_at && u0.email_verify_sent_at) { try { const v = await verifiedAt(env, user.email); if (v.verified) await env.DB.prepare('UPDATE users SET email_verified_at=? WHERE id=?').bind(v.verified, user.id).run(); } catch {} } }
    const u = await env.DB.prepare('SELECT email, email_alerts, email_verified_at, email_verify_sent_at FROM users WHERE id=?').bind(user.id).first();
    return json({ email: u.email, on: !!u.email_alerts, verified: anyoneMode(env) ? true : u.email_verified_at || null, verifySentAt: u.email_verify_sent_at || null,
      mailReady: mailReady(env), selfVerify: cfApiReady(env), anyone: anyoneMode(env), from: env.EMAIL_FROM || '', owner: user.role === 'super', msg });
  }
  if (p === '/commission-terms' && m === 'GET') {
    if (user.role !== 'instructor') fail(403, 'This is for instructors.');
    return json({ rate: user.commission_pct ?? COMMISSION_PCT });
  }
  if (p === '/commission-terms' && m === 'POST') {
    // The instructor's answer to the commission and tax notice: accept commissions, or decline them.
    if (user.role !== 'instructor' || user.practice_owner || isSandboxUser(user)) fail(403, 'This is for instructors.');
    const b = await body(req);
    if (b.accept === true && b.understood !== true) fail(400, 'Check the box to confirm you read and understand the notice.');
    await env.DB.prepare('UPDATE users SET tax_ack_at=?, commission_opt_out=? WHERE id=?').bind(now(), b.accept === true ? 0 : 1, user.id).run();
    await quietly(() => alertOwner(env, `${user.name} ${b.accept === true ? 'accepted' : 'declined'} commissions`, [`${user.name} answered the payments, taxes, and personal information notice and ${b.accept === true ? 'accepted commissions' : 'chose not to receive commissions'}.`], '/#/purchases'));
    return json({ ok: true, optOut: b.accept !== true });
  }
  if (p === '/w9/resend' && m === 'POST') {
    if (user.role !== 'instructor' || !user.avalara_w9_id || user.w9_received_at || !avalaraReady(env)) fail(409, 'There is no W-9 request to resend.');
    if (user.w9_requested_at && now() - user.w9_requested_at < 10 * 60e3) fail(429, 'The email was just sent. Check your inbox and spam folder, or try again in a few minutes.');
    try { await resendW9(env, user.avalara_w9_id); } catch (e) { fail(502, e.message); }
    await env.DB.prepare('UPDATE users SET w9_requested_at=? WHERE id=?').bind(now(), user.id).run();
    return json({ ok: true });
  }
  if ((mm = p.match(/^\/commission-payouts\/(\d+)\/confirm$/)) && m === 'POST') {
    const r = await env.DB.prepare('UPDATE commission_payouts SET confirmed_at=? WHERE id=? AND instructor_id=? AND confirmed_at IS NULL').bind(now(), +mm[1], user.id).run();
    if (!r.meta.changes) fail(404, 'Payment not found.');
    await quietly(async () => { const po = await env.DB.prepare('SELECT amount_cents FROM commission_payouts WHERE id=?').bind(+mm[1]).first(); await alertOwner(env, `${user.name} confirmed a payment`, [`${user.name} confirmed they received your commission payment of $${(po.amount_cents / 100).toFixed(2)}.`], '/#/purchases'); });
    return json({ ok: true });
  }
  /* group checkout links: instructors and the super instructor sell group access */
  if (p === '/my-groups' && m === 'GET') return myGroups(env, user, url);
  if (p === '/my-groups/orders' && m === 'POST') return makeGroupOrder(req, env, user, url);
  if ((mm = p.match(/^\/my-groups\/orders\/(\d+)\/cancel$/)) && m === 'POST') {
    if (!groupSeller(user)) fail(403, 'Group sales are for instructors.');
    const r = await env.DB.prepare(`UPDATE group_orders SET status='canceled' WHERE id=? AND status='open'${user.role === 'super' ? '' : ' AND instructor_id=?'}`).bind(...(user.role === 'super' ? [+mm[1]] : [+mm[1], user.id])).run();
    if (!r.meta.changes) fail(404, 'That checkout link was not found, or it was already paid.');
    return json({ ok: true });
  }
  if (p === '/share-kit' && (m === 'GET' || m === 'POST')) {
    if (!isStaff(user) || isSandboxUser(user) || user.practice_owner) fail(403, 'The share kit is for instructors.');
    if (m === 'POST') { const b = await body(req);
      const method = String(b.payoutMethod || ''), to = String(b.payoutTo || '').trim().slice(0, 300);
      if (!PAYOUT_METHODS[method]) fail(400, 'Choose how you want to be paid.');
      if (to.length < 3) fail(400, 'Enter where to send payments: the email, phone number, or username for that app.');
      if (/\d{12,}/.test(to.replace(/[\s-]/g, ''))) fail(400, 'Do not enter bank account or card numbers. Use the email, phone number, or username for your payment app.');
      await env.DB.prepare('UPDATE users SET payout_method=?, payout_to=?, payout_updated_at=? WHERE id=?').bind(method, to, now(), user.id).run();
      await quietly(() => alertOwner(env, `${user.name} changed their payment details`, [`${user.name} changed how they want to be paid (now ${PAYOUT_METHODS[method]}). Confirm the change with them before your next payment.`], '/#/purchases'));
      user.payout_method = method; user.payout_to = to; }
    const site = (env.SITE_URL || url.origin).replace(/\/$/, '');
    // The super instructor's kit is generic: the plain site address, no name, no personal link (sales without a link are theirs anyway).
    if (user.role === 'super') return json({ main: true, name: '', slug: 'site', link: site, salesLive: publicPayments(env).mode === 'live', earnings: null });
    const slug = await ensureShareSlug(env, user);
    const v = await env.DB.prepare(`SELECT COALESCE(SUM(n),0) AS total, COALESCE(SUM(CASE WHEN day>=? THEN n END),0) AS d30 FROM share_visits WHERE user_id=?`).bind(new Date(now() - 30 * 864e5).toISOString().slice(0, 10), user.id).first();
    const refs = await env.DB.prepare('SELECT COUNT(*) AS n FROM users WHERE referred_by=?').bind(user.id).first();
    let earnings = null;
    if (user.role === 'instructor' && avalaraReady(env)) { const s0 = await commissionSummary(env, user.id), d0 = s0.by[user.id];
      if (user.avalara_w9_id || (d0 && d0.w9Due)) { await syncW9(env, user, d0 && d0.w9Due); Object.assign(user, await env.DB.prepare('SELECT w9_received_at, avalara_w9_id, w9_requested_at FROM users WHERE id=?').bind(user.id).first()); } }
    if (user.role === 'instructor') { const sum = await commissionSummary(env, user.id), d = sum.by[user.id] || { sales: 0, pending: 0, owed: 0, clawback: 0, due: 0, paidTotal: 0, items: [] };
      const payouts = (await env.DB.prepare('SELECT id, amount_cents, note, paid_at, confirmed_at FROM commission_payouts WHERE instructor_id=? AND test_mode=? ORDER BY paid_at DESC').bind(user.id, sum.test ? 1 : 0).all()).results;
      earnings = { rate: user.commission_pct ?? COMMISSION_PCT, refundDays: REFUND_DAYS, test: sum.test, payoutMethod: PAYOUT_METHODS[user.payout_method] ? user.payout_method : '', payoutTo: PAYOUT_METHODS[user.payout_method] ? user.payout_to || '' : '',
        taxAckAt: user.tax_ack_at || null, optOut: !!user.commission_opt_out, w9OnFile: !!user.w9_received_at, w9Avalara: !!user.avalara_w9_id, w9RequestedAt: user.w9_requested_at || null, avalara: avalaraReady(env), payouts, w9Threshold: W9_THRESHOLD_CENTS, ...d }; }
    return json({ name: user.name, slug, link: `${site}/i/${slug}`, visits: v.total, visits30: v.d30, referred: refs.n, salesLive: publicPayments(env).mode === 'live', earnings });
  }
  if (p === '/visitor-questions' && m === 'GET') {
    if (!isStaff(user) || isSandboxUser(user) || user.practice_owner) return json({ questions: [], counts: {} });
    const status = url.searchParams.get('status') || 'open';
    const rows = (await env.DB.prepare(`SELECT v.id, v.name, v.email, v.question, v.status, v.answer, v.answered_at, v.created_at, u.name AS answered_by_name FROM visitor_questions v LEFT JOIN users u ON u.id=v.answered_by ${status === 'all' ? '' : 'WHERE v.status=?'} ORDER BY v.created_at DESC LIMIT 200`).bind(...(status === 'all' ? [] : [status])).all()).results;
    const counts = Object.fromEntries((await env.DB.prepare('SELECT status, COUNT(*) AS n FROM visitor_questions GROUP BY status').all()).results.map(r => [r.status, r.n]));
    return json({ questions: rows, counts });
  }
  if ((mm = p.match(/^\/visitor-questions\/(\d+)\/(answer|close|reopen)$/)) && m === 'POST') {
    if (!isStaff(user) || isSandboxUser(user) || user.practice_owner) fail(403, 'Instructor access is required.');
    if (mm[2] === 'answer') { const a = String((await body(req)).answer || '').trim().slice(0, 4000); if (a.length < 2) fail(400, 'Write an answer first.');
      await env.DB.prepare(`UPDATE visitor_questions SET answer=?, answered_by=?, answered_at=?, status='answered' WHERE id=?`).bind(a, user.id, now(), +mm[1]).run();
      if (anyoneMode(env)) await quietly(async () => { const v = await env.DB.prepare('SELECT email, token FROM visitor_questions WHERE id=?').bind(+mm[1]).first();
        if (v && v.email) await sendMail(env, v.email, 'Your question was answered', ['An instructor answered the question you asked on the course site.'], '/#/answer/' + v.token); }); }
    if (mm[2] === 'close') await env.DB.prepare(`UPDATE visitor_questions SET status='closed' WHERE id=?`).bind(+mm[1]).run();
    if (mm[2] === 'reopen') await env.DB.prepare(`UPDATE visitor_questions SET status=CASE WHEN answer IS NULL THEN 'open' ELSE 'answered' END WHERE id=?`).bind(+mm[1]).run();
    return json({ ok: true });
  }
  if (p === '/questions' && m === 'GET') {
    const sc = questionScope(user); if (!sc) fail(403, 'Instructor access is required.');
    const status = url.searchParams.get('status') || 'open';
    const rows = (await env.DB.prepare(`SELECT q.*, s.name AS student_name, s.email AS student_email, s.instructor_id, i.name AS instructor_name, s.practice_owner AS student_practice
      FROM questions q JOIN users s ON s.id=q.student_id LEFT JOIN users i ON i.id=s.instructor_id WHERE ${sc.where} ${status === 'all' ? '' : 'AND q.status=?'} ORDER BY q.updated_at DESC LIMIT 300`)
      .bind(...sc.binds, ...(status === 'all' ? [] : [status])).all()).results;
    const counts = (await env.DB.prepare(`SELECT q.status, COUNT(*) AS n FROM questions q JOIN users s ON s.id=q.student_id WHERE ${sc.where} GROUP BY q.status`).bind(...sc.binds).all()).results;
    return json({ questions: await withMessages(env, rows, user), counts: Object.fromEntries(counts.map(c => [c.status, c.n])) });
  }
  if ((mm = p.match(/^\/questions\/(\d+)\/(reply|close|reopen)$/)) && m === 'POST') {
    const sc = questionScope(user); if (!sc) fail(403, 'Instructor access is required.');
    const q = await env.DB.prepare(`SELECT q.* FROM questions q JOIN users s ON s.id=q.student_id WHERE q.id=? AND ${sc.where}`).bind(+mm[1], ...sc.binds).first();
    if (!q) fail(404, 'Question not found.');
    const t = now();
    if (mm[2] === 'reply') {
      const msg = cleanMessage((await body(req)).message);
      await env.DB.batch([
        env.DB.prepare('INSERT INTO question_messages (question_id,user_id,body,created_at) VALUES (?,?,?,?)').bind(q.id, user.id, msg, t),
        env.DB.prepare(`UPDATE questions SET status='answered', updated_at=? WHERE id=?`).bind(t, q.id),
      ]);
      if (anyoneMode(env)) await quietly(async () => { const st = await env.DB.prepare('SELECT * FROM users WHERE id=?').bind(q.student_id).first();
        if (st && !st.practice_owner && !st.beta_link_id) await sendMail(env, st.email, 'Your instructor answered your question', [`${user.name} answered your question about lesson ${q.task_id}. Open the lesson to read it.`], '/#/home'); });
    } else await env.DB.prepare('UPDATE questions SET status=?, updated_at=? WHERE id=?').bind(mm[2] === 'close' ? 'closed' : 'open', t, q.id).run();
    return json({ ok: true });
  }
  // Test mode switch for the super instructor.
  if (p === '/test-mode' && m === 'POST') {
    if (user.role !== 'super') fail(403, 'Only the super instructor can switch test mode.');
    const b = await body(req);
    await env.DB.prepare('UPDATE users SET test_mode=? WHERE id=?').bind(b.on ? 1 : 0, user.id).run();
    return json({ ok: true, testMode: !!b.on });
  }
  // Test mode: switch between the tester's own account (all tools), their student profile, and their instructor profile.
  if (p === '/profile/switch' && m === 'POST') {
    const b = await body(req);
    let owner = null;
    if (isSandboxUser(user)) owner = user;
    else if (user.practice_owner && user.session_return_to === user.practice_owner) owner = await env.DB.prepare('SELECT * FROM users WHERE id=? AND active=1').bind(user.practice_owner).first();
    if (!owner || !isSandboxUser(owner)) fail(403, 'Profile switching is part of test mode.');
    let to = ['home', 'student', 'instructor'].includes(b.to) ? b.to : 'home';
    if (to === 'home' && owner.role !== 'super') to = 'student';   // beta testers only have the student and instructor profiles
    if (to === 'home') {
      if (owner.id === user.id) return json({ ok: true });
      await env.DB.prepare('DELETE FROM sessions WHERE token_hash=?').bind(user.session_hash).run();
      return json({ ok: true }, 200, { 'set-cookie': await createSession(env, req, owner.id) });
    }
    const target = await ensureProfiles(env, owner, to);
    if (target.id === user.id) return json({ ok: true });
    const token = hex(randomBytes(32));
    await env.DB.prepare('INSERT INTO sessions (token_hash, user_id, expires_at, return_to) VALUES (?,?,?,?)').bind(await sha256(token), target.id, now() + 864e5, owner.id).run();
    await env.DB.prepare('DELETE FROM sessions WHERE token_hash=?').bind(user.session_hash).run();
    return json({ ok: true }, 200, { 'set-cookie': cookieHeader(req, token, 86400) });
  }
  // Leave a practice student and go back to the account that opened it.
  if (p === '/practice/return' && m === 'POST') {
    if (!user.practice_owner || user.session_return_to !== user.practice_owner) fail(403, 'This is not a practice student session.');
    const owner = await env.DB.prepare('SELECT * FROM users WHERE id=? AND active=1').bind(user.practice_owner).first();
    if (!owner) fail(404, 'The account that opened this practice student is no longer active.');
    await env.DB.prepare('DELETE FROM sessions WHERE token_hash=?').bind(user.session_hash).run();
    return json({ ok: true }, 200, { 'set-cookie': await createSession(env, req, owner.id) });
  }
  // FAA test and IACRA guide acknowledgment. Allowed at any time, including after access expires.
  if (p === '/guide/ack' && m === 'POST') {
    const b = await body(req);
    if (b.agree !== true) fail(400, 'Check the box to confirm you have read the guide.');
    const at = now();
    await env.DB.prepare('UPDATE users SET guide_ack_at=?, guide_ack_version=? WHERE id=?').bind(at, GUIDE_VERSION, user.id).run();
    return json({ ok: true, ackAt: at, version: GUIDE_VERSION });
  }
  // Super instructor, instructors, and beta testers can wipe their own progress to go through the course again.
  // Students cannot: their records are permanent.
  if (p === '/progress/reset' && m === 'POST') {
    if (!canResetOwn(user)) fail(403, 'Only instructors and beta testers can reset their own progress.');
    const b = await body(req);
    if (String(b.confirm || '').trim().toUpperCase() !== 'RESET') fail(400, 'Type RESET to confirm.');
    await env.DB.batch([
      env.DB.prepare('DELETE FROM lesson_reads WHERE user_id=?').bind(user.id),
      env.DB.prepare('DELETE FROM flashcards WHERE user_id=?').bind(user.id),
      env.DB.prepare('DELETE FROM attempts WHERE user_id=?').bind(user.id),
      env.DB.prepare('DELETE FROM review_codes WHERE user_id=?').bind(user.id),
      env.DB.prepare('DELETE FROM certificates WHERE user_id=?').bind(user.id),
      env.DB.prepare('UPDATE users SET guide_ack_at=NULL, guide_ack_version=NULL, faa_result=NULL, faa_result_at=NULL WHERE id=?').bind(user.id),
    ]);
    return json({ ok: true });
  }
  if (p === '/reactivate' && m === 'POST') {
    const b = await body(req);
    const code = normCode(b.code);
    if (isTestCode(code) && !user.practice_owner) fail(400, TEST_CODE_MSG);
    const rc = await env.DB.prepare('SELECT * FROM reactivation_codes WHERE code=?').bind(code).first();
    if (!rc || rc.revoked || rc.used_at || rc.expires_at < now() || rc.user_id !== user.id) fail(400, 'That reactivation code is not valid for your account. Check it with your instructor.');
    if (!isExpired(user)) fail(409, 'Course access no longer expires, so there is nothing to reactivate.');
    // Claim the code atomically so it can only ever be used once.
    const claim = await env.DB.prepare('UPDATE reactivation_codes SET used_at=? WHERE code=? AND used_at IS NULL AND revoked=0').bind(now(), code).run();
    if (!claim.meta.changes) fail(400, 'That reactivation code has already been used.');
    const until = now() + (rc.access_days || REACTIVATE_DAYS) * 864e5;
    await env.DB.prepare('UPDATE users SET access_until=? WHERE id=?').bind(until, user.id).run();
    return json({ ok: true, until });
  }
  // FAA knowledge test result, reported by the student. A new result (or "not taken") closes the current review plan.
  if (p === '/faa-result' && m === 'POST') {
    if (user.role !== 'student') fail(403, 'Only students report an FAA test result.');
    const b = await body(req);
    const result = b.result === 'passed' || b.result === 'failed' ? b.result : null;
    await env.DB.batch([
      env.DB.prepare('UPDATE users SET faa_result=?, faa_result_at=? WHERE id=?').bind(result, result ? now() : null, user.id),
      env.DB.prepare('UPDATE review_codes SET expires_at=? WHERE user_id=? AND expires_at>?').bind(now(), user.id, now()),
    ]);
    return json({ ok: true, result });
  }
  if (p === '/review-codes/clear' && m === 'POST') {
    await env.DB.prepare('UPDATE review_codes SET expires_at=? WHERE user_id=? AND expires_at>?').bind(now(), user.id, now()).run();
    return json({ ok: true });
  }
  if (p === '/review-codes' && m === 'POST') {
    const b = await body(req);
    const { codes, bad } = parseAcsCodes(b.text);
    if (!codes.length) fail(400, bad.length ? `None of those codes match the Private Pilot Airplane ACS (${bad.slice(0, 5).join(', ')}). Check them against your test report.` : 'No ACS codes found. They look like PA.I.C.K2a.');
    if (codes.length > REVIEW_MAX_CODES) fail(400, `Enter at most ${REVIEW_MAX_CODES} codes at a time.`);
    const recent = await env.DB.prepare('SELECT COUNT(DISTINCT created_at) AS n FROM review_codes WHERE user_id=? AND created_at>?').bind(user.id, now() - 864e5).first();
    if (recent.n >= 5) fail(429, 'You have entered codes several times today. Try again tomorrow.');
    const t = now(), until = REVIEW_OPEN;
    await env.DB.batch(codes.map(c => env.DB.prepare('INSERT INTO review_codes (user_id,code,task_id,created_at,expires_at) VALUES (?,?,?,?,?)').bind(user.id, c.code, c.task, t, until)));
    return json({ ok: true, added: codes.map(c => ({ c: c.code, k: KTEXT[c.code] || TASKS.find(x => x.id === c.task).title, task: c.task })), ignored: bad, until });
  }
  if (p === '/terms/accept' && m === 'POST') {
    const b = await body(req);
    if (b.accept !== true || b.version !== termsVersion(env)) fail(400, 'Accept the current Terms of Use to continue.');
    await env.DB.prepare('UPDATE users SET terms_version=?, terms_accepted_at=? WHERE id=?').bind(termsVersion(env), now(), user.id).run();
    return json({ ok: true });
  }
  // Everything below requires acceptance of the current Terms.
  // Practice profiles are made-up accounts used by someone who has already accepted the Terms themselves.
  if (user.terms_version !== termsVersion(env) && !user.practice_owner && p !== '/logout') return err(428, 'Please accept the current Terms of Use to continue.');
  if (p === '/password' && m === 'POST') {
    const b = await body(req);
    const chk = await hashPassword(String(b.current || ''), user.pw_salt);
    if (!safeEqual(chk.hash, user.pw_hash)) fail(400, 'Your current password is not correct.');
    if (!validPassword(b.next)) fail(400, 'New password must be at least 10 characters.');
    const h = await hashPassword(b.next);
    await env.DB.batch([
      env.DB.prepare('UPDATE users SET pw_hash=?, pw_salt=? WHERE id=?').bind(h.hash, h.salt, user.id),
      env.DB.prepare('DELETE FROM sessions WHERE user_id=?').bind(user.id),
    ]);
    return json({ ok: true }, 200, { 'set-cookie': await createSession(env, req, user.id) });
  }
  const acc = await accessFor(env, user);
  if ((mm = p.match(/^\/deep\/(G\d{1,2})$/)) && m === 'GET') {
    const t = TASKS.find(x => x.id === mm[1]); if (!t) fail(404, 'Lesson not found.');
    const ki = c => { const i = (EXTRAS_K[t.id] || []).indexOf(c); return i < 0 ? 999 : i; };
    return json({ task: t.id, title: t.title, k: Object.fromEntries((EXTRAS_K[t.id] || []).map(c => [c, KTEXT['PA.' + c] || ''])),
      blocks: (DEEP[t.id] || []).map(b => ({ k: b.k.slice().sort((x, y) => ki(x) - ki(y)), h: b.h, b: b.b, src: b.src })) });
  }
  if (p === '/lessons' && m === 'GET') {
    const areas = AREAS.map(a => ({ ...a, tasks: a.tasks.map(t => canUseTask(user, acc, t.id) ? { ...t, extras: lessonExtras(t) } : { ...t, body: null, locked: true, lock: lockReason(user, acc, t.id), after: (acc.orderLocked || {})[t.id] || null }) }));
    return json({ areas, counts: Object.fromEntries(TASK_IDS.map(t => [t, Q.filter(q => q.task === t).length])),
      quizSizes: Object.fromEntries(TASK_IDS.map(t => [t, taskQuizSize(Q.filter(q => q.task === t).length)])) });
  }
  // The "How this course works" intro lesson (not an ACS task) is recorded as read under the id INTRO.
  if (p === '/intro/done' && m === 'POST') { await env.DB.prepare('INSERT OR IGNORE INTO lesson_reads (user_id, task_id, read_at) VALUES (?,?,?)').bind(user.id, 'INTRO', now()).run(); return json({ ok: true }); }
  if ((mm = p.match(/^\/lessons\/(G\d{1,2})\/read$/)) && m === 'POST') {
    if (!TASK_IDS.includes(mm[1])) fail(404, 'Unknown lesson.');
    if (!canUseTask(user, acc, mm[1])) fail(403, taskLockMsg(user, acc, mm[1]));
    const b = await body(req);
    if (b.read === false) await env.DB.prepare('DELETE FROM lesson_reads WHERE user_id=? AND task_id=?').bind(user.id, mm[1]).run();
    else await env.DB.prepare('INSERT OR IGNORE INTO lesson_reads (user_id, task_id, read_at) VALUES (?,?,?)').bind(user.id, mm[1], now()).run();
    return json({ ok: true });
  }

  /* "check yourself" questions inside a lesson: graded here so answer keys stay on the server */
  if (p === '/check' && m === 'POST') {
    const b = await body(req);
    const task = CHECK_NS.get(+b.n);
    if (!task) fail(404, 'Unknown question.');
    if (!canUseTask(user, acc, task)) fail(403, taskLockMsg(user, acc, task));
    const c = LESSON_CHECKS[task].find(x => x.n === +b.n), q = Q.find(x => x.n === +b.n);
    const correctIndex = c.order.indexOf(0);
    return json({ correct: +b.pick === correctIndex, correctIndex, explanation: q.e, reference: q.r });
  }

  /* flashcards: decks for the lessons this person can open, with their saved progress */
  if (p === '/flashcards' && m === 'GET') {
    const rows = (await env.DB.prepare('SELECT card_id, known, reviews FROM flashcards WHERE user_id=?').bind(user.id).all()).results;
    const mine = Object.fromEntries(rows.map(r => [r.card_id, r]));
    const decks = TASKS.map(t => {
      const open = canUseTask(user, acc, t.id);
      const cards = (FLASH[t.id] || []).map((c, i) => c && { id: `${t.id}-${i + 1}`, f: c[0], b: c[1] }).filter(Boolean);
      const known = cards.filter(c => mine[c.id] && mine[c.id].known).length;
      const seen = cards.filter(c => mine[c.id]).length;
      return { task: t.id, title: t.title, area: t.area, total: cards.length, known, seen, locked: !open, lock: open ? null : lockReason(user, acc, t.id), after: (acc.orderLocked || {})[t.id] || null,
        cards: open ? cards.map(c => ({ ...c, known: mine[c.id] ? !!mine[c.id].known : null })) : [] };
    });
    return json({ decks });
  }
  if (p === '/flashcards/mark' && m === 'POST') {
    const b = await body(req);
    const id = String(b.id || '');
    if (!FLASH_IDS.has(id)) fail(404, 'Unknown card.');
    const task = id.replace(/-\d+$/, '');
    if (!canUseTask(user, acc, task)) fail(403, taskLockMsg(user, acc, task));
    await env.DB.prepare(`INSERT INTO flashcards (user_id, card_id, known, reviews, updated_at) VALUES (?,?,?,1,?)
      ON CONFLICT(user_id, card_id) DO UPDATE SET known=excluded.known, reviews=reviews+1, updated_at=excluded.updated_at`).bind(user.id, id, b.known ? 1 : 0, now()).run();
    return json({ ok: true });
  }
  if (p === '/flashcards/reset' && m === 'POST') {
    const b = await body(req);
    const task = String(b.task || '');
    if (task && !TASK_IDS.includes(task)) fail(404, 'Unknown deck.');
    if (task) await env.DB.prepare('DELETE FROM flashcards WHERE user_id=? AND card_id LIKE ?').bind(user.id, task + '-%').run();
    else await env.DB.prepare('DELETE FROM flashcards WHERE user_id=?').bind(user.id).run();
    return json({ ok: true });
  }

  /* quizzes: answers are checked one at a time on the server */
  if (p === '/quiz/start' && m === 'POST') {
    const b = await body(req);
    let qs;
    if (b.scope === 'task') { if (!TASK_IDS.includes(b.id)) fail(404, 'Unknown task.'); if (!canUseTask(user, acc, b.id)) fail(403, taskLockMsg(user, acc, b.id)); qs = Q.filter(q => q.task === b.id); }
    else if (b.scope === 'area') { if (!AREAS.some(a => a.id === b.id)) fail(404, 'Unknown stage.'); if (isExpired(user)) fail(403, EXPIRED_MSG);
      // Area practice uses only the lessons this student has opened so far.
      qs = Q.filter(q => q.stage === b.id && canUseTask(user, acc, q.task));
      if (!qs.length) { const first = AREAS.find(a => a.id === b.id).tasks[0].id; fail(403, orderMsg(acc, first)); } }
    else if (b.scope === 'missed') {
      const codes = new Set((Array.isArray(b.codes) ? b.codes : []).slice(0, 80));
      const all = Q.filter(q => codes.has(q.c));
      qs = all.filter(q => canUseTask(user, acc, q.task));
      if (!qs.length && all.length) fail(403, taskLockMsg(user, acc, all[0].task));   // those lessons are not open yet
      if (!qs.length) fail(400, 'No questions match those codes.');
    } else if (b.scope === 'review') {
      // Focused practice from FAA test report codes: exact-element questions first, then the rest of each task.
      if (!acc.reviewCodes.length) fail(400, 'Enter the codes from your FAA test report first.');
      const elems = new Set(acc.reviewCodes.map(r => r.c));
      const tasks = new Set(acc.reviewCodes.map(r => r.task));
      const exact = Q.filter(q => elems.has(q.c) || [...elems].some(e => q.c.startsWith(e + '.')));
      const fill = shuffle(Q.filter(q => tasks.has(q.task) && !exact.includes(q)));
      qs = exact.concat(fill.slice(0, Math.max(0, 40 - exact.length))).slice(0, 60);
    } else fail(400, 'Unknown quiz type.');
    // Section and area quizzes are saved until they are completed. Starting again resumes the open one,
    // so refreshing or leaving the page never resets answers already given.
    if (b.scope === 'task' || b.scope === 'area') {
      const open = await env.DB.prepare(`SELECT * FROM attempts WHERE user_id=? AND kind='quiz' AND scope=? AND scope_id=? AND finished_at IS NULL ORDER BY started_at DESC LIMIT 1`).bind(user.id, b.scope, b.id).first();
      if (open) {
        const key = JSON.parse(open.key_json), picks = JSON.parse(open.picks_json);
        const results = picks.map((pk, i) => { if (pk === null) return null; const q = QID(key[i].qid);
          return { correct: pk === key[i].correctIndex, correctIndex: key[i].correctIndex, explanation: q.e, reference: q.r }; });
        return json({ attemptId: open.id, questions: packFromKey(key, true), resumed: true, picks, results, startedAt: open.started_at });
      }
    }
    if (b.scope === 'task') {
      // A different set each time, like the practice exams: least-seen questions first, random tie-breaks.
      const past = (await env.DB.prepare(`SELECT key_json FROM attempts WHERE user_id=? AND kind='quiz' AND scope='task' AND scope_id=?`).bind(user.id, b.id).all()).results;
      const seen = new Map();
      past.forEach(a => JSON.parse(a.key_json).forEach(k => seen.set(k.qid, (seen.get(k.qid) || 0) + 1)));
      qs = shuffle(qs).sort((x, y) => (seen.get(x.id) || 0) - (seen.get(y.id) || 0)).slice(0, taskQuizSize(qs.length));
    }
    qs = shuffle(qs);
    const { key, out } = packQuestions(qs, true); // practice quizzes show the source reference
    const id = uid();
    await env.DB.prepare(`INSERT INTO attempts (id,user_id,kind,scope,scope_id,key_json,picks_json,total,started_at) VALUES (?,?,?,?,?,?,?,?,?)`)
      .bind(id, user.id, 'quiz', b.scope, (b.scope === 'missed' || b.scope === 'review') ? null : b.id, JSON.stringify(key), JSON.stringify(key.map(() => null)), key.length, now()).run();
    return json({ attemptId: id, questions: out });
  }
  if (p === '/quiz/answer' && m === 'POST') {
    const b = await body(req);
    const a = await env.DB.prepare(`SELECT * FROM attempts WHERE id=? AND user_id=? AND kind='quiz'`).bind(String(b.attemptId), user.id).first();
    if (!a) fail(404, 'That quiz was not found.');
    if (a.finished_at) fail(409, 'That quiz is already finished.');
    const key = JSON.parse(a.key_json), picks = JSON.parse(a.picks_json);
    const i = Number(b.index), pick = Number(b.pick);
    if (!(i >= 0 && i < key.length) || !(pick >= 0 && pick < key[i].order.length)) fail(400, 'Invalid answer.');
    if (picks[i] !== null) fail(409, 'That question was already answered.');
    picks[i] = pick;
    const q = QID(key[i].qid);
    const correct = pick === key[i].correctIndex;
    let summary = null;
    if (picks.every(x => x !== null)) {
      const right = picks.filter((x, j) => x === key[j].correctIndex).length;
      const pct = Math.round(right / key.length * 100);
      const missed = picks.map((x, j) => x === key[j].correctIndex ? null : QID(key[j].qid).c).filter(Boolean);
      await env.DB.prepare('UPDATE attempts SET picks_json=?, correct=?, pct=?, missed_json=?, finished_at=? WHERE id=?')
        .bind(JSON.stringify(picks), right, pct, JSON.stringify(missed), now(), a.id).run();
      summary = { correct: right, total: key.length, answered: key.length, pct, missed };
    } else {
      await env.DB.prepare('UPDATE attempts SET picks_json=? WHERE id=?').bind(JSON.stringify(picks), a.id).run();
    }
    return json({ correct, correctIndex: key[i].correctIndex, explanation: q.e, reference: q.r, summary });
  }
  if (p === '/quiz/finish' && m === 'POST') {
    const b = await body(req);
    const a = await env.DB.prepare(`SELECT * FROM attempts WHERE id=? AND user_id=? AND kind='quiz'`).bind(String(b.attemptId), user.id).first();
    if (!a) fail(404, 'That quiz was not found.');
    if (a.finished_at) return json({ ok: true });
    const key = JSON.parse(a.key_json), picks = JSON.parse(a.picks_json);
    const answered = picks.map((x, j) => [x, j]).filter(([x]) => x !== null);
    if (!answered.length) { await env.DB.prepare('DELETE FROM attempts WHERE id=?').bind(a.id).run(); return json({ summary: null }); }
    const right = answered.filter(([x, j]) => x === key[j].correctIndex).length;
    const missed = answered.filter(([x, j]) => x !== key[j].correctIndex).map(([, j]) => QID(key[j].qid).c);
    const pct = Math.round(right / key.length * 100);
    await env.DB.prepare('UPDATE attempts SET correct=?, pct=?, missed_json=?, finished_at=? WHERE id=?').bind(right, pct, JSON.stringify(missed), now(), a.id).run();
    return json({ summary: { correct: right, total: key.length, answered: answered.length, pct, missed } });
  }

  /* exams: graded only on submit */
  if (p === '/exam/start' && m === 'POST') {
    const b = await body(req);
    if (isExpired(user)) fail(403, EXPIRED_MSG);
    const fixed = PRACTICE_TESTS[b.length] ? b.length : null;
    const len = fixed || (b.length === 'short' ? 'short' : 'full');
    const plan = fixed ? PRACTICE_TESTS[fixed] : EXAM[len];
    await env.DB.prepare(`UPDATE attempts SET finished_at=?, correct=0, pct=0 WHERE user_id=? AND kind='exam' AND finished_at IS NULL AND deadline < ?`)
      .bind(now(), user.id, now()).run();
    // Build a different exam each time: within each area, the questions this student has seen least (in earlier
    // exams and section or area quizzes) come first, and questions from the fixed Practice Tests come after other
    // questions seen as often, so those tests stay fresh; ties are broken at random. Options are shuffled as well.
    const seen = new Map();
    const past = (await env.DB.prepare(`SELECT key_json FROM attempts WHERE user_id=? AND kind IN ('exam','quiz') ORDER BY started_at DESC LIMIT 300`).bind(user.id).all()).results;
    past.forEach(a => JSON.parse(a.key_json).forEach(k => seen.set(k.qid, (seen.get(k.qid) || 0) + 1)));
    const inTests = new Set(Object.values(PRACTICE_TESTS).flatMap(t => t.qs).map(n => QID(n - 1)).filter(Boolean).map(q => q.id));
    const rank = q => (seen.get(q.id) || 0) * 2 + (inTests.has(q.id) ? 1 : 0);
    let qs = [];
    if (fixed) qs = plan.qs.map(n => QID(n - 1));   // a fixed test: same questions, same order; options are still shuffled
    else Object.entries(plan.counts).forEach(([area, n]) => {
      const pool = shuffle(Q.filter(q => q.area === area)).sort((x, y) => rank(x) - rank(y));
      qs = qs.concat(pool.slice(0, n));
    });
    if (!fixed) qs = shuffle(qs);
    const { key, out } = packQuestions(qs);
    const id = uid(); const deadline = now() + plan.minutes * 60000;
    await env.DB.prepare(`INSERT INTO attempts (id,user_id,kind,scope,key_json,picks_json,total,started_at,deadline) VALUES (?,?,?,?,?,?,?,?,?)`)
      .bind(id, user.id, 'exam', len, JSON.stringify(key), JSON.stringify(key.map(() => null)), key.length, now(), deadline).run();
    return json({ attemptId: id, deadline, serverNow: now(), questions: out, picks: key.map(() => null) });
  }
  if (p === '/exam/active' && m === 'GET') {
    const a = await env.DB.prepare(`SELECT * FROM attempts WHERE user_id=? AND kind='exam' AND finished_at IS NULL AND deadline > ? ORDER BY started_at DESC LIMIT 1`).bind(user.id, now()).first();
    if (!a) return json({ active: null });
    const key = JSON.parse(a.key_json);
    // Re-send questions in the same option order the key was built with.
    const questions = key.map(k => { const q = QID(k.qid); return { n: q.n, c: q.c, k: KTEXT[q.c] || '', q: q.q, fig: q.fig || null, opts: k.order.map(i => q.a[i]) }; });
    return json({ active: { attemptId: a.id, scope: a.scope, deadline: a.deadline, serverNow: now(), questions, picks: JSON.parse(a.picks_json) } });
  }
  if (p === '/exam/discard' && m === 'POST') {
    // Leave and reset: throw away an unfinished practice exam. It is not scored and does not count toward anything.
    const b = await body(req);
    await env.DB.prepare(`DELETE FROM attempts WHERE id=? AND user_id=? AND kind='exam' AND finished_at IS NULL`).bind(String(b.attemptId), user.id).run();
    return json({ ok: true });
  }
  if (p === '/exam/save' && m === 'POST') {
    const b = await body(req);
    const a = await env.DB.prepare(`SELECT id,total,deadline,finished_at FROM attempts WHERE id=? AND user_id=? AND kind='exam'`).bind(String(b.attemptId), user.id).first();
    if (!a || a.finished_at) fail(409, 'That exam is no longer open.');
    if (now() > a.deadline + EXAM.graceSeconds * 1000) fail(409, 'Time has expired for that exam.');
    const picks = sanitizePicks(b.picks, a.total);
    await env.DB.prepare('UPDATE attempts SET picks_json=? WHERE id=?').bind(JSON.stringify(picks), a.id).run();
    return json({ ok: true });
  }
  if (p === '/exam/submit' && m === 'POST') {
    const b = await body(req);
    const a = await env.DB.prepare(`SELECT * FROM attempts WHERE id=? AND user_id=? AND kind='exam'`).bind(String(b.attemptId), user.id).first();
    if (!a) fail(404, 'That exam was not found.');
    if (a.finished_at) return json(await examResult(env, a.id, user.id));
    const key = JSON.parse(a.key_json);
    const late = now() > a.deadline + EXAM.graceSeconds * 1000;
    const picks = late ? JSON.parse(a.picks_json) : sanitizePicks(b.picks, a.total);
    const right = picks.filter((x, i) => x === key[i].correctIndex).length;
    const pct = Math.round(right / key.length * 100);
    const missed = key.map((k, i) => picks[i] === k.correctIndex ? null : QID(k.qid).c).filter(Boolean);
    await env.DB.prepare('UPDATE attempts SET picks_json=?, correct=?, pct=?, missed_json=?, finished_at=? WHERE id=?')
      .bind(JSON.stringify(picks), right, pct, JSON.stringify(missed), now(), a.id).run();
    return json(await examResult(env, a.id, user.id));
  }
  if ((mm = p.match(/^\/exam\/([a-f0-9]{24})$/)) && m === 'GET') return json(await examResult(env, mm[1], user.id));

  if (p === '/study/time' && m === 'POST') {
    if (user.role !== 'student') return json({ ok: true });
    const b = await body(req), subj = String(b.subject || ''), sec = Math.max(0, Math.min(60, parseInt(b.seconds, 10) || 0));
    if (!sec || !(/^G\d+$/.test(subj) ? TASK_IDS.includes(subj) : ['exam', 'cards', 'intro', 'review'].includes(subj))) return json({ ok: true });
    const day = todayYmd(env), t = now();
    await env.DB.prepare(`INSERT INTO study_time (user_id,day,subject,seconds,first_at,last_at) VALUES (?,?,?,?,?,?)
      ON CONFLICT(user_id,day,subject) DO UPDATE SET seconds=MIN(seconds+excluded.seconds, 57600), last_at=excluded.last_at`).bind(user.id, day, subj, sec, t - sec * 1000, t).run();
    return json({ ok: true });
  }
  if (p === '/my-record.pdf' && m === 'GET') {
    if (user.role !== 'student') fail(403, 'Training records are kept for students.');
    return pdfResponse(await buildRecordPdf(env, await buildRecord(env, user.id, TASKS, PRACTICE_TESTS)), 'training-record.pdf', url.searchParams.get('download') !== '1');
  }
  /* knowledge test endorsements (src/endorse.js) */
  if (p === '/endorsements' && m === 'GET') return json(await endorseStatus(env, user));
  if (p === '/endorsements/claim' && m === 'POST') {
    const b = await body(req), st = await endorseStatus(env, user);
    if (!st) fail(403, 'Endorsements are for students.');
    const kind = b.kind === 'retest' ? 'retest' : 'knowledge', item = st[kind];
    if (!item || item.state !== 'ready') fail(409, (item && item.why) || 'That endorsement is not available yet.');
    const name = String(b.name || '').trim().replace(/\s+/g, ' ');
    if (name.length < 3 || name.length > 80) fail(400, 'Enter your full legal name as it appears on your photo ID.');
    const practice = !!user.practice_owner, signer = practice ? null : await signerRow(env), line = instructorLine(signer);
    const endNo = (practice ? 'SAMPLE-E-' : 'PE-') + new Date().getUTCFullYear() + '-' + makeCode(8).replace('-', '');
    await env.DB.prepare('INSERT INTO endorsements (end_no,user_id,kind,student_name,test_name,instructor_id,instructor_name,instructor_cert,instructor_date,fail_at,issued_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)')
      .bind(endNo, user.id, kind, name, TEST_NAME, practice ? null : signer.user_id, practice ? SAMPLE_INSTRUCTOR : signer.name, practice ? '123456789CFI' : line.cert, practice ? 'RE 12-31-2027' : line.date, kind === 'retest' ? user.faa_result_at : null, now()).run();
    if (!practice) await quietly(() => alertOwner(env, `Endorsement issued: ${name}`, [`${name} received the ${kind === 'retest' ? 'retest' : 'knowledge test'} endorsement (${endNo}).`], '/#/endorse'));
    return json({ ok: true, endNo });
  }
  if ((mm = p.match(/^\/endorsements\/((?:PE|SAMPLE-E)-[A-Z0-9-]+)\.pdf$/)) && m === 'GET') {
    const e = await env.DB.prepare('SELECT * FROM endorsements WHERE end_no=?').bind(mm[1]).first();
    if (!e) fail(404, 'No endorsement with that number.');
    let ok = e.user_id === user.id || user.role === 'super';
    if (!ok && user.role === 'instructor') { const st = await env.DB.prepare('SELECT instructor_id FROM users WHERE id=?').bind(e.user_id).first(); ok = !!st && st.instructor_id === user.id; }
    if (!ok) fail(403, 'You can only open your own endorsements.');
    const sample = /^SAMPLE/.test(e.end_no), sig = sample || e.revoked_at ? null : await openSignature(env, await env.DB.prepare('SELECT * FROM instructor_endorse WHERE user_id=?').bind(e.instructor_id).first());
    return pdfResponse(await buildEndorsementPdf(env, url.origin, e, sig, sample), `endorsement-${e.end_no}.pdf`, url.searchParams.get('download') !== '1');
  }
  // The signing instructor's settings: super instructor only, never in a practice profile.
  if (p.startsWith('/endorse/')) {
    if (user.role !== 'super' || user.practice_owner) fail(403, 'Only the super instructor manages endorsements.');
    if (p === '/endorse/settings' && m === 'GET') {
      const r = await env.DB.prepare('SELECT * FROM instructor_endorse WHERE user_id=?').bind(user.id).first();
      return json({ certKind: (r && r.cert_kind) || 'cfi_re', certNumber: (r && r.cert_number) || '', certDate: (r && r.cert_date) || '', enabled: !!(r && r.enabled),
        hasSignature: !!(r && r.sig_ct), sigUpdatedAt: r ? r.sig_updated_at : null, keyReady: keyReady(env), problems: signerProblems(env, r ? { ...r } : null, todayYmd(env)), preview: instructorLine(r), name: user.name });
    }
    if (p === '/endorse/settings' && m === 'POST') {
      const b = await body(req), kind = ['cfi_re', 'cfi_exp', 'gi'].includes(b.certKind) ? b.certKind : 'cfi_re';
      const num = String(b.certNumber || '').toUpperCase().replace(/\s+/g, ''), date = String(b.certDate || '');
      if (num && !/^[A-Z0-9]{4,20}$/.test(num)) fail(400, 'Enter the certificate number as printed: letters and digits only.');
      if (kind !== 'gi' && date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) fail(400, 'Enter the date as YYYY-MM-DD.');
      await env.DB.prepare(`INSERT INTO instructor_endorse (user_id,cert_kind,cert_number,cert_date,enabled,updated_at) VALUES (?,?,?,?,?,?)
        ON CONFLICT(user_id) DO UPDATE SET cert_kind=excluded.cert_kind, cert_number=excluded.cert_number, cert_date=excluded.cert_date, enabled=excluded.enabled, updated_at=excluded.updated_at`)
        .bind(user.id, kind, num || null, kind === 'gi' ? null : (date || null), b.enabled ? 1 : 0, now()).run();
      return json({ ok: true });
    }
    if (p === '/endorse/signature' && m === 'POST') {
      const b = await body(req);
      const chk = await hashPassword(String(b.password || ''), user.pw_salt);
      if (!safeEqual(chk.hash, user.pw_hash)) fail(400, 'Your password is not correct.');
      if (b.clear) { await env.DB.prepare('UPDATE instructor_endorse SET sig_iv=NULL, sig_ct=NULL, sig_updated_at=?, enabled=0 WHERE user_id=?').bind(now(), user.id).run(); return json({ ok: true }); }
      if (!keyReady(env)) fail(409, 'Add the SIGNATURE_KEY secret in Cloudflare first, then save your signature.');
      const png = pngFromDataUrl(b.png); if (!png) fail(400, 'Draw your signature first.');
      const sealed = await sealSignature(env, png);
      await env.DB.prepare(`INSERT INTO instructor_endorse (user_id,sig_iv,sig_ct,sig_updated_at,updated_at) VALUES (?,?,?,?,?)
        ON CONFLICT(user_id) DO UPDATE SET sig_iv=excluded.sig_iv, sig_ct=excluded.sig_ct, sig_updated_at=excluded.sig_updated_at, updated_at=excluded.updated_at`)
        .bind(user.id, sealed.iv, sealed.ct, now(), now()).run();
      return json({ ok: true });
    }
    if (p === '/endorse/sample' && m === 'GET') {
      const r = await env.DB.prepare('SELECT * FROM instructor_endorse WHERE user_id=?').bind(user.id).first(), line = instructorLine(r);
      const kind = url.searchParams.get('kind') === 'retest' ? 'retest' : 'knowledge';
      const e = { end_no: 'SAMPLE-E-PREVIEW', kind, student_name: 'Sam Carter', test_name: TEST_NAME, instructor_name: user.name, instructor_cert: line.cert, instructor_date: line.date, issued_at: now() };
      return pdfResponse(await buildEndorsementPdf(env, url.origin, e, await openSignature(env, r), true), 'endorsement-sample.pdf', true);
    }
    if (p === '/endorse/records' && m === 'GET') {
      const rows = (await env.DB.prepare(`SELECT e.end_no,e.kind,e.student_name,e.issued_at,e.revoked_at,e.revoke_note,e.fail_at,u.id AS user_id,u.email,u.faa_result,u.faa_result_at
        FROM endorsements e JOIN users u ON u.id=e.user_id WHERE e.end_no NOT LIKE 'SAMPLE%' ORDER BY e.issued_at DESC LIMIT 500`).all()).results;
      return json({ records: rows.map(r => ({ ...r, result: r.faa_result && r.faa_result_at > r.issued_at ? r.faa_result : null })) });
    }
    if (p === '/endorse/revoke' && m === 'POST') {
      const b = await body(req);
      const r = await env.DB.prepare(`UPDATE endorsements SET revoked_at=?, revoke_note=? WHERE end_no=? AND revoked_at IS NULL AND end_no NOT LIKE 'SAMPLE%'`).bind(now(), String(b.note || '').slice(0, 300) || null, String(b.no || '')).run();
      if (!r.meta.changes) fail(404, 'No active endorsement with that number.');
      return json({ ok: true });
    }
    fail(404, 'Not found');
  }
  /* certificate */
  // Instructors, the super instructor, and anyone in test mode can open a sample to see what students receive.
  if (p === '/certificate/sample' && m === 'GET') {
    if (!isStaff(user) && !isSandboxUser(user)) fail(403, 'Only instructors can view the sample certificate.');
    const pdf = await buildCertificatePdf(env, req, { cert_no: 'SAMPLE-PREVIEW', name: 'Sample Student', instructor_name: SAMPLE_INSTRUCTOR, exam_pct: 88, issued_at: now() });
    return pdfResponse(pdf, 'certificate-sample.pdf', url.searchParams.get('download') !== '1');
  }
  if (p === '/certificate' && m === 'GET') {
    if (!getsCertificate(user)) fail(403, 'Course certificates are issued to students only. Instructors and beta testers are already certificated pilots.');
    let cert = await env.DB.prepare('SELECT * FROM certificates WHERE user_id=?').bind(user.id).first();
    const prog = await progressFor(env, user.id);
    if (!cert && !prog.eligible) fail(403, 'The certificate unlocks when every course requirement is met.');
    if (!prog.guide.acked) return json({ error: 'Read and acknowledge the FAA test and IACRA guide first. Your certificate appears right after.', needGuide: true }, 409);
    if (!cert) {
      if (!prog.eligible) fail(403, 'The certificate unlocks when every course requirement is met.');
      const inst = user.instructor_id ? await env.DB.prepare('SELECT name FROM users WHERE id=?').bind(user.instructor_id).first() : null;
      const certNo = (user.practice_owner ? 'SAMPLE-' : 'PP-') + new Date().getUTCFullYear() + '-' + makeCode(8).replace('-', '');
      await env.DB.prepare('INSERT INTO certificates (cert_no,user_id,name,instructor_name,exam_pct,issued_at) VALUES (?,?,?,?,?,?)')
        .bind(certNo, user.id, user.name, inst ? inst.name : (user.role === 'student' ? null : user.name), prog.req.exam.best, now()).run();
      cert = await env.DB.prepare('SELECT * FROM certificates WHERE user_id=?').bind(user.id).first();
    }
    const pdf = await buildCertificatePdf(env, req, cert);
    return pdfResponse(pdf, `certificate-${cert.cert_no}.pdf`, url.searchParams.get('inline') === '1');
  }

  /* reviews after passing the FAA test, and the end-of-course survey */
  if (p === '/testimonial' && m === 'GET') return json({ testimonial: await env.DB.prepare('SELECT rating, body, name_style, location, consent, status, updated_at FROM testimonials WHERE user_id=?').bind(user.id).first() });
  if (p === '/testimonial' && m === 'POST') {
    if (user.role !== 'student') fail(403, 'Reviews come from students.');
    if (user.faa_result !== 'passed') fail(403, 'Reviews open after you report passing the FAA knowledge test.');
    const b = await body(req), rating = parseInt(b.rating, 10), text = String(b.body || '').trim().slice(0, 1500);
    const style = ['full', 'first_initial', 'anonymous'].includes(b.nameStyle) ? b.nameStyle : 'first_initial';
    if (!(rating >= 1 && rating <= 5)) fail(400, 'Choose a star rating.');
    if (text.length < 15) fail(400, 'Write a few words about your experience (at least 15 characters).');
    const loc = String(b.location || '').trim().slice(0, 60) || null, t = now();
    await env.DB.prepare(`INSERT INTO testimonials (user_id,rating,body,name_style,location,consent,practice,status,created_at,updated_at) VALUES (?,?,?,?,?,?,?,'pending',?,?)
      ON CONFLICT(user_id) DO UPDATE SET rating=excluded.rating, body=excluded.body, name_style=excluded.name_style, location=excluded.location, consent=excluded.consent, status='pending', updated_at=excluded.updated_at, reviewed_at=NULL`)
      .bind(user.id, rating, text, style, loc, b.consent === true ? 1 : 0, user.practice_owner ? 1 : 0, t, t).run();
    return json({ ok: true });
  }
  if (p === '/testimonial/delete' && m === 'POST') { await env.DB.prepare('DELETE FROM testimonials WHERE user_id=?').bind(user.id).run(); return json({ ok: true }); }
  if (p === '/survey' && m === 'GET') return json({ survey: await env.DB.prepare('SELECT * FROM surveys WHERE user_id=?').bind(user.id).first() });
  if (p === '/survey' && m === 'POST') {
    if (user.role !== 'student') fail(403, 'The course survey is for students.');
    const b = await body(req), n = (v, lo, hi) => { const x = parseInt(v, 10); return x >= lo && x <= hi ? x : null; };
    const overall = n(b.overall, 1, 5), prepared = n(b.prepared, 1, 5), ease = n(b.ease, 1, 5), nps = n(b.nps, 0, 10);
    if (overall == null || nps == null) fail(400, 'Answer the overall rating and the recommend question.');
    const helpful = JSON.stringify((Array.isArray(b.helpful) ? b.helpful : []).map(String).slice(0, 12).map(x => x.slice(0, 40)));
    const t = now();
    await env.DB.prepare(`INSERT INTO surveys (user_id,overall,prepared,ease,nps,hours,helpful,improve,extra,practice,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
      ON CONFLICT(user_id) DO UPDATE SET overall=excluded.overall, prepared=excluded.prepared, ease=excluded.ease, nps=excluded.nps, hours=excluded.hours, helpful=excluded.helpful, improve=excluded.improve, extra=excluded.extra, updated_at=excluded.updated_at`)
      .bind(user.id, overall, prepared, ease, nps, String(b.hours || '').slice(0, 20) || null, helpful, String(b.improve || '').trim().slice(0, 2000) || null, String(b.extra || '').trim().slice(0, 2000) || null, user.practice_owner ? 1 : 0, t, t).run();
    return json({ ok: true });
  }

  /* Beyond the test: optional courses are shown one section per screen, like the main lessons.
     Each section reached is saved in lesson_reads as X.<course>.<index> (never counted toward the course certificate). */
  if (p === '/extras/read' && m === 'POST') {
    const b = await body(req), n = EXTRA_SECTIONS[b.course], i = parseInt(b.idx, 10);
    if (!n || !(i >= 0 && i < n)) fail(400, 'Unknown section.');
    await env.DB.prepare('INSERT OR IGNORE INTO lesson_reads (user_id, task_id, read_at) VALUES (?,?,?)').bind(user.id, `X.${b.course}.${i}`, now()).run();
    return json({ ok: true });
  }
  /* Beyond the test: Night Operations course (optional; own certificate) */
  if (p === '/night' && m === 'GET') {
    const r = await env.DB.prepare(`SELECT best_pct, tries FROM course_results WHERE user_id=? AND course='night'`).bind(user.id).first();
    const c = await env.DB.prepare(`SELECT cert_no, issued_at, score_pct FROM course_certs WHERE user_id=? AND course='night'`).bind(user.id).first();
    return json({ title: NIGHT.title, passPct: NIGHT.passPct, minutes: NIGHT.minutes, sections: NIGHT.sections,
      quiz: NIGHT.quiz.map((x, i) => ({ q: x.q, opts: nightOrder(i, x.a.length).map(j => x.a[j]) })),
      best: r ? r.best_pct : null, tries: r ? r.tries : 0, cert: c || null, getsCert: true });   // the Night Operations certificate is open to everyone, not just students
  }
  if (p === '/night/submit' && m === 'POST') {
    const picks = (await body(req)).picks; if (!Array.isArray(picks) || picks.length !== NIGHT.quiz.length) fail(400, 'Answer every question first.');
    const review = NIGHT.quiz.map((x, i) => { const ord = nightOrder(i, x.a.length), pick = ord[picks[i]]; return { q: x.q, ok: pick === 0, yours: pick == null ? null : x.a[pick], answer: x.a[0] }; });
    const pct = Math.round(review.filter(x => x.ok).length / review.length * 100), t = now();
    await env.DB.prepare(`INSERT INTO course_results (user_id,course,best_pct,tries,updated_at) VALUES (?,'night',?,1,?) ON CONFLICT(user_id,course) DO UPDATE SET best_pct=MAX(best_pct,excluded.best_pct), tries=tries+1, updated_at=excluded.updated_at`).bind(user.id, pct, t).run();
    let cert = null;
    if (pct >= NIGHT.passPct) {
      cert = await env.DB.prepare(`SELECT cert_no, issued_at, score_pct FROM course_certs WHERE user_id=? AND course='night'`).bind(user.id).first();
      if (!cert) { const inst = user.instructor_id ? await env.DB.prepare('SELECT name FROM users WHERE id=?').bind(user.instructor_id).first()
          : await env.DB.prepare(`SELECT name FROM users WHERE role='super' AND active=1 AND practice_owner IS NULL ORDER BY id LIMIT 1`).first();   // staff have no instructor: the super instructor signs
        const no = (user.practice_owner ? 'SAMPLE-NIGHT-' : 'NIGHT-') + new Date(t).getUTCFullYear() + '-' + makeCode(8).replace('-', '');
        await env.DB.prepare(`INSERT INTO course_certs (cert_no,user_id,course,name,instructor_name,score_pct,issued_at) VALUES (?,?,'night',?,?,?,?)`).bind(no, user.id, user.name, inst ? inst.name : null, pct, t).run();
        cert = { cert_no: no, issued_at: t, score_pct: pct }; }
    }
    return json({ pct, pass: pct >= NIGHT.passPct, review, cert });
  }
  if (p === '/night/certificate' && m === 'GET') {
    // A sample of the certificate (kept for previews; everyone who passes gets a real one).
    if (url.searchParams.get('sample') === '1') {
      return pdfResponse(await buildCertificatePdf(env, req, nightCertView({ cert_no: 'SAMPLE-NIGHT-PREVIEW', name: 'Sample Student', instructor_name: SAMPLE_INSTRUCTOR, score_pct: 100, issued_at: now() })), 'night-certificate-sample.pdf', url.searchParams.get('inline') === '1');
    }
    const c = await env.DB.prepare(`SELECT * FROM course_certs WHERE user_id=? AND course='night'`).bind(user.id).first();
    if (!c) fail(404, `Pass the Night Operations final quiz with ${NIGHT.passPct === 100 ? 'a perfect score' : NIGHT.passPct + '% or better'} to get this certificate.`);
    return pdfResponse(await buildCertificatePdf(env, req, nightCertView(c)), `night-certificate-${c.cert_no}.pdf`, url.searchParams.get('inline') === '1');
  }

  /* feedback from any signed-in user */
  if (p === '/feedback' && m === 'POST') {
    const b = await body(req);
    const cats = ['Wrong answer', 'Unclear question', 'Typo', 'Content error', 'Suggestion', 'Wording', 'Missing feature', 'Layout or design', 'Bug', 'Other'];
    const category = cats.includes(b.category) ? b.category : 'Other';
    const where = ['question', 'lesson', 'general', 'page'].includes(b.where) ? b.where : 'general';
    const priority = ['nice', 'important', 'must'].includes(b.priority) ? b.priority : null;
    const location = /^P\d{2}(-[A-Za-z0-9.]{1,20})?$/.test(String(b.loc || '')) ? String(b.loc) : null;
    const message = String(b.message || '').trim().slice(0, 4000);
    if (message.length < 3) fail(400, 'Write a short description of the problem or suggestion.');
    const day = await env.DB.prepare('SELECT COUNT(*) AS n FROM feedback WHERE user_id=? AND created_at>?').bind(user.id, now() - 864e5).first();
    if (day.n >= 100) fail(429, 'You have sent a lot of feedback today. Try again tomorrow.');
    // Feedback sent while testing as a practice student or instructor is credited to the tester, with the profile noted.
    const from = user.practice_owner || user.id;
    const ctxText = (user.practice_owner ? `[Testing as ${user.role} profile "${user.name}"] ` : '') + String(b.context || '');
    const ins = await env.DB.prepare('INSERT INTO feedback (user_id,category,where_kind,where_ref,context,message,created_at,priority,location) VALUES (?,?,?,?,?,?,?,?,?)')
      .bind(from, category, where, String(b.ref || '').slice(0, 40) || null, ctxText.slice(0, 1200) || null, message, now(), priority, location).run();
    const id = ins.meta.last_row_id;
    return json({ ok: true, id, ticket: 'FB-' + String(id).padStart(4, '0') });
  }

  /* ----- staff ----- */
  // Test mode: beta testers, and the super instructor when it is switched on, get the super instructor's tools
  // backed by private practice data, plus practice students that use the real student pages.
  if (isSandboxUser(user)) {
    // Beta testers test the student and instructor sides only, through their practice profiles.
    // The super instructor's tools (with practice data) are for the super instructor in test mode.
    if (user.role !== 'super') fail(403, 'Beta testers test the student and instructor sides. Use the Student or Instructor button in the yellow test mode bar.');
    const r = await practiceRoute(env, req, user, p, m);
    if (r) return r;
    return sandboxRoute({ env, user, req, p, m, url, body, json, fail, now, makeCode, randomId: () => hex(randomBytes(12)), TASKS, TASK_IDS, KTEXT, lessonOfCode, bank: bankPayload,
      practiceList: (assign, instName) => practiceList(env, user, assign, instName), isPractice: id => isPracticeOf(env, user, id), deletePractice: () => deletePracticeOf(env, user.id),
      practiceInstructors: () => practiceInstructors(env, user),
      certPdf: async (cert) => pdfResponse(await buildCertificatePdf(env, req, cert), `certificate-${cert.cert_no}.pdf`, url.searchParams.get('download') !== '1'),
      setPracticeInstructor: (studentId, instId) => env.DB.prepare('UPDATE users SET instructor_id=? WHERE id=? AND practice_owner=?').bind(instId, studentId, user.id).run() });
  }
  if (!isStaff(user)) return err(403, 'Instructor access is required.');

  if (p === '/bank' && m === 'GET') return json(bankPayload());
  if (p === '/students' && m === 'GET') {
    const rows = user.role === 'super'
      ? await env.DB.prepare(`SELECT u.id,u.name,u.email,u.active,u.created_at,u.last_seen,u.instructor_id,u.beta_link_id,u.access_until,u.faa_result,u.faa_result_at,i.name AS instructor_name FROM users u LEFT JOIN users i ON i.id=u.instructor_id WHERE u.role='student' AND u.pending=0 AND u.practice_owner IS NULL ORDER BY u.active DESC, u.name`).all()
      : user.practice_owner
      ? await env.DB.prepare(`SELECT u.id,u.name,u.email,u.active,u.created_at,u.last_seen,u.instructor_id,u.beta_link_id,u.access_until,u.faa_result,u.faa_result_at,? AS instructor_name, 1 AS practice FROM users u WHERE u.role='student' AND u.practice_owner=? AND u.instructor_id=? ORDER BY u.active DESC, u.name`).bind(user.name, user.practice_owner, user.id).all()
      : await env.DB.prepare(`SELECT u.id,u.name,u.email,u.active,u.created_at,u.last_seen,u.instructor_id,u.beta_link_id,u.access_until,u.faa_result,u.faa_result_at,? AS instructor_name FROM users u WHERE u.role='student' AND u.pending=0 AND u.practice_owner IS NULL AND u.instructor_id=? ORDER BY u.active DESC, u.name`).bind(user.name, user.id).all();
    const out = [];
    for (const s of rows.results) {
      const pr = await progressFor(env, s.id);
      out.push({ ...s, lessons: pr.req.lessons.done, quizzes: pr.req.quizzes.done, bestExam: pr.req.exam.best, eligible: pr.eligible, certificate: pr.certificate, guideAck: pr.guide.ackAt });
    }
    return json({ students: out, totalTasks: TASK_IDS.length });
  }
  // A tester's Instructor profile can use the practice test tools on its own practice students.
  if ((mm = p.match(/^\/practice\/students\/(\d+)\/(complete|expire|restore-access|clear)$/)) && m === 'POST' && user.role === 'instructor' && user.practice_owner && user.session_return_to === user.practice_owner) {
    const owner = await env.DB.prepare('SELECT * FROM users WHERE id=? AND active=1').bind(user.practice_owner).first();
    const st = await env.DB.prepare('SELECT id FROM users WHERE id=? AND practice_owner=? AND instructor_id=?').bind(+mm[1], user.practice_owner, user.id).first();
    if (!owner || !isSandboxUser(owner) || !st) fail(404, 'Practice student not found.');
    const r = await practiceRoute(env, req, owner, p, m); if (r) return r;
  }
  if ((mm = p.match(/^\/students\/(\d+)$/)) && m === 'GET') {
    const s = await studentFor(env, user, +mm[1]);
    const pr = await progressFor(env, s.id);
    const missRows = await env.DB.prepare(`SELECT missed_json FROM attempts WHERE user_id=? AND finished_at IS NOT NULL AND missed_json IS NOT NULL`).bind(s.id).all();
    const miss = {}; missRows.results.forEach(r => JSON.parse(r.missed_json).forEach(c => { miss[c] = (miss[c] || 0) + 1; }));
    const weak = Object.entries(miss).sort((a, b) => b[1] - a[1]).slice(0, 15).map(([c, n]) => ({ c, n, k: KTEXT[c] || '' }));
    const acc2 = await accessFor(env, s);
    const allReview = (await env.DB.prepare('SELECT code, created_at FROM review_codes WHERE user_id=? ORDER BY created_at DESC LIMIT 200').bind(s.id).all()).results;
    const openCode = await env.DB.prepare('SELECT code, expires_at, access_days FROM reactivation_codes WHERE user_id=? AND used_at IS NULL AND revoked=0 AND expires_at>? ORDER BY created_at DESC LIMIT 1').bind(s.id, now()).first();
    return json({ student: { id: s.id, name: s.name, email: s.email, active: s.active, created_at: s.created_at, last_seen: s.last_seen, beta: !!s.beta_link_id, practice: !!(user.practice_owner && s.practice_owner === user.practice_owner), faaResult: s.faa_result || null, faaResultAt: s.faa_result_at || null }, progress: pr, tasks: TASKS, weak, now: now(),
      access: { ...acc2, reviewHistory: allReview, openReactivationCode: openCode || null },
      endorsements: (await env.DB.prepare('SELECT end_no,kind,student_name,issued_at,revoked_at FROM endorsements WHERE user_id=? ORDER BY issued_at DESC').bind(s.id).all()).results });
  }
  /* training records (src/record.js), kept like a part 141 school's under 14 CFR 141.101 */
  if ((mm = p.match(/^\/students\/(\d+)\/record(\.pdf)?$/)) && m === 'GET') {
    if (!isStaff(user)) fail(403, 'Only instructors can open training records.');
    const s2 = await studentFor(env, user, +mm[1]), rec = await buildRecord(env, s2.id, TASKS, PRACTICE_TESTS);
    if (!mm[2]) return json({ record: rec });
    return pdfResponse(await buildRecordPdf(env, rec), `training-record-${s2.id}.pdf`, url.searchParams.get('download') !== '1');
  }
  if ((mm = p.match(/^\/students\/(\d+)\/record-status$/)) && m === 'POST') {
    if (user.role !== 'super') fail(403, 'Only the chief (super) instructor certifies training records.');
    const s2 = await studentFor(env, user, +mm[1]), b = await body(req);
    const status = ['enrolled', 'graduated', 'terminated', 'transferred'].includes(b.status) ? b.status : null;
    const note = String(b.note || '').trim().slice(0, 300) || null;
    await env.DB.prepare('UPDATE users SET record_status=?, record_status_at=?, record_note=?, record_certified_by=?, record_certified_at=? WHERE id=?')
      .bind(status === 'enrolled' ? null : status, status && status !== 'enrolled' ? now() : null, note, b.certify && status !== 'enrolled' ? user.name : null, b.certify && status !== 'enrolled' ? now() : null, s2.id).run();
    return json({ ok: true });
  }
  if (p === '/records/export.csv' && m === 'GET') {
    if (user.role !== 'super' || user.practice_owner) fail(403, 'Only the super instructor can export all records.');
    const ids = (await env.DB.prepare(`SELECT id FROM users WHERE role='student' AND practice_owner IS NULL ORDER BY id`).all()).results;
    const recs = []; for (const r of ids) recs.push(await buildRecord(env, r.id, TASKS, PRACTICE_TESTS));
    return new Response('﻿' + recordsCsv(env, recs), { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="training-records-${todayYmd(env)}.csv"`, 'cache-control': 'no-store' } });
  }
  if ((mm = p.match(/^\/students\/(\d+)\/certificate$/)) && m === 'GET') {
    const s = await studentFor(env, user, +mm[1]);
    const cert = await env.DB.prepare('SELECT * FROM certificates WHERE user_id=?').bind(s.id).first();
    if (!cert) fail(404, `${s.name} has not been issued a certificate yet.`);
    return pdfResponse(await buildCertificatePdf(env, req, cert), `certificate-${cert.cert_no}.pdf`, new URL(req.url).searchParams.get('download') !== '1');
  }
  if ((mm = p.match(/^\/students\/(\d+)\/reactivation-code$/)) && m === 'POST') {
    const s = await studentFor(env, user, +mm[1]);
    const b = await body(req);
    const days = accessDaysFrom(b.accessDays, REACTIVATE_DAYS);
    if (!isExpired(s)) fail(409, `${s.name}'s course access is active until ${new Date(s.access_until).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', timeZone: env.TIMEZONE || 'America/New_York' })}. You can create a reactivation code after it expires.`);
    const open = await env.DB.prepare('SELECT code FROM reactivation_codes WHERE user_id=? AND used_at IS NULL AND revoked=0 AND expires_at>?').bind(s.id, now()).first();
    if (open) fail(409, `${s.name} already has an unused reactivation code (${open.code}). Cancel it first if you need to issue a different one.`);
    const code = user.practice_owner ? 'TEST-' + makeCode().slice(5) : makeCode();
    await env.DB.prepare('INSERT INTO reactivation_codes (code,user_id,created_by,created_at,expires_at,access_days) VALUES (?,?,?,?,?,?)').bind(code, s.id, user.id, now(), now() + REACTIVATE_CODE_DAYS * 864e5, days).run();
    return json({ code, expiresAt: now() + REACTIVATE_CODE_DAYS * 864e5, days, email: s.email });
  }
  if ((mm = p.match(/^\/students\/(\d+)\/reactivation-code\/cancel$/)) && m === 'POST') {
    const s = await studentFor(env, user, +mm[1]);
    await env.DB.prepare('UPDATE reactivation_codes SET revoked=1 WHERE user_id=? AND used_at IS NULL').bind(s.id).run();
    return json({ ok: true });
  }
  if ((mm = p.match(/^\/students\/(\d+)\/active$/)) && m === 'POST') {
    const s = await studentFor(env, user, +mm[1]); const b = await body(req);
    await env.DB.batch([
      env.DB.prepare('UPDATE users SET active=? WHERE id=?').bind(b.active ? 1 : 0, s.id),
      env.DB.prepare('DELETE FROM sessions WHERE user_id=?').bind(s.id),
    ]);
    return json({ ok: true });
  }
  if ((mm = p.match(/^\/(students|instructors)\/(\d+)\/reset-code$/)) && m === 'POST') {
    const target = mm[1] === 'students' ? await studentFor(env, user, +mm[2]) : await instructorFor(env, user, +mm[2]);
    if (user.practice_owner) return json({ code: 'TEST-' + makeCode().slice(5), expiresAt: now() + RESET_HOURS * 3600e3, email: target.email, practice: true });
    const code = makeCode();
    await env.DB.prepare('INSERT INTO reset_codes (code,user_id,created_by,expires_at) VALUES (?,?,?,?)').bind(code, target.id, user.id, now() + RESET_HOURS * 3600e3).run();
    return json({ code, expiresAt: now() + RESET_HOURS * 3600e3, email: target.email });
  }

  if (p === '/invites' && m === 'GET') {
    const rows = user.role === 'super'
      ? await env.DB.prepare(`SELECT c.*, u.name AS creator, x.name AS used_name FROM invite_codes c JOIN users u ON u.id=c.created_by LEFT JOIN users x ON x.id=c.used_by WHERE c.revoked=0 AND u.practice_owner IS NULL ORDER BY c.created_at DESC LIMIT 300`).all()
      : await env.DB.prepare(`SELECT c.*, ? AS creator, x.name AS used_name FROM invite_codes c LEFT JOIN users x ON x.id=c.used_by WHERE c.created_by=? AND c.revoked=0 AND c.role='student' ORDER BY c.created_at DESC LIMIT 300`).bind(user.name, user.id).all();
    return json({ invites: rows.results, now: now() });
  }
  if (p === '/invites' && m === 'POST') {
    const b = await body(req);
    const role = b.role === 'instructor' ? 'instructor' : 'student';
    if (role === 'instructor' && user.role !== 'super') fail(403, 'Only the super instructor can invite instructors.');
    // Once the course is for sale, a student code is free access, so only the super instructor can make one.
    if (role === 'student' && freeCodeBlocked(env, user)) fail(403, FREE_CODE_MSG);
    const count = Math.min(Math.max(parseInt(b.count) || 1, 1), 50);
    const days = Math.min(Math.max(parseInt(b.days) || INVITE_DAYS, 1), 365);
    const note = String(b.note || '').slice(0, 120) || null;
    const accessDays = role === 'student' ? accessDaysFrom(b.accessDays, ACCESS_DAYS) : null;
    const codes = []; const stmts = [];
    for (let i = 0; i < count; i++) {
      const code = user.practice_owner ? 'TEST-' + makeCode().slice(5) : makeCode(); codes.push(code);
      stmts.push(env.DB.prepare('INSERT INTO invite_codes (code,role,created_by,note,created_at,expires_at,access_days) VALUES (?,?,?,?,?,?,?)').bind(code, role, user.id, note, now(), now() + days * 864e5, accessDays));
    }
    await env.DB.batch(stmts);
    return json({ codes, role, expiresAt: now() + days * 864e5, accessDays });
  }
  if ((mm = p.match(/^\/invites\/([A-Z0-9-]{9})\/revoke$/)) && m === 'POST') {
    const c = await env.DB.prepare('SELECT * FROM invite_codes WHERE code=?').bind(mm[1]).first();
    if (!c || (user.role !== 'super' && c.created_by !== user.id)) fail(404, 'Code not found.');
    await env.DB.prepare('UPDATE invite_codes SET revoked=1 WHERE code=?').bind(mm[1]).run();
    return json({ ok: true });
  }

  /* ----- super only ----- */
  if (user.role !== 'super') return err(403, 'Only the super instructor can do that.');
  // FAA test results reported by real students: pass rate, how practice scores relate to passing, most-missed codes.
  if (p === '/course-results' && m === 'GET') {
    const studs = (await env.DB.prepare(`SELECT u.id, u.faa_result, u.faa_result_at,
        (SELECT MAX(pct) FROM attempts a WHERE a.user_id=u.id AND a.kind='exam' AND a.scope='full' AND a.finished_at IS NOT NULL AND (u.faa_result_at IS NULL OR a.finished_at <= u.faa_result_at)) AS best_full,
        (SELECT 1 FROM certificates c WHERE c.user_id=u.id) AS cert
      FROM users u WHERE u.role='student' AND u.practice_owner IS NULL AND (u.beta_link_id IS NULL) AND u.active=1`).all()).results;
    const rep = studs.filter(x => x.faa_result), passed = rep.filter(x => x.faa_result === 'passed');
    const grp = (list) => ({ n: list.length, passed: list.filter(x => x.faa_result === 'passed').length });
    const ready = rep.filter(x => (x.best_full ?? -1) >= COMPLETION.examMinPct), notReady = rep.filter(x => (x.best_full ?? -1) < COMPLETION.examMinPct);
    const avg = list => { const v = list.map(x => x.best_full).filter(x => x != null); return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null; };
    const codes = (await env.DB.prepare(`SELECT r.code, r.task_id, COUNT(DISTINCT r.user_id) AS n FROM review_codes r JOIN users u ON u.id=r.user_id
      WHERE u.role='student' AND u.practice_owner IS NULL AND u.beta_link_id IS NULL GROUP BY r.code, r.task_id ORDER BY n DESC, r.code LIMIT 25`).all()).results
      .map(c => ({ ...c, text: KTEXT[c.code] || '', title: (TASKS.find(t => t.id === c.task_id) || {}).title || '' }));
    return json({ students: studs.length, reported: rep.length, passed: passed.length, failed: rep.length - passed.length, certified: rep.filter(x => x.cert).length,
      ready: grp(ready), notReady: grp(notReady), avgPassed: avg(passed), avgFailed: avg(rep.filter(x => x.faa_result === 'failed')), examMinPct: COMPLETION.examMinPct, codes });
  }
  /* reviews and survey results (super instructor) */
  if (p === '/reviews/admin' && m === 'GET') {
    const rows = (await env.DB.prepare(`SELECT t.*, u.name, u.email, u.faa_result_at FROM testimonials t JOIN users u ON u.id=t.user_id WHERE t.practice=0 ORDER BY CASE t.status WHEN 'pending' THEN 0 WHEN 'approved' THEN 1 ELSE 2 END, t.updated_at DESC`).all()).results;
    return json({ testimonials: rows.map(r => ({ ...r, shownAs: reviewName(r.name, r.name_style) })) });
  }
  if ((mm = p.match(/^\/reviews\/admin\/(\d+)\/(approve|hide|pending)$/)) && m === 'POST') {
    const t = await env.DB.prepare('SELECT consent FROM testimonials WHERE id=?').bind(+mm[1]).first(); if (!t) fail(404, 'Review not found.');
    if (mm[2] === 'approve' && !t.consent) fail(409, 'This student did not agree to have the review used. It can not be approved for the site or advertising.');
    await env.DB.prepare('UPDATE testimonials SET status=?, reviewed_at=? WHERE id=?').bind({ approve: 'approved', hide: 'hidden', pending: 'pending' }[mm[2]], now(), +mm[1]).run();
    return json({ ok: true });
  }
  if (p === '/survey-results' && m === 'GET') {
    const rows = (await env.DB.prepare(`SELECT s.*, u.name FROM surveys s JOIN users u ON u.id=s.user_id WHERE s.practice=0 ORDER BY s.updated_at DESC`).all()).results;
    const avg = k => { const v = rows.map(r => r[k]).filter(x => x != null); return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length * 10) / 10 : null; };
    const np = rows.map(r => r.nps).filter(x => x != null), promoters = np.filter(x => x >= 9).length, detractors = np.filter(x => x <= 6).length;
    const helpful = {}; rows.forEach(r => { try { JSON.parse(r.helpful || '[]').forEach(h => { helpful[h] = (helpful[h] || 0) + 1; }); } catch {} });
    const hours = {}; rows.forEach(r => { if (r.hours) hours[r.hours] = (hours[r.hours] || 0) + 1; });
    return json({ n: rows.length, overall: avg('overall'), prepared: avg('prepared'), ease: avg('ease'), nps: np.length ? Math.round((promoters - detractors) / np.length * 100) : null, npsN: np.length,
      helpful: Object.entries(helpful).sort((a, b) => b[1] - a[1]), hours, comments: rows.filter(r => r.improve || r.extra).map(r => ({ name: r.name, at: r.updated_at, overall: r.overall, improve: r.improve, extra: r.extra })) });
  }
  /* group purchases */
  if (p === '/groups' && m === 'GET') {
    for (const g of (await env.DB.prepare('SELECT code FROM groups WHERE leader_token IS NULL').all()).results)
      await env.DB.prepare('UPDATE groups SET leader_token=? WHERE code=?').bind(hex(randomBytes(16)), g.code).run();
    const groups = (await env.DB.prepare(`SELECT g.*, i.name AS instructor_name, sb.name AS sold_by_name FROM groups g LEFT JOIN users i ON i.id=g.instructor_id LEFT JOIN users sb ON sb.id=g.sold_by ORDER BY g.created_at DESC`).all()).results;
    const requests = (await env.DB.prepare(`SELECT r.id, r.org, r.name, r.email, r.phone, r.seats, r.message, r.status, r.created_at, r.ref_id, u.name AS ref_name FROM group_requests r LEFT JOIN users u ON u.id=r.ref_id ORDER BY r.status='done', r.created_at DESC LIMIT 200`).all()).results;
    const instructors = (await env.DB.prepare(`SELECT id, name, role FROM users WHERE role IN ('instructor','super') AND active=1 AND practice_owner IS NULL ORDER BY role='super' DESC, name`).all()).results;
    return json({ groups, requests: requests.map(r => ({ ...r, perSeat: groupSeatPrice(r.seats), quote: r.seats >= GROUP_QUOTE_MIN })), instructors, pricing: groupPricing(env) });
  }
  if (p === '/groups' && m === 'POST') {
    const b = await body(req);
    const org = String(b.org || '').trim().slice(0, 120), seats = parseInt(b.seats, 10), email = String(b.email || '').trim().toLowerCase();
    if (org.length < 2) fail(400, 'Enter the organization name.');
    if (!(seats >= 1 && seats <= 1000)) fail(400, 'Seats must be a number from 1 to 1,000.');
    if (email && !validEmail(email)) fail(400, 'Enter a valid coordinator email, or leave it blank.');
    const inst = b.instructorId ? await env.DB.prepare(`SELECT id FROM users WHERE id=? AND role IN ('instructor','super') AND active=1 AND practice_owner IS NULL`).bind(+b.instructorId).first() : null;
    const order = parseInt(String(b.order || '').replace(/\D/g, ''), 10) || null;
    let code; for (let i = 0; i < 5; i++) { code = normCode('G' + makeCode(9).replace(/[^A-Z0-9]/g, '').slice(0, 9));
      if (!(await env.DB.prepare('SELECT 1 FROM groups WHERE code=? UNION SELECT 1 FROM invite_codes WHERE code=?').bind(code, code).first())) break; }
    await env.DB.prepare('INSERT INTO groups (code,org,contact_name,contact_email,seats,instructor_id,order_number,note,created_by,created_at,leader_token) VALUES (?,?,?,?,?,?,?,?,?,?,?)')
      .bind(code, org, String(b.contactName || '').trim().slice(0, 80) || null, email || null, seats, inst ? inst.id : user.id, order, String(b.note || '').slice(0, 500) || null, user.id, now(), hex(randomBytes(16))).run();
    if (b.requestId) await env.DB.prepare(`UPDATE group_requests SET status='done' WHERE id=?`).bind(+b.requestId).run();
    return json({ code });
  }
  if ((mm = p.match(/^\/groups\/([A-Z0-9-]{6,20})\/(close|reopen|seats|newlead)$/)) && m === 'POST') {
    const g = await env.DB.prepare('SELECT * FROM groups WHERE code=?').bind(mm[1]).first(); if (!g) fail(404, 'Group not found.');
    if (mm[2] === 'newlead') await env.DB.prepare('UPDATE groups SET leader_token=? WHERE code=?').bind(hex(randomBytes(16)), g.code).run();
    if (mm[2] === 'close') await env.DB.prepare('UPDATE groups SET closed_at=? WHERE code=?').bind(now(), g.code).run();
    if (mm[2] === 'reopen') await env.DB.prepare('UPDATE groups SET closed_at=NULL WHERE code=?').bind(g.code).run();
    if (mm[2] === 'seats') { const n = parseInt((await body(req)).seats, 10); if (!(n >= g.used && n <= 1000)) fail(400, `Seats must be at least ${g.used} (already used) and no more than 1,000.`);
      await env.DB.prepare('UPDATE groups SET seats=? WHERE code=?').bind(n, g.code).run(); }
    return json({ ok: true });
  }
  if ((mm = p.match(/^\/group-requests\/(\d+)\/(done|new)$/)) && m === 'POST') {
    await env.DB.prepare('UPDATE group_requests SET status=? WHERE id=?').bind(mm[2], +mm[1]).run(); return json({ ok: true });
  }
  if (p === '/purchases' && m === 'GET') {
    const rows = (await env.DB.prepare(`SELECT p.*, i.name AS instructor_name, c.name AS claimed_name, r.name AS referrer_name, (SELECT issued_at FROM certificates WHERE user_id=p.claimed_by) AS cert_at FROM purchases p LEFT JOIN users i ON i.id=p.instructor_id LEFT JOIN users c ON c.id=p.claimed_by LEFT JOIN users r ON r.id=p.referrer_id ORDER BY p.created_at DESC LIMIT 500`).all()).results;
    const origin = url.origin;
    rows.forEach(r => { if (!r.claimed_by && !r.group_code && r.status !== 'refunded' && /^cs_/.test(r.order_id)) r.claimLink = `${origin}/?paid=${r.order_id}#/claim`; });
    return json({ purchases: rows, refundDays: REFUND_DAYS, now: now(), setup: { mode: paymentsMode(env), priceId: env.STRIPE_PRICE_ID || '', price: env.COURSE_PRICE || '', secretKey: !!env.STRIPE_SECRET_KEY,
      avalara: { token: !!env.AVALARA_1099_TOKEN, company: !!env.AVALARA_COMPANY_ID, issuer: !!env.AVALARA_ISSUER_ID, env: avalaraEnv(env) }, keyMode: env.STRIPE_SECRET_KEY ? (/^(sk|rk)_live_/.test(env.STRIPE_SECRET_KEY) ? 'live' : 'test') : '', webhookSecret: !!env.STRIPE_WEBHOOK_SECRET, webhookUrl: new URL('/api/webhooks/stripe', req.url).href } });
  }
  if (p === '/commissions' && m === 'GET') {
    let sum = await commissionSummary(env, null);
    const w9Errors = {};
    if (avalaraReady(env)) {
      const need = (await env.DB.prepare(`SELECT * FROM users WHERE role='instructor' AND active=1 AND practice_owner IS NULL AND w9_received_at IS NULL AND commission_opt_out=0`).all()).results;
      for (const u of need) { const d = sum.by[u.id]; if (!u.avalara_w9_id && !(d && d.w9Due)) continue; const e = await syncW9(env, u, d && d.w9Due); if (e) w9Errors[u.id] = e; }
      sum = await commissionSummary(env, null);
    }
    await checkW9Thresholds(env, sum);
    const test = sum.test ? 1 : 0;
    const inst = (await env.DB.prepare(`SELECT id, name, email, commission_pct, payout_method, payout_to, payout_updated_at, tax_ack_at, commission_opt_out, w9_received_at, avalara_w9_id, w9_requested_at, w9_tin_status FROM users WHERE role='instructor' AND active=1 AND practice_owner IS NULL ORDER BY name`).all()).results;
    const ids = new Set(inst.map(i => i.id)); for (const id of Object.keys(sum.by)) if (!ids.has(+id)) { const u = await env.DB.prepare('SELECT id, name, email, commission_pct, payout_method, payout_to, payout_updated_at, tax_ack_at, commission_opt_out, w9_received_at, avalara_w9_id, w9_requested_at, w9_tin_status FROM users WHERE id=?').bind(+id).first(); if (u) inst.push({ ...u, removed: true }); }
    const payouts = (await env.DB.prepare(`SELECT c.*, u.name FROM commission_payouts c JOIN users u ON u.id=c.instructor_id WHERE c.test_mode=? ORDER BY c.paid_at DESC LIMIT 100`).bind(test).all()).results;
    const yNow = sum.by && Object.values(sum.by)[0] ? Object.values(sum.by)[0].year : +new Date().toLocaleString('en-US', { timeZone: env.TIMEZONE || 'America/New_York', year: 'numeric' });
    const yearEnd = {}; for (const y of [yNow - 1, yNow]) yearEnd[y] = (await yearTotals(env, y)).filter(r => r.paid >= W9_THRESHOLD_CENTS).map(r => ({ id: r.id, name: r.name, paid: r.paid, w9: !!r.w9_received_at, w9Avalara: !!r.avalara_w9_id, formId: r.form_id || null, formAt: r.form_at || null }));
    const avalara = { ready: avalaraReady(env), env: avalaraEnv(env), issuer: !!env.AVALARA_ISSUER_ID, threshold: W9_THRESHOLD_CENTS };
    return json({ ...sum, avalara, yearEnd, instructors: inst.map(i => ({ id: i.id, name: i.name, email: i.email, removed: !!i.removed, payoutMethod: PAYOUT_METHODS[i.payout_method] ? i.payout_method : '', payoutTo: PAYOUT_METHODS[i.payout_method] ? i.payout_to || '' : '', payoutUpdatedAt: i.payout_updated_at || null, taxAckAt: i.tax_ack_at || null, optOut: !!i.commission_opt_out, w9At: i.w9_received_at || null, w9Avalara: !!i.avalara_w9_id, w9RequestedAt: i.w9_requested_at || null, w9Tin: i.w9_tin_status || null, w9Error: w9Errors[i.id] || null, rate: i.commission_pct ?? COMMISSION_PCT, custom: i.commission_pct != null, ...(sum.by[i.id] || { sales: 0, pending: 0, owed: 0, clawback: 0, due: 0, paidTotal: 0, items: [] }) })), payouts });
  }
  if ((mm = p.match(/^\/commissions\/(\d+)\/pay$/)) && m === 'POST') {
    const b = await body(req), iid = +mm[1], sum = await commissionSummary(env, iid), d = sum.by[iid];
    if (!d || d.due < 0 || (d.due === 0 && !(d.clawback > 0 && d.owed > 0))) fail(400, 'Nothing is owed to this instructor right now.');
    if (+b.amountCents !== d.due) fail(409, 'The amount owed changed. Reload the page and check it again.');
    const iu = await env.DB.prepare('SELECT tax_ack_at, commission_opt_out FROM users WHERE id=?').bind(iid).first();
    if (!iu || !iu.tax_ack_at) fail(409, 'This instructor has not accepted the commission and tax notice yet. They see it the next time they sign in.');
    if (iu.commission_opt_out) fail(409, 'This instructor chose not to receive commissions.');
    const w9 = await env.DB.prepare('SELECT w9_received_at FROM users WHERE id=?').bind(iid).first();
    if (d.w9Due && !w9.w9_received_at) fail(409, `This payment brings ${d.year} commissions to $${((d.paidYear + d.due) / 100).toFixed(2)}, which reaches the $${(W9_THRESHOLD_CENTS / 100).toLocaleString('en-US')} 1099-NEC threshold. Get the instructor's W-9 and check "W-9 on file" first.`);
    const test = sum.test ? 1 : 0, t = now();
    const r = await env.DB.prepare('INSERT INTO commission_payouts (instructor_id, amount_cents, note, test_mode, paid_at, created_by) VALUES (?,?,?,?,?,?)').bind(iid, d.due, String(b.note || '').trim().slice(0, 200) || null, test, t, user.id).run();
    const pid = r.meta.last_row_id, cut = t - REFUND_DAYS * 864e5;
    await env.DB.batch([
      env.DB.prepare(`UPDATE purchases SET commission_payout_id=? WHERE referrer_id=? AND test_mode=? AND commission_cents IS NOT NULL AND commission_payout_id IS NULL AND status<>'refunded' AND created_at<=?`).bind(pid, iid, test, cut),
      env.DB.prepare(`UPDATE purchases SET clawback_payout_id=? WHERE referrer_id=? AND test_mode=? AND commission_payout_id IS NOT NULL AND clawback_payout_id IS NULL AND status='refunded'`).bind(pid, iid, test),
    ]);
    await quietly(async () => alertUser(env, await env.DB.prepare('SELECT * FROM users WHERE id=?').bind(iid).first(), 'Commission payment sent', [`The course owner recorded a commission payment to you of $${(d.due / 100).toFixed(2)}${b.note ? ' (' + String(b.note).slice(0, 100) + ')' : ''}.`, 'When it reaches you, open Share kit and click I received this.'], '/#/sharekit'));
    return json({ ok: true, amountCents: d.due });
  }
  if ((mm = p.match(/^\/users\/(\d+)\/email-verified$/)) && m === 'POST') {
    const on = (await body(req)).on === true;
    const r = await env.DB.prepare(`UPDATE users SET email_verified_at=? WHERE id=? AND role IN ('super','instructor')`).bind(on ? now() : null, +mm[1]).run();
    if (!r.meta.changes) fail(404, 'Not found.'); return json({ ok: true });
  }
  if ((mm = p.match(/^\/instructors\/(\d+)\/w9-request$/)) && m === 'POST') {
    if (!avalaraReady(env)) fail(503, 'Avalara is not set up yet.');
    const u = await env.DB.prepare(`SELECT * FROM users WHERE id=? AND role='instructor' AND active=1 AND practice_owner IS NULL`).bind(+mm[1]).first();
    if (!u) fail(404, 'Instructor not found.');
    if (u.w9_received_at) fail(409, 'A W-9 is already on file for this instructor.');
    try {
      if (u.avalara_w9_id) { await resendW9(env, u.avalara_w9_id); await env.DB.prepare('UPDATE users SET w9_requested_at=? WHERE id=?').bind(now(), u.id).run(); return json({ ok: true, resent: true }); }
      const id = await requestW9(env, u); await env.DB.prepare('UPDATE users SET avalara_w9_id=?, w9_requested_at=? WHERE id=?').bind(id, now(), u.id).run(); return json({ ok: true });
    } catch (e) { fail(502, e.message); }
  }
  if (p === '/tax-forms/1099' && m === 'POST') {
    // Year end: create Form 1099-NEC drafts in Avalara for everyone paid at least the threshold that year.
    if (!avalaraReady(env) || !env.AVALARA_ISSUER_ID) fail(503, 'Avalara is not fully set up yet (token, company, and issuer).');
    if (paymentsMode(env) !== 'live') fail(409, 'Tax forms are only made from real payments. Course sales are still in test mode.');
    const year = +(await body(req)).year; if (!(year >= 2026 && year <= 2100)) fail(400, 'Choose a tax year.');
    const out = [];
    for (const r of (await yearTotals(env, year)).filter(x => x.paid >= W9_THRESHOLD_CENTS)) {
      if (r.form_id) { out.push({ name: r.name, status: 'already created' }); continue; }
      if (!r.avalara_w9_id || !r.w9_received_at) { out.push({ name: r.name, status: r.w9_received_at ? 'W-9 is on paper: create this 1099 in Avalara by hand' : 'no W-9 yet' }); continue; }
      try { const fid = await create1099Nec(env, { w9Id: r.avalara_w9_id, instructorId: r.id, year, amountCents: r.paid });
        await env.DB.prepare('INSERT INTO tax_forms (instructor_id, tax_year, amount_cents, avalara_form_id, created_at, created_by) VALUES (?,?,?,?,?,?)').bind(r.id, year, r.paid, fid, now(), user.id).run();
        out.push({ name: r.name, status: 'created' }); }
      catch (e) { out.push({ name: r.name, status: e.message }); }
    }
    return json({ ok: true, results: out });
  }
  if ((mm = p.match(/^\/instructors\/(\d+)\/w9$/)) && m === 'POST') {
    const on = (await body(req)).on === true;
    const r = await env.DB.prepare(`UPDATE users SET w9_received_at=? WHERE id=? AND role='instructor'`).bind(on ? now() : null, +mm[1]).run();
    if (!r.meta.changes) fail(404, 'Instructor not found.');
    return json({ ok: true });
  }
  if (p === '/purchases/sync' && m === 'POST') {
    // Safety net: ask Stripe for recent paid checkouts and record any order the webhook missed.
    const before = (await env.DB.prepare('SELECT COUNT(*) AS n FROM purchases').first()).n;
    let list; try { list = await stripeApi(env, 'GET', '/checkout/sessions', { status: 'complete', limit: 100 }); } catch { fail(502, 'Stripe could not be reached. Try again in a minute.'); }
    let checked = 0; for (const sess of list.data || []) { if ((sess.metadata || {}).app !== 'pilotgs') continue; checked++; await recordSession(env, sess); }
    const after = (await env.DB.prepare('SELECT COUNT(*) AS n FROM purchases').first()).n;
    return json({ ok: true, checked, added: after - before });
  }
  if ((mm = p.match(/^\/instructors\/(\d+)\/commission$/)) && m === 'POST') {
    const t2 = await env.DB.prepare(`SELECT id FROM users WHERE id=? AND role='instructor' AND active=1 AND practice_owner IS NULL`).bind(+mm[1]).first();
    if (!t2) fail(404, 'Instructor not found.');
    const v = String((await body(req)).pct ?? '').trim(), n = v === '' ? null : Number(v);
    if (n != null && !(Number.isInteger(n) && n >= 0 && n <= 100)) fail(400, 'Enter a whole number from 0 to 100, or leave it blank for the default rate.');
    await env.DB.prepare('UPDATE users SET commission_pct=? WHERE id=?').bind(n, t2.id).run();
    return json({ ok: true, rate: n ?? COMMISSION_PCT });
  }
  if (p === '/instructors' && m === 'GET') {
    const rows = await env.DB.prepare(`SELECT u.id,u.name,u.email,u.created_at,u.last_seen,u.commission_pct,u.email_alerts,u.email_verified_at,u.email_verify_sent_at,(SELECT COUNT(*) FROM users s WHERE s.instructor_id=u.id AND s.role='student' AND s.active=1 AND s.practice_owner IS NULL) AS students FROM users u WHERE u.role='instructor' AND u.active=1 AND u.practice_owner IS NULL ORDER BY u.name`).all();
    return json({ instructors: rows.results, commissionPct: COMMISSION_PCT });
  }
  if ((mm = p.match(/^\/instructors\/(\d+)\/remove$/)) && m === 'POST') {
    const t = await instructorFor(env, user, +mm[1]);
    await env.DB.batch([
      env.DB.prepare('UPDATE users SET instructor_id=? WHERE instructor_id=? AND role=\'student\'').bind(user.id, t.id),
      env.DB.prepare('UPDATE invite_codes SET revoked=1 WHERE created_by=? AND used_by IS NULL').bind(t.id),
      env.DB.prepare('UPDATE users SET active=0 WHERE id=?').bind(t.id),
      env.DB.prepare('DELETE FROM sessions WHERE user_id=?').bind(t.id),
    ]);
    return json({ ok: true });
  }
  if ((mm = p.match(/^\/students\/(\d+)\/assign$/)) && m === 'POST') {
    const s = await studentFor(env, user, +mm[1]); const b = await body(req);
    const inst = await env.DB.prepare(`SELECT id FROM users WHERE id=? AND role IN ('instructor','super') AND active=1 AND practice_owner IS NULL`).bind(+b.instructorId).first();
    if (!inst) fail(404, 'Instructor not found.');
    await env.DB.prepare('UPDATE users SET instructor_id=? WHERE id=?').bind(inst.id, s.id).run();
    return json({ ok: true });
  }
  /* beta links */
  if (p === '/beta-links' && m === 'GET') {
    const links = (await env.DB.prepare('SELECT * FROM beta_links ORDER BY created_at DESC').all()).results;
    const testers = (await env.DB.prepare(`SELECT id,name,email,active,pending,created_at,last_seen,beta_link_id FROM users WHERE beta_link_id IS NOT NULL ORDER BY created_at`).all()).results;
    // Testers work in their practice student profile, so their progress is that profile's (or their own, for older testers).
    for (const t of testers) { if (!t.pending) { const ps = await env.DB.prepare(`SELECT id FROM users WHERE practice_owner=? AND practice_profile='student' ORDER BY id LIMIT 1`).bind(t.id).first(); const pr = await progressFor(env, ps ? ps.id : t.id); t.lessons = pr.req.lessons.done; t.quizzes = pr.req.quizzes.done; t.bestExam = pr.req.exam.best; } }
    const fb = (await env.DB.prepare(`SELECT user_id, COUNT(*) AS n FROM feedback GROUP BY user_id`).all()).results;
    const fbBy = Object.fromEntries(fb.map(r => [r.user_id, r.n]));
    testers.forEach(t => { t.feedback = fbBy[t.id] || 0; });
    return json({ links: links.map(l => ({ ...l, testers: testers.filter(t => t.beta_link_id === l.id) })), now: now(), totalTasks: TASK_IDS.length });
  }
  if (p === '/beta-links' && m === 'POST') {
    // One link per beta tester: every link admits exactly one person.
    const b = await body(req);
    const days = 36500;   // links never expire; turn them off on the Beta page
    const ids = [], stmts = [];
    for (const note of betaNames(b)) {
      const id = hex(randomBytes(12)); ids.push(id);
      stmts.push(env.DB.prepare('INSERT INTO beta_links (id,note,created_by,created_at,expires_at,max_uses,require_approval,access_days) VALUES (?,?,?,?,?,?,?,?)')
        .bind(id, note, user.id, now(), now() + days * 864e5, 1, 0, accessDaysFrom(b.accessDays, ACCESS_DAYS)));
    }
    await env.DB.batch(stmts);
    return json({ ids });
  }
  if (p === '/beta-links/end-all' && m === 'POST') {
    await env.DB.batch([
      env.DB.prepare('UPDATE beta_links SET closed_at=COALESCE(closed_at,?), ended_at=COALESCE(ended_at,?)').bind(now(), now()),
      env.DB.prepare('UPDATE users SET active=0 WHERE beta_link_id IS NOT NULL'),
      env.DB.prepare('DELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE beta_link_id IS NOT NULL)'),
    ]);
    return json({ ok: true });
  }
  if ((mm = p.match(/^\/beta-links\/([a-z0-9]{24})\/(on|off)$/)) && m === 'POST') {
    const l = await env.DB.prepare('SELECT * FROM beta_links WHERE id=?').bind(mm[1]).first();
    if (!l) fail(404, 'Beta link not found.');
    if (mm[2] === 'off') await env.DB.batch([
      env.DB.prepare('UPDATE beta_links SET closed_at=? WHERE id=?').bind(now(), l.id),
      env.DB.prepare('UPDATE users SET active=0 WHERE beta_link_id=? AND pending=0').bind(l.id),
      env.DB.prepare('DELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE beta_link_id=?)').bind(l.id),
    ]);
    else {
      if (l.ended_at) fail(409, 'This beta has ended. Create a new link instead.');
      await env.DB.batch([
        env.DB.prepare('UPDATE beta_links SET closed_at=NULL WHERE id=?').bind(l.id),
        env.DB.prepare('UPDATE users SET active=1 WHERE beta_link_id=? AND pending=0').bind(l.id),
      ]);
    }
    return json({ ok: true });
  }
  if ((mm = p.match(/^\/beta-links\/([a-z0-9]{24})\/(close|reopen|end)$/)) && m === 'POST') {
    const l = await env.DB.prepare('SELECT * FROM beta_links WHERE id=?').bind(mm[1]).first();
    if (!l) fail(404, 'Beta link not found.');
    if (mm[2] === 'close') await env.DB.prepare('UPDATE beta_links SET closed_at=? WHERE id=?').bind(now(), l.id).run();
    if (mm[2] === 'reopen') { if (l.ended_at) fail(409, 'This beta has ended. Create a new link instead.'); await env.DB.prepare('UPDATE beta_links SET closed_at=NULL WHERE id=?').bind(l.id).run(); }
    if (mm[2] === 'end') await env.DB.batch([
      env.DB.prepare('UPDATE beta_links SET closed_at=COALESCE(closed_at,?), ended_at=? WHERE id=?').bind(now(), now(), l.id),
      env.DB.prepare('UPDATE users SET active=0 WHERE beta_link_id=?').bind(l.id),
      env.DB.prepare('DELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE beta_link_id=?)').bind(l.id),
    ]);
    return json({ ok: true });
  }
  if ((mm = p.match(/^\/testers\/(\d+)\/(approve|deny|remove|restore)$/)) && m === 'POST') {
    const t = await env.DB.prepare('SELECT * FROM users WHERE id=? AND beta_link_id IS NOT NULL').bind(+mm[1]).first();
    if (!t) fail(404, 'Tester not found.');
    if (mm[2] === 'approve') {
      const bl = await env.DB.prepare('SELECT access_days FROM beta_links WHERE id=?').bind(t.beta_link_id).first();
      await env.DB.prepare('UPDATE users SET pending=0, active=1, access_until=NULL WHERE id=?').bind(t.id).run();
    }
    if (mm[2] === 'deny' || mm[2] === 'remove') await env.DB.batch([
      env.DB.prepare('UPDATE users SET pending=0, active=0 WHERE id=?').bind(t.id),
      env.DB.prepare('DELETE FROM sessions WHERE user_id=?').bind(t.id),
    ]);
    if (mm[2] === 'restore') {
      const l = await env.DB.prepare('SELECT ended_at FROM beta_links WHERE id=?').bind(t.beta_link_id).first();
      if (l && l.ended_at) fail(409, 'This beta has ended, so testers from it cannot be restored.');
      await env.DB.prepare('UPDATE users SET active=1, pending=0 WHERE id=?').bind(t.id).run();
    }
    return json({ ok: true });
  }

  /* feedback inbox */
  if (p === '/feedback' && m === 'GET') {
    const status = url.searchParams.get('status') === 'all' ? null : (url.searchParams.get('status') || 'open');
    const onlySugg = url.searchParams.get('kind') === 'suggestions';
    const conds = [], binds = [];
    if (status) { conds.push('f.status=?'); binds.push(status); }
    if (onlySugg) conds.push(`f.where_kind='page'`);
    const byUser = +url.searchParams.get('user') || 0;
    if (byUser) { conds.push('f.user_id=?'); binds.push(byUser); }
    const rows = (await env.DB.prepare(`SELECT f.*, u.name AS user_name, u.email AS user_email, u.beta_link_id FROM feedback f JOIN users u ON u.id=f.user_id ${conds.length ? 'WHERE ' + conds.join(' AND ') : ''} ORDER BY CASE f.priority WHEN 'must' THEN 0 WHEN 'important' THEN 1 ELSE 2 END, f.created_at DESC LIMIT 500`)
      .bind(...binds).all()).results;
    const counts = (await env.DB.prepare(`SELECT status, COUNT(*) AS n FROM feedback ${onlySugg ? `WHERE where_kind='page'` : ''} GROUP BY status`).all()).results;
    const sugg = await env.DB.prepare(`SELECT COUNT(*) AS n FROM feedback WHERE where_kind='page' AND status='open'`).first();
    return json({ feedback: rows.map(r => ({ ...r, k: r.where_kind === 'question' ? (KTEXT[r.where_ref] || '') : '' })), counts: Object.fromEntries(counts.map(c => [c.status, c.n])), openSuggestions: sugg.n });
  }
  if ((mm = p.match(/^\/feedback\/(\d+)\/(resolve|reopen)$/)) && m === 'POST') {
    await env.DB.prepare('UPDATE feedback SET status=?, resolved_at=? WHERE id=?').bind(mm[2] === 'resolve' ? 'resolved' : 'open', mm[2] === 'resolve' ? now() : null, +mm[1]).run();
    return json({ ok: true });
  }
  return err(404, 'Not found.');
}

// The fixed sample test: answer order is fixed too (rotated by question number so the right answer is not always first).
function sampleQuestions() {
  return SAMPLE_TEST.map(n => Q.find(q => q.n === n)).filter(Boolean).map(q => { const k = q.a.length, r = q.n % k; return { q, order: [...Array(k).keys()].map(i => (i + r) % k) }; });
}
function bankPayload() {
  return { questions: Q.map(q => ({ n: q.n, c: q.c, k: KTEXT[q.c] || '', task: q.task, q: q.q, answer: q.a[0], wrong: q.a.slice(1), e: q.e, r: q.r, fig: q.fig || null })),
    examCounts: Object.fromEntries(Object.entries(EXAM.full.counts)), areaSizes: Object.fromEntries(AREAS.map(a => [a.id, Q.filter(q => q.area === a.id).length])) };
}
async function openBetaLink(env, id) {
  const l = await env.DB.prepare('SELECT * FROM beta_links WHERE id=?').bind(id).first();
  if (!l || l.closed_at || l.ended_at || l.expires_at < now() || l.uses >= l.max_uses) return null;
  return l;
}
// The tester who belongs to a beta link (each link is for one person).
async function betaTester(env, linkId) {
  return env.DB.prepare('SELECT * FROM users WHERE beta_link_id=? ORDER BY id LIMIT 1').bind(linkId).first();
}
// Beta links are the tester's sign-in: no email or password. The first visit makes the account (after the
// tester accepts the Terms); later visits sign straight in. Turning the link off signs the tester out and keeps them out.
async function betaEnter(req, env, id) {
  const b = await body(req);
  const l = await env.DB.prepare('SELECT * FROM beta_links WHERE id=?').bind(id).first();
  if (!l || l.closed_at || l.ended_at) fail(410, 'This beta link is turned off. Ask the person who invited you to turn it back on.');
  const t = await betaTester(env, id);
  if (t) {
    if (t.pending) fail(403, 'Your beta access is waiting for approval.');
    if (!t.active) fail(410, 'This beta link is turned off. Ask the person who invited you to turn it back on.');
    return json({ user: publicUser(t) }, 200, { 'set-cookie': await createSession(env, req, t.id) });
  }
  if (l.expires_at < now() || l.uses >= l.max_uses) fail(410, 'This beta link has expired. Ask the person who invited you for a new one.');
  if (b.acceptTerms !== true) fail(400, 'Check the box to accept the Terms of Use and Disclaimer.');
  const claim = await env.DB.prepare('UPDATE beta_links SET uses=uses+1 WHERE id=? AND uses<max_uses AND closed_at IS NULL').bind(id).run();
  if (!claim.meta.changes) fail(410, 'This beta link has already been used.');
  const name = cleanName(b.name || l.note || 'Beta tester');
  const h = await hashPassword(hex(randomBytes(24)));   // random, never shown: testers get in only through their link
  const r = await env.DB.prepare('INSERT INTO users (email,name,pw_hash,pw_salt,role,instructor_id,created_at,terms_version,terms_accepted_at,beta_link_id,pending,active,access_until) VALUES (?,?,?,?,?,?,?,?,?,?,0,1,NULL)')
    .bind(`beta-${id}@beta.invalid`, name, h.hash, h.salt, 'student', l.created_by, now(), termsVersion(env), now(), id).run();
  const uid = r.meta.last_row_id;
  return json({ user: { id: uid, name, role: 'student' } }, 200, { 'set-cookie': await createSession(env, req, uid) });
}
async function betaRegister(req, env, id) {
  const b = await body(req);
  const l = await openBetaLink(env, id);
  if (!l) fail(410, 'This beta link is closed or full. Ask the person who invited you for a new one.');
  // Claim a seat atomically so the cap holds even with simultaneous signups.
  const claim = await env.DB.prepare('UPDATE beta_links SET uses=uses+1 WHERE id=? AND uses<max_uses AND closed_at IS NULL').bind(id).run();
  if (!claim.meta.changes) fail(410, 'This beta link is closed or full.');
  try {
    return await createAccount(req, env, b, 'student', l.created_by, null, { how: 'a beta tester link', betaLinkId: id, pending: !!l.require_approval, accessDays: l.access_days || ACCESS_DAYS });
  } catch (e) {
    await env.DB.prepare('UPDATE beta_links SET uses=uses-1 WHERE id=?').bind(id).run();
    throw e;
  }
}

function sanitizePicks(picks, total) {
  const out = [];
  for (let i = 0; i < total; i++) { const v = Array.isArray(picks) ? picks[i] : null; out.push(v === 0 || v === 1 || v === 2 ? v : null); }
  return out;
}
// Score by lesson, weakest first, for the "Your weak spots" panel after an exam. Only lessons with a miss are listed.
function weakSpots(byTask) {
  return Object.entries(byTask).filter(([, v]) => v.missed.length).map(([task, v]) => {
    const t = TASKS.find(x => x.id === task);
    return { task, title: t ? t.title : task, area: t ? t.area : '', right: v.right, total: v.total, pct: Math.round(v.right / v.total * 100),
      missed: v.missed.sort((x, y) => x.localeCompare(y, undefined, { numeric: true })).map(c => ({ c, k: KTEXT[c] || '' })) };
  }).sort((x, y) => x.pct - y.pct || y.total - x.total);
}
async function examResult(env, id, userId) {
  const a = await env.DB.prepare(`SELECT * FROM attempts WHERE id=? AND user_id=? AND kind='exam'`).bind(id, userId).first();
  if (!a || !a.finished_at) fail(404, 'Exam result not found.');
  const key = JSON.parse(a.key_json), picks = JSON.parse(a.picks_json);
  const byArea = {}, byTask = {};
  const review = key.map((k, i) => {
    const q = QID(k.qid); const ok = picks[i] === k.correctIndex;
    byArea[q.area] = byArea[q.area] || { right: 0, total: 0 }; byArea[q.area].total++; if (ok) byArea[q.area].right++;
    const bt = byTask[q.task] = byTask[q.task] || { right: 0, total: 0, missed: [] }; bt.total++; if (ok) bt.right++; else if (!bt.missed.includes(q.c)) bt.missed.push(q.c);
    if (ok) return null;
    const opts = k.order.map(j => q.a[j]);
    return { n: q.n, c: q.c, k: KTEXT[q.c] || '', q: q.q, fig: q.fig || null, yours: picks[i] == null ? null : opts[picks[i]], answer: q.a[0], e: q.e, r: q.r };
  }).filter(Boolean);
  const codes = [...new Set(review.map(r => r.c))].sort((x, y) => x.localeCompare(y, undefined, { numeric: true })).map(c => ({ c, k: KTEXT[c] || '' }));
  return { id: a.id, scope: a.scope, total: a.total, correct: a.correct, pct: a.pct, finishedAt: a.finished_at, timedOut: a.finished_at > a.deadline, byArea, byTask: weakSpots(byTask), codes, review };
}
async function studentFor(env, user, id) {
  // A practice instructor (test mode) only reaches the practice students assigned to them.
  const s = user.practice_owner
    ? await env.DB.prepare(`SELECT * FROM users WHERE id=? AND role='student' AND practice_owner=?`).bind(id, user.practice_owner).first()
    : await env.DB.prepare(`SELECT * FROM users WHERE id=? AND role='student' AND practice_owner IS NULL`).bind(id).first();
  if (!s || (user.role !== 'super' && s.instructor_id !== user.id)) fail(404, 'Student not found.');
  return s;
}
async function instructorFor(env, user, id) {
  if (user.role !== 'super') fail(403, 'Only the super instructor can do that.');
  const t = await env.DB.prepare(`SELECT * FROM users WHERE id=? AND role='instructor' AND active=1 AND practice_owner IS NULL`).bind(id).first();
  if (!t) fail(404, 'Instructor not found.');
  return t;
}

const pdfResponse = (pdf, filename, inline) => new Response(pdf, { headers: { 'content-type': 'application/pdf', 'content-disposition': `${inline ? 'inline' : 'attachment'}; filename="${filename}"`, 'cache-control': 'no-store' } });

/* ---------------- questions to the instructor ---------------- */
const cleanMessage = v => { const s = String(v || '').trim().slice(0, 4000); if (s.length < 2) fail(400, 'Write your message first.'); return s; };
// Which students' questions this user may see and answer.
function questionScope(u) {
  if (isSandboxUser(u)) return u.role === 'super' ? { where: 's.practice_owner=?', binds: [u.id] } : null; // super in test mode: own practice students; beta testers use their Instructor profile
  // Any instructor can answer any student's question (the student's own instructor is shown on each thread).
  if (u.role === 'instructor' && u.practice_owner) return { where: 's.practice_owner=?', binds: [u.practice_owner] };
  if (u.role === 'super' || u.role === 'instructor') return { where: 's.practice_owner IS NULL', binds: [] };   // every real student
  return null;
}
async function withMessages(env, rows, viewer) {
  if (!rows.length) return [];
  const ids = rows.map(r => r.id);
  const msgs = (await env.DB.prepare(`SELECT m.*, u.name AS author, u.role AS author_role FROM question_messages m JOIN users u ON u.id=m.user_id WHERE m.question_id IN (${ids.map(() => '?').join(',')}) ORDER BY m.created_at`).bind(...ids).all()).results;
  const task = id => TASKS.find(t => t.id === id);
  return rows.map(r => {
    const list = msgs.filter(m => m.question_id === r.id).map(m => ({ id: m.id, body: m.body, at: m.created_at, author: m.author, fromStudent: m.user_id === r.student_id }));
    const unread = viewer.id === r.student_id ? list.filter(m => !m.fromStudent && m.at > (r.student_seen_at || 0)).length : 0;
    return { ...r, taskTitle: (task(r.task_id) || {}).title || '', messages: list, unread };
  });
}
async function questionCounts(env, u) {
  if (u.role === 'student' && !isSandboxUser(u)) {
    const r = await env.DB.prepare(`SELECT COUNT(DISTINCT q.id) AS n FROM questions q JOIN question_messages m ON m.question_id=q.id WHERE q.student_id=? AND m.user_id<>q.student_id AND m.created_at>COALESCE(q.student_seen_at,0)`).bind(u.id).first();
    return { newAnswers: r.n };
  }
  const sc = questionScope(u); if (!sc) return {};
  const r = await env.DB.prepare(`SELECT COUNT(*) AS n FROM questions q JOIN users s ON s.id=q.student_id WHERE q.status='open' AND ${sc.where}`).bind(...sc.binds).first();
  const out = { open: r.n };
  if (isStaff(u) && !isSandboxUser(u) && !u.practice_owner) out.visitors = (await env.DB.prepare(`SELECT COUNT(*) AS n FROM visitor_questions WHERE status='open'`).first()).n;
  if (u.role === 'student') { const a = await env.DB.prepare(`SELECT COUNT(DISTINCT q.id) AS n FROM questions q JOIN question_messages m ON m.question_id=q.id WHERE q.student_id=? AND m.user_id<>q.student_id AND m.created_at>COALESCE(q.student_seen_at,0)`).bind(u.id).first(); out.newAnswers = a.n; }
  return out;
}

/* ---------------- practice students (test mode) ---------------- */
// Practice students are real student accounts flagged with practice_owner. They never appear in real lists,
// cannot sign in with a password, and are opened from test mode so every student page can be tried for real.
// Their certificates are numbered SAMPLE-... and marked as samples.
const isPracticeOf = async (env, owner, id) => !!(await env.DB.prepare('SELECT id FROM users WHERE id=? AND practice_owner=?').bind(id, owner.id).first());
// The tester's own practice student and practice instructor (made the first time they switch profiles).
async function ensureProfiles(env, owner, want) {
  const get = role => env.DB.prepare('SELECT * FROM users WHERE practice_owner=? AND practice_profile=? AND active=1').bind(owner.id, role).first();
  let inst = await get('instructor'), stu = await get('student');
  const mk = async (role, instructorId) => {
    const h = await hashPassword(hex(randomBytes(24)));
    await env.DB.prepare('INSERT INTO users (email,name,pw_hash,pw_salt,role,instructor_id,created_at,terms_version,terms_accepted_at,pending,active,access_until,practice_owner,practice_profile) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
      .bind(`practice-${hex(randomBytes(6))}@practice.invalid`, role === 'instructor' ? SAMPLE_INSTRUCTOR : 'Sam Carter', h.hash, h.salt, role, instructorId, now(), termsVersion(env), now(), 0, 1, null, owner.id, role).run();
    return get(role);
  };
  if (!inst) inst = await mk('instructor', null);
  if (!stu) stu = await mk('student', inst.id);
  const cohort = await env.DB.prepare(`SELECT COUNT(*) AS n FROM users WHERE practice_owner=? AND practice_profile='cohort'`).bind(owner.id).first();
  if (!cohort.n) await seedCohort(env, owner, inst);
  return want === 'instructor' ? inst : stu;
}
// A class of practice students for the tester's instructor profile: finished, in progress, and not started.
const COHORT = [
  { name: 'Avery Collins', read: 99, passed: 99, exams: [79, 88], cert: true, ack: true, joined: 40, faa: 'passed' },
  { name: 'Jordan Mitchell', read: 99, passed: 99, exams: [84], joined: 33 },
  { name: 'Riley Thompson', read: 11, passed: 8, near: 2, exams: [66], joined: 25, ask: ['I.E', 'On a sectional, what does 70 over 30 inside the Class B mean? Is the bottom number the floor in feet MSL?'] },
  { name: 'Morgan Price', read: 6, passed: 3, near: 1, exams: [], joined: 14, asked: ['I.A', 'If I got my third-class medical at age 38, does it last 60 months even after I turn 40?', 'Yes. The duration is set by your age on the date of the exam. Under 40 on that date, a third-class medical is good for 60 calendar months, even if you turn 40 during that time.'] },
  { name: 'Casey Ramirez', read: 99, passed: 99, exams: [81], joined: 60, faa: 'failed', codes: ['PA.I.A.K3', 'PA.I.B.K1b', 'PA.I.E.K1', 'PA.I.B.K3a'] },
  { name: 'Taylor Brooks', read: 0, passed: 0, exams: [], joined: 6 },
  { name: 'Quinn Harper', read: 0, passed: 0, exams: [], joined: 2 },
];
async function seedCohort(env, owner, inst) {
  const T = now(), DAY = 864e5;
  const missPool = ['PA.I.A.K3', 'PA.I.B.K1b', 'PA.I.E.K1', 'PA.I.A.K1', 'PA.I.B.K3a', 'PA.I.E.K4', 'PA.I.A.K5', 'PA.I.B.K2', 'PA.I.E.K3'];
  for (const c of COHORT) {
    const h = await hashPassword(hex(randomBytes(24)));
    const created = T - c.joined * DAY;
    const access = null;   // lifetime access
    const r = await env.DB.prepare('INSERT INTO users (email,name,pw_hash,pw_salt,role,instructor_id,created_at,last_seen,terms_version,terms_accepted_at,pending,active,access_until,practice_owner,practice_profile,guide_ack_at,guide_ack_version) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
      .bind(`practice-${hex(randomBytes(6))}@practice.invalid`, c.name, h.hash, h.salt, 'student', inst.id, created, c.read ? T - Math.min(c.joined, 3) * DAY : null, termsVersion(env), created, 0, 1, access, owner.id, 'cohort', c.ack ? T - 4 * DAY : null, c.ack ? GUIDE_VERSION : null).run();
    const id = r.meta.last_row_id, st = [];
    TASK_IDS.slice(0, c.read).forEach((t, i) => st.push(env.DB.prepare('INSERT INTO lesson_reads (user_id,task_id,read_at) VALUES (?,?,?)').bind(id, t, created + (i + 1) * 3600e3)));
    TASK_IDS.slice(0, c.passed + (c.near || 0)).forEach((t, i) => {
      const ok = i < c.passed, at = created + (i + 1) * 4000e3;
      if (ok && i % 3 === 1) st.push(env.DB.prepare(`INSERT INTO attempts (id,user_id,kind,scope,scope_id,key_json,picks_json,total,correct,pct,missed_json,started_at,finished_at) VALUES (?,?,'quiz','task',?,'[]','[]',5,4,80,?,?,?)`).bind(uid(), id, t, JSON.stringify([missPool[i % missPool.length]]), at - 600e3, at - 300e3));
      st.push(env.DB.prepare(`INSERT INTO attempts (id,user_id,kind,scope,scope_id,key_json,picks_json,total,correct,pct,missed_json,started_at,finished_at) VALUES (?,?,'quiz','task',?,'[]','[]',5,?,?,?,?,?)`)
        .bind(uid(), id, t, ok ? 5 : 4, ok ? 100 : 80, ok ? '[]' : JSON.stringify([missPool[(i + 3) % missPool.length]]), at, at + 300e3));
    });
    c.exams.forEach((pct, i) => { const at = T - (c.exams.length - i) * 3 * DAY, correct = Math.round(pct * 0.6), miss = missPool.slice(0, Math.max(0, 60 - correct)).slice(0, 6);
      st.push(env.DB.prepare(`INSERT INTO attempts (id,user_id,kind,scope,scope_id,key_json,picks_json,total,correct,pct,missed_json,started_at,deadline,finished_at) VALUES (?,?,'exam','full',NULL,'[]','[]',60,?,?,?,?,?,?)`).bind(uid(), id, correct, pct, JSON.stringify(miss), at - 5400e3, at + 1800e3, at)); });
    if (c.cert) st.push(env.DB.prepare('INSERT INTO certificates (cert_no,user_id,name,instructor_name,exam_pct,issued_at) VALUES (?,?,?,?,?,?)').bind('SAMPLE-' + new Date(T).getUTCFullYear() + '-' + makeCode(8).replace('-', ''), id, c.name, inst.name, Math.max(...c.exams), T - 4 * DAY));
    if (c.faa) st.push(env.DB.prepare('UPDATE users SET faa_result=?, faa_result_at=? WHERE id=?').bind(c.faa, T - 2 * DAY, id));
    (c.codes || []).forEach(code => st.push(env.DB.prepare('INSERT INTO review_codes (user_id,code,task_id,created_at,expires_at) VALUES (?,?,?,?,?)').bind(id, code, lessonOfCode(code), T - 2 * DAY + 600e3, REVIEW_OPEN)));
    if (st.length) await env.DB.batch(st);
    for (const q of [c.ask, c.asked].filter(Boolean)) {
      const at = T - (q === c.ask ? 1 : 5) * DAY;
      const qr = await env.DB.prepare('INSERT INTO questions (student_id,task_id,status,created_at,updated_at,student_seen_at) VALUES (?,?,?,?,?,?)').bind(id, q[0], q[2] ? 'answered' : 'open', at, q[2] ? at + 7200e3 : at, at + 9000e3).run();
      const qs = [env.DB.prepare('INSERT INTO question_messages (question_id,user_id,body,created_at) VALUES (?,?,?,?)').bind(qr.meta.last_row_id, id, q[1], at)];
      if (q[2]) qs.push(env.DB.prepare('INSERT INTO question_messages (question_id,user_id,body,created_at) VALUES (?,?,?,?)').bind(qr.meta.last_row_id, inst.id, q[2], at + 7200e3));
      await env.DB.batch(qs);
    }
  }
}
// Switch this browser into a practice account; /practice/return switches back.
async function openAs(env, req, owner, target) {
  const token = hex(randomBytes(32));
  await env.DB.prepare('INSERT INTO sessions (token_hash, user_id, expires_at, return_to) VALUES (?,?,?,?)').bind(await sha256(token), target.id, now() + 864e5, owner.id).run();
  await env.DB.prepare('DELETE FROM sessions WHERE token_hash=?').bind(owner.session_hash).run();
  return json({ ok: true }, 200, { 'set-cookie': cookieHeader(req, token, 86400) });
}
async function practiceInstructors(env, owner) {
  await ensureProfiles(env, owner, 'instructor');
  return (await env.DB.prepare(`SELECT u.id,u.name,u.email,u.created_at,u.last_seen,(SELECT COUNT(*) FROM users s WHERE s.instructor_id=u.id AND s.practice_owner=? AND s.active=1) AS students FROM users u WHERE u.practice_owner=? AND u.role='instructor' ORDER BY u.name`).bind(owner.id, owner.id).all()).results.map(i => ({ ...i, practice: true, active: 1 }));
}
async function practiceList(env, owner, assign, instName) {
  await ensureProfiles(env, owner, 'student');   // the tester's profiles and practice class appear on first visit
  const rows = (await env.DB.prepare(`SELECT id,name,email,active,created_at,last_seen,instructor_id,access_until FROM users WHERE practice_owner=? AND role='student' ORDER BY created_at DESC`).bind(owner.id).all()).results;
  const out = [];
  for (const s of rows) { const pr = await progressFor(env, s.id); const inst = assign[s.id] || s.instructor_id || owner.id;
    out.push({ ...s, instructor_id: inst, instructor_name: instName(inst), beta_link_id: null, practice: true, lessons: pr.req.lessons.done, quizzes: pr.req.quizzes.done, bestExam: pr.req.exam.best, eligible: pr.eligible, certificate: pr.certificate, guideAck: pr.guide.ackAt }); }
  return out;
}
async function deletePracticeOf(env, ownerId, onlyId) {
  // Students first, then instructors (their students move back to the owner).
  const ids = onlyId ? [onlyId] : (await env.DB.prepare(`SELECT id FROM users WHERE practice_owner=? ORDER BY role='instructor'`).bind(ownerId).all()).results.map(r => r.id);
  for (const id of ids) await env.DB.batch([
    env.DB.prepare('UPDATE users SET instructor_id=? WHERE instructor_id=? AND practice_owner=?').bind(ownerId, id, ownerId),
    env.DB.prepare('DELETE FROM question_messages WHERE question_id IN (SELECT id FROM questions WHERE student_id=?)').bind(id),
    env.DB.prepare('DELETE FROM questions WHERE student_id=?').bind(id),
    env.DB.prepare('UPDATE question_messages SET user_id=? WHERE user_id=?').bind(ownerId, id),
    env.DB.prepare('UPDATE invite_codes SET used_by=NULL WHERE used_by=?').bind(id),
    env.DB.prepare('DELETE FROM invite_codes WHERE created_by=?').bind(id),
    env.DB.prepare('UPDATE reactivation_codes SET created_by=? WHERE created_by=?').bind(ownerId, id),
    env.DB.prepare('DELETE FROM lesson_reads WHERE user_id=?').bind(id),
    env.DB.prepare('DELETE FROM flashcards WHERE user_id=?').bind(id),
    env.DB.prepare('DELETE FROM attempts WHERE user_id=?').bind(id),
    env.DB.prepare('DELETE FROM review_codes WHERE user_id=?').bind(id),
    env.DB.prepare('DELETE FROM certificates WHERE user_id=?').bind(id),
    env.DB.prepare('DELETE FROM endorsements WHERE user_id=?').bind(id),
    env.DB.prepare('DELETE FROM reactivation_codes WHERE user_id=?').bind(id),
    env.DB.prepare('DELETE FROM reset_codes WHERE user_id=?').bind(id),
    env.DB.prepare('DELETE FROM sessions WHERE user_id=?').bind(id),
    env.DB.prepare('UPDATE feedback SET user_id=? WHERE user_id=?').bind(ownerId, id),
    env.DB.prepare('DELETE FROM users WHERE id=? AND practice_owner=?').bind(id, ownerId),
  ]);
}
async function practiceRoute(env, req, user, p, m) {
  if (p === '/practice/students' && m === 'POST') {
    const b = await body(req);
    const name = String(b.name || '').trim() ? cleanName(b.name) : 'Practice Student';
    const n = (await env.DB.prepare('SELECT COUNT(*) AS n FROM users WHERE practice_owner=?').bind(user.id).first()).n;
    if (n >= 25) fail(409, 'You have 25 practice students. Delete some before adding more.');
    const h = await hashPassword(hex(randomBytes(24)));
    const email = `practice-${hex(randomBytes(6))}@practice.invalid`;
    const r = await env.DB.prepare('INSERT INTO users (email,name,pw_hash,pw_salt,role,instructor_id,created_at,terms_version,terms_accepted_at,pending,active,access_until,practice_owner) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)')
      .bind(email, name, h.hash, h.salt, 'student', user.id, now(), termsVersion(env), now(), 0, 1, null, user.id).run();
    return json({ id: r.meta.last_row_id });
  }
  if (p === '/practice/instructors' && m === 'POST') {
    const b = await body(req);
    const name = String(b.name || '').trim() ? cleanName(b.name) : 'Practice Instructor';
    const n = (await env.DB.prepare(`SELECT COUNT(*) AS n FROM users WHERE practice_owner=? AND role='instructor'`).bind(user.id).first()).n;
    if (n >= 10) fail(409, 'You have 10 practice instructors. Delete some before adding more.');
    const h = await hashPassword(hex(randomBytes(24)));
    const r = await env.DB.prepare('INSERT INTO users (email,name,pw_hash,pw_salt,role,instructor_id,created_at,terms_version,terms_accepted_at,pending,active,practice_owner) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)')
      .bind(`practice-${hex(randomBytes(6))}@practice.invalid`, name, h.hash, h.salt, 'instructor', null, now(), termsVersion(env), now(), 0, 1, user.id).run();
    return json({ id: r.meta.last_row_id });
  }
  let im = p.match(/^\/(?:practice\/)?instructors\/(\d+)(\/.*)?$/);
  if (im && (await isPracticeOf(env, user, +im[1]))) {
    const t = await env.DB.prepare('SELECT * FROM users WHERE id=?').bind(+im[1]).first();
    const rest = im[2] || '';
    if (rest === '/reset-code' && m === 'POST') return json({ code: 'TEST-' + makeCode().slice(5), expiresAt: now() + RESET_HOURS * 3600e3, email: t.email, practice: true });
    if ((rest === '/remove' || rest === '/delete') && m === 'POST') { await deletePracticeOf(env, user.id, t.id); return json({ ok: true }); }
    if (rest === '/open' && m === 'POST') return openAs(env, req, user, t);
    return null;
  }
  let mm = p.match(/^\/(?:practice\/)?students\/(\d+)(\/.*)?$/);
  if (!mm || !(await isPracticeOf(env, user, +mm[1]))) return null;
  const s = await env.DB.prepare('SELECT * FROM users WHERE id=?').bind(+mm[1]).first();
  const rest = mm[2] || '', practicePath = p.startsWith('/practice/');
  if (!practicePath && rest === '' && m === 'GET') return json(await studentDetail(env, s, { practice: true }));
  if (!practicePath && rest === '/certificate' && m === 'GET') {
    const cert = await env.DB.prepare('SELECT * FROM certificates WHERE user_id=?').bind(s.id).first();
    if (!cert) fail(404, `${s.name} has not been issued a sample certificate yet.`);
    return pdfResponse(await buildCertificatePdf(env, req, cert), `certificate-${cert.cert_no}.pdf`, new URL(req.url).searchParams.get('download') !== '1');
  }
  if (!practicePath && rest === '/reactivation-code' && m === 'POST') {
    const b = await body(req);
    if (!isExpired(s)) fail(409, `${s.name}'s course access is still active. Use "Expire access now" first to test reactivation.`);
    const open = await env.DB.prepare('SELECT code FROM reactivation_codes WHERE user_id=? AND used_at IS NULL AND revoked=0 AND expires_at>?').bind(s.id, now()).first();
    if (open) fail(409, `${s.name} already has an unused reactivation code (${open.code}). Cancel it first if you need to issue a different one.`);
    const code = 'TEST-' + makeCode().slice(5), days = accessDaysFrom(b.accessDays, REACTIVATE_DAYS);
    await env.DB.prepare('INSERT INTO reactivation_codes (code,user_id,created_by,created_at,expires_at,access_days) VALUES (?,?,?,?,?,?)').bind(code, s.id, user.id, now(), now() + REACTIVATE_CODE_DAYS * 864e5, days).run();
    return json({ code, expiresAt: now() + REACTIVATE_CODE_DAYS * 864e5, days, email: s.email });
  }
  if (!practicePath && rest === '/reactivation-code/cancel' && m === 'POST') { await env.DB.prepare('UPDATE reactivation_codes SET revoked=1 WHERE user_id=? AND used_at IS NULL').bind(s.id).run(); return json({ ok: true }); }
  if (!practicePath && rest === '/active' && m === 'POST') { const b = await body(req); await env.DB.prepare('UPDATE users SET active=? WHERE id=?').bind(b.active ? 1 : 0, s.id).run(); return json({ ok: true }); }
  if (!practicePath && rest === '/reset-code' && m === 'POST') return json({ code: 'TEST-' + makeCode().slice(5), expiresAt: now() + RESET_HOURS * 3600e3, email: s.email, practice: true });
  if (!practicePath) return null; // e.g. /assign is handled by the practice data
  if (rest === '/open' && m === 'POST') {
    if (!s.active) fail(409, 'Turn this practice student back on first.');
    return openAs(env, req, user, s);
  }
  if (rest === '/expire' && m === 'POST') { await env.DB.prepare('UPDATE users SET access_until=? WHERE id=?').bind(now() - 60000, s.id).run(); return json({ ok: true }); }
  if (rest === '/restore-access' && m === 'POST') { await env.DB.prepare('UPDATE users SET access_until=? WHERE id=?').bind(now() + ACCESS_DAYS * 864e5, s.id).run(); return json({ ok: true }); }
  if (rest === '/complete' && m === 'POST') {
    const t = now(), stmts = [env.DB.prepare('DELETE FROM attempts WHERE user_id=? AND finished_at IS NULL').bind(s.id)];
    for (const id of TASK_IDS) {
      stmts.push(env.DB.prepare('INSERT OR IGNORE INTO lesson_reads (user_id,task_id,read_at) VALUES (?,?,?)').bind(s.id, id, t));
      stmts.push(env.DB.prepare(`INSERT INTO attempts (id,user_id,kind,scope,scope_id,key_json,picks_json,total,correct,pct,missed_json,started_at,finished_at) VALUES (?,?,'quiz','task',?,'[]','[]',5,5,100,'[]',?,?)`).bind(uid(), s.id, id, t, t));
    }
    stmts.push(env.DB.prepare(`INSERT INTO attempts (id,user_id,kind,scope,scope_id,key_json,picks_json,total,correct,pct,missed_json,started_at,deadline,finished_at) VALUES (?,?,'exam','full',NULL,'[]','[]',60,52,87,'[]',?,?,?)`).bind(uid(), s.id, t, t + 7200e3, t));
    await env.DB.batch(stmts);
    return json({ ok: true });
  }
  if (rest === '/clear' && m === 'POST') {
    await env.DB.batch(['lesson_reads', 'attempts', 'review_codes', 'certificates', 'reactivation_codes', 'flashcards', 'endorsements'].map(tb => env.DB.prepare(`DELETE FROM ${tb} WHERE user_id=?`).bind(s.id))
      .concat([env.DB.prepare('UPDATE users SET guide_ack_at=NULL, guide_ack_version=NULL, access_until=NULL, faa_result=NULL, faa_result_at=NULL WHERE id=?').bind(s.id)]));
    return json({ ok: true });
  }
  if (rest === '/delete' && m === 'POST') { await deletePracticeOf(env, user.id, s.id); return json({ ok: true }); }
  return null;
}
async function studentDetail(env, s, extra = {}) {
  const pr = await progressFor(env, s.id);
  const missRows = await env.DB.prepare(`SELECT missed_json FROM attempts WHERE user_id=? AND finished_at IS NOT NULL AND missed_json IS NOT NULL`).bind(s.id).all();
  const miss = {}; missRows.results.forEach(r => JSON.parse(r.missed_json).forEach(c => { miss[c] = (miss[c] || 0) + 1; }));
  const weak = Object.entries(miss).sort((a, b) => b[1] - a[1]).slice(0, 15).map(([c, n]) => ({ c, n, k: KTEXT[c] || '' }));
  const acc2 = await accessFor(env, s);
  const allReview = (await env.DB.prepare('SELECT code, created_at FROM review_codes WHERE user_id=? ORDER BY created_at DESC LIMIT 200').bind(s.id).all()).results;
  const openCode = await env.DB.prepare('SELECT code, expires_at, access_days FROM reactivation_codes WHERE user_id=? AND used_at IS NULL AND revoked=0 AND expires_at>? ORDER BY created_at DESC LIMIT 1').bind(s.id, now()).first();
  return { student: { id: s.id, name: s.name, email: s.email, active: s.active, created_at: s.created_at, last_seen: s.last_seen, beta: !!s.beta_link_id, faaResult: s.faa_result || null, faaResultAt: s.faa_result_at || null, ...extra }, progress: pr, tasks: TASKS, weak, now: now(),
    access: { ...acc2, reviewHistory: allReview, openReactivationCode: openCode || null },
    endorsements: (await env.DB.prepare('SELECT end_no,kind,student_name,issued_at,revoked_at FROM endorsements WHERE user_id=? ORDER BY issued_at DESC').bind(s.id).all()).results };
}

/* ---------------- account flows ---------------- */
async function setup(req, env) {
  const b = await body(req);
  if (!env.SETUP_TOKEN) fail(400, 'SETUP_TOKEN is not configured on the server.');
  const sup = await env.DB.prepare(`SELECT COUNT(*) AS n FROM users WHERE role='super'`).first();
  if (sup.n > 0) fail(409, 'Setup is already complete.');
  if (!safeEqual(String(b.token || ''), env.SETUP_TOKEN)) fail(403, 'The setup token is not correct.');
  return createAccount(req, env, b, 'super', null);
}
/* ---------------- course sales (Stripe Managed Payments) ----------------
   Stripe is the merchant of record: it takes the payment, collects sales tax, and sends the receipt. The Buy button
   asks this site for a Stripe Checkout page; after paying, the buyer comes back to /?paid=<session id>#/claim and
   creates their account. Stripe's signed webhook also records each order (in case the buyer never comes back) and
   reports refunds, which close the account that came with the order. */
const paymentsMode = env => ['off', 'test', 'live'].includes(env.PAYMENTS_MODE) ? env.PAYMENTS_MODE : 'test';
// Group pricing shown on the public Group pricing page (also used to price requests).
function groupPricing(env) {
  const tiers = GROUP_TIERS.map((t, i) => ({ min: t.min, max: (GROUP_TIERS[i + 1] ? GROUP_TIERS[i + 1].min : GROUP_QUOTE_MIN) - 1, pct: t.pct, perSeat: groupSeatPrice(t.min) }));
  return { base: COURSE_PRICE_USD, min: GROUP_MIN, tiers, quoteMin: GROUP_QUOTE_MIN, contact: env.CONTACT_EMAIL || '' };
}
// Night course answer order: rotated by question number so the right answer is not always first (same idea as the sample test).
function nightOrder(i, k) { const r = (i * 2 + 1) % k; return [...Array(k).keys()].map(j => (j + r) % k); }
// A course certificate in the shape buildCertificatePdf and verifyPage use.
function nightCertView(c) {
  return { cert_no: c.cert_no, name: c.name, instructor_name: c.instructor_name, exam_pct: c.score_pct, issued_at: c.issued_at, course: NIGHT.title, heading: 'Night Operations Certificate',
    lines: [`has completed ${NIGHT.title},`, 'covering the part 107 night and twilight rules, planning, night vision and illusions, and emergencies,', `and passed its final quiz with a score of ${c.score_pct}%.`],
    scoreLabel: 'Final quiz score' };
}
// How a reviewer's name is shown: full name, first name and last initial, or anonymous.
function reviewName(name, style) {
  const parts = String(name || '').trim().split(/\s+/);
  if (style === 'full') return parts.join(' ');
  if (style === 'anonymous') return 'A student of the course';
  return parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0]}.` : parts[0];
}
async function voiceStatus(env, u) {
  if (u.role !== 'student') return null;
  const t = await env.DB.prepare('SELECT status, rating FROM testimonials WHERE user_id=?').bind(u.id).first();
  const sv = await env.DB.prepare('SELECT updated_at FROM surveys WHERE user_id=?').bind(u.id).first();
  return { testimonial: t || null, survey: !!sv };
}
/* ----- group checkout links ----- */
// Who may sell group access: real instructors and the super instructor (not practice profiles or beta testers).
const groupSeller = u => isStaff(u) && !isSandboxUser(u) && !u.practice_owner;
// Group sales follow course sales: open when sales are live; while testing, only the super instructor can try them.
const groupSalesOpen = (env, u) => { const mode = paymentsMode(env); return mode === 'live' ? keyIsLive(env) : mode === 'test' && u && u.role === 'super'; };
async function myGroups(env, user, url) {
  if (!groupSeller(user)) fail(403, 'Group sales are for instructors.');
  const sup = user.role === 'super', site = (env.SITE_URL || url.origin).replace(/\/$/, '');
  const orders = (await env.DB.prepare(`SELECT o.*, u.name AS instructor_name, pu.status AS pay_status FROM group_orders o JOIN users u ON u.id=o.instructor_id LEFT JOIN purchases pu ON pu.order_id=o.session_id WHERE o.status<>'canceled'${sup ? '' : ' AND o.instructor_id=?'} ORDER BY o.status='paid', o.created_at DESC LIMIT 200`).bind(...(sup ? [] : [user.id])).all()).results;
  const groups = sup ? [] : (await env.DB.prepare(`SELECT code, org, contact_name, contact_email, seats, used, closed_at, created_at, leader_token FROM groups WHERE instructor_id=? OR sold_by=? ORDER BY created_at DESC`).bind(user.id, user.id).all()).results;
  const requests = sup ? [] : (await env.DB.prepare(`SELECT id, org, name, email, phone, seats, message, status, created_at FROM group_requests WHERE ref_id=? ORDER BY status='done', created_at DESC LIMIT 100`).bind(user.id).all()).results;
  return json({ open: groupSalesOpen(env, user), pricing: groupPricing(env), refundDays: REFUND_DAYS, site,
    orders: orders.map(o => ({ id: o.id, org: o.org, contactName: o.contact_name, contactEmail: o.contact_email, seats: o.seats, perSeat: o.per_seat_cents, total: o.per_seat_cents * o.seats, addTo: o.add_to, status: o.status, createdAt: o.created_at, paidAt: o.paid_at, groupCode: o.group_code, refunded: o.pay_status === 'refunded', link: `${site}/#/gpay/${o.token}`, instructor: o.instructor_name, mine: o.instructor_id === user.id })),
    groups: groups.map(g => ({ code: g.code, org: g.org, contactName: g.contact_name, contactEmail: g.contact_email, seats: g.seats, used: g.used, closed: !!g.closed_at, createdAt: g.created_at, joinLink: `${site}/join/${g.code}`, leaderLink: g.leader_token ? `${site}/#/lead/${g.leader_token}` : null })),
    requests: requests.map(r => ({ ...r, perSeat: groupSeatPrice(r.seats), quote: r.seats >= GROUP_QUOTE_MIN })) });
}
async function makeGroupOrder(req, env, user, url) {
  if (!groupSeller(user)) fail(403, 'Group sales are for instructors.');
  if (!groupSalesOpen(env, user)) fail(409, 'Group checkout links open when course sales are live.');
  const b = await body(req), sup = user.role === 'super', n = parseInt(b.seats, 10);
  let org = String(b.org || '').trim().slice(0, 120), cname = String(b.contactName || '').trim().slice(0, 80), email = String(b.contactEmail || '').trim().toLowerCase(), addTo = null, total = n;
  if (b.addTo) {
    const g = await env.DB.prepare('SELECT * FROM groups WHERE code=?').bind(normCode(b.addTo)).first();
    if (!g || (!sup && g.instructor_id !== user.id && g.sold_by !== user.id)) fail(404, 'That group was not found.');
    if (g.closed_at) fail(400, 'That group link is closed. Ask the course owner to reopen it first.');
    if (!(n >= 1 && n <= 1000)) fail(400, 'Enter how many seats to add, from 1 to 1,000.');
    addTo = g.code; org = g.org; cname = cname || g.contact_name || ''; email = email || String(g.contact_email || '').toLowerCase(); total = g.seats + n;
  } else {
    if (org.length < 2) fail(400, 'Enter the organization name.');
    if (sup ? !(n >= 1 && n <= 1000) : !(n >= GROUP_MIN && n < GROUP_QUOTE_MIN)) fail(400, sup ? 'Seats must be a number from 1 to 1,000.' : `Group checkout links are for ${GROUP_MIN} to ${GROUP_QUOTE_MIN - 1} people. For ${GROUP_QUOTE_MIN} or more, ask the course owner for a quote.`);
  }
  if (!sup && total >= GROUP_QUOTE_MIN) fail(400, `That makes the group ${total} people. Groups of ${GROUP_QUOTE_MIN} or more are priced by quote, so ask the course owner.`);
  if (!validEmail(email)) fail(400, 'Enter the coordinator\'s email. Stripe sends the receipt there, and it lets them check their seats later.');
  // The price per seat comes from the group price list (by the group's new size). Only the super instructor may set a quoted price.
  let per = groupSeatPrice(total) * 100;
  if (sup && b.perSeat != null && String(b.perSeat).trim() !== '') { const q = Math.round(parseFloat(String(b.perSeat).replace(/[$,]/g, '')) * 100);
    if (!(q >= 100 && q <= COURSE_PRICE_USD * 100)) fail(400, `A quoted price must be from $1 to $${COURSE_PRICE_USD} per person.`); per = q; }
  let reqId = null;
  if (b.requestId) { const r = await env.DB.prepare('SELECT id, ref_id FROM group_requests WHERE id=?').bind(+b.requestId).first(); if (r && (sup || r.ref_id === user.id)) reqId = r.id; }
  const token = hex(randomBytes(16));
  const r = await env.DB.prepare('INSERT INTO group_orders (token,instructor_id,org,contact_name,contact_email,seats,per_seat_cents,add_to,request_id,created_at) VALUES (?,?,?,?,?,?,?,?,?,?)')
    .bind(token, user.id, org, cname || null, email, n, per, addTo, reqId, now()).run();
  const site = (env.SITE_URL || url.origin).replace(/\/$/, '');
  return json({ id: r.meta.last_row_id, link: `${site}/#/gpay/${token}`, org, seats: n, perSeat: per, total: per * n, addTo });
}
// The coordinator's private checkout page: what they are buying, then (once paid) their group link and leader link.
async function groupPayInfo(env, token, url) {
  let o = await env.DB.prepare('SELECT * FROM group_orders WHERE token=?').bind(token).first();
  if (!o) fail(404, 'This checkout link is not valid. Ask the instructor who sent it for a new one.');
  // Back from Stripe: check the payment right away, so the page works even if Stripe's notice has not arrived yet.
  const sid = url.searchParams.get('session') || '';
  if (o.status === 'open' && /^cs_(test|live)_[A-Za-z0-9]{10,200}$/.test(sid)) {
    try { const s = await stripeApi(env, 'GET', '/checkout/sessions/' + sid); if ((s.metadata || {}).kind === 'group' && +(s.metadata || {}).go === o.id) await recordSession(env, s); } catch {}
    o = await env.DB.prepare('SELECT * FROM group_orders WHERE id=?').bind(o.id).first();
  }
  const inst = await env.DB.prepare('SELECT name FROM users WHERE id=?').bind(o.instructor_id).first();
  const out = { org: o.org, contactName: o.contact_name, seats: o.seats, perSeat: o.per_seat_cents, total: o.per_seat_cents * o.seats, add: !!o.add_to, status: o.status,
    instructor: inst ? inst.name : '', refundDays: REFUND_DAYS, regular: COURSE_PRICE_USD * 100, open: paymentsMode(env) !== 'off' };
  if (o.status === 'paid' && o.group_code) {
    const g = await env.DB.prepare('SELECT code, seats, used, leader_token, closed_at FROM groups WHERE code=?').bind(o.group_code).first();
    if (g) { const site = (env.SITE_URL || url.origin).replace(/\/$/, ''); out.group = { code: g.code, seats: g.seats, used: g.used, closed: !!g.closed_at, joinLink: `${site}/join/${g.code}`, leaderLink: g.leader_token ? `${site}/#/lead/${g.leader_token}` : null }; }
  }
  return json(out);
}
let PRICE_INFO = null;   // the course's Stripe price: its product and tax behavior, read once per Worker instance
async function groupPayCheckout(env, token, url) {
  const o = await env.DB.prepare('SELECT * FROM group_orders WHERE token=?').bind(token).first();
  if (!o) fail(404, 'This checkout link is not valid. Ask the instructor who sent it for a new one.');
  if (o.status === 'paid') fail(409, 'This order is already paid. Reload the page to see your group link.');
  if (o.status !== 'open') fail(409, 'This checkout link was canceled. Ask the instructor who sent it for a new one.');
  if (paymentsMode(env) === 'off' || !env.STRIPE_SECRET_KEY || !env.STRIPE_PRICE_ID) fail(503, 'Course sales are not open right now.');
  try { if (!PRICE_INFO) { const pr = await stripeApi(env, 'GET', '/prices/' + env.STRIPE_PRICE_ID); PRICE_INFO = { product: typeof pr.product === 'string' ? pr.product : pr.product.id, tax: pr.tax_behavior && pr.tax_behavior !== 'unspecified' ? pr.tax_behavior : null }; } }
  catch { fail(502, 'The checkout page could not be opened. Try again in a moment.'); }
  const site = (env.SITE_URL || url.origin).replace(/\/$/, '');
  const params = email => ({ mode: 'payment', managed_payments: { enabled: true },
    line_items: [{ price_data: { currency: 'usd', product: PRICE_INFO.product, unit_amount: o.per_seat_cents, tax_behavior: PRICE_INFO.tax }, quantity: o.seats }],
    customer_email: email || null, success_url: `${site}/?gpaid={CHECKOUT_SESSION_ID}#/gpay/${token}`, cancel_url: `${site}/#/gpay/${token}`,
    metadata: { app: 'pilotgs', kind: 'group', go: String(o.id) } });
  let s;
  try { s = await stripeApi(env, 'POST', '/checkout/sessions', params(o.contact_email)); }
  catch (e) { try { s = await stripeApi(env, 'POST', '/checkout/sessions', params(null)); } catch { fail(502, 'The checkout page could not be opened. Try again in a moment.'); } }
  return json({ url: s.url });
}
// A paid group checkout: record the sale (credited to the instructor who made the link), then make the group or add the seats.
// Safe to call more than once for the same session.
async function recordGroupSession(env, s) {
  const o = await env.DB.prepare('SELECT * FROM group_orders WHERE id=?').bind(+(s.metadata || {}).go || 0).first();
  if (!o) return null;
  const t = now(), cd = s.customer_details || {};
  const seller = await env.DB.prepare('SELECT * FROM users WHERE id=?').bind(o.instructor_id).first();
  const credit = seller && seller.role === 'instructor' && !seller.practice_owner ? seller : null;   // the super instructor earns no commission
  const subtotal = Number.isFinite(+s.amount_subtotal) ? +s.amount_subtotal : null;
  const commission = credit && !credit.commission_opt_out && subtotal != null ? Math.round(subtotal * (credit.commission_pct ?? COMMISSION_PCT) / 100) : null;
  // Adds to the order's existing group (an "add seats" order, or a second payment on an order already paid), or makes a new one.
  let code = o.add_to || o.group_code, isNew = !code;
  if (isNew) for (let i = 0; i < 5; i++) { code = normCode('G' + makeCode(9).replace(/[^A-Z0-9]/g, '').slice(0, 9));
    if (!(await env.DB.prepare('SELECT 1 FROM groups WHERE code=? UNION SELECT 1 FROM invite_codes WHERE code=?').bind(code, code).first())) break; }
  const ins = await env.DB.prepare(`INSERT OR IGNORE INTO purchases (order_id,order_number,email,name,product_name,variant_id,total_usd,affiliate_id,instructor_id,test_mode,status,created_at,updated_at,payment_intent,subtotal_cents,referrer_id,commission_cents,referrer_source,group_code,seats,claimed_at)
    SELECT ?, COALESCE(MAX(order_number),1000)+1, ?, ?, ?, ?, ?, NULL, ?, ?, 'paid', ?, ?, ?, ?, ?, ?, ?, ?, ?, ? FROM purchases`)
    .bind(s.id, String(cd.email || o.contact_email || '').toLowerCase(), cd.name || o.contact_name || null, `Group access: ${o.seats} seat${o.seats === 1 ? '' : 's'} (${o.org})`, env.STRIPE_PRICE_ID || null,
      Number.isFinite(+s.amount_total) ? +s.amount_total : null, o.instructor_id, s.livemode ? 0 : 1, (s.created || t / 1000) * 1000, t,
      typeof s.payment_intent === 'string' ? s.payment_intent : (s.payment_intent && s.payment_intent.id) || null, subtotal, credit ? credit.id : null, commission, credit ? 'group' : null, code, o.seats, t).run();
  const pur = await env.DB.prepare('SELECT * FROM purchases WHERE order_id=?').bind(s.id).first();
  if (!ins.meta.changes) return pur;
  if (isNew) await env.DB.prepare('INSERT INTO groups (code,org,contact_name,contact_email,seats,instructor_id,order_number,note,created_by,created_at,leader_token,sold_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)')
    .bind(code, o.org, o.contact_name, o.contact_email, o.seats, o.instructor_id, pur.order_number, 'Paid by group checkout link', o.instructor_id, t, hex(randomBytes(16)), o.instructor_id).run();
  else await env.DB.prepare('UPDATE groups SET seats=seats+? WHERE code=?').bind(o.seats, code).run();
  await env.DB.prepare(`UPDATE group_orders SET status='paid', session_id=COALESCE(session_id, ?), group_code=?, paid_at=COALESCE(paid_at, ?) WHERE id=?`).bind(s.id, code, t, o.id).run();
  if (o.request_id) await env.DB.prepare(`UPDATE group_requests SET status='done' WHERE id=?`).bind(o.request_id).run();
  await quietly(async () => {
    const tag = pur.test_mode ? ' (test)' : '', what = `${o.seats} seat${o.seats === 1 ? '' : 's'} for ${o.org}`;
    await alertOwner(env, `New group sale #${pur.order_number}${tag}`, [`Order #${pur.order_number}${tag} paid for ${what}${o.add_to ? ' (added to their group)' : ''}.`, `Checkout link made by ${seller ? seller.name : 'an instructor'}.`], '/#/purchases');
    if (credit && commission != null) await checkW9Thresholds(env, await commissionSummary(env, credit.id));
    if (credit) await alertUser(env, credit, 'A group paid through your checkout link', [`${o.org} paid for ${o.seats} seat${o.seats === 1 ? '' : 's'} (order #${pur.order_number}${tag}). ${o.add_to ? 'The seats were added to their group.' : 'Their group is ready, and the people who join with it are your students.'}`, commission != null ? `Your commission of $${(commission / 100).toFixed(2)} is owed once the ${REFUND_DAYS}-day refund window passes.` : 'You chose not to receive commissions, so this sale earns none.'], '/#/mygroups');
  });
  return pur;
}
// The group leader's view: each member's course progress. Shared only by the secret link; no sign-in.
async function groupLeaderView(env, token) {
  const g = await env.DB.prepare('SELECT * FROM groups WHERE leader_token=?').bind(token).first();
  if (!g) fail(404, 'This group leader link is not valid. Ask for a new one.');
  const rows = (await env.DB.prepare(`SELECT u.id, u.name, u.created_at, u.last_seen, u.active, u.faa_result, u.faa_result_at FROM users u WHERE u.group_code=? AND u.role='student' ORDER BY u.name`).bind(g.code).all()).results;
  const students = [];
  for (const u of rows) { const pr = await progressFor(env, u.id);
    students.push({ name: u.name, joined: u.created_at, lastSeen: u.last_seen, active: !!u.active, lessons: pr.req.lessons.done, quizzes: pr.req.quizzes.done,
      bestExam: pr.req.exam.best, examMin: COMPLETION.examMinPct, complete: !!pr.eligible, certificate: pr.certificate ? pr.certificate.issued_at : null, faa: u.faa_result || null, faaAt: u.faa_result_at || null }); }
  return json({ org: g.org, seats: g.seats, used: g.used, closed: !!g.closed_at, totalTasks: TASK_IDS.length, students, now: now() });
}
// "Ask a question" from the start page, before buying. Stored for every instructor to see; answered at a private link.
async function visitorQuestion(req, env) {
  const b = await body(req);
  if (b.website) return json({ ok: true, token: hex(randomBytes(16)) });   // hidden field: bots only
  const name = String(b.name || '').trim().slice(0, 80), email = String(b.email || '').trim().toLowerCase(), q = String(b.question || '').trim().slice(0, 3000);
  if (name.length < 2) fail(400, 'Enter your name.');
  if (email && !validEmail(email)) fail(400, 'Enter a valid email address, or leave it blank.');
  if (q.length < 5) fail(400, 'Type your question.');
  const ip = req.headers.get('cf-connecting-ip') || '', ipHash = ip ? hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('vq:' + ip)))).slice(0, 32) : null;
  if (ipHash) { const r = await env.DB.prepare('SELECT COUNT(*) AS n FROM visitor_questions WHERE ip_hash=? AND created_at>?').bind(ipHash, now() - 3600e3).first();
    if (r.n >= 5) fail(429, 'You have sent several questions in the last hour. We will answer those first.'); }
  const token = hex(randomBytes(16));
  await env.DB.prepare('INSERT INTO visitor_questions (token,name,email,question,ip_hash,created_at) VALUES (?,?,?,?,?,?)').bind(token, name, email || null, q, ipHash, now()).run();
  await quietly(() => alertStaff(env, 'New visitor question', [`${name} asked a question on the start page:`, q.length > 400 ? q.slice(0, 400) + '…' : q, 'Answer it under Manage > Student Questions > Visitor questions.'], '/#/questions'));
  return json({ ok: true, token });
}
async function groupRequest(req, env) {
  const b = await body(req);
  if (b.website) return json({ ok: true });   // hidden field: filled in only by bots
  const org = String(b.org || '').trim().slice(0, 120), name = String(b.name || '').trim().slice(0, 80), email = String(b.email || '').trim().toLowerCase();
  const phone = String(b.phone || '').trim().slice(0, 30), seats = parseInt(b.seats, 10), message = String(b.message || '').trim().slice(0, 2000);
  if (org.length < 2) fail(400, 'Enter your organization\'s name.');
  if (name.length < 2) fail(400, 'Enter your name.');
  if (!validEmail(email)) fail(400, 'Enter a valid email address.');
  if (!(seats >= GROUP_MIN && seats <= 5000)) fail(400, `Group pricing starts at ${GROUP_MIN} people. Enter how many people need access.`);
  const ip = req.headers.get('cf-connecting-ip') || '', ipHash = ip ? hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('grp:' + ip)))).slice(0, 32) : null;
  if (ipHash) { const r = await env.DB.prepare('SELECT COUNT(*) AS n FROM group_requests WHERE ip_hash=? AND created_at>?').bind(ipHash, now() - 3600e3).first();
    if (r.n >= 5) fail(429, 'Several requests have already been sent from here. We will be in touch soon.'); }
  // A visitor who came through an instructor's share link: the request is that instructor's to answer and sell.
  const ref = typeof b.ref === 'string' && /^[a-z0-9-]{2,40}$/.test(b.ref) ? await env.DB.prepare(`SELECT * FROM users WHERE share_slug=? AND role='instructor' AND active=1 AND practice_owner IS NULL`).bind(b.ref).first() : null;
  await env.DB.prepare('INSERT INTO group_requests (org,name,email,phone,seats,message,ip_hash,created_at,ref_id) VALUES (?,?,?,?,?,?,?,?,?)').bind(org, name, email, phone || null, seats, message || null, ipHash, now(), ref ? ref.id : null).run();
  await quietly(() => alertOwner(env, `Group request: ${org}`, [`${org} asked about group access for ${seats} people.`, ref ? `They came through ${ref.name}'s share link, so it is listed in ${ref.name.split(' ')[0]}'s Groups page too.` : 'No instructor link.', 'See it under Manage > Purchases > Group purchases.'], '/#/purchases'));
  if (ref) await quietly(() => alertUser(env, ref, `Group request: ${org}`, [`${org} asked about group access for ${seats} people after coming through your share link.`, 'Open Groups to make them a checkout link.'], '/#/mygroups'));
  return json({ ok: true, perSeat: groupSeatPrice(seats), quote: seats >= GROUP_QUOTE_MIN });
}
function publicPayments(env) {
  const mode = paymentsMode(env), ready = !!(env.STRIPE_SECRET_KEY && env.STRIPE_PRICE_ID) && /^(sk|rk)_live_/.test(env.STRIPE_SECRET_KEY), live = mode === 'live' && ready;
  return { mode: live ? 'live' : mode === 'off' ? 'off' : 'test', provider: 'stripe', price: live ? (env.COURSE_PRICE || '') : '' };
}
async function hmacHex(secret, text) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(text))));
}
// Stripe's API takes form-encoded bodies with bracketed keys: line_items[0][price]=...
function stripeForm(obj, prefix = '', out = new URLSearchParams()) {
  for (const [k, v] of Object.entries(obj)) {
    if (v == null) continue;
    const key = prefix ? `${prefix}[${k}]` : k;
    if (typeof v === 'object') stripeForm(v, key, out); else out.append(key, String(v));
  }
  return out;
}
async function stripeApi(env, method, path, params) {
  if (!env.STRIPE_SECRET_KEY) fail(503, 'Course sales are not set up yet.');
  const init = { method, headers: { authorization: 'Bearer ' + env.STRIPE_SECRET_KEY } };
  let target = 'https://api.stripe.com/v1' + path;
  if (params && method === 'GET') target += '?' + stripeForm(params);
  else if (params) { init.body = stripeForm(params); init.headers['content-type'] = 'application/x-www-form-urlencoded'; }
  const r = await fetch(target, init), d = await r.json().catch(() => ({}));
  if (!r.ok) { console.error('stripe', method, path, r.status, d.error && d.error.message); const e = new Error((d.error && d.error.message) || 'Stripe error'); e.stripeStatus = r.status; e.stripeCode = d.error && d.error.code; throw e; }
  return d;
}
const keyIsLive = env => /^(sk|rk)_live_/.test(env.STRIPE_SECRET_KEY || '');
// The instructor credited with a sale: the one whose share link the buyer came through, or else the super instructor.
async function saleInstructor(env, refSlug) {
  if (refSlug && /^[a-z0-9-]{2,40}$/.test(refSlug)) {
    const a = await env.DB.prepare(`SELECT id FROM users WHERE share_slug=? AND role IN ('instructor','super') AND active=1 AND practice_owner IS NULL`).bind(refSlug).first();
    if (a) return a.id;
  }
  const sup = await env.DB.prepare(`SELECT id FROM users WHERE role='super' AND active=1 AND practice_owner IS NULL ORDER BY id LIMIT 1`).first();
  return sup ? sup.id : null;
}
// Buy button: make a Stripe Checkout page for one seat. Live mode: anyone. Test mode: only the super instructor (preview).
async function startCheckout(req, env, url) {
  const mode = paymentsMode(env), b = await body(req);
  if (mode === 'off') fail(403, 'Course sales are not open.');
  if (mode === 'test') { const u = await currentUser(env, req); if (!u || u.role !== 'super' || u.practice_owner) fail(403, 'Course sales are not open yet.'); }
  if (!env.STRIPE_SECRET_KEY || !env.STRIPE_PRICE_ID) fail(503, 'Course sales are not set up yet.');
  if (mode === 'live' && !keyIsLive(env)) fail(503, 'Course sales are not set up yet.');
  const ref = typeof b.ref === 'string' && /^[a-z0-9-]{2,40}$/.test(b.ref) ? b.ref : null;
  try {
    const s = await stripeApi(env, 'POST', '/checkout/sessions', {
      mode: 'payment', line_items: [{ price: env.STRIPE_PRICE_ID, quantity: 1 }], managed_payments: { enabled: true },
      success_url: `${url.origin}/?paid={CHECKOUT_SESSION_ID}#/claim`, cancel_url: `${url.origin}/`,
      metadata: { app: 'pilotgs', ref } });
    return json({ url: s.url });
  } catch (e) { fail(502, 'The checkout page could not be opened. Try again in a moment.'); }
}
// Save a paid Checkout Session as an order (safe to call more than once for the same session).
async function recordSession(env, s) {
  if (!s || s.object !== 'checkout.session' || (s.metadata || {}).app !== 'pilotgs') return null;
  if (!['paid', 'no_payment_required'].includes(s.payment_status)) return null;
  if ((s.metadata || {}).kind === 'group') return recordGroupSession(env, s);
  const t = now(), cd = s.customer_details || {}, ref = (s.metadata || {}).ref || null;
  // An instructor (not the super instructor) whose share link brought the sale earns a commission on the pre-tax price.
  const referrer = ref && /^[a-z0-9-]{2,40}$/.test(ref) ? await env.DB.prepare(`SELECT id, commission_pct, commission_opt_out FROM users WHERE share_slug=? AND role='instructor' AND active=1 AND practice_owner IS NULL`).bind(ref).first() : null;
  const subtotal = Number.isFinite(+s.amount_subtotal) ? +s.amount_subtotal : null;
  const commission = referrer && !referrer.commission_opt_out && subtotal != null ? Math.round(subtotal * (referrer.commission_pct ?? COMMISSION_PCT) / 100) : null;
  const ins = await env.DB.prepare(`INSERT OR IGNORE INTO purchases (order_id,order_number,email,name,product_name,variant_id,total_usd,affiliate_id,instructor_id,test_mode,status,created_at,updated_at,payment_intent,subtotal_cents,referrer_id,commission_cents,referrer_source)
    SELECT ?, COALESCE(MAX(order_number),1000)+1, ?, ?, ?, ?, ?, NULL, ?, ?, 'paid', ?, ?, ?, ?, ?, ?, ? FROM purchases`)
    .bind(s.id, String(cd.email || '').toLowerCase(), cd.name || null, (env.SCHOOL_NAME || BRAND), env.STRIPE_PRICE_ID || null,
      Number.isFinite(+s.amount_total) ? +s.amount_total : null, await saleInstructor(env, ref), s.livemode ? 0 : 1, (s.created || t / 1000) * 1000, t,
      typeof s.payment_intent === 'string' ? s.payment_intent : (s.payment_intent && s.payment_intent.id) || null, subtotal, referrer ? referrer.id : null, commission, referrer ? 'link' : null).run();
  if (ins.meta.changes) await quietly(async () => {
    const p = await env.DB.prepare('SELECT order_number, test_mode FROM purchases WHERE order_id=?').bind(s.id).first(), tag = p.test_mode ? ' (test)' : '';
    await alertOwner(env, `New sale #${p.order_number}${tag}`, [`Order #${p.order_number}${tag} was paid${cd.name ? ' by ' + String(cd.name).split(/\s+/)[0] : ''}.`, referrer ? 'It came through an instructor\'s share link.' : 'No instructor link.'], '/#/purchases');
    if (referrer && commission != null) await checkW9Thresholds(env, await commissionSummary(env, referrer.id));
    if (referrer) await alertUser(env, await env.DB.prepare('SELECT * FROM users WHERE id=?').bind(referrer.id).first(), 'A sale through your link', [`Someone bought the course after coming through your share link (order #${p.order_number}${tag}).`, commission != null ? `Your commission of $${(commission / 100).toFixed(2)} is owed once the ${REFUND_DAYS}-day refund window passes.` : 'You chose not to receive commissions, so this sale earns none.'], '/#/sharekit');
    if (anyoneMode(env) && cd.email) await sendMail(env, String(cd.email), 'Finish setting up your account', ['Thanks for buying the course. If you closed the page before choosing your password, use the button below to finish setting up your account.'], `/?paid=${s.id}#/claim`);
  });
  return env.DB.prepare('SELECT * FROM purchases WHERE order_id=?').bind(s.id).first();
}
// Commissions for one instructor (or all), for orders in the current sales mode (test orders while testing).
//   pending: paid, still inside the refund window    owed: window passed, not paid yet
//   paid: included in a payout                         void: refunded before it was paid (nothing owed)
//   clawback: refunded after it was paid; taken off the next payout
// Payment apps only: no checks (no mailing addresses are kept) and no bank accounts.
const PAYOUT_METHODS = { zelle: 'Zelle', paypal: 'PayPal', venmo: 'Venmo', cashapp: 'Cash App' };
function commissionState(p, t) {
  if (p.status === 'refunded') return p.commission_payout_id ? (p.clawback_payout_id ? 'clawed' : 'clawback') : 'void';
  if (p.commission_payout_id) return 'paid';
  return t < p.created_at + REFUND_DAYS * 864e5 ? 'pending' : 'owed';
}
async function commissionSummary(env, instructorId) {
  const test = paymentsMode(env) === 'live' ? 0 : 1, t = now();
  const rows = (await env.DB.prepare(`SELECT p.order_number, p.order_id, p.created_at, p.status, p.subtotal_cents, p.commission_cents, p.commission_payout_id, p.clawback_payout_id, p.referrer_id, p.name, p.seats, g.org AS group_org
    FROM purchases p LEFT JOIN groups g ON g.code=p.group_code WHERE p.referrer_id IS NOT NULL AND p.commission_cents IS NOT NULL AND p.test_mode=?${instructorId ? ' AND p.referrer_id=?' : ''} ORDER BY p.created_at DESC`)
    .bind(...(instructorId ? [test, instructorId] : [test])).all()).results;
  const by = {};
  for (const r of rows) {
    const st = commissionState(r, t), b = by[r.referrer_id] = by[r.referrer_id] || { sales: 0, pending: 0, owed: 0, clawback: 0, items: [] };
    b.sales += r.status === 'refunded' ? 0 : 1;
    if (st === 'pending') b.pending += r.commission_cents;
    if (st === 'owed') b.owed += r.commission_cents;
    if (st === 'clawback') b.clawback += r.commission_cents;
    b.items.push({ order: r.order_number, at: r.created_at, state: st, cents: r.commission_cents, subtotal: r.subtotal_cents, firstName: String(r.name || '').split(/\s+/)[0] || '', earnedAt: r.created_at + REFUND_DAYS * 864e5, group: r.group_org ? { org: r.group_org, seats: r.seats } : null });
  }
  const paid = (await env.DB.prepare(`SELECT instructor_id, COALESCE(SUM(amount_cents),0) AS c FROM commission_payouts WHERE test_mode=?${instructorId ? ' AND instructor_id=?' : ''} GROUP BY instructor_id`).bind(...(instructorId ? [test, instructorId] : [test])).all()).results;
  for (const p of paid) (by[p.instructor_id] = by[p.instructor_id] || { sales: 0, pending: 0, owed: 0, clawback: 0, items: [] }).paidTotal = p.c;
  // Paid so far this calendar year (site time zone), for the 1099-NEC / W-9 threshold.
  const yr = new Date().toLocaleString('en-US', { timeZone: env.TIMEZONE || 'America/New_York', year: 'numeric' }), yStart = Date.parse(yr + '-01-01T05:00:00Z');   // midnight Jan 1, Eastern Standard Time
  const ytd = (await env.DB.prepare(`SELECT instructor_id, COALESCE(SUM(amount_cents),0) AS c FROM commission_payouts WHERE test_mode=? AND paid_at>=?${instructorId ? ' AND instructor_id=?' : ''} GROUP BY instructor_id`).bind(...(instructorId ? [test, yStart, instructorId] : [test, yStart])).all()).results;
  for (const p of ytd) (by[p.instructor_id] = by[p.instructor_id] || { sales: 0, pending: 0, owed: 0, clawback: 0, items: [] }).paidYear = p.c;
  for (const b of Object.values(by)) { b.paidTotal = b.paidTotal || 0; b.paidYear = b.paidYear || 0; b.due = b.owed - b.clawback; b.w9Threshold = W9_THRESHOLD_CENTS; b.year = +yr;
    b.w9Due = b.due > 0 && b.paidYear + b.due >= W9_THRESHOLD_CENTS;
    // Earned toward this year's threshold: paid this year plus everything owed or still in the refund window.
    b.earnedYear = b.paidYear + Math.max(0, b.due) + b.pending;
    b.w9Level = b.earnedYear >= W9_THRESHOLD_CENTS ? 2 : b.earnedYear >= W9_THRESHOLD_CENTS * 0.75 ? 1 : 0; }
  return { test: !!test, rate: COMMISSION_PCT, refundDays: REFUND_DAYS, by };
}
// Email alerts to every staff member who turned them on (visitor questions go to all instructors).
async function alertStaff(env, subject, lines, link) {
  const rows = (await env.DB.prepare(`SELECT * FROM users WHERE role IN ('super','instructor') AND active=1 AND practice_owner IS NULL AND email_alerts=1`).all()).results;
  for (const u of rows) await alertUser(env, u, subject, lines, link);
}
// Alerts must never break the action that caused them.
async function quietly(f) { try { await f(); } catch (e) { console.error('alert failed', e && e.message); } }
// Avalara W-9: request it automatically once an instructor's next payment would reach the 1099-NEC threshold, and
// mark "W-9 on file" when Avalara says it was signed. Returns an error message for the owner's page, or null.
async function syncW9(env, u, w9Due) {
  if (!avalaraReady(env) || u.role !== 'instructor' || u.w9_received_at || u.commission_opt_out) return null;
  try {
    if (u.avalara_w9_id) {
      const st = await w9Status(env, u.avalara_w9_id);
      if (st.signedAt) { await env.DB.prepare('UPDATE users SET w9_received_at=?, w9_tin_status=? WHERE id=?').bind(st.signedAt, st.tinStatus, u.id).run();
        await quietly(() => alertOwner(env, `${u.name}'s W-9 is complete`, [`${u.name} completed their W-9 in Avalara${st.tinStatus ? ' (IRS name and number check: ' + st.tinStatus + ')' : ''}. Their held payment can be recorded now.`], '/#/purchases')); }
      else if (st.tinStatus) await env.DB.prepare('UPDATE users SET w9_tin_status=? WHERE id=?').bind(st.tinStatus, u.id).run();
    } else if (w9Due && u.tax_ack_at) {
      const id = await requestW9(env, u);
      await env.DB.prepare('UPDATE users SET avalara_w9_id=?, w9_requested_at=? WHERE id=?').bind(id, now(), u.id).run();
      await quietly(() => alertUser(env, u, 'Please complete your W-9', ['Your course commissions this year have reached the $2,000 Form 1099-NEC threshold.', 'Avalara, the course\'s tax-form service, emailed you a separate secure link to fill out your W-9. Your next payment is held until it is done. Never send your Social Security number by email.'], '/#/sharekit'));
    }
    return null;
  } catch (e) { return e.message; }
}
// Warn the owner once when an instructor's commissions for the year pass 75% of the W-9 threshold, and once when
// they reach it. Checked after each sale and whenever the owner opens Purchases.
async function checkW9Thresholds(env, sum) {
  for (const [id, d] of Object.entries(sum.by)) {
    if (!d.w9Level) continue;
    const u = await env.DB.prepare('SELECT * FROM users WHERE id=?').bind(+id).first();
    if (!u || u.commission_opt_out || u.w9_received_at) continue;
    const lvl = u.w9_warn_year === d.year ? u.w9_warn_level : 0;
    if (d.w9Level <= lvl) continue;
    await env.DB.prepare('UPDATE users SET w9_warn_year=?, w9_warn_level=? WHERE id=?').bind(d.year, d.w9Level, u.id).run();
    const amt = '$' + (d.earnedYear / 100).toFixed(2), lim = '$' + (W9_THRESHOLD_CENTS / 100).toLocaleString('en-US');
    await quietly(() => alertOwner(env, d.w9Level === 2 ? `W-9 needed: ${u.name} reached ${lim}` : `Heads up: ${u.name} is nearing ${lim}`,
      d.w9Level === 2 ? [`${u.name}'s commissions for ${d.year} have reached ${amt}, which meets the ${lim} Form 1099-NEC threshold.`, avalaraReady(env) ? 'The site will email them an Avalara W-9 request. Their next payment is held until the W-9 is complete.' : 'Set up Avalara 1099 & W-9 now (or collect a paper W-9) before their next payment, which is held until a W-9 is on file.']
        : [`${u.name}'s commissions for ${d.year} are at ${amt}, which is over 75% of the ${lim} Form 1099-NEC threshold.`, avalaraReady(env) ? 'No action needed yet. Avalara will request their W-9 when they reach the threshold.' : 'Time to set up Avalara 1099 & W-9 (start the W-9 trial) so their W-9 can be collected when they reach the threshold.'], '/#/purchases'));
  }
}
// How many instructors are at or near the W-9 threshold without a W-9 on file (shown on the owner's Manage menu).
async function w9AlertCount(env) {
  const sum = await commissionSummary(env, null); let n = 0;
  for (const [id, d] of Object.entries(sum.by)) { if (!d.w9Level) continue;
    const u = await env.DB.prepare('SELECT w9_received_at, commission_opt_out FROM users WHERE id=?').bind(+id).first(); if (u && !u.w9_received_at && !u.commission_opt_out) n++; }
  return n;
}
// Yearly totals paid to each instructor (site time zone), for 1099-NEC forms.
async function yearTotals(env, year) {
  const test = paymentsMode(env) === 'live' ? 0 : 1, start = Date.parse(year + '-01-01T05:00:00Z'), end = Date.parse((year + 1) + '-01-01T05:00:00Z');
  return (await env.DB.prepare(`SELECT c.instructor_id AS id, u.name, u.email, u.w9_received_at, u.avalara_w9_id, SUM(c.amount_cents) AS paid,
      (SELECT avalara_form_id FROM tax_forms t WHERE t.instructor_id=c.instructor_id AND t.tax_year=?) AS form_id,
      (SELECT created_at FROM tax_forms t WHERE t.instructor_id=c.instructor_id AND t.tax_year=?) AS form_at
    FROM commission_payouts c JOIN users u ON u.id=c.instructor_id WHERE c.test_mode=? AND c.paid_at>=? AND c.paid_at<? GROUP BY c.instructor_id ORDER BY u.name`)
    .bind(year, year, test, start, end).all()).results;
}
// Stripe-Signature: t=<unix time>,v1=<HMAC-SHA256 of "t.body">. Accept events up to 5 minutes old.
async function stripeWebhook(req, env) {
  const raw = await req.text();
  if (!env.STRIPE_WEBHOOK_SECRET) return err(503, 'Webhook secret is not set.');
  const parts = {}; for (const kv of (req.headers.get('stripe-signature') || '').split(',')) { const [k, v] = kv.split('='); (parts[k] = parts[k] || []).push(v); }
  const ts = +(parts.t || [])[0], want = await hmacHex(env.STRIPE_WEBHOOK_SECRET, `${ts}.${raw}`);
  if (!ts || Math.abs(Date.now() / 1000 - ts) > 300 || !(parts.v1 || []).some(v => safeEqual(want, String(v).toLowerCase()))) return err(401, 'Invalid signature.');
  let ev; try { ev = JSON.parse(raw); } catch { return err(400, 'Invalid JSON.'); }
  const o = (ev.data || {}).object || {};
  if (['checkout.session.completed', 'checkout.session.async_payment_succeeded'].includes(ev.type)) { await recordSession(env, o); return json({ ok: true }); }
  if (ev.type === 'charge.refunded') {
    const pi = typeof o.payment_intent === 'string' ? o.payment_intent : o.payment_intent && o.payment_intent.id;
    const cur = pi ? await env.DB.prepare('SELECT * FROM purchases WHERE payment_intent=?').bind(pi).first() : null;
    if (!cur) return json({ ok: true, ignored: true });
    const status = o.refunded || o.amount_refunded >= o.amount ? 'refunded' : 'partial_refund', t = now();
    await env.DB.prepare('UPDATE purchases SET status=?, updated_at=?, refunded_at=COALESCE(refunded_at, ?) WHERE order_id=?').bind(status, t, status === 'refunded' ? t : null, cur.order_id).run();
    if (cur.status !== status) await quietly(() => alertOwner(env, `Order #${cur.order_number} ${status === 'refunded' ? 'refunded' : 'partly refunded'}`, [`Stripe reports order #${cur.order_number} was ${status === 'refunded' ? 'fully refunded. The account made from it was closed.' : 'partly refunded. The account stays open.'}`], '/#/purchases'));
    // A fully refunded group order: the seats it bought are taken back (never below the seats already used). The order
    // that made the group also closes the group link.
    if (status === 'refunded' && cur.group_code && cur.status !== 'refunded') {
      const g = await env.DB.prepare('SELECT * FROM groups WHERE code=?').bind(cur.group_code).first();
      if (g) await env.DB.prepare('UPDATE groups SET seats=MAX(used, seats-?), closed_at=CASE WHEN ? THEN COALESCE(closed_at, ?) ELSE closed_at END WHERE code=?')
        .bind(cur.seats || 0, g.order_number === cur.order_number ? 1 : 0, t, g.code).run();
      return json({ ok: true });
    }
    if (cur.group_code) return json({ ok: true });
    // A full refund ends the course access that came with the order.
    if (status === 'refunded' && cur.claimed_by) await env.DB.batch([
      env.DB.prepare('UPDATE users SET active=0 WHERE id=? AND role=\'student\'').bind(cur.claimed_by),
      env.DB.prepare('DELETE FROM sessions WHERE user_id=?').bind(cur.claimed_by),
    ]);
    return json({ ok: true });
  }
  return json({ ok: true, ignored: true });
}
// The buyer's order, from the Checkout Session id in their after-payment link. Asks Stripe, so it works even if the
// webhook has not arrived yet.
// Free access (a student invite code) bypasses payment, so while sales are live only the super instructor may give it.
// Practice/test accounts keep their TEST- codes, which never make a real account.
const freeCodeBlocked = (env, u) => u.role !== 'super' && !u.practice_owner && !isSandboxUser(u) && publicPayments(env).mode === 'live';
const FREE_CODE_MSG = 'Free student codes can only be made by the super instructor. Send students your share link from the Share kit; they buy the course there and are assigned to you.';
async function findClaimable(env, b) {
  const mode = paymentsMode(env);
  if (mode === 'off') fail(403, 'Course sales are not open.');
  const sid = String(b.session || '').trim();
  if (!/^cs_(test|live)_[A-Za-z0-9]{10,200}$/.test(sid)) fail(400, 'This page needs the link you were sent to right after paying. Use Contact us at the bottom of the page and we will send you a new one.');
  let purchase = await env.DB.prepare('SELECT * FROM purchases WHERE order_id=?').bind(sid).first();
  if (!purchase) {
    let s; try { s = await stripeApi(env, 'GET', '/checkout/sessions/' + sid); } catch (e) {
      if (e.stripeStatus === 404) fail(404, 'We could not find that order. Use Contact us at the bottom of the page and we will help.'); fail(502, 'We could not check your payment just now. Try again in a minute.'); }
    if (s.status === 'open' || !['paid', 'no_payment_required'].includes(s.payment_status)) fail(409, 'That payment has not gone through yet. Try again once your receipt shows it as paid.');
    purchase = await recordSession(env, s);
    if (!purchase) fail(404, 'We could not find that order. Use Contact us at the bottom of the page and we will help.');
  }
  if (purchase.group_code) fail(409, 'That payment was for group access. Open the checkout link you paid with to get your group link.');
  if (purchase.test_mode !== (mode === 'live' ? 0 : 1)) fail(409, mode === 'live' ? 'That was a test order. It cannot be used for a real account.' : 'Course sales are not open yet.');
  if (purchase.status === 'refunded') fail(409, 'That order was refunded.');
  if (!['paid', 'partial_refund'].includes(purchase.status)) fail(409, 'That payment has not gone through yet. Try again once your receipt shows it as paid.');
  if (purchase.claimed_by) fail(409, 'That order has already been used to create an account. Sign in instead.');
  return { purchase };
}
async function claimPurchase(req, env) {
  const b = await body(req);
  const { purchase } = await findClaimable(env, b);
  // The account email can differ from the one used to pay; the order link itself proves the purchase.
  const email = String(b.email || purchase.email || '').trim().toLowerCase();
  let instructorId = purchase.instructor_id || await saleInstructor(env, null), referredBy = null;
  if (b.ref && /^[a-z0-9-]{2,40}$/.test(b.ref)) { const r = await env.DB.prepare(`SELECT id FROM users WHERE share_slug=? AND role IN ('instructor','super') AND active=1 AND practice_owner IS NULL`).bind(b.ref).first();
    if (r) referredBy = r.id; }
  // No instructor tag on the payment, and the buyer picked the instructor who referred them: credit that instructor.
  let chosen = null;
  if (!purchase.referrer_id && b.referrerId) {
    chosen = await env.DB.prepare(`SELECT id, commission_pct, commission_opt_out FROM users WHERE id=? AND role='instructor' AND active=1 AND practice_owner IS NULL`).bind(+b.referrerId).first();
    if (!chosen) fail(400, 'That instructor could not be found. Choose again, or choose "No one".');
    instructorId = chosen.id; referredBy = chosen.id;
  }
  // Claim the order first so it cannot be used twice.
  const lock = await env.DB.prepare('UPDATE purchases SET claimed_at=? WHERE order_id=? AND claimed_at IS NULL AND claimed_by IS NULL').bind(now(), purchase.order_id).run();
  if (!lock.meta.changes) fail(409, 'That order has already been used to create an account. Sign in instead.');
  try {
    const res = await createAccount(req, env, { ...b, email }, 'student', instructorId, null, { how: `paid order #${purchase.order_number}` });
    if (chosen) await env.DB.prepare(`UPDATE purchases SET referrer_id=?, referrer_source='buyer', commission_cents=CASE WHEN subtotal_cents IS NULL OR ? THEN NULL ELSE ROUND(subtotal_cents * ? / 100.0) END WHERE order_id=? AND referrer_id IS NULL`)
      .bind(chosen.id, chosen.commission_opt_out ? 1 : 0, chosen.commission_pct ?? COMMISSION_PCT, purchase.order_id).run();
    const u = await env.DB.prepare('SELECT id FROM users WHERE email=?').bind(email).first();
    await env.DB.prepare('UPDATE purchases SET claimed_by=?, instructor_id=? WHERE order_id=?').bind(u.id, instructorId, purchase.order_id).run();
    if (referredBy) await env.DB.prepare('UPDATE users SET referred_by=? WHERE id=?').bind(referredBy, u.id).run();
    return res;
  } catch (e) {
    await env.DB.prepare('UPDATE purchases SET claimed_at=NULL WHERE order_id=? AND claimed_by IS NULL').bind(purchase.order_id).run();
    throw e;
  }
}
async function register(req, env) {
  const b = await body(req);
  const code = normCode(b.code);
  if (isTestCode(code)) fail(400, TEST_CODE_MSG);
  const c = await env.DB.prepare('SELECT * FROM invite_codes WHERE code=?').bind(code).first();
  if (!c) { const g = await env.DB.prepare('SELECT * FROM groups WHERE code=?').bind(code).first(); if (g) return registerGroup(req, env, b, g); }
  if (!c || c.revoked || c.used_by || c.expires_at < now()) fail(400, 'That invite code is not valid. Check it with your instructor.');
  const creator = await env.DB.prepare('SELECT * FROM users WHERE id=? AND active=1').bind(c.created_by).first();
  if (!creator) fail(400, 'That invite code is no longer valid. Ask your instructor for a new one.');
  if (c.role === 'student' && freeCodeBlocked(env, creator)) fail(400, 'That invite code is no longer valid. Ask your instructor for the course link.');
  const instructorId = c.role === 'student' ? creator.id : null;
  // Claim the code first so it cannot be used twice.
  const claim = await env.DB.prepare('UPDATE invite_codes SET used_at=? WHERE code=? AND used_at IS NULL AND used_by IS NULL').bind(now(), code).run();
  if (!claim.meta.changes) fail(400, 'That invite code has already been used.');
  try {
    const res = await createAccount(req, env, b, c.role, instructorId, code, { how: c.role === 'instructor' ? 'an instructor invite code' : `a free invite code (${code})`, accessDays: c.access_days || ACCESS_DAYS });
    return res;
  } catch (e) {
    await env.DB.prepare('UPDATE invite_codes SET used_at=NULL WHERE code=? AND used_by IS NULL').bind(code).run();
    throw e;
  }
}
// Join with a group code: one seat per person, assigned to the group's instructor.
async function registerGroup(req, env, b, g) {
  if (g.closed_at) fail(400, 'That group link has been closed. Ask your group coordinator.');
  const claim = await env.DB.prepare('UPDATE groups SET used=used+1 WHERE code=? AND used<seats AND closed_at IS NULL').bind(g.code).run();
  if (!claim.meta.changes) fail(400, 'All the seats for this group have been used. Ask your group coordinator to add more.');
  const inst = await env.DB.prepare(`SELECT id FROM users WHERE id=? AND active=1`).bind(g.instructor_id).first()
    || await env.DB.prepare(`SELECT id FROM users WHERE role='super' AND active=1 ORDER BY id LIMIT 1`).first();
  try {
    const res = await createAccount(req, env, b, 'student', inst ? inst.id : null, null, { how: `the ${g.org} group link`, accessDays: ACCESS_DAYS });
    const email = String(b.email || '').trim().toLowerCase();
    await env.DB.prepare('UPDATE users SET group_code=? WHERE email=?').bind(g.code, email).run();
    return res;
  } catch (e) { await env.DB.prepare('UPDATE groups SET used=used-1 WHERE code=? AND used>0').bind(g.code).run(); throw e; }
}
async function createAccount(req, env, b, role, instructorId, code, opts = {}) {
  if (b.acceptTerms !== true) fail(400, 'You must accept the Terms of Use and Disclaimer to create an account.');
  const name = cleanName(b.name);
  const email = String(b.email || '').trim().toLowerCase();
  if (!validEmail(email)) fail(400, 'Enter a valid email address.');
  if (!validPassword(b.password)) fail(400, 'Password must be at least 10 characters.');
  const exists = await env.DB.prepare('SELECT id FROM users WHERE email=?').bind(email).first();
  if (exists) fail(409, 'An account with that email already exists. Sign in instead.');
  const h = await hashPassword(b.password);
  const r = await env.DB.prepare('INSERT INTO users (email,name,pw_hash,pw_salt,role,instructor_id,created_at,terms_version,terms_accepted_at,beta_link_id,pending,active,access_until) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)')
    .bind(email, name, h.hash, h.salt, role, instructorId, now(), termsVersion(env), now(), opts.betaLinkId || null, opts.pending ? 1 : 0, opts.pending ? 0 : 1, null).run();   // lifetime access
  const id = r.meta.last_row_id;
  if (code) await env.DB.prepare('UPDATE invite_codes SET used_by=? WHERE code=?').bind(id, code).run();
  // Tell the owner whenever a new account is made (not the first setup). Never blocks sign-up if email fails.
  if (opts.how) await quietly(async () => {
    const inst = instructorId ? await env.DB.prepare('SELECT name, role FROM users WHERE id=?').bind(instructorId).first() : null;
    const who = role === 'instructor' ? 'instructor' : 'student';
    await alertOwner(env, `New ${who}${opts.pending ? ' (waiting for approval)' : ''}: ${name}`,
      [`${name} created a ${who} account using ${opts.how}.`, inst && role !== 'instructor' ? `Assigned to ${inst.role === 'super' ? 'you' : inst.name}.` : '', opts.pending ? 'Approve or decline them on the Beta page.' : ''].filter(Boolean),
      role === 'instructor' ? '/#/instructors' : '/#/students');
  });
  if (opts.pending) return json({ pending: true });
  const cookie = await createSession(env, req, id);
  return json({ user: { id, name, email, role } }, 200, { 'set-cookie': cookie });
}
async function login(req, env) {
  const b = await body(req);
  const email = String(b.email || '').trim().toLowerCase();
  const since = now() - 15 * 60000;
  const f = await env.DB.prepare('SELECT COUNT(*) AS n FROM login_failures WHERE email=? AND at>?').bind(email, since).first();
  if (f.n >= 8) fail(429, 'Too many failed sign-ins. Wait 15 minutes and try again.');
  const u = await env.DB.prepare('SELECT * FROM users WHERE email=?').bind(email).first();
  let ok = false;
  if (u) { const h = await hashPassword(String(b.password || ''), u.pw_salt); ok = safeEqual(h.hash, u.pw_hash); }
  else await hashPassword('timing-equalizer', null);
  if (!ok) {
    await env.DB.prepare('INSERT INTO login_failures (email, at) VALUES (?,?)').bind(email, now()).run();
    fail(401, 'Email or password is not correct.');
  }
  if (u.practice_owner) fail(403, 'Practice students are opened from test mode, not signed in to.');
  if (u.pending) fail(403, 'Your beta access is waiting for approval. You will be able to sign in once it is approved.');
  if (!u.active) fail(403, 'This account has been deactivated. Contact your instructor.');
  await env.DB.prepare('DELETE FROM login_failures WHERE email=? OR at<?').bind(email, since).run();
  return json({ user: publicUser(u) }, 200, { 'set-cookie': await createSession(env, req, u.id) });
}
async function resetWithCode(req, env) {
  const b = await body(req);
  const code = normCode(b.code);
  if (isTestCode(code)) fail(400, TEST_CODE_MSG);
  const email = String(b.email || '').trim().toLowerCase();
  const r = await env.DB.prepare('SELECT rc.*, u.email FROM reset_codes rc JOIN users u ON u.id=rc.user_id WHERE rc.code=?').bind(code).first();
  if (!r || r.used_at || r.expires_at < now() || r.email.toLowerCase() !== email) fail(400, 'That reset code is not valid for this email. Ask your instructor for a new one.');
  if (!validPassword(b.password)) fail(400, 'Password must be at least 10 characters.');
  const h = await hashPassword(b.password);
  await env.DB.batch([
    env.DB.prepare('UPDATE users SET pw_hash=?, pw_salt=? WHERE id=?').bind(h.hash, h.salt, r.user_id),
    env.DB.prepare('UPDATE reset_codes SET used_at=? WHERE code=?').bind(now(), code),
    env.DB.prepare('DELETE FROM sessions WHERE user_id=?').bind(r.user_id),
  ]);
  return json({ ok: true });
}

async function verifyRoute(env, url) {
  const no = decodeURIComponent(url.pathname.slice('/verify/'.length)).toUpperCase().replace(/[^A-Z0-9-]/g, '');
  if (/^(PE|SAMPLE-E)-/.test(no)) { const e = await env.DB.prepare('SELECT * FROM endorsements WHERE end_no=?').bind(no).first();
    return new Response(endorsementVerifyHtml(env, e, no), { status: e ? 200 : 404, headers: { 'content-type': 'text/html; charset=utf-8', 'x-robots-tag': 'noindex' } }); }
  let cert = no ? await env.DB.prepare('SELECT * FROM certificates WHERE cert_no=?').bind(no).first() : null;
  if (!cert && no) { const c = await env.DB.prepare('SELECT * FROM course_certs WHERE cert_no=?').bind(no).first(); if (c) cert = nightCertView(c); }
  return new Response(verifyPage(env, cert, no), { status: cert ? 200 : 404, headers: { 'content-type': 'text/html; charset=utf-8' } });
}
