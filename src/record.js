// Student training records, kept the way a part 141 pilot school must keep them (14 CFR 141.101):
// (a)(1) the date the student enrolled; (a)(2) a chronological log of attendance (study sessions), subjects, and the
// names and grades of tests; (a)(3) the date the student graduated, ended training, or transferred, with the
// graduation certificate number; (c) certification by the chief instructor; (e) a copy for the student on request.
// Records are never deleted from the site, so they easily cover the (d) minimum of one year after the student leaves.
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

const fmtDay = (env, t) => new Date(t).toLocaleDateString('en-CA', { timeZone: env.TIMEZONE || 'America/New_York' });
const fmtTime = (env, t) => new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: env.TIMEZONE || 'America/New_York' });
export const hm = s => { const m = Math.round((s || 0) / 60); return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; };

// tasks: [{ id, title }]; practiceTests: { t1: { name } }
export async function buildRecord(env, userId, tasks, practiceTests) {
  const u = await env.DB.prepare('SELECT id,name,email,created_at,instructor_id,faa_result,faa_result_at,record_status,record_status_at,record_note,record_certified_by,record_certified_at,group_code FROM users WHERE id=?').bind(userId).first();
  if (!u) return null;
  const title = id => (tasks.find(t => t.id === id) || {}).title || id;
  const inst = u.instructor_id ? await env.DB.prepare('SELECT name FROM users WHERE id=?').bind(u.instructor_id).first() : null;
  const [reads, att, cert, ends, time] = await Promise.all([
    env.DB.prepare('SELECT task_id, read_at FROM lesson_reads WHERE user_id=? ORDER BY read_at').bind(userId).all(),
    env.DB.prepare(`SELECT kind, scope, scope_id, total, correct, pct, started_at, finished_at FROM attempts WHERE user_id=? AND finished_at IS NOT NULL ORDER BY finished_at`).bind(userId).all(),
    env.DB.prepare('SELECT cert_no, issued_at, exam_pct FROM certificates WHERE user_id=?').bind(userId).first(),
    env.DB.prepare('SELECT end_no, kind, issued_at, revoked_at FROM endorsements WHERE user_id=? ORDER BY issued_at').bind(userId).all(),
    env.DB.prepare('SELECT day, subject, seconds, first_at, last_at FROM study_time WHERE user_id=? ORDER BY day, first_at').bind(userId).all(),
  ]);
  const log = [];
  log.push({ at: u.created_at, kind: 'Enrollment', what: 'Enrolled in the Private Pilot Airplane ground school course', grade: '' });
  // Study sessions: one line per day, with the subjects studied and the time spent on each.
  const byDay = {};
  for (const r of time.results) (byDay[r.day] = byDay[r.day] || []).push(r);
  for (const [day, rows] of Object.entries(byDay)) {
    const subj = rows.map(r => `${/^G\d+$/.test(r.subject) ? 'Lesson ' + r.subject.slice(1) + ' ' + title(r.subject) : ({ exam: 'Practice exams', cards: 'Flashcards', intro: 'Orientation', review: 'Review plan' }[r.subject] || r.subject)} (${hm(r.seconds)})`).join('; ');
    const total = rows.reduce((a, r) => a + r.seconds, 0), first = Math.min(...rows.map(r => r.first_at || Infinity));
    log.push({ at: first === Infinity ? Date.parse(day) : first, kind: 'Study session', what: `${day}: ${subj}`, grade: hm(total) + ' h' });
  }
  for (const r of reads.results) if (r.task_id === 'INTRO') log.push({ at: r.read_at, kind: 'Orientation', what: 'Completed Lesson 00, How this course works', grade: '' });
    else if (/^G\d+$/.test(r.task_id)) log.push({ at: r.read_at, kind: 'Lesson completed', what: `Lesson ${r.task_id.slice(1)} ${title(r.task_id)}`, grade: '' });
  for (const a of att.results) {
    const name = a.kind === 'quiz' ? (a.scope === 'task' ? `Section quiz, Lesson ${String(a.scope_id).slice(1)} ${title(a.scope_id)}` : a.scope === 'area' ? `Stage ${a.scope_id} knowledge review` : `Focused practice quiz`)
      : a.scope === 'full' ? 'Full practice exam (60 questions)' : a.scope === 'short' ? 'Short practice exam (20 questions)' : (practiceTests[a.scope] || {}).name || 'Practice test';
    log.push({ at: a.finished_at, kind: 'Test', what: name, grade: `${a.pct}% (${a.correct}/${a.total})` });
  }
  if (cert) log.push({ at: cert.issued_at, kind: 'Graduation', what: `Course completion certificate ${cert.cert_no} issued`, grade: cert.exam_pct != null ? `best full exam ${cert.exam_pct}%` : '' });
  for (const e of ends.results) log.push({ at: e.issued_at, kind: 'Endorsement', what: `${e.kind === 'retest' ? 'Retest (14 CFR 61.49)' : 'Knowledge test (14 CFR 61.35(a)(1))'} endorsement ${e.end_no}${e.revoked_at ? ', later revoked' : ''}`, grade: '' });
  if (u.faa_result) log.push({ at: u.faa_result_at, kind: 'FAA knowledge test', what: 'Result reported by the student', grade: u.faa_result === 'passed' ? 'Passed' : 'Failed' });
  if (u.record_status && u.record_status_at) log.push({ at: u.record_status_at, kind: 'Status', what: `Record marked ${u.record_status}${u.record_note ? ': ' + u.record_note : ''}`, grade: '' });
  log.sort((a, b) => a.at - b.at);

  const perSubject = {};
  for (const r of time.results) perSubject[r.subject] = (perSubject[r.subject] || 0) + r.seconds;
  const best = {};
  for (const a of att.results) if (a.kind === 'quiz' && a.scope === 'task') best[a.scope_id] = Math.max(best[a.scope_id] ?? -1, a.pct);
  const read = Object.fromEntries(reads.results.map(r => [r.task_id, r.read_at]));
  const subjects = tasks.map(t => ({ id: t.id, title: t.title, planned: t.hours || 0, seconds: perSubject[t.id] || 0, completedAt: read[t.id] || null, bestQuiz: best[t.id] ?? null }));
  const status = u.record_status || (cert ? 'graduated' : 'enrolled');
  const statusAt = u.record_status_at || (cert ? cert.issued_at : null);
  return { student: { id: u.id, name: u.name, email: u.email, enrolledAt: u.created_at, instructor: inst ? inst.name : null, group: u.group_code || null },
    status, statusAt, note: u.record_note || null, graduationCertificate: cert ? cert.cert_no : null,
    certifiedBy: u.record_certified_by || null, certifiedAt: u.record_certified_at || null,
    totalSeconds: Object.values(perSubject).reduce((a, b) => a + b, 0), subjects, log,
    faa: u.faa_result ? { result: u.faa_result, at: u.faa_result_at } : null };
}

