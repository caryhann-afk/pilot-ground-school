// Test mode for beta testers.
// The super instructor in test mode sees their own tools, but every staff page they open runs against a private,
// made-up data set stored in the `sandboxes` table. Nothing they do there touches real students,
// instructors, codes, beta links, or feedback status. Codes created here start with TEST- and are
// refused by registration. Feedback a tester sends with "Report a problem" is real and reaches the inbox.
import { COMPLETION, ACCESS_DAYS, REACTIVATE_DAYS, REACTIVATE_CODE_DAYS, REVIEW_DAYS, MAX_ACCESS_DAYS, INVITE_DAYS, RESET_HOURS, GUIDE_VERSION } from './config.js';

const DAY = 864e5;
const STUDENT_NAMES = ['Avery Brooks', 'Morgan Ellis', 'Riley Chen', 'Taylor Nguyen', 'Casey Patel', 'Jamie Ortiz', 'Drew Walker', 'Quinn Foster', 'Sam Rivera', 'Parker Hayes'];
const INSTRUCTOR_NAMES = ['Alex Monroe (demo)', 'Jordan Reyes (demo)'];
const TESTER_NAMES = ['Lee Carter (demo)', 'Robin Shaw (demo)'];
const email = name => name.toLowerCase().replace(/\s*\(demo\)/, '').replace(/[^a-z]+/g, '.') + '@example.com';

// Beta testers are always in test mode; the super instructor can switch it on and off. Practice students never are.
export function isSandboxUser(u) { return !u.practice_owner && ((u.role === 'student' && !!u.beta_link_id) || (u.role === 'super' && !!u.test_mode)); }

export async function sandboxRoute(ctx) {
  const { env, user, p, m, url, body, json, fail, now, makeCode, randomId, TASKS, TASK_IDS, KTEXT, bank } = ctx;
  const accessDaysFrom = (v, dflt) => { const n = parseInt(v); return n >= 1 && n <= MAX_ACCESS_DAYS ? n : dflt; };
  const testCode = () => 'TEST-' + makeCode().slice(5);

  /* ---------- load or create this tester's practice data ---------- */
  let row = await env.DB.prepare('SELECT state_json FROM sandboxes WHERE user_id=?').bind(user.id).first();
  let S = row ? JSON.parse(row.state_json) : null;
  if (!S || (p === '/sandbox/reset' && m === 'POST')) {
    if (S) await ctx.deletePractice();
    S = seed(user, now(), TASK_IDS, KTEXT, testCode, randomId);
    await save();
    if (p === '/sandbox/reset') return json({ ok: true });
  }
  async function save() {
    await env.DB.prepare('INSERT INTO sandboxes (user_id,state_json,updated_at) VALUES (?,?,?) ON CONFLICT(user_id) DO UPDATE SET state_json=excluded.state_json, updated_at=excluded.updated_at')
      .bind(user.id, JSON.stringify(S), now()).run();
  }
  const T = now();
  const practiceInst = await ctx.practiceInstructors();
  const instName = id => id === user.id ? user.name : (S.instructors.find(i => i.id === id) || practiceInst.find(i => i.id === id) || {}).name || '—';
  const studentById = id => { const s = S.students.find(x => x.id === id); if (!s) fail(404, 'Student not found.'); return s; };
  const instructorById = id => { const i = S.instructors.find(x => x.id === id && x.active); if (!i) fail(404, 'Instructor not found.'); return i; };
  const expired = s => s.access_until != null && s.access_until < T;

  function progress(s) {
    const read = Object.fromEntries(s.read.map(t => [t, true]));
    const lessonsDone = TASK_IDS.filter(t => read[t]).length;
    const tasksPassed = TASK_IDS.filter(t => (s.taskBest[t] ?? -1) >= COMPLETION.taskQuizMinPct).length;
    const bestFull = s.exams.filter(e => e.scope === 'full').reduce((mx, e) => Math.max(mx, e.pct), -1);
    const req = {
      lessons: { done: lessonsDone, total: TASK_IDS.length, met: lessonsDone === TASK_IDS.length },
      quizzes: { done: tasksPassed, total: TASK_IDS.length, min: COMPLETION.taskQuizMinPct, met: tasksPassed === TASK_IDS.length },
      exam: { best: bestFull < 0 ? null : bestFull, min: COMPLETION.examMinPct, met: bestFull >= COMPLETION.examMinPct },
    };
    return { read, taskBest: s.taskBest, exams: s.exams, req, eligible: req.lessons.met && req.quizzes.met && req.exam.met, certificate: s.cert,
      guide: { version: GUIDE_VERSION, ackAt: s.guideAck, acked: !!s.guideAck }, openQuizzes: {} };
  }
  const listRow = s => { const pr = progress(s);
    return { id: s.id, name: s.name, email: s.email, active: s.active, created_at: s.created_at, last_seen: s.last_seen, instructor_id: s.instructor_id, beta_link_id: null,
      access_until: s.access_until, instructor_name: instName(s.instructor_id), lessons: pr.req.lessons.done, quizzes: pr.req.quizzes.done, bestExam: pr.req.exam.best,
      eligible: pr.eligible, certificate: pr.certificate, guideAck: s.guideAck }; };

  /* ---------- question bank: the real bank, read-only ---------- */
  if (p === '/bank' && m === 'GET') return json(bank());

  /* ---------- students ---------- */
  if (p === '/students' && m === 'GET') {
    const practice = await ctx.practiceList((S.practiceAssign || {}), instName);
    return json({ students: practice.concat(S.students.slice().sort((a, b) => b.active - a.active || a.name.localeCompare(b.name)).map(listRow)), totalTasks: TASK_IDS.length, sandbox: true });
  }
  let mm;
  if ((mm = p.match(/^\/students\/(\d+)$/)) && m === 'GET') {
    const s = studentById(+mm[1]);
    const weak = Object.entries(s.missed).sort((a, b) => b[1] - a[1]).slice(0, 15).map(([c, n]) => ({ c, n, k: KTEXT[c] || '' }));
    const open = s.review.filter(r => r.created_at + REVIEW_DAYS * DAY > T);
    const unlocked = {}; open.forEach(r => { const t = r.code.split('.').slice(1, 3).join('.'); unlocked[t] = Math.max(unlocked[t] || 0, r.created_at + REVIEW_DAYS * DAY); });
    const react = s.react && !s.react.used && !s.react.revoked && s.react.expires_at > T ? s.react : null;
    return json({ student: { id: s.id, name: s.name, email: s.email, active: s.active, created_at: s.created_at, last_seen: s.last_seen, beta: false }, progress: progress(s), tasks: TASKS, weak, now: T,
      access: { until: s.access_until, expired: expired(s), unlocked, reviewCodes: [...new Set(open.map(r => r.code))].map(c => ({ c, k: KTEXT[c] || '', task: c.split('.').slice(1, 3).join('.') })),
        reviewUntil: open.length ? Math.max(...open.map(r => r.created_at + REVIEW_DAYS * DAY)) : null, reviewHistory: s.review.slice().reverse(), openReactivationCode: react } });
  }
  if ((mm = p.match(/^\/students\/(\d+)\/certificate$/)) && m === 'GET') {
    const s = studentById(+mm[1]);
    if (!s.cert) fail(404, `${s.name} has not been issued a certificate yet.`);
    const pr = progress(s);
    return ctx.certPdf({ cert_no: s.cert.cert_no, name: s.name, instructor_name: instName(s.instructor_id), exam_pct: pr.req.exam.best ?? 0, issued_at: s.cert.issued_at });
  }
  if ((mm = p.match(/^\/students\/(\d+)\/reactivation-code$/)) && m === 'POST') {
    const s = studentById(+mm[1]); const b = await body(req());
    const days = accessDaysFrom(b.accessDays, REACTIVATE_DAYS);
    if (!expired(s)) fail(409, `${s.name}'s course access is still active. You can create a reactivation code after it expires.`);
    if (s.react && !s.react.used && !s.react.revoked && s.react.expires_at > T) fail(409, `${s.name} already has an unused reactivation code (${s.react.code}). Cancel it first if you need to issue a different one.`);
    s.react = { code: testCode(), expires_at: T + REACTIVATE_CODE_DAYS * DAY, access_days: days }; await save();
    return json({ code: s.react.code, expiresAt: s.react.expires_at, days, email: s.email });
  }
  if ((mm = p.match(/^\/students\/(\d+)\/reactivation-code\/cancel$/)) && m === 'POST') { const s = studentById(+mm[1]); if (s.react) s.react.revoked = true; await save(); return json({ ok: true }); }
  if ((mm = p.match(/^\/students\/(\d+)\/active$/)) && m === 'POST') { const s = studentById(+mm[1]); const b = await body(req()); s.active = b.active ? 1 : 0; await save(); return json({ ok: true }); }
  if ((mm = p.match(/^\/(students|instructors)\/(\d+)\/reset-code$/)) && m === 'POST') {
    const t = mm[1] === 'students' ? studentById(+mm[2]) : instructorById(+mm[2]);
    return json({ code: testCode(), expiresAt: T + RESET_HOURS * 3600e3, email: t.email });
  }
  if ((mm = p.match(/^\/students\/(\d+)\/assign$/)) && m === 'POST') {
    const b = await body(req());
    const id = +b.instructorId, toPractice = practiceInst.some(i => i.id === id);
    if (id !== user.id && !toPractice) instructorById(id);
    if (await ctx.isPractice(+mm[1])) {
      // A practice student assigned to a practice instructor is really theirs, so that instructor sees it when opened.
      S.practiceAssign = S.practiceAssign || {};
      if (id === user.id || toPractice) { delete S.practiceAssign[+mm[1]]; await ctx.setPracticeInstructor(+mm[1], id); } else S.practiceAssign[+mm[1]] = id;
      await save(); return json({ ok: true });
    }
    const s = studentById(+mm[1]);
    s.instructor_id = id; await save(); return json({ ok: true });
  }

  /* ---------- invite codes ---------- */
  if (p === '/invites' && m === 'GET') return json({ invites: S.invites.filter(c => !c.revoked).sort((a, b) => b.created_at - a.created_at), now: T, sandbox: true });
  if (p === '/invites' && m === 'POST') {
    const b = await body(req());
    const role = b.role === 'instructor' ? 'instructor' : 'student';
    const count = Math.min(Math.max(parseInt(b.count) || 1, 1), 50);
    const days = Math.min(Math.max(parseInt(b.days) || INVITE_DAYS, 1), 365);
    const accessDays = role === 'student' ? accessDaysFrom(b.accessDays, ACCESS_DAYS) : null;
    const codes = [];
    for (let i = 0; i < count; i++) { const code = testCode(); codes.push(code);
      S.invites.push({ code, role, created_by: user.id, creator: user.name, note: String(b.note || '').slice(0, 120) || null, created_at: T, expires_at: T + days * DAY, access_days: accessDays, used_by: null, used_name: null, revoked: 0 }); }
    if (S.invites.length > 300) S.invites = S.invites.slice(-300);
    await save(); return json({ codes, role, expiresAt: T + days * DAY, accessDays });
  }
  if ((mm = p.match(/^\/invites\/([A-Z0-9-]{9})\/revoke$/)) && m === 'POST') {
    const c = S.invites.find(x => x.code === mm[1]); if (!c) fail(404, 'Code not found.'); c.revoked = 1; await save(); return json({ ok: true });
  }

  /* ---------- instructors ---------- */
  if (p === '/instructors' && m === 'GET') return json({ instructors: practiceInst.concat(S.instructors.filter(i => i.active).map(i => ({ ...i, students: S.students.filter(s => s.instructor_id === i.id && s.active).length }))), sandbox: true });
  if ((mm = p.match(/^\/instructors\/(\d+)\/remove$/)) && m === 'POST') {
    const i = instructorById(+mm[1]); i.active = 0;
    S.students.forEach(s => { if (s.instructor_id === i.id) s.instructor_id = user.id; });
    S.invites.forEach(c => { if (c.created_by === i.id && !c.used_by) c.revoked = 1; });
    await save(); return json({ ok: true });
  }

  /* ---------- beta links ---------- */
  if (p === '/beta-links' && m === 'GET') return json({ links: S.links.slice().sort((a, b) => b.created_at - a.created_at).map(l => ({ ...l, testers: l.tester ? [l.tester] : [] })), now: T, totalTasks: TASK_IDS.length, sandbox: true });
  if (p === '/beta-links' && m === 'POST') {
    const b = await body(req());
    const names = betaNames(b);
    const days = 36500;   // links never expire; they are turned off and on instead
    const ids = [];
    for (const note of names) { const id = randomId(); ids.push(id);
      S.links.push({ id, note, created_by: user.id, created_at: T, expires_at: T + days * DAY, max_uses: 1, uses: 0, require_approval: 0, access_days: accessDaysFrom(b.accessDays, ACCESS_DAYS), closed_at: null, ended_at: null, tester: null }); }
    await save(); return json({ ids });
  }
  if (p === '/beta-links/end-all' && m === 'POST') {
    S.links.forEach(l => { if (!l.ended_at) { l.closed_at = l.closed_at || T; l.ended_at = T; if (l.tester) l.tester.active = 0; } }); await save(); return json({ ok: true });
  }
  if ((mm = p.match(/^\/beta-links\/([a-z0-9]{24})\/(on|off)$/)) && m === 'POST') {
    const l = S.links.find(x => x.id === mm[1]); if (!l) fail(404, 'Beta link not found.');
    if (mm[2] === 'off') { l.closed_at = T; if (l.tester && !l.tester.pending) l.tester.active = 0; }
    else { if (l.ended_at) fail(409, 'This beta link has ended. Create a new link instead.'); l.closed_at = null; if (l.tester && !l.tester.pending) l.tester.active = 1; }
    await save(); return json({ ok: true });
  }
  if ((mm = p.match(/^\/beta-links\/([a-z0-9]{24})\/(close|reopen|end)$/)) && m === 'POST') {
    const l = S.links.find(x => x.id === mm[1]); if (!l) fail(404, 'Beta link not found.');
    if (mm[2] === 'close') l.closed_at = T;
    if (mm[2] === 'reopen') { if (l.ended_at) fail(409, 'This beta link has ended. Create a new link instead.'); l.closed_at = null; }
    if (mm[2] === 'end') { l.closed_at = l.closed_at || T; l.ended_at = T; if (l.tester) l.tester.active = 0; }
    await save(); return json({ ok: true });
  }
  if ((mm = p.match(/^\/testers\/(\d+)\/(approve|deny|remove|restore)$/)) && m === 'POST') {
    const l = S.links.find(x => x.tester && x.tester.id === +mm[1]); if (!l) fail(404, 'Tester not found.');
    const t = l.tester;
    if (mm[2] === 'approve') { t.pending = 0; t.active = 1; }
    if (mm[2] === 'deny' || mm[2] === 'remove') { t.pending = 0; t.active = 0; }
    if (mm[2] === 'restore') { if (l.ended_at) fail(409, 'This beta link has ended, so its tester cannot be restored.'); t.active = 1; t.pending = 0; }
    await save(); return json({ ok: true });
  }

  /* ---------- feedback: only this tester's own reports; resolving is practice only ---------- */
  if (p === '/feedback' && m === 'GET') {
    const rows = (await env.DB.prepare(`SELECT f.*, u.name AS user_name, u.email AS user_email, u.beta_link_id FROM feedback f JOIN users u ON u.id=f.user_id WHERE f.user_id=? ORDER BY f.created_at DESC LIMIT 500`).bind(user.id).all()).results
      .map(r => ({ ...r, status: S.fb[r.id] || 'open', k: r.where_kind === 'question' ? (KTEXT[r.where_ref] || '') : '' }));
    const status = url.searchParams.get('status') === 'all' ? null : (url.searchParams.get('status') || 'open');
    const onlySugg = url.searchParams.get('kind') === 'suggestions';
    const pool = onlySugg ? rows.filter(r => r.where_kind === 'page') : rows;
    const counts = { open: pool.filter(r => r.status === 'open').length, resolved: pool.filter(r => r.status === 'resolved').length };
    return json({ feedback: status ? pool.filter(r => r.status === status) : pool, counts, openSuggestions: rows.filter(r => r.where_kind === 'page' && r.status === 'open').length, sandbox: true });
  }
  if ((mm = p.match(/^\/feedback\/(\d+)\/(resolve|reopen)$/)) && m === 'POST') { S.fb[+mm[1]] = mm[2] === 'resolve' ? 'resolved' : 'open'; await save(); return json({ ok: true }); }

  return json({ error: 'Not found.' }, 404);
  function req() { return ctx.req; }
}