const INK = rgb(0.05, 0.08, 0.12), MUTED = rgb(0.35, 0.39, 0.45), NAVY = rgb(0.04, 0.14, 0.25), LINE = rgb(0.82, 0.85, 0.9), BAND = rgb(0.95, 0.96, 0.98);
export async function buildRecordPdf(env, rec) {
  const school = env.SCHOOL_NAME || 'Private Pilot Ground School', operator = env.OPERATOR_NAME || school;
  const pdf = await PDFDocument.create(); pdf.setTitle(`Training record: ${rec.student.name}`); pdf.setAuthor(operator);
  const sans = await pdf.embedFont(StandardFonts.Helvetica), bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const W = 612, H = 792, L = 50, R = W - 50;
  let page, y, n = 0;
  const day = t => t ? fmtDay(env, t) : '—';
  const fit = (t, f, size, max) => { t = String(t); while (t.length > 3 && f.widthOfTextAtSize(t, size) > max) t = t.slice(0, -2); return t === String(t) ? t : t; };
  const wrap = (t, f, size, max) => { const out = []; let line = ''; for (const w of String(t).split(/\s+/)) { const c = line ? line + ' ' + w : w; if (f.widthOfTextAtSize(c, size) > max && line) { out.push(line); line = w; } else line = c; } if (line) out.push(line); return out; };
  const newPage = () => {
    page = pdf.addPage([W, H]); n++; y = H - 50;
    page.drawText(school.toUpperCase(), { x: L, y, size: 8.5, font: bold, color: NAVY });
    const t = `Training record · ${rec.student.name}`; page.drawText(t, { x: R - sans.widthOfTextAtSize(t, 8.5), y, size: 8.5, font: sans, color: MUTED });
    y -= 10; page.drawLine({ start: { x: L, y }, end: { x: R, y }, thickness: 0.6, color: LINE }); y -= 18;
  };
  const need = h => { if (y - h < 60) newPage(); };
  const text = (t, x, size = 10, font = sans, color = INK) => page.drawText(String(t), { x, y, size, font, color });
  newPage();
  text('Student Training Record', L, 20, bold); y -= 18;
  text('Private Pilot Airplane ground school (FAA-S-ACS-6C knowledge areas)', L, 10.5, sans, MUTED); y -= 24;
  const info = [['Student', rec.student.name], ['Email', rec.student.email], ['Student ID', String(rec.student.id)], ['Enrolled', day(rec.student.enrolledAt)],
    ['Instructor', rec.student.instructor || '—'], ['Status', `${rec.status[0].toUpperCase() + rec.status.slice(1)}${rec.statusAt ? ' · ' + day(rec.statusAt) : ''}`],
    ['Graduation certificate', rec.graduationCertificate || '—'], ['Total ground training time', hm(rec.totalSeconds) + ' (hours:minutes)'],
    ['FAA knowledge test', rec.faa ? `${rec.faa.result === 'passed' ? 'Passed' : 'Failed'} (reported ${day(rec.faa.at)})` : 'Not reported']];
  for (const [k, v] of info) { text(k, L, 9.5, sans, MUTED); text(fit(v, bold, 10.5, R - L - 160), L + 160, 10.5, bold); y -= 16; }
  if (rec.note) { y -= 2; for (const ln of wrap('Note: ' + rec.note, sans, 9.5, R - L)) { text(ln, L, 9.5); y -= 13; } }

  // Subjects: ground training time and completion for each lesson (ACS task).
  y -= 14; need(60); text('Subjects', L, 13, bold); y -= 16;
  const col = [L, L + 300, L + 380, L + 460];
  page.drawRectangle({ x: L, y: y - 4, width: R - L, height: 16, color: BAND });
  ['Lesson (ACS task)', 'Time', 'Completed', 'Best quiz'].forEach((h, i) => text(h, col[i] + 3, 8.5, bold, MUTED)); y -= 17;
  for (const s of rec.subjects) { need(15); text(fit(`${s.id} ${s.title}`, sans, 9.5, 290), col[0] + 3, 9.5); text(hm(s.seconds), col[1] + 3, 9.5); text(s.completedAt ? day(s.completedAt) : '—', col[2] + 3, 9.5); text(s.bestQuiz == null ? '—' : s.bestQuiz + '%', col[3] + 3, 9.5);
    y -= 4; page.drawLine({ start: { x: L, y }, end: { x: R, y }, thickness: 0.3, color: LINE }); y -= 11; }

  // Chronological log.
  y -= 14; need(60); text('Chronological log', L, 13, bold); y -= 16;
  const lc = [L, L + 96, L + 190, L + 450];
  const head = () => { page.drawRectangle({ x: L, y: y - 4, width: R - L, height: 16, color: BAND }); ['Date and time', 'Entry', 'Subject or test', 'Grade / time'].forEach((h, i) => text(h, lc[i] + 3, 8.5, bold, MUTED)); y -= 17; };
  head();
  for (const e of rec.log) {
    const lines = wrap(e.what, sans, 9, lc[3] - lc[2] - 8);
    if (y - lines.length * 12 - 6 < 60) { newPage(); head(); }
    text(`${day(e.at)} ${fmtTime(env, e.at)}`, lc[0] + 3, 8.5, sans, MUTED); text(e.kind, lc[1] + 3, 9, bold);
    lines.forEach((ln, i) => page.drawText(ln, { x: lc[2] + 3, y: y - i * 12, size: 9, font: sans, color: INK }));
    text(e.grade || '', lc[3] + 3, 9);
    y -= lines.length * 12; y += 8; page.drawLine({ start: { x: L, y: y - 6 }, end: { x: R, y: y - 6 }, thickness: 0.3, color: LINE }); y -= 18;
  }

  // Chief instructor certification (141.101(c)).
  need(90); y -= 16; text('Certification', L, 13, bold); y -= 18;
  const cert = rec.certifiedBy ? `I certify that this record is true and correct. Student status: ${rec.status}, as of ${day(rec.statusAt)}.` : 'Not yet certified. The chief instructor certifies the record when the student graduates, ends training, or transfers.';
  for (const ln of wrap(cert, sans, 10, R - L)) { text(ln, L, 10); y -= 14; }
  if (rec.certifiedBy) { y -= 4; text(`/s/ ${rec.certifiedBy}, chief instructor · ${day(rec.certifiedAt)}`, L, 10.5, bold); y -= 14; }

  const pages = pdf.getPages(), made = `Generated ${day(Date.now())} from the course's training records. Study time counts only time with a lesson, quiz, exam, or flashcard screen open and in use.`;
  pages.forEach((p, i) => { p.drawText(made, { x: L, y: 36, size: 7, font: sans, color: MUTED }); const pg = `Page ${i + 1} of ${pages.length}`; p.drawText(pg, { x: R - sans.widthOfTextAtSize(pg, 7.5), y: 36, size: 7.5, font: sans, color: MUTED }); });
  return await pdf.save();
}

// One CSV row per log entry for every student, for the school's own files.
export function recordsCsv(env, recs) {
  const q = v => { const s = String(v ?? ''); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const rows = [['Student ID', 'Student', 'Email', 'Enrolled', 'Status', 'Graduation certificate', 'Total study time (h:mm)', 'Date', 'Time', 'Entry', 'Subject or test', 'Grade / time']];
  for (const r of recs) for (const e of r.log) rows.push([r.student.id, r.student.name, r.student.email, fmtDay(env, r.student.enrolledAt), r.status, r.graduationCertificate || '', hm(r.totalSeconds), fmtDay(env, e.at), fmtTime(env, e.at), e.kind, e.what, e.grade]);
  return rows.map(r => r.map(q).join(',')).join('\r\n');
}