// One beta link per tester: one line per tester name, or a count of unnamed links.
export function betaNames(b) {
  const lines = String(b.names || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean).map(s => s.slice(0, 120));
  if (lines.length) return lines.slice(0, 50);
  const n = Math.min(Math.max(parseInt(b.count) || 1, 1), 50);
  const base = String(b.note || '').trim().slice(0, 100);
  return Array.from({ length: n }, (_, i) => base ? (n > 1 ? `${base} ${i + 1}` : base) : `Beta tester ${i + 1}`);
}

/* ---------- the made-up starting data ---------- */
function seed(user, T, TASK_IDS, KTEXT, testCode, randomId) {
  let seq = 900001;
  const codes = Object.keys(KTEXT);
  const pick = (arr, k, off) => arr.filter((_, i) => (i * 7 + off) % arr.length < k);
  const instructors = INSTRUCTOR_NAMES.map((name, i) => ({ id: 800001 + i, name, email: email(name), created_at: T - (120 - i * 30) * DAY, last_seen: T - (i + 1) * 3600e3, active: 1 }));
  const owners = [user.id, 800001, 800002];
  const plans = [
    { read: 17, passed: 17, exams: [72, 86], cert: true, ack: true, access: 40 },      // finished, certificate issued
    { read: 17, passed: 17, exams: [84], cert: false, ack: false, access: 20 },        // ready for certificate
    { read: 12, passed: 9, exams: [64], access: 55 },                                   // well along
    { read: 6, passed: 4, exams: [], access: 75 },                                      // early
    { read: 2, passed: 0, exams: [], access: 88 },                                      // just started
    { read: 15, passed: 11, exams: [68, 74], access: -12, review: true },              // access expired; entered FAA codes
    { read: 9, passed: 5, exams: [58], access: -30 },                                   // access expired
    { read: 17, passed: 16, exams: [78], access: 10 },                                  // one quiz short
    { read: 4, passed: 2, exams: [], access: 60, inactive: true },                      // deactivated
    { read: 0, passed: 0, exams: [], access: 90 },                                      // registered, nothing yet
  ];
  const students = plans.map((pl, i) => {
    const name = STUDENT_NAMES[i];
    const read = TASK_IDS.slice(0, pl.read);
    const taskBest = {};
    TASK_IDS.slice(0, Math.max(pl.passed, Math.min(pl.read, pl.passed + 2))).forEach((t, j) => { taskBest[t] = j < pl.passed ? 100 : 80; });
    const exams = pl.exams.map((pct, j) => ({ id: randomId(), scope: 'full', pct, total: 60, correct: Math.round(pct * 0.6), finished_at: T - (pl.exams.length - j) * 4 * DAY }));
    const missed = {}; pick(codes, Math.max(0, 20 - pl.passed), i).slice(0, 12).forEach((c, j) => { missed[c] = 1 + ((i + j) % 4); });
    return {
      id: seq++, name, email: email(name), active: pl.inactive ? 0 : 1, created_at: T - (100 - i * 6) * DAY, last_seen: T - (i * 9 + 2) * 3600e3,
      instructor_id: owners[i % 3], access_until: T + pl.access * DAY, read, taskBest, exams, missed,
      cert: pl.cert ? { cert_no: 'SAMPLE-DEMO-' + (i + 1), issued_at: T - 3 * DAY } : null, guideAck: pl.ack ? T - 3 * DAY : null,
      review: pl.review ? ['PA.I.A.K3', 'PA.I.B.K1b', 'PA.I.E.K1'].map(code => ({ code, created_at: T - 2 * DAY })) : [], react: null,
    };
  });
  const invites = [
    { code: testCode(), role: 'student', created_by: user.id, creator: user.name, note: 'Spring class', created_at: T - 20 * DAY, expires_at: T + 10 * DAY, access_days: ACCESS_DAYS, used_by: students[3].id, used_name: students[3].name, revoked: 0 },
    { code: testCode(), role: 'student', created_by: user.id, creator: user.name, note: 'Spring class', created_at: T - 20 * DAY, expires_at: T + 10 * DAY, access_days: ACCESS_DAYS, used_by: null, used_name: null, revoked: 0 },
    { code: testCode(), role: 'student', created_by: 800001, creator: INSTRUCTOR_NAMES[0], note: 'Weekend group', created_at: T - 5 * DAY, expires_at: T + 25 * DAY, access_days: 120, used_by: null, used_name: null, revoked: 0 },
    { code: testCode(), role: 'instructor', created_by: user.id, creator: user.name, note: 'New instructor', created_at: T - 2 * DAY, expires_at: T + 28 * DAY, access_days: null, used_by: null, used_name: null, revoked: 0 },
  ];
  const links = TESTER_NAMES.map((name, i) => ({ id: randomId(), note: name, created_by: user.id, created_at: T - (14 - i * 4) * DAY, expires_at: T + 16 * DAY, max_uses: 1, uses: 1, require_approval: 1, access_days: ACCESS_DAYS, closed_at: null, ended_at: null,
    tester: { id: 700001 + i, name, email: email(name), active: i === 0 ? 1 : 0, pending: i === 0 ? 0 : 1, created_at: T - (12 - i * 4) * DAY, last_seen: T - 5 * 3600e3, lessons: i === 0 ? 11 : null, quizzes: i === 0 ? 8 : null, bestExam: i === 0 ? 82 : null, feedback: i === 0 ? 3 : 0 } }));
  links.push({ id: randomId(), note: 'Unused link (demo)', created_by: user.id, created_at: T - DAY, expires_at: T + 29 * DAY, max_uses: 1, uses: 0, require_approval: 1, access_days: ACCESS_DAYS, closed_at: null, ended_at: null, tester: null });
  return { v: 1, created: T, instructors, students, invites, links, fb: {} };
}
