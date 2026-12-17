/* Private Pilot Ground School — browser app */
const app = document.getElementById('app');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Public promo videos (start page and group pricing) live in /media so visitors can watch before signing in.
const promoVideo = (name, label) => `<figure class="lvid"><video controls playsinline preload="none" poster="/media/${name}.jpg" src="/media/${name}.mp4" aria-label="${esc(label)}"></video><figcaption>Video: ${esc(label)} · captions are on screen</figcaption></figure>`;
const LET = 'ABC';
const $ = id => document.getElementById(id);

let CONFIG = null, ME = null, LESSONS = null, TASKS = [], KTEXT = {}, AREA_OF = {}, LESSON_OF = {};
// Lesson (G1 …) that teaches an ACS code: an element ('PA.I.A.K1'), or a task or area (the lesson with most of it).
function lessonOf(code) {
  const c = String(code).replace(/^PA\./, ''); if (LESSON_OF[c]) return LESSON_OF[c];
  const n = {}; for (const [el, l] of Object.entries(LESSON_OF)) if (el.startsWith(c + '.')) n[l] = (n[l] || 0) + 1;
  const best = Object.entries(n).sort((x, y) => y[1] - x[1])[0]; return best ? best[0] : '';
}
const lessonNo = id => { const t = TASKS.find(x => x.id === id); return t ? 'Lesson ' + t.num : id; };
let S = { view: 'home' };
let timerId = null, saveTimer = null, clockOffset = 0;

/* ---------------- API ---------------- */
async function api(path, opts = {}) {
  const init = { method: opts.method || (opts.body ? 'POST' : 'GET'), headers: {}, credentials: 'same-origin' };
  if (opts.body !== undefined) { init.headers['content-type'] = 'application/json'; init.body = JSON.stringify(opts.body); }
  const res = await fetch('/api' + path, init);
  if (opts.raw) return res;
  let data = null; try { data = await res.json(); } catch {}
  if (res.status === 401 && !opts.allow401) { ME = null; showAuth('login'); throw new Error('signed-out'); }
  if (res.status === 428) { showTermsGate(); throw new Error('signed-out'); }
  if (!res.ok) throw new Error((data && data.error) || 'Request failed (' + res.status + ').');
  return data;
}
const showEmail = e => /@practice\.invalid$/.test(e || '') ? 'Practice account (test mode)' : esc(e);
/* ---------------- color theme: auto (follow the device), light, or dark; saved on this device ---------------- */
const brandLogo = (cls, alt) => `<img class="${cls} logo-l" src="/brand/certificate-logo.png" alt="${alt}"><img class="${cls} logo-d" src="/brand/certificate-logo-dark.png" alt="${alt}">`;
const themePref = () => { try { const t = localStorage.getItem('rr-theme'); return t === 'light' || t === 'dark' ? t : 'auto'; } catch { return 'auto'; } };
const themeNow = () => { const t = themePref(); return t !== 'auto' ? t : (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'); };
function setTheme(t) {
  try { t === 'auto' ? localStorage.removeItem('rr-theme') : localStorage.setItem('rr-theme', t); } catch {}
  const root = document.documentElement;
  t === 'auto' ? root.removeAttribute('data-theme') : root.setAttribute('data-theme', t);
  document.querySelectorAll('meta[name=theme-color]').forEach((m, i) => {
    if (t === 'auto') { m.setAttribute('media', i === 0 ? '(prefers-color-scheme: light)' : '(prefers-color-scheme: dark)'); m.setAttribute('content', i === 0 ? '#F1F4F7' : '#0A1624'); }
    else { m.removeAttribute('media'); m.setAttribute('content', t === 'dark' ? '#0A1624' : '#F1F4F7'); } });
  syncThemeUi();
}
function syncThemeUi() {
  const t = themePref();
  document.querySelectorAll('[data-theme-set]').forEach(b => b.setAttribute('aria-checked', String(b.dataset.themeSet === t)));
  const q = document.getElementById('theme-btn');
  if (q) { const dark = themeNow() === 'dark'; q.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme'); q.title = q.getAttribute('aria-label');
    q.innerHTML = dark ? '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="12" cy="12" r="4.5"/><path d="M12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3M4.6 4.6l2.1 2.1M17.3 17.3l2.1 2.1M4.6 19.4l2.1-2.1M17.3 6.7l2.1-2.1"/></svg>'
      : '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M20.5 14.5A8.5 8.5 0 1 1 9.5 3.5a7 7 0 0 0 11 11z"/></svg>'; }
}
document.addEventListener('click', e => { const b = e.target.closest('[data-theme-set]'); if (b) setTheme(b.dataset.themeSet); });
try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', syncThemeUi); } catch {}
syncThemeUi();
const fmtDate = t => t ? new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : '—';
const fmtAgo = t => { if (!t) return 'Never'; const d = (Date.now() - t) / 864e5; if (d < 1) return 'Today'; if (d < 2) return 'Yesterday'; if (d < 30) return Math.floor(d) + ' days ago'; return fmtDate(t); };
async function copy(text, btn) {
  try { await navigator.clipboard.writeText(text); if (btn) { const o = btn.textContent; btn.textContent = 'Copied'; setTimeout(() => btn.textContent = o, 1400); } }
  catch { if (btn) btn.textContent = 'Select and copy'; }
}
function errorBox(el, msg) { el.innerHTML = msg ? `<div class="msg error" role="alert">${esc(msg)}</div>` : ''; }

/* ---------------- boot ---------------- */
async function boot() {
  // If the settings can't load, a page that arrived already written (guides, FAQ, Teams) keeps its text.
  try { CONFIG = await api('/config'); } catch (e) { if (!document.body.dataset.page) app.insertAdjacentHTML('afterbegin', `<div class="msg error">The server could not be reached. ${esc(e.message)}</div>`); return; }
  if (!document.body.dataset.page) document.title = CONFIG.schoolName + ' · FAA Private Pilot Knowledge Test Prep';
  captureRef();
  { const m = (CONFIG.schoolName.match(/^([A-Za-z]+?)(\d+)$/) || CONFIG.schoolName.match(/^([A-Z][a-z]+)([A-Z][A-Za-z]+)$/) || CONFIG.schoolName.match(/^(.+?) (\S+ \S+)$/)); $('school-name').innerHTML = m ? `<span class="w1">${esc(m[1])}</span>${/ /.test(CONFIG.schoolName) ? ' ' : ''}<span class="w2">${esc(m[2])}</span>` : esc(CONFIG.schoolName); }
  $('notice').textContent = CONFIG.notice;
  $('logo').onerror = () => { $('logo').hidden = true; };
  if (CONFIG.needsSetup) return showAuth('setup');
  // Public pages with their own addresses (the worker sets their titles; static pages arrive already rendered).
  { const dp = document.body.dataset.page;
    if (dp === '/group-pricing') return showGroups();
    if (dp) return showStaticPage(dp); }
  const bm = location.pathname.match(/^\/beta\/([a-z0-9]{24})\/?$/);
  if (bm) return showBetaRegister(bm[1]);
  const lk = linkFromPath();
  if (lk && lk.kind === 'join') return showAuth('register', { code: lk.code });
  if (lk && lk.kind === 'reset-password') return showAuth('reset', { code: lk.code });
  if (lk && lk.kind === 'reactivate') { PENDING_RX = lk.code; history.replaceState(null, '', '/#/home'); }
  // Back from Stripe after paying: /?paid=<checkout session id>#/claim. Goes to the account setup page even when signed in.
  { let paid = null; try { paid = new URLSearchParams(location.search).get('paid'); } catch {}
    if (paid && /^cs_(test|live)_[A-Za-z0-9]{10,200}$/.test(paid)) { history.replaceState(null, '', '/#/claim'); return showClaim({ session: paid }); } }
  // A group's private checkout page works signed in or not: /#/gpay/<token>, and /?gpaid=<session>#/gpay/<token> back from Stripe.
  { const gm = location.hash.match(/^#\/gpay\/([a-f0-9]{32})/); if (gm) { let sid = null; try { sid = new URLSearchParams(location.search).get('gpaid'); } catch {}
    if (sid) history.replaceState(null, '', '/#/gpay/' + gm[1]); return showGroupPay(gm[1], sid); } }
  try { const me = await api('/me', { allow401: true }); if (me.user) { ME = me; return enter(); } } catch {}
  if (PENDING_RX) return showAuth('login', { note: 'Sign in to use your reactivation code. It will be filled in for you.' });
  if (location.hash.startsWith('#/sample')) return showSample();
  if (location.hash.startsWith('#/claim')) return showClaim();
  if (location.hash.startsWith('#/groups')) return showGroups();
  if (location.hash.startsWith('#/ask')) return showAsk();
  { const am = location.hash.match(/^#\/answer\/([a-f0-9]{32})/); if (am) return showAnswer(am[1]); }
  { const lm = location.hash.match(/^#\/lead\/([a-f0-9]{32})/); if (lm) return showLeader(lm[1]); }
  if (location.hash.includes('register')) return showAuth('register');
  if (location.hash.includes('login')) return showAuth('login');
  showLanding();
}
async function enter() {
  if (ME && ME.termsCurrent === false) return showTermsGate();
  // Beta testers work only in their Student and Instructor profiles; open the one they used last.
  if (ME && ME.user.sandbox && ME.user.role !== 'super') {
    let last = 'student'; try { last = localStorage.getItem('rr-tester-profile') === 'instructor' ? 'instructor' : 'student'; } catch {}
    try { await api('/profile/switch', { body: { to: last } }); await refreshMe(); LESSONS = null; } catch {}
  }
  if (!LESSONS) await loadLessons();
  $('bar').hidden = false; $('bar').classList.remove('pub');
  buildChrome();
  route();
  if (ME.user.taxAckNeeded) showCommissionNotice();
}
async function refreshMe() { ME = await api('/me'); }
async function loadLessons() {
  LESSONS = await api('/lessons');
  TASKS = []; KTEXT = {}; AREA_OF = {};
  LESSON_OF = {};
  LESSONS.areas.forEach(a => a.tasks.forEach(t => { TASKS.push(t); AREA_OF[t.id] = a; t.k.forEach(k => { KTEXT['PA.' + k[0]] = k[1]; LESSON_OF[k[0]] = t.id; }); }));
}
const isStudent = () => ME.user.role === 'student';
// Test mode run by the super instructor (all three profiles) rather than by a beta tester (student and instructor only).
const superTester = () => !!(ME && ME.user && (ME.user.role === 'super' || ME.user.testOwnerRole === 'super'));
// Which instructor tools to show. The super instructor in test mode keeps the super tools (practice data only); beta testers work in their practice profiles.
const staffRole = () => ME.user.sandbox ? 'super' : ME.user.role;
const inTestMode = () => !!(ME && ME.user && ME.user.sandbox);
const accessExpired = () => !!(ME.access && ME.access.expired);
const taskOpen = id => { const t = TASKS.find(x => x.id === id); return t && !t.locked; };

/* ---------------- chrome ---------------- */
function navItems() {
  const items = [['home', 'Study'], ['exam', 'Practice Exam', 'Exam'], ['cards', 'Flashcards', 'Cards'], ['ref', 'Reference', 'Ref']];
  if (staffRole() !== 'student') items.push(['questions', 'Student Questions' + (ME.questions && (ME.questions.open || ME.questions.visitors) ? ` (${(ME.questions.open || 0) + (ME.questions.visitors || 0)})` : '')], ['students', 'Students'], ['codes', 'Invite Codes'], ['bank', 'Question Bank']);
  if (staffRole() !== 'student' && !inTestMode() && !ME.user.practice) items.push(['sharekit', 'Share kit']);
  if (staffRole() === 'instructor' && !inTestMode() && !ME.user.practice) items.push(['mygroups', 'Groups']);
  if (staffRole() === 'super') items.push(['instructors', 'Instructors'], ['beta', 'Beta'], ['feedback', 'Feedback']);
  if (staffRole() === 'super' && !inTestMode()) items.push(['endorse', 'Endorsements'], ['outcomes', 'FAA results'], ['reviews', 'Reviews & survey'], ['purchases', 'Purchases' + (ME.w9Alerts ? ` (W-9 ⚠ ${ME.w9Alerts})` : '')]);
  return items;
}
function buildChrome() {
  const nav = $('nav');
  const STAFF = ['questions', 'students', 'codes', 'bank', 'sharekit', 'mygroups', 'instructors', 'beta', 'feedback', 'purchases', 'outcomes', 'reviews', 'endorse'];
  const items = navItems(), staff = items.filter(([v]) => STAFF.includes(v));
  nav.innerHTML = items.map(([v, l, sh]) => `<button type="button" data-nav="${v}" class="${STAFF.includes(v) ? 'nav-staff' : ''}">${sh ? `<span class="lg">${l}</span><span class="sh">${sh}</span>` : l}</button>`).join('')
    + (staff.length ? `<span class="nav-more-wrap"><button type="button" class="nav-more" id="nav-more" aria-haspopup="true" aria-expanded="false">Manage${ME.questions && (ME.questions.open || ME.questions.visitors) ? ` <span class="badge">${(ME.questions.open || 0) + (ME.questions.visitors || 0)}</span>` : ''} ▾</button>
      <div class="menu" id="more-menu" hidden>${staff.map(([v, l]) => `<button type="button" data-nav="${v}">${l}</button>`).join('')}</div></span>` : '');
  nav.querySelectorAll('[data-nav]').forEach(b => b.onclick = () => { const mm = $('more-menu'); if (mm) mm.hidden = true; nav_(b.dataset.nav); });
  if (staff.length) {
    const mm = $('more-menu');
    $('nav-more').onclick = e => { e.stopPropagation(); mm.hidden = !mm.hidden; $('nav-more').setAttribute('aria-expanded', String(!mm.hidden)); };
    document.addEventListener('click', () => { mm.hidden = true; });
  }
  $('home-btn').onclick = () => nav_('home');
  const roleName = ME.user.practice ? (ME.user.role === 'instructor' ? (superTester() ? 'Practice instructor (test mode)' : 'Beta tester · instructor profile') : (superTester() ? 'Practice student (test mode)' : 'Beta tester · student profile')) : inTestMode() ? (ME.user.role === 'super' ? 'Super instructor · test mode on' : 'Beta tester · testing as super instructor') : { super: 'Super instructor', instructor: 'Instructor', student: 'Student' }[ME.user.role];
  $('acct').innerHTML = `<button type="button" id="theme-btn" class="theme-btn"></button><button type="button" id="acct-btn" aria-haspopup="true" aria-expanded="false">${esc(ME.user.name.split(' ')[0])} ▾</button>
    <div class="menu" id="acct-menu" hidden><div class="who">${esc(ME.user.practice ? ME.user.name : ME.user.email)}<br><span class="role">${roleName}</span></div>
    ${ME.user.practice && superTester() ? '<button type="button" id="m-back">Back to my account</button>' : ''}${ME.user.role === 'super' ? `<button type="button" id="m-test">${ME.user.testMode ? 'Leave test mode' : 'Enter test mode'}</button>` : ''}${ME.user.role !== 'student' && !ME.user.practice && !ME.user.sandbox ? '<button type="button" id="m-mail">Email alerts</button>' : ''}<button type="button" id="m-guide">FAA knowledge test guide</button><button type="button" id="m-fb">Send feedback</button>${ME.user.practice || ME.user.beta ? '' : '<button type="button" id="m-pw">Change password</button>'}${ME.user.canReset ? '<button type="button" id="m-reset">Reset my progress</button>' : ''}${ME.user.practice && superTester() ? '' : '<button type="button" id="m-out">Sign out</button>'}</div>`;
  const menu = $('acct-menu');
  if ($('m-mail')) $('m-mail').onclick = () => { menu.hidden = true; showEmailAlerts(); };
  $('theme-btn').onclick = () => setTheme(themeNow() === 'dark' ? 'light' : 'dark'); syncThemeUi();
  $('acct-btn').onclick = e => { e.stopPropagation(); menu.hidden = !menu.hidden; $('acct-btn').setAttribute('aria-expanded', String(!menu.hidden)); };
  document.addEventListener('click', () => { menu.hidden = true; });
  if ($('m-pw')) $('m-pw').onclick = () => nav_('account');
  if ($('m-test')) $('m-test').onclick = () => setTestMode(!ME.user.testMode);
  if ($('m-back')) $('m-back').onclick = leavePractice;
  $('m-guide').onclick = () => nav_('faa');
  if ($('m-reset')) $('m-reset').onclick = () => { nav_('account'); setTimeout(() => { const r = $('reset'); if (r) r.scrollIntoView({ block: 'start' }); }, 300); };
  $('m-fb').onclick = () => openFeedback({ where: 'general', context: 'Page: ' + (location.hash || '#/home') });
  document.querySelectorAll('.brand ~ .beta-chip, #school-name ~ .beta-chip').forEach(x => x.remove());
  // Test mode bar: stays above every page (outside the page area that re-renders) and switches between
  // the tester's own account (the super instructor's tools on practice data), their instructor profile, and their student profile.
  const oldPb = $('pr-banner'); if (oldPb) oldPb.remove();
  if (ME.user.sandbox || ME.user.practice) {
    const cur = ME.user.sandbox ? 'home' : ME.user.profile || '';
    const other = ME.user.practice && !ME.user.profile;
    const seg = (to, label) => `<button type="button" class="seg ${cur === to ? 'on' : ''}" data-prof="${to}" ${cur === to ? 'aria-pressed="true"' : 'aria-pressed="false"'}>${label}</button>`;
    app.insertAdjacentHTML('beforebegin', `<div class="testmode practice-bar" id="pr-banner"><div><b>Test mode.</b> ${other ? `You are using the site as practice ${ME.user.role} <b>${esc(ME.user.name)}</b>. ` : ''}Switch profiles to test the site as ${superTester() ? 'the super instructor, ' : ''}an instructor${superTester() ? ',' : ''} or a student; nothing you do in test mode is real. Use the "Suggest a change" box at the bottom of each page, or "Report a problem", to tell us what you find.</div>
      <div class="row" style="gap:6px;align-items:center"><span class="muted" style="font-size:13px">Testing as</span><span class="segs">${superTester() ? seg('home', 'Super instructor') : ''}${seg('instructor', 'Instructor')}${seg('student', 'Student')}</span>
      ${ME.user.sandbox && ME.user.role === 'super' ? '<button class="btn smallbtn" type="button" id="pr-leave">Leave test mode</button>' : ''}</div></div>`);
    $('pr-banner').querySelectorAll('[data-prof]').forEach(b => b.onclick = () => switchProfile(b.dataset.prof));
    if ($('pr-leave')) $('pr-leave').onclick = () => setTestMode(false);
  }
  if (ME.user.beta || ME.user.testMode || ME.user.practice) $('school-name').insertAdjacentHTML('afterend', `<span class="beta-chip">${ME.user.beta ? 'BETA' : 'TEST MODE'}</span>`);
  if ($('m-out')) $('m-out').onclick = async () => { await api('/logout', { body: {} });
    let bt = null; try { bt = localStorage.getItem('rr-beta-link'); } catch {}
    if (bt && (ME.user.beta || ME.user.practice)) { ME = null; hideChrome(); history.replaceState(null, '', '/');
      app.innerHTML = `<section class="auth"><div class="logo-card">${brandLogo('', esc(CONFIG.schoolName))}</div><div class="eyebrow">Beta testing</div><h1>You're signed out</h1><p class="sub">Open your beta link again whenever you want to come back.</p><div class="links-row"><a class="btn primary" href="/beta/${esc(bt)}">Back into the beta</a></div></section>`; return; }
    location.hash = ''; location.reload(); };
}
function setNav() {
  const map = { questions: 'questions', faa: 'ref', review: 'home', deep: 'exam', usng: 'home', capgrid: 'home', night: 'home', story: 'home', survey: 'home', reviews: 'reviews', sharekit: 'sharekit', mygroups: 'mygroups', home: 'home', intro: 'home', lesson: 'home', quiz: 'home', cards: 'cards', exam: 'exam', examrun: 'exam', results: 'exam', ref: 'ref', students: 'students', student: 'students', codes: 'codes', instructors: 'instructors', beta: 'beta', feedback: 'feedback', bank: 'bank', purchases: 'purchases', outcomes: 'outcomes' };
  document.querySelectorAll('[data-nav]').forEach(b => b.dataset.nav === map[S.view] ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  const more = $('nav-more'); if (more) ['questions', 'students', 'codes', 'bank', 'sharekit', 'mygroups', 'instructors', 'beta', 'feedback', 'purchases', 'outcomes', 'reviews'].includes(map[S.view]) ? more.setAttribute('aria-current', 'page') : more.removeAttribute('aria-current');
}
function nav_(view) {
  if (S.view === 'examrun') { S.leaveAsk = view; render(); return; }
  if (location.hash === '#/' + view) route(); else location.hash = '#/' + view;
}
window.addEventListener('hashchange', () => { if (ME && LESSONS && ME.termsCurrent !== false) route(); });
function route() {
  const parts = location.hash.replace(/^#\/?/, '').split('/');
  const v = parts[0] || 'home';
  if (v === 'lesson' && parts[1]) return go('lesson', { task: parts[1] }, true);
  if (v === 'deep' && parts[1]) return go('deep', { task: parts[1], codes: (parts[2] || '').split(',').filter(Boolean) }, true);
  if (v === 'student' && parts[1]) return go('student', { id: +parts[1] }, true);
  if (v === 'cards') return go('cards', parts[1] ? { deck: decodeURIComponent(parts[1]) } : {}, true);
  // A refresh in the middle of a section or area quiz reopens the same saved quiz.
  if (v === 'quiz' && (parts[1] === 'task' || parts[1] === 'area') && parts[2]) return startQuiz(parts[1], parts[2]);
  if (['home', 'intro', 'usng', 'capgrid', 'night', 'story', 'survey', 'reviews', 'sharekit', 'mygroups', 'exam', 'ref', 'students', 'codes', 'instructors', 'account', 'beta', 'review', 'feedback', 'bank', 'faa', 'questions', 'purchases', 'outcomes', 'endorse'].includes(v)) return go(v, {}, true);
  go('home', {}, true);
}
function go(view, extra, fromHash) {
  if (timerId && view !== 'examrun') { clearInterval(timerId); timerId = null; }
  S = Object.assign({ view }, extra || {});
  if (!fromHash) {
    const h = view === 'lesson' ? '#/lesson/' + S.task : view === 'deep' ? '#/deep/' + S.task + (S.codes && S.codes.length ? '/' + S.codes.join(',') : '') : view === 'student' ? '#/student/' + S.id : view === 'cards' ? '#/cards' + (S.deck ? '/' + S.deck : '')
      : view === 'quiz' && (S.scope === 'task' || S.scope === 'area') ? `#/quiz/${S.scope}/${S.id}`
      : ['quiz', 'examrun', 'results'].includes(view) ? null : '#/' + view;
    if (h && location.hash !== h) { history.pushState(null, '', h); }
  }
  render(); window.scrollTo(0, 0);
}
function render() {
  document.body.classList.remove('focus-lesson');
  setNav();
  const fn = { home: vHome, intro: vIntro, lesson: vLesson, deep: vDeep, usng: vUsng, capgrid: vCapGrid, night: vNight, story: vStory, survey: vSurvey, reviews: vReviews, sharekit: vShareKit, mygroups: vMyGroups, quiz: vQuiz, exam: vExamIntro, examrun: vExamRun, results: vResults, ref: vRef,
    students: vStudents, student: vStudent, codes: vCodes, instructors: vInstructors, purchases: vPurchases, outcomes: vOutcomes, account: vAccount, beta: vBeta, review: vReview, bank: vBank, faa: vFaa, questions: vQuestions, cards: vCards, endorse: vEndorse, feedback: () => { S.tab = 'feedback'; return vBeta(); } }[S.view];
  if ((S.view === 'students' || S.view === 'student' || S.view === 'codes' || S.view === 'bank' || S.view === 'questions' || S.view === 'mygroups') && staffRole() === 'student') return go('home');
  if ((S.view === 'instructors' || S.view === 'beta' || S.view === 'feedback' || S.view === 'purchases' || S.view === 'outcomes' || S.view === 'reviews' || S.view === 'endorse') && staffRole() !== 'super') return go('home');
  Promise.resolve(fn()).then(() => { testModeBanner(); pageGuides(); suggestBox(); bindFigs(); bindFeedback(); labelTables(); app.querySelectorAll('[data-guide]').forEach(b => b.onclick = () => go('faa')); }).catch(e => { if (e.message !== 'signed-out') app.innerHTML = `<div class="msg error">${esc(e.message)}</div>`; });
}

/* ---------------- beta test mode: page guides ---------------- */
// In test mode, each page opens a short guide the first time: what the page is for, how it works, and what to try.
// The "About this page" button reopens it. Seen pages are remembered in this browser only.
const inTesting = () => !!(ME && ME.user && (ME.user.sandbox || ME.user.practice));
const GUIDES = {
  home: { s: ['Study page', 'This is the student\'s home base. It lists the 17 lessons by ACS area with each one\'s status, the certificate requirements, and the FAA test result card.',
      ['Open a lesson and mark it read; the checklist and status chips should update.', 'Look at the requirements card and see what is still needed for the certificate.', 'Use "Practice all of Area …" under an area for an untimed area quiz.'] ],
    t: ['Study page (super instructor, test mode)', 'You are in test mode as the super instructor: the Manage menu has every super instructor page filled with practice data, so nothing real changes. Use the bar at the top to switch to the Instructor or Student profile and test those sides the way a beta tester does.',
      ['Open Manage to try every super instructor page with practice data.', 'Switch to Instructor in the yellow bar to see the students, questions, and certificates from an instructor\'s side.', 'Switch to Student to see exactly what a student sees, including lessons unlocking in order and the certificate steps.'] ] },
  lesson: { any: ['Lesson', 'Each lesson covers one task from the FAA Private Pilot Airplane ACS. It opens with "About this lesson" (what it covers, why it matters, its topics, and its share of the test), then a real job to think about, gives a bottom line for each section, goes one section per screen with Back and Next (or the whole lesson on one page), mixes in "Check yourself" questions, memory hooks, diagrams, hands-on tools and quick games, and test traps, and ends with the answer to the job and three things to remember. Students open lessons in order: the next one unlocks when this one is read and its section quiz is passed at 100%.',
      ['In lesson I.B, go through the step-by-step version: Next is blocked until each Check yourself question is answered, and the place is remembered if you leave.', 'Try the two hands-on tools in I.B (altitude limits and civil twilight) with different settings and check the answers against the rules.', 'Answer the "Check yourself" questions and check the explanations.', 'As the student profile, confirm the next lesson stays locked until this section quiz is passed.', 'Tap a figure to open it full screen and zoom; check that it is readable on your phone.', 'Check the facts against the references at the top; the links open the FAA documents.', 'Use "Report a problem with this lesson" for anything wrong or unclear.', 'As a student, send a question from "Questions for your instructor" at the bottom.'] ] },
  quiz: { any: ['Section quiz', 'A quiz draws a set of questions from this section, least-seen first. Each answer is checked right away with an explanation and reference. 100% is needed to complete a section, and answers are saved if you leave or refresh.',
      ['Answer a few, refresh the page, and confirm the quiz picks up where you left off.', 'Finish it, then retake it and check that the questions change.', 'Use "Report a problem with this question" on any question that is wrong, unclear, or has a typo.'] ] },
  exam: { any: ['Practice exam', 'A full exam is 60 questions in 2 hours, weighted like the FAA test; a short one is 20 questions in 40 minutes; both draw new questions each time. Practice Tests 1 and 2 are fixed 60-question sets with no shared questions, for measuring progress. Answers are graded only when submitted, and the timer keeps running if you leave.',
      ['Take Practice Test 1, then retake it and confirm the questions are the same.', 'Start a short exam, leave partway, and come back to resume it.', 'Try "Leave and reset" to throw away an attempt.', 'Submit and check the result: scores by area and the ACS codes to review.'] ] },
  examrun: { any: ['Taking an exam', 'This works like the testing center: no answers until you submit. Flag questions to come back to, and watch the timer.',
      ['Jump around with the question grid and flag a few questions.', 'Check that the chart figures are readable on your device.', 'Submit with some questions unanswered and confirm they count as missed.'] ] },
  results: { any: ['Exam result', 'Laid out like an FAA test report: overall score, score by area, and the ACS codes behind every missed question, each linked to its lesson. "Your weak spots" lists the lessons where you scored lowest, each with a deep dive and focused practice.',
      ['Select an ACS code and confirm it opens the right lesson.', 'Check the missed-question review: your answer, the correct answer, and the explanation.'] ] },
  ref: { any: ['Reference', 'Numbers to know for the test, every FAA testing supplement and study guide figure, and links to the official FAA sources.',
      ['Open several figures and zoom in.', 'Check the numbers on the quick reference cards against the regulations.', 'Open the FAA knowledge test guide from the top card.'] ] },
  faa: { any: ['FAA knowledge test guide', 'Step-by-step instructions for the endorsement, getting an FTN, booking the knowledge test with PSI, test day, results, and retests. Students must confirm they read it before their certificate appears.',
      ['Read it as a first-time applicant would; flag any step that is unclear or out of date.', 'As the student profile, finish the course and confirm the certificate appears only after checking the box at the bottom.'] ] },
  review: { any: ['FAA test report review', 'A student who reports "I didn\'t pass" enters the ACS codes from their FAA test report. The codes make a review plan pointing to the lessons to restudy, with focused practice on just those subjects. The plan stays until the student reports a new result or clears it.',
      ['Enter a few codes such as PA.I.A.K3 and PA.I.E.K1 and check the review plan.', 'Start focused practice and confirm the questions match those subjects.'] ] },
  account: { any: ['Your account', 'Change your password, and as a tester reset your own course progress to start over.',
      ['Try the reset (type RESET) if you want to go through the course again from the start.'] ] },
  questions: { any: ['Student questions', 'Questions students send from the end of a lesson. Every instructor sees every student\'s questions and any of them can answer; each thread shows the student\'s own instructor. Replies show up on the student\'s lesson page.',
      ['Answer the open question from Riley Thompson.', 'Switch to the Student profile, ask a question from a lesson, then switch back to Instructor and answer it.', 'Try "Close without answering" and "Reopen".'] ] },
  students: { any: ['Students', 'Every student with lessons read, section quizzes passed, best full exam, and status. The practice class has students who are finished, in progress, and not started, one who passed the FAA test, and one who did not.',
      ['Open a finished student and view, print, or download their certificate.', 'Open Casey Ramirez, who did not pass the FAA test, and look at the review plan from their test report codes.', 'Add a practice student and select "Use the course as …" to go through the course as them.', 'View or print the sample certificate from the top of this page.'] ] },
  student: { any: ['Student details', 'One student\'s progress, exams, most-missed topics, FAA test result and review plan, and account actions such as reset codes and assigning an instructor.',
      ['Copy a reset link and look at what it says.', 'Change the assigned instructor.', 'For a practice student, try "Complete every course requirement" and "Clear all progress".'] ] },
  codes: { any: ['Invite codes', 'Codes and links that let new students or instructors create an account. Each one works once. In test mode they start with TEST and cannot create real accounts.',
      ['Create a few codes and copy the link.', 'Open a TEST link in a private window and confirm it is refused.', 'Revoke an unused code.'] ] },
  bank: { any: ['Question bank', 'Every practice question with its permanent number (Q-###), ACS code, correct answer, explanation, and reference. Instructors use it to look up a question a student asks about.',
      ['Search for a topic or a question number and check the answers and explanations.', 'Report anything wrong with the feedback button in your name menu, including the Q number.'] ] },
  instructors: { any: ['Instructors', 'The super instructor adds instructors with an invite code and can remove them; their students move to the super instructor. In test mode you can add practice instructors and use the site as them.',
      ['Add a practice instructor, assign a practice student to it, and select "Use the site as …".', 'Create a reset code for an instructor.'] ] },
  sharekit: { any: ['Share kit', 'Your personal link to the course, with a QR code to download, a printable flyer, and ready-made social media images. Visits through your link are counted, and buyers who come through it are credited to you.', ['Copy your link and download the QR code.', 'Download a social media image with your link and QR code on it.', 'Print a flyer.'] ] },
  story: { any: ['Share your story', 'After reporting that they passed the FAA test, students can rate the course and write a short review. With their permission, approved reviews may be shown on the site and in advertising.', ['Write a review and choose how your name is shown.'] ] },
  survey: { any: ['Course survey', 'A short end-of-course survey for students who finished the course. Answers help improve the course.', ['Answer the survey; nothing here is required except the overall rating and the recommend question.'] ] },
  reviews: { any: ['Reviews and survey', 'Student reviews waiting for approval, and the end-of-course survey results. Only reviews the student agreed to share can be approved, and only approved ones appear on the start page.', ['Approve or hide a review.', 'Read the survey averages and comments.'] ] },
  capgrid: { any: ['CAP grid system', 'An optional "Beyond the test" page on the sectional chart grid system used by Civil Air Patrol and some search and rescue teams. Not on the FAA test.',
      ['Read how grids are numbered and lettered.', 'Try the practice questions; they are not saved.'] ] },
  night: { any: ['Night Operations course', 'An optional "Beyond the test" course: six short sections and a 10-question final quiz. Anyone who gets every question right gets their own Night Operations certificate of completion.',
      ['Read the sections, then take the final quiz.', 'Download the certificate after passing.'] ] },
  usng: { any: ['U.S. National Grid', 'An optional "Beyond the test" page on the U.S. National Grid (USNG), the grid that FEMA and land search and rescue use to report locations. It is not on the FAA Part 107 test, so it does not count toward the certificate.',
      ['Read how a USNG coordinate is built.', 'Try the practice questions at the bottom; they are not saved.'] ] },
  deep: { any: ['Deep dive', 'More in-depth notes for one lesson, opened from "Your weak spots" on an exam or practice test result. The topics you missed come first, with worked examples, common traps, and where the FAA covers it.',
      ['Read the notes marked "You missed this".', 'Select Practice these topics for questions on just those topics.', 'Use Back to your exam result to pick another weak spot.'] ] },
  beta: { any: ['Beta testing', 'Where the super instructor makes one-person beta links and turns them on and off. The link is the tester\'s way in: no sign-up or password. In test mode everything here is practice data, so nothing affects real testers.',
      ['Create a couple of links by typing names, one per line, and copy one.', 'Turn a link off and back on, and open a tester\'s reports from the Progress and feedback column.'] ] },
  cards: { any: ['Flashcards', 'A deck of flashcards for each lesson. Students flip a card, then mark it "Got it" or "Still learning"; progress is saved to their account. Decks for lessons a student has not unlocked yet stay locked.',
      ['Study a deck and mark some cards each way, then use "Still learning" to review only those.', 'Try the keyboard: Space flips, 1 is Still learning, 2 is Got it.', 'Check every card against the lesson and report anything wrong.'] ] },
  feedback: { any: ['Feedback', 'Problem reports, feedback, and beta suggestions (Must fix items are listed first). The super instructor sees everyone\'s; in test mode you see only the reports you sent. Your reports do reach the real team.',
      ['Send a suggestion from the box at the bottom of any page, then find it under "Beta suggestions".', 'Send a report from a lesson or question, then find it here.', 'Mark one resolved and reopen it.'] ] },
};
function guideFor(view) {
  const g = GUIDES[view]; if (!g) return null;
  if (g.any) return g.any;
  return (ME.user.sandbox ? g.t : g.s) || g.s;
}
const TIP_KEY = () => 'rr-tips-' + (ME.user.practice ? 'p' : '') + ME.user.id;
function tipsSeen() { try { return JSON.parse(localStorage.getItem(TIP_KEY()) || '{}'); } catch { return {}; } }
function tipsSave(o) { try { localStorage.setItem(TIP_KEY(), JSON.stringify(o)); } catch {} }
// Email alerts for staff. On Cloudflare's free plan an address must be verified once before alerts can reach it.
async function showEmailAlerts(msgIn) {
  let d; try { d = await api('/email-alerts'); } catch (e) { alert(e.message); return; }
  const old = $('ea-wrap'); if (old) old.remove();
  const ov = document.createElement('div'); ov.className = 'modal-wrap'; ov.id = 'ea-wrap'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-labelledby', 'ea-title');
  const what = d.owner ? ['New visitor questions and student questions', 'New sales, refunds, and group requests', 'Instructor updates: notice answers, payment detail changes, W-9s completed, payments confirmed']
    : ['New questions from your students, and visitor questions', 'Sales made through your share link', 'Commission payments recorded, and W-9 requests'];
  const status = !d.mailReady ? '<div class="msg warn">Site email is not set up yet. Alerts start once it is.</div>'
    : d.verified ? `<div class="msg ok">Alerts can reach <b>${esc(d.email)}</b>.</div>`
    : d.verifySentAt ? `<div class="msg warn">Cloudflare sent a verification email to <b>${esc(d.email)}</b> on ${fmtDate(d.verifySentAt)}. Click the link in it once, then come back here. <button type="button" class="linkbtn" id="ea-recheck">I clicked it</button></div>`
    : d.selfVerify ? `<div class="msg">Before alerts can reach <b>${esc(d.email)}</b>, it has to be verified once. Turning alerts on sends you a verification email from Cloudflare.</div>`
    : `<div class="msg">Before alerts can reach <b>${esc(d.email)}</b>, ${d.owner ? 'add it as a destination address in Cloudflare Email Routing and click the link Cloudflare emails you, then check "Address verified" on Manage &gt; Instructors (or here, below your own row).' : 'the course owner has to add it in Cloudflare; Cloudflare then emails you a link to click once.'}</div>`;
  ov.innerHTML = `<div class="modal"><h3 id="ea-title" style="margin-top:0">Email alerts</h3>
    <p style="margin:0 0 8px">Get an email when something needs you:</p><ul style="margin:0 0 10px;padding-left:20px">${what.map(w => `<li>${w}</li>`).join('')}</ul>
    ${status}${msgIn ? `<div class="msg">${esc(msgIn)}</div>` : ''}
    <label class="check" style="margin-top:10px"><input type="checkbox" id="ea-on"${d.on ? ' checked' : ''}> <span>Send me email alerts${d.from ? ` from ${esc(d.from)}` : ''}</span></label>
    ${d.owner && !d.selfVerify && !d.verified ? '<label class="check" style="margin-top:6px"><input type="checkbox" id="ea-mine"> <span>I verified my address in Cloudflare</span></label>' : ''}
    <p class="muted" style="font-size:13px;margin:8px 0 0">Alerts never include payment-account, tax, or other personal details.</p>
    <div class="row" style="gap:8px;margin-top:14px"><button class="btn primary" type="button" id="ea-done">Done</button>${d.on && d.verified && d.mailReady ? '<button class="btn" type="button" id="ea-test">Send me a test email</button>' : ''}</div></div>`;
  document.body.appendChild(ov);
  const close = () => ov.remove();
  ov.onclick = e => { if (e.target === ov) close(); }; $('ea-done').onclick = close;
  $('ea-on').onchange = async () => { try { const r = await api('/email-alerts', { body: { on: $('ea-on').checked } }); showEmailAlerts(r.msg); } catch (e) { alert(e.message); } };
  if ($('ea-mine')) $('ea-mine').onchange = async () => { try { await api(`/users/${ME.user.id}/email-verified`, { body: { on: true } }); showEmailAlerts(); } catch (e) { alert(e.message); } };
  if ($('ea-recheck')) $('ea-recheck').onclick = () => showEmailAlerts();
  if ($('ea-test')) $('ea-test').onclick = async () => { try { const r = await api('/email-alerts', { body: { test: true } }); showEmailAlerts(r.msg); } catch (e) { alert(e.message); } };
}
// One explanation of payments, taxes, and personal information for instructors: the sign-up page, the notice they must
// answer, and Share kit all use it, so they never say different things. rate is the instructor's commission percent.
function payTaxExplainer(rate) {
  return `<div class="ptx">
    <h4>How you get paid</h4>
    <ol>
      <li>Someone buys the course after coming through your share link, or names you as the instructor who referred them.</li>
      <li>You earn <b>${rate}%</b> of the course price before sales tax. It waits <b>14 days</b> (the buyer's refund window). A refunded order earns nothing, and if an order is refunded after you were paid, that amount comes off your next payment.</li>
      <li>The course owner pays what you are owed <b>directly to you</b>, by the payment app you choose in Share kit: Zelle, PayPal, Venmo, or Cash App. No taxes are withheld.</li>
      <li>Every sale and payment shows in your Share kit, and you confirm each payment with <b>I received this</b>.</li>
    </ol>
    <h4>Taxes</h4>
    <ul>
      <li>Commission income is taxable. You report it and pay any income and self-employment tax, even if you never receive a tax form.</li>
      <li>If your commissions reach <b>$2,000 in a calendar year</b> (the threshold for payments made in 2026; adjusted for inflation starting in 2027), <b>Avalara</b>, the course's tax-form service, emails you a secure link to fill out IRS Form W-9. Your next payment waits until it is done. If a W-9 is needed and not provided, 24% backup withholding may be required.</li>
      <li>For any year you are paid $2,000 or more, a <b>Form 1099-NEC</b> is filed with the IRS through Avalara and a copy is sent to you by January 31 of the next year. Payments through PayPal or Venmo for goods and services may be reported by those companies on Form 1099-K instead.</li>
    </ul>
    <h4>Your personal information</h4>
    <p><b>What the course owner and this site have:</b> your name and email; the payment app and handle you enter (such as a Zelle phone number or PayPal email); your sales, commissions, and payments; whether your W-9 is complete; and the IRS's yes-or-no check that your name and taxpayer number match.</p>
    <p><b>What they do not have:</b> your Social Security number or EIN, your W-9, your home or mailing address, or any bank account or card number. You enter your W-9 on Avalara's secure site, and Avalara keeps it. This site never stores it and never asks for those numbers, so never type them here.</p>
    <p class="muted" style="font-size:13px">General information, not tax advice. If you are unsure, talk to a tax professional.</p>
  </div>`;
}
// Commission and tax notice: every instructor must read it and either accept commissions or decline them. It cannot be
// dismissed any other way. Shown at first sign-in, and again from Share kit if they change their mind.
async function showCommissionNotice(opts = {}) {
  if ($('cn-wrap')) return;
  if (!opts.rate) { try { opts.rate = (await api('/commission-terms')).rate; } catch {} }
  if ($('cn-wrap')) return;
  const ov = document.createElement('div'); ov.className = 'modal-wrap'; ov.id = 'cn-wrap'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-labelledby', 'cn-title');
  ov.innerHTML = `<div class="modal cn-pop"><div class="eyebrow">Instructors · please read</div><h3 id="cn-title">Payments, taxes, and your information</h3>
    <p>Before you earn commissions as a ${esc(CONFIG.schoolName)} instructor, please read how payment, taxes, and your personal information work. Receiving commissions is your choice: you can decline below, stay an instructor, and keep getting the students who come through your link. You can change your mind later in Share kit; commissions then start from that point.</p>
    ${payTaxExplainer(opts.rate || 20)}
    <label class="check" style="margin-top:10px"><input type="checkbox" id="cn-ok"> <span>I have read this notice and understand how commissions are paid, how they are reported for taxes, and what personal information the course owner does and does not have.</span></label>
    <div id="cn-msg"></div>
    <div class="row" style="margin-top:14px;gap:8px;flex-wrap:wrap"><button class="btn primary" type="button" id="cn-yes" disabled>I understand. Pay me commissions</button><button class="btn" type="button" id="cn-no">No thanks, I don't want commissions</button></div></div>`;
  document.body.appendChild(ov);
  $('cn-ok').onchange = () => { $('cn-yes').disabled = !$('cn-ok').checked; };
  const answer = async accept => { try { await api('/commission-terms', { body: { accept, understood: $('cn-ok').checked } }); ov.remove(); await refreshMe(); if (opts.after) opts.after(); }
    catch (e) { errorBox($('cn-msg'), e.message); } };
  $('cn-yes').onclick = () => answer(true); $('cn-no').onclick = () => answer(false);
  $('cn-ok').focus();
}
function pageGuides() {
  const old = $('about-page'); if (old) old.remove();
  if (!inTesting()) return;
  const g = guideFor(S.view); if (!g) return;
  document.body.insertAdjacentHTML('beforeend', '<button type="button" class="about-page" id="about-page" aria-haspopup="dialog">About this page</button>');
  $('about-page').onclick = () => showGuide(S.view, g);
  const seen = tipsSeen();
  if (!seen.__off && !seen[S.view] && !document.querySelector('.modal-wrap')) showGuide(S.view, g);
}
function showGuide(view, [title, purpose, tries]) {
  const seen = tipsSeen(); seen[view] = 1; tipsSave(seen);
  const ov = document.createElement('div'); ov.className = 'modal-wrap'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-labelledby', 'gd-title');
  ov.innerHTML = `<div class="modal guide-pop"><div class="gp-tag">Beta test guide</div> <span class="locno">Location ${esc(locNo())}</span><h3 id="gd-title">${esc(title)}</h3>
    <p class="gp-purpose">${esc(purpose)}</p>
    <h4>What to try</h4><ul>${tries.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
    <p class="muted" style="font-size:14px;margin:12px 0 0">Have an idea or found a problem? Use the <b>Suggest a change to this page</b> box at the bottom of the page; it goes to the real team with this page noted.</p>
    <label class="check" style="margin-top:12px"><input type="checkbox" id="gd-off" ${seen.__off ? 'checked' : ''}> <span>Don't open these guides automatically (the "About this page" button still works)</span></label>
    <div class="row" style="margin-top:14px;gap:8px"><button class="btn primary" type="button" id="gd-ok">Got it</button><button class="btn" type="button" id="gd-fb">Send feedback about this page</button></div></div>`;
  document.body.appendChild(ov);
  const close = () => { const o = tipsSeen(); o.__off = $('gd-off').checked || undefined; if (!o.__off) delete o.__off; tipsSave(o); ov.remove(); document.removeEventListener('keydown', key); const ab = $('about-page'); if (ab) ab.focus(); };
  const key = e => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', key);
  ov.onclick = e => { if (e.target === ov) close(); };
  $('gd-ok').onclick = close;
  $('gd-fb').onclick = () => { close(); openFeedback({ where: 'general', context: `Page: ${title} (${location.hash || '#/home'})` }); };
  $('gd-ok').focus();
}

/* ---------------- beta test mode ---------------- */
const STAFF_VIEWS = ['questions', 'students', 'student', 'codes', 'bank', 'instructors', 'beta', 'feedback'];
function testModeBanner() {
  if (ME && ME.user && ME.user.practice) return;
  if (!inTestMode() || !STAFF_VIEWS.includes(S.view) || $('tm-banner')) return;
  app.insertAdjacentHTML('afterbegin', `<div class="testmode" id="tm-banner"><div><b>Test mode.</b> These are the super instructor's tools filled with made-up practice data and your practice students. Nothing you do here is real or goes live: codes and links you create start with TEST and cannot create accounts, practice students never appear to real staff, their certificates are marked samples, and no real student, instructor, or code is changed. Reports sent with "Report a problem" or "Send feedback" do reach the real feedback inbox.</div>
    <div class="row" style="gap:8px"><button class="btn smallbtn" type="button" id="tm-reset">Reset practice data</button></div></div>`);
  if ($('tm-leave')) $('tm-leave').onclick = () => setTestMode(false);
  $('tm-reset').onclick = async e => { const b = e.currentTarget; if (!b.dataset.arm) { b.dataset.arm = 1; b.textContent = 'Select again: also deletes practice students'; return; }
    await api('/sandbox/reset', { body: {} }); go(S.view === 'student' ? 'students' : S.view, {}, true); };
}
async function setTestMode(on) {
  await api('/test-mode', { body: { on } }); await refreshMe(); buildChrome(); go(on ? 'students' : 'home');
}
async function switchProfile(to) {
  try { await api('/profile/switch', { body: { to } }); } catch (e) { alertBar(e.message); return; }
  if (to !== 'home') try { localStorage.setItem('rr-tester-profile', to); } catch {}
  await refreshMe(); await loadLessons(); buildChrome(); go(to === 'instructor' ? 'students' : 'home');
}
function alertBar(msg) { const b = $('pr-banner'); if (b) b.insertAdjacentHTML('beforeend', `<div class="msg error" style="flex-basis:100%">${esc(msg)}</div>`); }
async function leavePractice() {
  await api('/practice/return', { body: {} }); await refreshMe(); await loadLessons(); buildChrome(); go('students');
}
async function openPractice(id, kind = 'students') {
  await api(`/practice/${kind}/${id}/open`, { body: {} }); await refreshMe(); await loadLessons(); buildChrome(); go(kind === 'instructors' ? 'students' : 'home');
}

/* ---------------- code links ---------------- */
// Every code is also a link that fills the code in for the person who opens it.
const CODE_LINK = { invite: 'join', reset: 'reset-password', reactivate: 'reactivate' };
const codeUrl = (kind, code) => `${location.origin}/${CODE_LINK[kind]}/${code}`;
let PENDING_RX = null; // reactivation code from a link, filled in after sign-in
function linkFromPath() {
  const m = location.pathname.match(/^\/(join|reset-password|reactivate)\/([A-Za-z0-9-]{4,20})\/?$/);
  return m ? { kind: m[1], code: m[2].toUpperCase() } : null;
}

/* ---------------- public start page ---------------- */
/* ---------------- public header for visitors (reuses the signed-in header bar) ---------------- */
function publicChrome(active) {
  const bar = $('bar'); bar.hidden = false; bar.classList.add('pub');
  const items = [['course', 'How it works', '/#how'], ['pricing', 'Pricing', '/#pricing'], ['groups', 'Teams', '/group-pricing'], ['guides', 'Guides', '/guides'], ['faq', 'FAQ', '/faq'], ['ask', 'Ask a question', '/#/ask']];
  $('nav').innerHTML = items.map(([v, l, href]) => `<a href="${href}" data-pub="${v}"${v === active ? ' aria-current="page"' : ''}>${l}</a>`).join('');
  $('acct').innerHTML = `<button type="button" id="pub-in" class="pub-in">Sign in</button>${(CONFIG.counts || {}).sample ? '<button type="button" id="pub-sample" class="btn primary pub-sample">Free sample test</button>' : ''}`;
  const go = (path, fn) => { history.replaceState(null, '', path); fn(); };
  // Views this page can draw itself open without reloading; Guides and FAQ load as their own pages.
  const inApp = { course: () => { if ($('l-tour')) $('l-tour').scrollIntoView({ behavior: 'smooth', block: 'start' }); else location.href = '/#how'; },
    pricing: () => { if ($('l-price')) $('l-price').scrollIntoView({ behavior: 'smooth', block: 'start' }); else location.href = '/#pricing'; },
    groups: () => go('/group-pricing', showGroups), ask: () => go('/#/ask', showAsk) };
  $('nav').querySelectorAll('[data-pub]').forEach(a => { const f = inApp[a.dataset.pub];
    if (f) a.onclick = e => { if (e.ctrlKey || e.metaKey || e.shiftKey || e.button) return; e.preventDefault(); f(); }; });
  $('home-btn').onclick = () => go('/', showLanding);
  $('pub-in').onclick = () => showAuth('login');
  if ($('pub-sample')) $('pub-sample').onclick = () => go('/#/sample', showSample);
}
function hideChrome() { const bar = $('bar'); bar.hidden = true; bar.classList.remove('pub'); }
function showLanding() {
  publicChrome(''); window.scrollTo(0, 0);
  const n = CONFIG.counts || {}, hasSample = (n.sample || 0) > 0;
  const asks = [
    ['Is it built on the FAA’s own test standard?', 'Every lesson follows a task in the Private Pilot Airplane Airman Certification Standards (FAA-S-ACS-6C), and every practice question is tagged with the same code the FAA prints on your knowledge test report.'],
    ['How long do you have access?', 'Your course access doesn’t expire, for as long as the course is offered. Study at your own pace and come back before your checkride, a flight review, or a retest.'],
    ['Do you study the figures you will see on test day?', 'Lessons show figures from the FAA testing supplement (FAA-CT-8080-2H) right where the text explains them, and you can zoom into every one.'],
    ['Is it more than reading?', 'Lessons go one screen at a time, with quick “Check yourself” questions, memory hooks, and common test traps. Every lesson has its own flashcard deck.'],
    ['Does practice look like the real test?', 'Full practice exams are 60 questions with a 2.5-hour limit, like the FAA PAR test, drawing new questions each time. Results list the ACS codes you missed, each linked to its lesson.'],
    ['What if you don’t pass the first time?', 'Enter the ACS codes from your FAA test report and get a review plan: the lessons behind each code and focused practice on just those subjects.'],
    ['Is there a person to ask?', 'You can send a question from the end of any lesson. An instructor answers, and you read the answer on the same page.'],
    ['What about the endorsement for the test?', 'Finish the course and you get a completion certificate with a verification page. Show it, with your practice exam results, to your flight instructor when you ask for your knowledge test endorsement.'],
  ];
  const stat = (v, l) => v ? `<div class="lstat"><b>${v}</b><span>${l}</span></div>` : '';
  const forSale = CONFIG.payments && CONFIG.payments.mode === 'live', price = (forSale && CONFIG.payments.price) || CONFIG.coursePrice || '';
  const sampleBtn = (id, cls) => hasSample ? `<button class="btn ${cls} big" type="button" id="${id}">Take the free sample test</button>` : '';
  app.innerHTML = `<section class="landing">
    <div class="lh">
      <div class="lh-copy">
        <p class="vet-badge"><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M12 2.5l2.9 6 6.6.8-4.9 4.6 1.3 6.6L12 17.2l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z"/></svg>Disabled veteran-owned</p>
        <h1 class="lh-title">Know the airplane. Know the rules. Pass the private pilot written.</h1>
        <p class="lead">A ground school for the FAA Private Pilot Airplane knowledge test, built lesson by lesson on the FAA’s own test standard, with the same testing supplement figures you are handed at the testing center. Your course access doesn’t expire.</p>
        ${price ? `<p class="lh-price"><b>${esc(price)}</b> one-time payment <span aria-hidden="true">·</span> access doesn’t expire</p>` : ''}
        <div class="row lh-ctas">${forSale ? `<button class="btn primary big" type="button" id="l-buy">Buy the course · ${esc(price)}</button>` : ''}${sampleBtn('l-sample', forSale ? '' : 'primary')}${forSale ? '' : `<button class="btn ${hasSample ? '' : 'primary '}big" type="button" id="l-how">${price ? 'See pricing' : 'See what’s inside'}</button>`}</div>
        ${hasSample ? `<p class="lh-sub">The sample test is 20 questions, no time limit, no account needed.${forSale ? ' <button type="button" class="linkbtn" id="l-claim">I bought the course</button>' : ''}</p>` : (forSale ? '<p class="lh-sub"><button type="button" class="linkbtn" id="l-claim">I bought the course</button></p>' : '')}
      </div>
      <div class="lh-art" aria-hidden="true">${landingChart()}</div>
    </div>
    <div class="lstats">${stat(n.lessons, 'ground lessons, in the order you fly')}${stat(n.questions, 'practice questions')}${stat(n.flashcards, 'flashcards')}<div class="lstat"><b>60</b><span>question timed practice exams, like the FAA PAR test</span></div><div class="lstat"><b>∞</b><span>access that doesn’t expire</span></div></div>

    <h2 class="land-h2" id="l-tour">What studying here looks like</h2>
    <section class="lstand"><div class="lstand-grid">
      <div class="lstand-card"><h3>Lessons built to stick</h3><p>Ground lessons in the order you fly, covering every element of the Private Pilot ACS. Each starts with a real situation to think through, gives the bottom line of every section, and ends with the common test traps and three things to remember.</p></div>
      <div class="lstand-card"><h3>Check yourself as you go</h3><p>A quick question ends every screen, with the explanation and the regulation behind the answer. A section quiz confirms you have it before the next lesson opens.</p></div>
      <div class="lstand-card"><h3>Flashcards for every lesson</h3><p>The numbers, definitions, and memory aids (ARROW, AV1ATE, A TOMATO FLAMES), one deck per lesson. Mark each card and review just the ones you are still learning.</p></div>
      <div class="lstand-card"><h3>Practice exams that read like your test report</h3><p>60 questions in 2.5 hours, new questions each time. Every result lists the ACS codes behind your misses, each linked to its lesson.</p></div>
      <div class="lstand-card"><h3>Ask an instructor from any lesson</h3><p>Stuck on a chart or a rule? Send a question from the end of the lesson. The answer appears on the same page.</p></div>
      <div class="lstand-card"><h3>Didn’t pass? Restudy exactly what you missed</h3><p>Enter the ACS codes from your FAA test report and get a review plan: the lessons behind each code, and focused practice on those subjects.</p></div>
    </div></section>

<section id="l-reviews" hidden></section>

    ${price ? `<section class="lprice" id="l-price" aria-labelledby="lp-h"><div class="lprice-card">
      <div class="lprice-head"><div class="eyebrow">One course, one price</div><h2 id="lp-h" class="land-h2" style="margin:4px 0 2px">Private pilot ground school, <span class="lp-amt">${esc(price)}</span></h2>
        <p class="muted" style="margin:0">One-time payment. No subscription. Any sales tax is added at checkout.</p></div>
      <ul class="lprice-list">
        <li>${n.lessons ? n.lessons + ' lessons' : 'Lessons'} built on the FAA’s test standard (ACS), one screen at a time</li>
        <li>${n.questions ? n.questions + ' practice' : 'Practice'} questions, section quizzes, and full 60-question practice exams</li>
        <li>FAA testing supplement figures in the lessons and questions</li>
        <li>${n.flashcards ? n.flashcards + ' flashcards' : 'Flashcards'} and memory hooks</li>
        <li>Questions answered by an instructor, from the end of any lesson</li>
        <li>A review plan built from your FAA test report if you need a retest</li>
        <li>Course completion certificate with its own verification page</li>
        <li>Access that doesn’t expire, for as long as the course is offered</li>
      </ul>
      <div class="lprice-cta">${forSale ? `<button class="btn primary big" type="button" id="lp-buy">Buy the course · ${esc(price)}</button><p class="muted" style="margin:8px 0 0;font-size:14px">Secure checkout by Stripe. Full refund within ${CONFIG.refundDays || 14} days, as long as no completion certificate has been issued.</p>`
        : `<p style="margin:0 0 10px"><b>Online enrollment isn’t open yet.</b> Have a question? Ask us.</p><div class="row" style="gap:8px">${hasSample ? '<button class="btn primary" type="button" id="lp-sample">Take the free sample test</button>' : ''}<button class="btn" type="button" id="lp-ask">Ask a question</button></div>`}
        <p style="margin:12px 0 0;font-size:14.5px">Training 5 or more student pilots? <a href="/group-pricing" id="lp-group">See group pricing</a>.</p></div>
    </div></section>` : ''}

    ${landingTeams()}

    <h2 class="land-h2" id="l-faq">Questions worth asking any ground school</h2>
    <dl class="asks">${asks.map(([q, a]) => `<div class="ask-row"><dt>${q}</dt><dd>${a}</dd></div>`).join('')}</dl>
    <p class="land-more"><a href="/faq">More questions and answers →</a></p>
    <section class="land-guides"><h2 class="land-h2">Free private pilot guides</h2><div class="sp-guides">
      <a class="sp-guide" href="/guides/how-to-get-your-private-pilot-certificate"><h3>How to get your private pilot certificate</h3><p>Requirements, your student pilot certificate, training hours, the knowledge test, and the checkride.</p><span>Read the guide →</span></a>
      <a class="sp-guide" href="/guides/private-pilot-knowledge-test"><h3>The private pilot knowledge test</h3><p>The format, what it covers, what to bring, and what happens after.</p><span>Read the guide →</span></a></div></section>

    ${hasSample ? `<div class="land-cta"><div><h2>See where you stand</h2><p>The sample test is the same 20 questions every time. Take it now, study, and take it again.</p></div>${sampleBtn('l-sample2', 'primary')}</div>` : ''}
    <div class="land-ask"><div><h3>Have a question before you buy?</h3><p class="muted">Ask about the course, the FAA test, or group access. An instructor answers on a private page you can come back to.</p></div><button class="btn big" type="button" id="l-ask2">Ask a question</button></div>
    <p class="muted land-note" style="margin-top:18px">Have an invite code from an instructor? <button type="button" class="linkbtn" id="l-code">Create your account</button></p>
  </section>`;
  const toSample = () => { history.replaceState(null, '', '/#/sample'); showSample(); };
  const on = (id, f) => { if ($(id)) $(id).onclick = f; };
  const toGroups = form => { history.replaceState(null, '', '/group-pricing'); showGroups(); if (form) setTimeout(() => { const f = $('gp-req'); if (f) f.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 50); };
  on('lt-see', () => toGroups(false)); on('lt-ask', () => toGroups(true));
  on('l-sample', toSample); on('l-sample2', toSample); on('lp-sample', toSample);
  on('l-how', () => ($('l-price') || $('l-tour')).scrollIntoView({ behavior: 'smooth', block: 'start' }));
  on('lp-buy', e => buyCourse(e.currentTarget)); on('l-buy', e => buyCourse(e.currentTarget));
  on('lp-ask', () => { history.replaceState(null, '', '/#/ask'); showAsk(); });
  on('lp-group', e => { e.preventDefault(); history.replaceState(null, '', '/group-pricing'); showGroups(); });
  if (location.hash === '#pricing') setTimeout(() => { const t = $('l-price'); if (t) t.scrollIntoView({ block: 'start' }); }, 80);
  on('l-code', () => showAuth('register'));
  on('l-claim', () => { history.replaceState(null, '', '/#/claim'); showClaim(); });
  { const rf = savedRef(); if (rf) fetch('/api/ref/' + rf).then(r => r.json()).then(d => { if (!d.name) return; const c = app.querySelector('.lh-copy .vet-badge');
    if (c) c.insertAdjacentHTML('afterend', `<p class="ref-ribbon">Recommended by your instructor <b>${esc(d.name)}</b></p>`); }).catch(() => {}); }
  fetch('/api/reviews').then(r => r.json()).then(d => { const box = $('l-reviews'); if (!box || !d.reviews || d.reviews.length < 3) return;
    box.hidden = false; box.className = 'lreviews';
    box.innerHTML = `<h2 class="land-h2">From students who passed</h2><div class="lrev-grid">${d.reviews.slice(0, 6).map(r => `<figure class="lrev"><div class="stars-ro" aria-label="${r.rating} out of 5 stars">${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</div><blockquote>${esc(r.body)}</blockquote><figcaption>${esc(r.name)}${r.location ? ', ' + esc(r.location) : ''}</figcaption></figure>`).join('')}</div><p class="muted" style="font-size:13px">Real reviews from students who reported passing the FAA knowledge test, shown with their permission. Results vary.</p>`; }).catch(() => {});
  if (location.hash === '#how') setTimeout(() => { const t = $('l-tour'); if (t) t.scrollIntoView({ block: 'start' }); }, 80);
  on('l-ask2', () => { history.replaceState(null, '', '/#/ask'); showAsk(); });
}
/* ---------------- public: FAQ and guides (rendered by the worker, src/content/pages.js) ---------------- */
function showStaticPage(path) {
  publicChrome(path === '/faq' ? 'faq' : 'guides');
  const sample = e => { if (e.ctrlKey || e.metaKey || e.shiftKey || e.button) return; e.preventDefault(); history.replaceState(null, '', '/#/sample'); showSample(); };
  app.querySelectorAll('a[href="/#/sample"]').forEach(a => a.onclick = sample);
  app.querySelectorAll('a[href="/#/ask"]').forEach(a => a.onclick = e => { if (e.ctrlKey || e.metaKey || e.shiftKey || e.button) return; e.preventDefault(); history.replaceState(null, '', '/#/ask'); showAsk(); });
}
function showAsk() {
  publicChrome('ask'); window.scrollTo(0, 0);
  app.innerHTML = `<section class="auth"><h1>Ask a question</h1>
    <p class="sub">Wondering whether ${esc(CONFIG.schoolName)} is right for you, how the FAA test works, or how group access works? Ask here. An instructor will answer on a private page that you can come back to.</p>
    <form class="form" id="ak-form" novalidate>
      <div class="field"><label for="ak-name">Your name</label><input id="ak-name" autocomplete="name" maxlength="80"></div>
      <div class="field"><label for="ak-email">Email <span class="muted">(optional)</span></label><input id="ak-email" type="email" autocomplete="email" maxlength="200"><span class="hint">Only if you would also like a reply by email.</span></div>
      <div class="field"><label for="ak-q">Your question</label><textarea id="ak-q" rows="5" maxlength="3000" style="font:inherit;width:100%;padding:10px 12px;border:1px solid var(--line);border-radius:8px;background:var(--paper);color:var(--ink)"></textarea></div>
      <div class="gp-hp" aria-hidden="true"><label>Leave this empty <input id="ak-web" tabindex="-1" autocomplete="off"></label></div>
      <div id="ak-msg"></div><button class="btn primary" type="submit">Send question</button></form>
    <div class="links-row"><button type="button" id="ak-back">← Start page</button></div></section>`;
  $('ak-back').onclick = () => { history.replaceState(null, '', '/'); showLanding(); };
  $('ak-form').onsubmit = async e => { e.preventDefault(); const msg = $('ak-msg'); errorBox(msg, '');
    try { const r = await api('/visitor-question', { body: { name: $('ak-name').value, email: $('ak-email').value, question: $('ak-q').value, website: $('ak-web').value } });
      const link = location.origin + '/#/answer/' + r.token;
      $('ak-form').outerHTML = `<div class="msg ok"><b>Thanks, your question was sent.</b> An instructor will answer it on your private answer page. Save this link to check back:</div>
        <p class="row" style="gap:6px;margin:10px 0"><code class="sel" style="word-break:break-all">${esc(link)}</code><button class="btn smallbtn" type="button" id="ak-copy">Copy link</button></p>
        <p><a class="btn primary" href="/#/answer/${esc(r.token)}" id="ak-open">Open my answer page</a></p>`;
      $('ak-copy').onclick = e2 => copy(link, e2.currentTarget);
      $('ak-open').onclick = ev => { ev.preventDefault(); history.replaceState(null, '', '/#/answer/' + r.token); showAnswer(r.token); };
    } catch (err) { errorBox(msg, err.message); } };
}
async function showAnswer(token) {
  publicChrome('ask'); window.scrollTo(0, 0);
  app.innerHTML = '<p class="loading">Loading…</p>';
  const head = `<section class="auth">`;
  let d; try { d = await api('/visitor-answer/' + token); } catch (e) { app.innerHTML = head + `<h1>Question not found</h1><p class="sub">${esc(e.message)}</p></section>`; return; }
  app.innerHTML = head + `<div class="eyebrow">Your question · ${fmtDate(d.askedAt)}</div><h1>${d.answer ? 'Here is your answer' : 'We have your question'}</h1>
    <div class="va-q"><b>You asked:</b><p style="white-space:pre-wrap;margin:6px 0 0">${esc(d.question)}</p></div>
    ${d.answer ? `<div class="va-a"><b>${esc(d.answeredBy || 'Instructor')}${d.answeredBy ? ', instructor' : ''}</b> <span class="muted">· ${fmtDate(d.answeredAt)}</span><p style="white-space:pre-wrap;margin:6px 0 0">${esc(d.answer)}</p></div>`
      : `<p class="sub">${d.closed ? 'This question was closed without an answer on this page. If you gave an email address, check your inbox.' : 'No answer yet. An instructor will answer here, usually within a day or two. Bookmark this page and check back.'}</p>`}
    <div class="row" style="gap:8px;margin-top:14px"><button class="btn primary" type="button" id="va-sample">Take the free sample test</button><button class="btn" type="button" id="va-home">Start page</button><button class="btn" type="button" id="va-more">Ask another question</button></div></section>`;
  $('va-sample').onclick = () => { history.replaceState(null, '', '/#/sample'); showSample(); };
  $('va-home').onclick = () => { history.replaceState(null, '', '/'); showLanding(); };
  $('va-more').onclick = () => { history.replaceState(null, '', '/#/ask'); showAsk(); };
}
/* ---------------- public: group leader progress view (secret link, no sign-in) ---------------- */
async function showLeader(token) {
  hideChrome(); window.scrollTo(0, 0);
  app.innerHTML = '<p class="loading">Loading your group…</p>';
  let d; try { d = await api('/lead/' + token); } catch (e) { app.innerHTML = `<section class="auth"><div class="logo-card">${brandLogo('', esc(CONFIG.schoolName))}</div><h1>Link not valid</h1><p class="sub">${esc(e.message)}</p></section>`; return; }
  const T = d.totalTasks, st = d.students;
  const status = s => s.certificate ? '<span class="chip good">Certificate issued</span>' : s.complete ? '<span class="chip good">Course complete</span>' : s.lessons || s.quizzes || s.bestExam != null ? '<span class="chip read">In progress</span>' : '<span class="chip">Not started</span>';
  const faa = s => s.faa === 'passed' ? '<span class="chip good">Passed</span>' : s.faa === 'failed' ? '<span class="chip bad">Not passed</span>' : '<span class="muted">—</span>';
  const bar = (n, of) => `<span class="ld-bar"><span style="width:${of ? Math.round(n / of * 100) : 0}%"></span></span> ${n}/${of}`;
  const done = st.filter(s => s.complete || s.certificate).length, passed = st.filter(s => s.faa === 'passed').length;
  app.innerHTML = `<section class="groups">
    <div class="eyebrow">Group leader view · ${esc(CONFIG.schoolName)}</div><h1>${esc(d.org)}</h1>
    <p class="muted" style="max-width:70ch;margin-top:0">Course progress for the people who joined with your group link. Keep this link private: anyone who has it can see this page. Updated ${fmtDate(d.now)}.</p>
    <div class="stats ld-stats"><div><span class="n">${d.used} of ${d.seats}</span><span class="l">Seats used</span></div><div><span class="n">${done}</span><span class="l">Finished the course</span></div><div><span class="n">${passed}</span><span class="l">Reported passing the FAA test</span></div></div>
    ${st.length ? `<div class="table-wrap" style="margin-top:16px"><table class="dtable stack"><thead><tr><th>Name</th><th>Lessons</th><th>Section quizzes</th><th class="num">Best practice exam</th><th>Status</th><th>FAA test</th><th>Last active</th></tr></thead><tbody>
      ${st.map(s => `<tr><td><b>${esc(s.name)}</b><br><span class="muted" style="font-size:13px">Joined ${fmtDate(s.joined)}${s.active ? '' : ' · account off'}</span></td><td>${bar(s.lessons, T)}</td><td>${bar(s.quizzes, T)}</td>
        <td class="num">${s.bestExam == null ? '—' : `<span class="${s.bestExam >= s.examMin ? 'ok-t' : ''}">${s.bestExam}%</span>`}</td><td>${status(s)}</td><td>${faa(s)}</td><td>${fmtAgo(s.lastSeen)}</td></tr>`).join('')}</tbody></table></div>`
      : '<div class="empty" style="margin-top:16px">No one has joined yet. Share your group link with your people so they can create their accounts.</div>'}
    <section class="gp-card"><h2>What the columns mean</h2><ul class="gp-steps" style="list-style:disc">
      <li><b>Lessons:</b> lessons read, out of ${T}.</li>
      <li><b>Section quizzes:</b> lesson quizzes passed at the required score, out of ${T}.</li>
      <li><b>Best practice exam:</b> best score on a full 60-question practice exam. ${st[0] ? st[0].examMin : 80}% or better is needed to finish the course.</li>
      <li><b>Course complete:</b> every lesson read, every section quiz passed, and the practice exam score met. <b>Certificate issued</b> means they also downloaded their certificate of completion.</li>
      <li><b>FAA test:</b> the result each person reports after taking the real FAA knowledge test, if they have.</li></ul>
      <p class="muted" style="font-size:13.5px;margin:8px 0 0">Practice scores do not predict or guarantee a score on the FAA test.</p></section>
    <p><button class="btn" type="button" id="ld-ref">Refresh</button></p></section>`;
  $('ld-ref').onclick = () => showLeader(token);
  labelTables();
}
/* ---------------- public: group pricing for companies and organizations ---------------- */
function showGroups() {
  publicChrome('groups'); window.scrollTo(0, 0);
  const g = CONFIG.group || { base: 59, min: 5, tiers: [], quoteMin: 50, contact: '' };
  const usd = n => '$' + Number(n).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
  const per = n => { const t = g.tiers.filter(x => n >= x.min).pop(); return t ? t.perSeat : g.base; };
  const rows = [`<tr><td>1 to ${g.min - 1} people</td><td class="num">${usd(g.base)}</td><td>Regular price</td></tr>`]
    .concat(g.tiers.map(t => `<tr><td>${t.min} to ${t.max} people</td><td class="num"><b>${usd(t.perSeat)}</b></td><td><span class="chip good">Save ${t.pct}%</span></td></tr>`))
    .concat([`<tr><td>${g.quoteMin} or more</td><td class="num">Quote</td><td>Ask us for a price</td></tr>`]).join('');
  app.innerHTML = `<section class="groups">
    <p><button type="button" class="linkbtn" id="gp-back">← ${esc(CONFIG.schoolName)} home</button></p>
    <div class="eyebrow">For flight schools and groups</div>
    <h1>Group pricing</h1>
    <p class="lead">Getting several student pilots ready for the FAA private pilot knowledge test? Buy access for ${g.min} or more people and pay less for each one. Everyone gets the full course and their own account.</p>
    <div class="grid2 gp-top">
      <section class="gp-card"><h2>Price per person</h2>
        <div class="table-wrap"><table class="dtable"><thead><tr><th>Group size</th><th class="num">Each person</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>
        <div class="gp-calc"><label for="gp-n"><b>How many people?</b></label> <input id="gp-n" type="number" min="1" max="5000" value="10" inputmode="numeric"> <span id="gp-out" aria-live="polite"></span></div>
        <p class="muted" style="font-size:13.5px;margin:6px 0 0">Prices are in US dollars. Any sales tax is added at checkout.</p></section>
      <section class="gp-card"><h2>How it works</h2><ol class="gp-steps">
        <li><b>Tell us about your group</b> with the form below: your organization and how many people need access.</li>
        <li><b>We send you a secure checkout link</b> for the total. Payment is handled by Stripe, which emails your receipt.</li>
        <li><b>You get one group link</b> with that many seats. Share it with your people.</li>
        <li><b>Each person creates their own account</b> with the link and studies at their own pace. One seat is used per person.</li>
        <li><b>Follow their progress</b> with your private group leader link: lessons and quizzes finished, practice exam scores, who has finished the course, and FAA test results they report. Need more people later? We can add seats.</li></ol></section>
    </div>
    <section class="gp-card"><h2>What each person gets</h2><ul class="gp-list">
      <li>All ${(CONFIG.counts || {}).lessons || ''} lessons, built on the FAA's Private Pilot test standard (the ACS)</li>
      <li>${(CONFIG.counts || {}).questions || 'Hundreds of'} practice questions, section quizzes, and full 60-question practice exams</li>
      <li>Practice with FAA testing supplement figures</li>
      <li>Flashcards, weak-spot reviews after every exam, and in-depth notes</li>
      <li>Questions answered by an instructor</li>
      <li>A step-by-step guide to the FAA knowledge test</li>
      <li>A certificate of completion when they finish the course</li>
      <li>Access that doesn't expire</li></ul>
      <p class="muted" style="font-size:13.5px;margin:8px 0 0">Good for flight schools, flying clubs, colleges, high school aviation programs, and youth aviation organizations.</p></section>
    <section class="gp-card" id="gp-req"><h2>Ask for group access</h2>
      <p class="muted" style="margin-top:0">We will reply by email with the price and a checkout link. Nothing is charged until you pay that link.</p>
      <form class="form" id="gp-form" novalidate style="max-width:560px">
        <div class="field"><label for="gp-org">Organization</label><input id="gp-org" autocomplete="organization" maxlength="120"></div>
        <div class="field"><label for="gp-name">Your name</label><input id="gp-name" autocomplete="name" maxlength="80"></div>
        <div class="field"><label for="gp-email">Email</label><input id="gp-email" type="email" autocomplete="email" maxlength="200"></div>
        <div class="field"><label for="gp-phone">Phone <span class="muted">(optional)</span></label><input id="gp-phone" type="tel" autocomplete="tel" maxlength="30"></div>
        <div class="field"><label for="gp-seats">How many people need access?</label><input id="gp-seats" type="number" min="${g.min}" max="5000" inputmode="numeric" style="max-width:10em"><span class="hint">Group pricing starts at ${g.min} people.</span></div>
        <div class="field"><label for="gp-msg">Anything else? <span class="muted">(optional)</span></label><textarea id="gp-msg" rows="3" maxlength="2000" style="font:inherit;width:100%;padding:10px 12px;border:1px solid var(--line);border-radius:8px;background:var(--paper);color:var(--ink)"></textarea></div>
        <div class="gp-hp" aria-hidden="true"><label>Leave this empty <input id="gp-web" tabindex="-1" autocomplete="off"></label></div>
        <div id="gp-msgbox"></div><button class="btn primary" type="submit">Send request</button></form>
      ${g.contact ? `<p class="muted" style="font-size:14px">Or email <a href="mailto:${esc(g.contact)}">${esc(g.contact)}</a>.</p>` : ''}</section>
    <section class="gp-card"><h2>Already have a group?</h2><p class="muted" style="margin-top:0">See how many seats have been used. Enter your group code and the coordinator email we have on file.</p>
      <form class="gp-stform" id="gp-st" novalidate>
        <div class="field"><label for="gp-code">Group code</label><input id="gp-code" class="codebox" autocomplete="off" placeholder="GABC-DEFGHJ"></div>
        <div class="field"><label for="gp-cemail">Coordinator email</label><input id="gp-cemail" type="email" autocomplete="email"></div>
        <button class="btn" type="submit">Check seats</button></form><div id="gp-stout" aria-live="polite"></div></section>
    <p class="muted" style="font-size:13px;margin-top:18px">Not affiliated with or endorsed by the FAA. Completing the course does not guarantee a passing score on the FAA knowledge test. Purchases follow the <a href="/terms" target="_blank" rel="noopener">Terms of Use</a>.</p>
  </section>`;
  const calc = () => { const n = Math.max(1, Math.min(5000, parseInt($('gp-n').value, 10) || 1));
    $('gp-out').innerHTML = n >= g.quoteMin ? `${n} people: <b>ask us for a quote</b>` : `${n} × ${usd(per(n))} = <b>${usd(per(n) * n)}</b>${per(n) < g.base ? ` <span class="muted">(you save ${usd((g.base - per(n)) * n)})</span>` : ''}`; };
  $('gp-n').oninput = calc; calc();
  $('gp-back').onclick = () => { history.replaceState(null, '', '/'); showLanding(); };
  $('gp-form').onsubmit = async e => { e.preventDefault(); const box = $('gp-msgbox'), em = $('gp-email').value.trim(); errorBox(box, '');
    try { const r = await api('/group-request', { body: { org: $('gp-org').value, name: $('gp-name').value, email: $('gp-email').value, phone: $('gp-phone').value, seats: $('gp-seats').value, message: $('gp-msg').value, website: $('gp-web').value, ref: savedRef() } });
      $('gp-form').innerHTML = `<div class="msg ok"><b>Thanks, your request was sent.</b> ${r.quote ? 'We will email you a quote and a checkout link.' : `At ${usd(r.perSeat)} per person, we will email you a checkout link for the total.`} Watch for it at ${esc(em)}.</div>`;
    } catch (err) { errorBox(box, err.message); } };
  $('gp-st').onsubmit = async e => { e.preventDefault(); const out = $('gp-stout'); out.innerHTML = '';
    try { const r = await api('/group-status', { body: { code: $('gp-code').value, email: $('gp-cemail').value } });
      out.innerHTML = `<div class="msg ok" style="margin-top:10px"><b>${esc(r.org)}</b>: ${r.used} of ${r.seats} seats used, ${r.left} left.${r.closed ? ' This group link is closed.' : ''}</div>`;
    } catch (err) { errorBox(out, err.message); } };
}
// Start page band for companies and organizations: savings, one link, the group leader view, and the group prices.
function landingTeams() {
  const g = CONFIG.group || { base: 59, tiers: [], quoteMin: 50 };
  const best = g.tiers.length ? g.tiers[g.tiers.length - 1].pct : 30;
  const ic = d => `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const feats = [
    [ic('<path d="M20 12l-8 8-9-9V3h8z"/><circle cx="7.5" cy="7.5" r="1.5"/>'), `Save up to ${best}%`, `Buy access for ${g.min || 5} or more people and the price per person drops. The more people, the bigger the discount.`],
    [ic('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'), 'One link for everyone', 'Share a single group link. Each person creates their own account and studies at their own pace.'],
    [ic('<path d="M4 20V10"/><path d="M10 20V4"/><path d="M16 20v-7"/><path d="M22 20H2"/>'), 'See everyone’s progress', 'Your private group leader page shows lessons and quizzes finished, practice exam scores, who has finished, and FAA test results people report.'],
    [ic('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M19 8v6M16 11h6"/>'), 'Add people any time', 'New hires or new members later? We add seats to the same group link.'],
  ];
  const mock = [['Avery Collins', 17, 17, 92, 'Certificate issued', 'good'], ['Jordan Mitchell', 17, 17, 86, 'Course complete', 'good'], ['Riley Thompson', 11, 9, 74, 'In progress', 'read'], ['Taylor Brooks', 2, 1, null, 'In progress', 'read']];
  return `<section class="lteam" aria-labelledby="lt-h">
    <div class="lteam-copy"><div class="eyebrow">For flight schools and groups</div>
      <h2 id="lt-h">Training a team? Get everyone ready for less.</h2>
      <p>Flight schools, flying clubs, colleges, and aviation programs can put a whole class through the course on one order.</p>
      <ul class="lteam-feats">${feats.map(f => `<li><span class="lt-ic">${f[0]}</span><div><b>${f[1]}</b><span>${f[2]}</span></div></li>`).join('')}</ul>
      <div class="lteam-prices">${g.tiers.map(t => `<div><b>$${t.perSeat}</b><span>each for ${t.min}–${t.max}</span><em>save ${t.pct}%</em></div>`).join('')}<div><b>Quote</b><span>for ${g.quoteMin}+ people</span></div></div>
      <div class="row lteam-ctas"><button class="btn primary big" type="button" id="lt-ask">Ask for a group quote</button><button class="btn big" type="button" id="lt-see">See group pricing</button></div>
      <p class="muted" style="font-size:13.5px;margin:8px 0 0">Regular price $${g.base} per person. Nothing is charged until you pay the checkout link we send.</p></div>
    <div class="lteam-art" aria-label="Sample group leader view with made-up people"><div class="lt-mock"><div class="lt-mtop"><b>Group leader view</b><span>Sample</span></div>
      <div class="lt-mstats"><div><b>4 of 10</b><span>seats used</span></div><div><b>2</b><span>finished</span></div><div><b>1</b><span>passed the FAA test</span></div></div>
      ${mock.map(m => `<div class="lt-mrow"><div class="lt-mname">${m[0]}</div><div class="lt-mbar"><span style="width:${Math.round(m[1] / ((CONFIG.counts || {}).lessons || 1) * 100)}%"></span></div><div class="lt-mmeta">${m[1]}/${(CONFIG.counts || {}).lessons || ''} lessons · ${m[3] == null ? 'no exam yet' : 'best exam ' + m[3] + '%'}</div><span class="chip ${m[5]}">${m[4]}</span></div>`).join('')}</div></div>
  </section>`;
}
// Hero illustration: a stylized VFR sectional with the airspace a pilot has to read before flying.
function landingChart() {
  return `<svg class="chart-art" viewBox="0 0 560 460" role="img">
    <defs><pattern id="ct" width="560" height="460" patternUnits="userSpaceOnUse"><path d="M0 120 C 90 100 160 150 250 130 S 420 80 560 110 M0 300 C 120 280 200 330 300 310 S 470 260 560 290 M0 390 C 140 370 260 420 380 400 S 500 360 560 380" fill="none" stroke="#c8d3a8" stroke-width="1.2"/></pattern>
      <clipPath id="frame"><rect x="0" y="0" width="560" height="460" rx="18"/></clipPath></defs>
    <g clip-path="url(#frame)">
      <rect width="560" height="460" fill="#E4EBCF"/><rect width="560" height="460" fill="url(#ct)"/>
      <path d="M392 0 C 380 60 420 110 470 150 C 520 190 540 240 560 250 L560 0 Z" fill="#CFE3EE"/>
      <path d="M60 330 C 90 300 140 310 150 340 C 160 372 110 392 82 380 C 58 368 46 350 60 330 Z" fill="#CFE3EE"/>
      <!-- Class C: solid magenta, 5 NM core and 10 NM shelf -->
      <circle cx="250" cy="215" r="150" fill="none" stroke="#9A2B76" stroke-width="5" opacity=".9"/>
      <circle cx="250" cy="215" r="78" fill="none" stroke="#9A2B76" stroke-width="5" opacity=".9"/>
      <rect x="229" y="203" width="44" height="7" rx="3" fill="#9A2B76" transform="rotate(-28 251 206)"/>
      <rect x="236" y="214" width="40" height="7" rx="3" fill="#9A2B76" transform="rotate(32 256 217)"/>
      <g class="clbl"><text x="212" y="175">40</text><line x1="208" y1="181" x2="238" y2="181"/><text x="207" y="198">SFC</text></g>
      <g class="clbl"><text x="350" y="128">40</text><line x1="346" y1="134" x2="376" y2="134"/><text x="353" y="151">12</text></g>
      <!-- Class D: dashed blue with ceiling box -->
      <circle cx="455" cy="370" r="58" fill="none" stroke="#1373BE" stroke-width="3.5" stroke-dasharray="11 7"/>
      <rect x="438" y="304" width="34" height="22" fill="#E4EBCF" stroke="#1373BE" stroke-width="2" stroke-dasharray="4 3"/><text x="455" y="320" class="dlbl">25</text>
      <circle cx="455" cy="370" r="7" fill="#1373BE"/>
      <!-- Military training route -->
      <path d="M0 438 L 180 418 L 320 448" fill="none" stroke="#7E8A9A" stroke-width="2.5"/><text x="96" y="417" class="mlbl" transform="rotate(-6 96 417)">VR1207</text>
      <!-- Obstruction -->
      <path d="M40 176 l9 -26 l9 26 Z" fill="none" stroke="#1E3A5F" stroke-width="2.5"/><circle cx="49" cy="177" r="2.5" fill="#1E3A5F"/>
      <text x="38" y="128" class="olbl">1549</text><text x="36" y="146" class="olbl sm">(523)</text>
      <!-- Flight path (a continuous loop through the Class C core) and airplane -->
      <path id="fl-loop" d="M60 262 C 110 240 150 262 208 240 C 270 215 330 250 360 300 C 390 352 330 400 250 392 C 160 384 70 336 60 262 Z" fill="none"/>
      <path class="fpath" d="M60 262 C 110 240 150 262 208 240 C 270 215 330 250 360 300 C 390 352 330 400 250 392 C 160 384 70 336 60 262 Z" fill="none" stroke="#0B2440" stroke-width="2.5" stroke-dasharray="3 7" stroke-linecap="round" opacity=".55">
        <animate attributeName="stroke-dashoffset" from="0" to="-100" dur="3s" repeatCount="indefinite"/></path>
      <g class="fdrone"><g>
        <circle r="34" fill="#fff" opacity=".85"/>
        <g fill="#0B2440"><path d="M18 0 C 16 -3 10 -3.5 4 -3.5 L -14 -3 L -18 -1.5 L -18 1.5 L -14 3 L 4 3.5 C 10 3.5 16 3 18 0 Z"/>
        <path d="M6 -3 L 0 -26 L -5 -26 L -3 -3 Z M6 3 L 0 26 L -5 26 L -3 3 Z"/><path d="M-12 -2 L -16 -11 L -19 -11 L -18 -2 Z M-12 2 L -16 11 L -19 11 L -18 2 Z"/></g>
        <rect x="18" y="-7" width="2" height="14" fill="#1373BE"/></g>
        <animateMotion dur="16s" repeatCount="indefinite" rotate="auto" keyPoints="0;1" keyTimes="0;1" calcMode="linear"><mpath href="#fl-loop"/></animateMotion></g>
    </g>
    <!-- Callout -->
    <g class="callout"><rect x="14" y="16" width="250" height="62" rx="10"/><text x="30" y="42">Over the 40/12 shelf at 3,500 MSL:</text><text x="30" y="64" class="em">who do you need to talk to?</text></g>
  </svg>`;
}

/* ---------------- free sample test (no account) ---------------- */
let SAMPLE = null;
const SAMPLE_KEY = 'rr-sample-picks';
async function showSample() {
  hideChrome();
  if (!SAMPLE) { app.innerHTML = '<p class="loading">Loading the sample test…</p>';
    try { SAMPLE = await fetch('/api/sample-test').then(r => r.json()); } catch { app.innerHTML = '<div class="msg error">The sample test could not be loaded. Try again in a moment.</div>'; return; }
    let saved = null; try { saved = JSON.parse(localStorage.getItem(SAMPLE_KEY) || 'null'); } catch {}
    SAMPLE.picks = Array.isArray(saved) && saved.length === SAMPLE.questions.length ? saved : SAMPLE.questions.map(() => null);
    SAMPLE.i = Math.max(0, SAMPLE.picks.findIndex(x => x === null)); SAMPLE.result = null; }
  if (SAMPLE.result) return sampleResults();
  if (!SAMPLE.started && SAMPLE.picks.every(x => x === null)) return sampleIntro();
  const S2 = SAMPLE, x = S2.questions[S2.i], n = S2.questions.length, done = S2.picks.filter(v => v !== null).length;
  app.innerHTML = `<div class="qwrap"><div class="qhead"><span class="eyebrow">Free sample test · no time limit</span><span class="muted">${S2.i + 1} / ${n}</span></div>
    <div class="progress"><span style="width:${done / n * 100}%"></span></div>
    <div class="row" style="gap:8px">${qtag(x.n)}<span class="code">${x.c}</span><span class="muted" style="font-size:13px">${esc(x.k)}</span></div>
    <p class="qtext">${esc(x.q)}</p>${figBlock(x.fig)}<div class="opts">${x.opts.map((o, j) => `<button class="opt ${S2.picks[S2.i] === j ? 'sel' : ''}" type="button" data-o="${j}" aria-pressed="${S2.picks[S2.i] === j}"><span class="ol">${LET[j]}</span><span>${esc(o)}</span></button>`).join('')}</div>
    <div class="qgrid" aria-label="Jump to a question">${S2.questions.map((_, j) => `<button type="button" class="${j === S2.i ? 'cur' : ''} ${S2.picks[j] !== null ? 'ans' : ''}" data-j="${j}">${j + 1}</button>`).join('')}</div>
    <div class="qfoot"><button class="btn" type="button" id="sp-prev" ${S2.i === 0 ? 'disabled' : ''}>← Previous</button>${S2.i + 1 < n ? '<button class="btn primary" type="button" id="sp-next">Next →</button>' : ''}<button class="btn ${S2.i + 1 === n ? 'primary' : ''}" type="button" id="sp-submit">Submit for grading (${done}/${n} answered)</button></div>
    <div id="sp-msg"></div><p style="margin-top:16px"><button type="button" class="linkbtn" id="sp-home">← Start page</button></p></div>`;
  const save = () => { try { localStorage.setItem(SAMPLE_KEY, JSON.stringify(S2.picks)); } catch {} };
  app.querySelectorAll('[data-o]').forEach(b => b.onclick = () => { S2.picks[S2.i] = +b.dataset.o; save(); showSample(); });
  app.querySelectorAll('[data-j]').forEach(b => b.onclick = () => { S2.i = +b.dataset.j; showSample(); });
  $('sp-prev').onclick = () => { S2.i--; showSample(); window.scrollTo(0, 0); };
  if ($('sp-next')) $('sp-next').onclick = () => { S2.i++; showSample(); window.scrollTo(0, 0); };
  $('sp-home').onclick = () => { history.replaceState(null, '', '/'); showLanding(); };
  $('sp-submit').onclick = async e => {
    const b = e.currentTarget;
    if (done < n && !b.dataset.arm) { b.dataset.arm = 1; b.textContent = `${n - done} unanswered (counted wrong). Select again to submit`; return; }
    try { S2.result = await fetch('/api/sample-test/grade', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ picks: S2.picks }) }).then(r => r.json()); }
    catch { return errorBox($('sp-msg'), 'Grading failed. Check your connection and try again.'); }
    sampleResults(); window.scrollTo(0, 0);
  };
}
function sampleIntro() {
  const n = SAMPLE.questions.length;
  app.innerHTML = `<section class="auth" style="max-width:640px"><div class="eyebrow">Free sample test</div><h1>${n} questions, no time limit</h1>
    <p class="sub">A short version of the FAA private pilot knowledge test, drawn from across the course. No account is needed.</p>
    <ul class="checks"><li>Take as long as you like. Move back and forth and change answers until you submit.</li><li>Some questions use charts from the FAA testing supplement; tap a chart to zoom.</li><li>The questions are the same every time, so you can come back after studying and compare scores.</li><li>The real test is 60 questions in 2.5 hours, and 70% passes.</li></ul>
    <div class="row" style="gap:10px;margin-top:16px"><button class="btn primary big" type="button" id="si-go">Start the sample test</button><button class="btn big" type="button" id="si-home">Back</button></div></section>`;
  $('si-go').onclick = () => { SAMPLE.started = true; showSample(); };
  $('si-home').onclick = () => { history.replaceState(null, '', '/'); showLanding(); };
}
function sampleResults() {
  const r = SAMPLE.result, pass = r.pct >= r.passPct;
  app.innerHTML = `<div class="eyebrow">Free sample test result</div><h1>${r.correct} of ${r.total} correct · ${r.pct}%</h1>
    <p class="lead" style="max-width:66ch">${pass ? `That is above the FAA's ${r.passPct}% passing score. A full course with practice exams will make sure you are ready for all 60 questions.` : `The FAA passing score is ${r.passPct}%. Studying the lessons and practicing with full exams will close the gaps below.`} This short sample does not predict your FAA test score.</p>
    <div class="row" style="gap:10px;margin:14px 0 6px"><button class="btn primary" type="button" id="sr-code">I have an invite code</button><button class="btn" type="button" id="sr-login">Sign in</button><button class="btn" type="button" id="sr-again">Retake the sample test</button><button class="btn" type="button" id="sr-home">Start page</button></div>
    <div class="review"><h3>Every question, with the answer</h3>${SAMPLE.questions.map((x, i) => { const res = r.results[i];
      return `<div class="ritem">${qtag(x.n)} <span class="code">${x.c}</span> <span class="chip ${res.correct ? 'good' : 'bad'}">${res.correct ? 'Correct' : 'Missed'}</span>${figLink(x.fig)}<div class="rq">${esc(x.q)}</div>
      <div class="ra">${res.correct ? '' : `<span class="x">Your answer: ${res.pick === null ? '(no answer)' : esc(x.opts[res.pick])}</span><br>`}<span class="ok">Correct: ${esc(x.opts[res.correctIndex])}</span></div><div class="ra muted">${esc(res.explanation)} (${refHtml(res.reference)})</div></div>`; }).join('')}</div>
    ${disclaimer()}`;
  bindFigs();
  $('sr-code').onclick = () => showAuth('register'); $('sr-login').onclick = () => showAuth('login');
  $('sr-again').onclick = () => { SAMPLE.picks = SAMPLE.questions.map(() => null); SAMPLE.i = 0; SAMPLE.result = null; SAMPLE.started = true; try { localStorage.removeItem(SAMPLE_KEY); } catch {} showSample(); window.scrollTo(0, 0); };
  $('sr-home').onclick = () => { history.replaceState(null, '', '/'); showLanding(); };
}

/* ---------------- auth screens ---------------- */
// Shown on the sign-up page when the code is an instructor invite: what the role involves and how commissions work.
function instructorIntro(r) {
  return `<div class="inst-intro"><h2>You're joining as an instructor</h2>
    <ul>
      <li><b>Your students.</b> Students who sign up with your invite codes, or who buy the course after coming through your link, become your students. You see their progress and answer the questions they send from the end of each lesson.</li>
      <li><b>Your share link.</b> After you sign up, open <b>Manage &gt; Share kit</b> for your personal link, QR code, and a printable poster.</li>
      <li><b>Commissions are optional.</b> After you sign up you will be asked to accept or decline them.</li>
    </ul>
    <details class="ptx-more" open><summary>Payments, taxes, and your personal information</summary>${payTaxExplainer(r.rate)}</details></div>`;
}
function showAuth(mode, opts = {}) {
  hideChrome();
  if (opts.code || location.pathname !== '/') history.replaceState(null, '', '/' + (location.hash || ''));
  const titles = { login: ['Sign in', `Welcome back to ${esc(CONFIG.schoolName)}.`], register: ['Create your account', 'You need the invite code your instructor gave you.'],
    reset: ['Reset your password', 'Ask your instructor for a reset code, then choose a new password.'], setup: ['First-time setup', 'Create the super instructor account. You will need the SETUP_TOKEN set on the server.'] };
  const f = {
    login: `<div class="field"><label for="a-email">Email</label><input id="a-email" type="email" autocomplete="email" required></div>
            <div class="field"><label for="a-pw">Password</label><input id="a-pw" type="password" autocomplete="current-password" required></div>`,
    register: `<div class="field"><label for="a-code">Invite code</label><input id="a-code" class="codebox" autocomplete="off" placeholder="ABCD-2345" required></div>
            <div class="field"><label for="a-name">Full name</label><input id="a-name" autocomplete="name" required><span class="hint">Printed on your certificate exactly as entered.</span></div>
            <div class="field"><label for="a-email">Email</label><input id="a-email" type="email" autocomplete="email" required></div>
            <div class="field"><label for="a-pw">Password</label><input id="a-pw" type="password" autocomplete="new-password" minlength="10" required><span class="hint">At least 10 characters.</span></div>
            <div class="field"><label for="a-pw2">Confirm password</label><input id="a-pw2" type="password" autocomplete="new-password" required></div><div class="field terms-box"><label class="check"><input id="a-terms" type="checkbox"> <span>I have read and agree to the <a href="/terms" target="_blank" rel="noopener">Terms of Use and Disclaimer</a>. I understand this course is a study aid, is not affiliated with the FAA, and does not guarantee that I will pass the FAA knowledge test.</span></label></div>`,
    reset: `<div class="field"><label for="a-email">Email</label><input id="a-email" type="email" autocomplete="email" required></div>
            <div class="field"><label for="a-code">Reset code</label><input id="a-code" class="codebox" autocomplete="off" required></div>
            <div class="field"><label for="a-pw">New password</label><input id="a-pw" type="password" autocomplete="new-password" minlength="10" required></div>
            <div class="field"><label for="a-pw2">Confirm new password</label><input id="a-pw2" type="password" autocomplete="new-password" required></div>`,
    setup: `<div class="field"><label for="a-token">Setup token</label><input id="a-token" type="password" autocomplete="off" required></div>
            <div class="field"><label for="a-name">Full name</label><input id="a-name" autocomplete="name" required></div>
            <div class="field"><label for="a-email">Email</label><input id="a-email" type="email" autocomplete="email" required></div>
            <div class="field"><label for="a-pw">Password</label><input id="a-pw" type="password" autocomplete="new-password" minlength="10" required></div>
            <div class="field"><label for="a-pw2">Confirm password</label><input id="a-pw2" type="password" autocomplete="new-password" required></div><div class="field terms-box"><label class="check"><input id="a-terms" type="checkbox"> <span>I have read and agree to the <a href="/terms" target="_blank" rel="noopener">Terms of Use and Disclaimer</a>. I understand this course is a study aid, is not affiliated with the FAA, and does not guarantee that I will pass the FAA knowledge test.</span></label></div>`,
  }[mode];
  const btn = { login: 'Sign in', register: 'Create account', reset: 'Set new password', setup: 'Create super instructor' }[mode];
  const links = mode === 'setup' ? '' : `<div class="links-row"><button type="button" id="to-start">← Start page</button>${mode !== 'login' ? '<button type="button" data-m="login">Sign in</button>' : ''}${mode !== 'register' ? '<button type="button" data-m="register">I have an invite code</button>' : ''}${mode !== 'reset' ? '<button type="button" data-m="reset">I have a reset code</button>' : ''}</div>`;
  app.innerHTML = `<section class="auth"><div class="logo-card">${brandLogo('', esc(CONFIG.schoolName) + ' · Private Pilot Ground School')}</div><h1>${titles[mode][0]}</h1><p class="sub">${titles[mode][1]}</p>
    ${opts.code ? `<div class="msg ok" style="margin-bottom:12px">Your ${mode === 'reset' ? 'reset' : 'invite'} code <b class="codebox">${esc(opts.code)}</b> is filled in below.${mode === 'reset' ? ' Enter the email for your account and choose a new password.' : ' Fill in the rest to create your account.'}</div>` : ''}${opts.note ? `<div class="msg ok" style="margin-bottom:12px">${esc(opts.note)}</div>` : ''}
    <form class="form" id="auth-form" novalidate>${f}<div id="a-msg"></div><button class="btn primary" type="submit">${btn}</button></form>${links}</section>`;
  app.querySelectorAll('[data-m]').forEach(b => b.onclick = () => showAuth(b.dataset.m));
  if ($('to-start')) $('to-start').onclick = () => { history.replaceState(null, '', '/'); showLanding(); };
  if (opts.code && $('a-code')) $('a-code').value = opts.code;
  // A group code: say which organization, and that the group leader can see course progress.
  if (mode === 'register' && $('a-code')) {
    $('a-code').insertAdjacentHTML('afterend', '<div id="a-group"></div>');
    $('a-code').insertAdjacentHTML('afterend', '<div id="a-inst"></div>');
    const checkInstructor = async () => { const c = $('a-code').value.trim(), box = $('a-inst'); if (!box) return; if (c.length < 6) { box.innerHTML = ''; return; }
      try { const r = await fetch('/api/invite-role/' + encodeURIComponent(c)).then(x => x.json()); box.innerHTML = r.role === 'instructor' ? instructorIntro(r) : ''; } catch { box.innerHTML = ''; } };
    $('a-code').addEventListener('change', checkInstructor); $('a-code').addEventListener('blur', checkInstructor); if (opts.code) checkInstructor();
    const checkGroup = async () => { const c = $('a-code').value.trim(), box = $('a-group'); if (!box) return; if (c.length < 9) { box.innerHTML = ''; return; }
      try { const r = await fetch('/api/group-join/' + encodeURIComponent(c)).then(x => x.json());
        box.innerHTML = r.group ? `<div class="msg ${r.full || r.closed ? 'err' : 'ok'}" style="margin-top:8px">${r.closed ? 'This group link has been closed.' : r.full ? 'All the seats for this group have been used.' : `You are joining <b>${esc(r.org)}</b>'s group.`} Your group leader can see your course progress: lessons and section quizzes finished, your best practice exam score, whether you finished the course, and any FAA test result you report.</div>` : ''; } catch {} };
    $('a-code').addEventListener('change', checkGroup); $('a-code').addEventListener('blur', checkGroup); if (opts.code) checkGroup();
  }
  $('auth-form').onsubmit = async e => {
    e.preventDefault();
    const v = id => ($(id) ? $(id).value.trim() : '');
    const msg = $('a-msg'); errorBox(msg, '');
    if ($('a-pw2') && $('a-pw').value !== $('a-pw2').value) return errorBox(msg, 'The two passwords do not match.');
    if ($('a-terms') && !$('a-terms').checked) return errorBox(msg, 'Check the box to accept the Terms of Use and Disclaimer.');
    const sub = e.submitter || app.querySelector('[type=submit]'); sub.disabled = true;
    try {
      if (mode === 'login') ME = await api('/login', { body: { email: v('a-email'), password: $('a-pw').value }, allow401: true });
      if (mode === 'register') ME = await api('/register', { body: { code: v('a-code'), name: v('a-name'), email: v('a-email'), password: $('a-pw').value, acceptTerms: true } });
      if (mode === 'setup') { ME = await api('/setup', { body: { token: $('a-token').value, name: v('a-name'), email: v('a-email'), password: $('a-pw').value, acceptTerms: true } }); CONFIG.needsSetup = false; }
      if (mode === 'reset') { await api('/reset', { body: { email: v('a-email'), code: v('a-code'), password: $('a-pw').value } }); showAuth('login'); $('a-msg').innerHTML = '<div class="msg ok">Password updated. Sign in with your new password.</div>'; return; }
      await refreshMe(); history.replaceState(null, '', '#/home'); enter();
    } catch (err) { errorBox(msg, err.message); sub.disabled = false; }
  };
}


const qnum = n => n ? 'Q-' + String(n).padStart(3, '0') : '';
const qtag = n => n ? `<span class="qnum" title="Question number, for reporting problems">${qnum(n)}</span>` : '';

/* ---------------- source references ---------------- */
// Each reference opens the current official document itself. Checked October 2026: AC 107-2 was replaced by
// AC 107-2A; AC 00-6B and AC 00-45H were cancelled in Dec 2022 and folded into the Aviation Weather Handbook
// (FAA-H-8083-28B); AC 150/5200-32B was replaced by 150/5200-32C.
const FAA_DOCS = {
  'FAA-S-ACS-6C': 'https://www.faa.gov/training_testing/testing/acs/private_airplane_acs_6.pdf',
  'FAA-H-8083-25C': 'https://www.faa.gov/regulations_policies/handbooks_manuals/aviation/phak',
  'FAA-H-8083-25': 'https://www.faa.gov/regulations_policies/handbooks_manuals/aviation/phak',
  'FAA-H-8083-3C': 'https://www.faa.gov/regulations_policies/handbooks_manuals/aviation/airplane_handbook',
  'FAA-H-8083-28B': 'https://www.faa.gov/sites/faa.gov/files/FAA-H-8083-28B.pdf',
  'FAA-H-8083-2A': 'https://www.faa.gov/sites/faa.gov/files/2022-06/risk_management_handbook_2A.pdf',
  'FAA-H-8083-2': 'https://www.faa.gov/sites/faa.gov/files/2022-06/risk_management_handbook_2A.pdf',
  'FAA-H-8083-1B': 'https://www.faa.gov/sites/faa.gov/files/regulations_policies/handbooks_manuals/aviation/FAA-H-8083-1.pdf',
};
const REF_LINKS = [
  [/^AIM\s+(\d+)-(\d+)-\d+/, m => `https://www.faa.gov/air_traffic/publications/atpubs/aim_html/chap${m[1]}_section_${m[2]}.html`],
  [/^AIM$/, () => 'https://www.faa.gov/air_traffic/publications/atpubs/aim_html/'],
  [/^(?:FAA )?(?:Aeronautical )?Chart User/, () => 'https://www.faa.gov/air_traffic/flight_info/aeronav/digital_products/aero_guide/'],
];
// Turn "14 CFR 107.51(a); AC 107-2A" into links to the official text. Supplement figures open in the figure viewer.
function refHtml(r) {
  return String(r || '').split(/;\s*/).filter(Boolean).map(part => {
    const cfr = part.match(/^14 CFR\s+(.+)$/);
    if (cfr) return '14 CFR ' + cfr[1].split(/,\s*/).map(sec => { const n = sec.replace(/\(.*$/, '').trim();
      return /^\d+\.\d+$/.test(n) ? `<a href="https://www.ecfr.gov/current/title-14/section-${n}" target="_blank" rel="noopener">${esc(sec)}</a>` : esc(sec); }).join(', ');
    const fig = part.match(/FAA-CT-8080-2H Figure (\d+)/);
    if (fig) { const f = FIGS.find(x => x[1] === 'Figure ' + fig[1]); if (f) return `<button type="button" class="linkbtn ref-fig" data-fig="${f[0]}" data-label="${esc(f[1])}">${esc(part)}</button>`; }
    const safos = part.match(/^SAFO\s+([\d,\s]+)$/);   // "SAFO 09013, 10017, 15010"
    if (safos) return 'SAFO ' + safos[1].split(/,\s*/).map(n => FAA_DOCS['SAFO ' + n] ? `<a href="${FAA_DOCS['SAFO ' + n]}" target="_blank" rel="noopener">${n}</a>` : esc(n)).join(', ');
    const doc = Object.keys(FAA_DOCS).find(k => part === k || part.startsWith(k + ' ') || part.startsWith(k + ','));
    if (doc) return `<a href="${FAA_DOCS[doc]}" target="_blank" rel="noopener">${esc(part)}</a>`;
    for (const [re, url] of REF_LINKS) { const m = part.match(re); if (m) return `<a href="${url(m)}" target="_blank" rel="noopener">${esc(part)}</a>`; }
    return esc(part);
  }).join('; ');
}

/* ---------------- figures (FAA-CT-8080-2H) ---------------- */
const FIGS = [['legend-1.png','Legend 1','Sectional chart legend'],['figure-1.png','Figure 1','Lift vector'],['figure-2.png','Figure 2','Load factor chart'],['figure-8.png','Figure 8','Density altitude chart'],
  ['figure-12.png','Figure 12','METARs'],['figure-15.png','Figure 15','TAFs'],['figure-18.jpg','Figure 18','Weather depiction chart'],['figure-19.png','Figure 19','Low-level significant weather prog charts'],
  ['figure-20.jpg','Figure 20','Sectional excerpt: Norfolk, Elizabeth City'],['figure-21.jpg','Figure 21','Sectional excerpt: Minot, Garrison'],['figure-22.jpg','Figure 22','Sectional excerpt: Coeur d\u2019Alene, Sandpoint'],
  ['figure-23.jpg','Figure 23','Sectional excerpt: Savannah, Allendale'],['figure-24.jpg','Figure 24','Sectional excerpt: Sulphur Springs, Greenville'],['figure-25.jpg','Figure 25','Sectional excerpt: Dallas\u2013Fort Worth'],
  ['figure-26.jpg','Figure 26','Sectional excerpt: Jamestown, Cooperstown'],['figure-31.png','Figure 31','Chart Supplement: Coeur d\u2019Alene'],['figure-47.png','Figure 47','VASI illustrations'],
  ['figure-48.png','Figure 48','Airport diagram'],['figure-49.png','Figure 49','Airport diagram (closed runway, displaced threshold)'],['figure-50.png','Figure 50','Wind sock and segmented circle'],
  ['figure-59.jpg','Figure 59','Sectional excerpt: Toledo, Findlay'],['figure-64.png','Figure 64','Airport markings'],['figure-65.png','Figure 65','Airport signs'],
  ['figure-69.jpg','Figure 69','Sectional excerpt'],['figure-70.jpg','Figure 70','Sectional excerpt'],['figure-71.jpg','Figure 71','Sectional excerpt'],['figure-74.jpg','Figure 74','Sectional excerpt'],
  ['figure-75.jpg','Figure 75','Sectional excerpt'],['figure-76.jpg','Figure 76','Sectional excerpt'],['figure-77.png','Figure 77','Chart Supplement'],['figure-78.jpg','Figure 78','Sectional excerpt'],
  ['figure-79.png','Figure 79','Chart Supplement'],['figure-80.jpg','Figure 80','Sectional excerpt'],['figure-81.png','Figure 81','Chart Supplement']];
// Current FAA sectional excerpts (Atlanta, effective Oct 29, 2026; Washington, effective Sep 3, 2026) used by "Current chart" practice questions.
const CC_FIGS = [];   // current FAA sectional excerpts, if the course adds any
const SG_FIGS = [];
function figBlock(fig) {
  if (!fig) return '';
  return `<figure class="qfig"><button type="button" class="qfig-btn" data-fig="${esc(fig.file)}" data-label="${esc(fig.label)}" aria-label="Enlarge ${esc(fig.label)}"><img src="/figures/${esc(fig.file)}" alt="${fig.src === 'cc' ? '' : 'FAA '}${esc(fig.label)}" loading="lazy"></button>
    <figcaption>${esc(fig.label)} · ${fig.src === 'cc' ? esc(fig.chart) + ' · Not for navigation' : 'FAA-CT-8080-2H'} · <button type="button" class="linkbtn" data-fig="${esc(fig.file)}" data-label="${esc(fig.label)}">Enlarge</button></figcaption></figure>`;
}
function figLink(fig) { return fig ? ` <button type="button" class="linkbtn" data-fig="${esc(fig.file)}" data-label="${esc(fig.label)}">View ${esc(fig.label)}</button>` : ''; }
function bindFigs(root = app) { root.querySelectorAll('[data-fig]').forEach(b => b.onclick = e => { e.preventDefault(); openFig(b.dataset.fig, b.dataset.label); }); }
// Pixels per nautical mile, from the scale printed on each chart. Current-chart pictures (cc-*) are cut from the FAA's
// 300 dpi sectional PDFs at full size: sectionals are 1:500,000, so 1 NM = 72,913 in / 500,000 x 300 dpi = 43.75 px.
// Testing-supplement sectional excerpts are reprinted at their own sizes ("not to scale ... use associated scale"), so
// each value was measured from the nautical-mile bar printed on that figure (10 NM spacing / 10).
const SM_PER_NM = 1.15078;
// FAA recurrent and Part 61 courses on FAASafety.gov (course landing pages).
const FAA_COURSES = { r677: 'https://www.faasafety.gov/gslac/ALC/CourseLanding.aspx?cID=677', r515: 'https://www.faasafety.gov/gslac/ALC/CourseLanding.aspx?cID=515', i451: 'https://www.faasafety.gov/gslac/ALC/CourseLanding.aspx?cID=451' };
const recurrentLinks = () => `<a href="${FAA_COURSES.r677}" target="_blank" rel="noopener">Part 107 Small UAS Recurrent (ALC-677)</a> for remote pilots, or <a href="${FAA_COURSES.r515}" target="_blank" rel="noopener">Part 107 Small UAS Recurrent – Part 61 Pilots (ALC-515)</a> if you also hold a part 61 pilot certificate with a current flight review`;
const FIG_SCALES = { 'figure-20.jpg': 29.22, 'figure-21.jpg': 38.13, 'figure-22.jpg': 37.7, 'figure-23.jpg': 35.6, 'figure-24.jpg': 39.65,
  'figure-25.jpg': 33.5, 'figure-26.jpg': 30.9, 'figure-59.jpg': 32.63, 'figure-69.jpg': 38.38, 'figure-70.jpg': 40.53, 'figure-71.jpg': 38.93,
  'figure-74.jpg': 39.27, 'figure-75.jpg': 39.33, 'figure-76.jpg': 39.77, 'figure-78.jpg': 37.9, 'figure-80.jpg': 40.57 };
function figScale(file) { return /^cc-/.test(file) ? 43.75 : FIG_SCALES[file] || null; }
function openFig(file, label) {
  let z = 0; const zooms = ['fit', 1, 1.6];
  const ov = document.createElement('div'); ov.className = 'lightbox'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', label);
  ov.innerHTML = `<div class="lb-bar"><b>${esc(label)}</b><span class="row" style="gap:6px">${figScale(file) ? '<button type="button" class="btn smallbtn" id="lb-r" aria-pressed="false">Ruler</button>' : ''}<button type="button" class="btn smallbtn" id="lb-z">Zoom in</button><a class="btn smallbtn" href="/figures/${esc(file)}" target="_blank" rel="noopener">Open in new tab</a><button type="button" class="btn smallbtn" id="lb-x">Close</button></span></div>
    <div class="lb-ruler" id="lb-rbar" hidden><span id="lb-read" aria-live="polite"></span><button type="button" class="btn smallbtn" id="lb-clr">Clear</button></div>
    <div class="lb-scroll"><div class="lb-stage"><img src="/figures/${esc(file)}" alt="${/^cc-/.test(file) ? '' : 'FAA '}${esc(label)}"><svg class="lb-svg" aria-hidden="true"></svg></div></div>`;
  document.body.appendChild(ov); document.body.style.overflow = 'hidden';
  const img = ov.querySelector('img'), sc = ov.querySelector('.lb-scroll'), stage = ov.querySelector('.lb-stage'), svg = ov.querySelector('.lb-svg');
  const apply = () => { const v = zooms[z]; if (v === 'fit') { img.style.width = ''; img.classList.add('fit'); stage.classList.add('fit'); } else { img.classList.remove('fit'); stage.classList.remove('fit'); img.style.width = (img.naturalWidth * v / (window.devicePixelRatio > 1 ? 2 : 1)) + 'px'; } ov.querySelector('#lb-z').textContent = z === zooms.length - 1 ? 'Fit to screen' : 'Zoom in'; };
  img.classList.add('fit'); stage.classList.add('fit');
  const close = () => { ov.remove(); document.body.style.overflow = ''; document.removeEventListener('keydown', key); };
  const key = e => { if (e.key === 'Escape') close(); };
  ov.querySelector('#lb-z').onclick = () => { z = (z + 1) % zooms.length; apply(); };
  ov.querySelector('#lb-x').onclick = close; document.addEventListener('keydown', key);
  img.ondblclick = () => { if (!ruler) { z = (z + 1) % zooms.length; apply(); } };
  ov.querySelector('#lb-x').focus();

  /* ruler: drag (or tap twice) to measure; distances use the scale printed on the chart */
  const pxPerNm = figScale(file); if (!pxPerNm) return;
  let ruler = false, A = null, B = null, drag = false;
  const read = ov.querySelector('#lb-read'), rbar = ov.querySelector('#lb-rbar'), rbtn = ov.querySelector('#lb-r');
  const fmt = n => n >= 99.95 ? n.toFixed(0) : n.toFixed(1);
  const pt = e => { const r = img.getBoundingClientRect(); return { x: Math.max(0, Math.min(img.naturalWidth, (e.clientX - r.left) * img.naturalWidth / r.width)), y: Math.max(0, Math.min(img.naturalHeight, (e.clientY - r.top) * img.naturalHeight / r.height)) }; };
  const px = () => A && B ? Math.hypot(B.x - A.x, B.y - A.y) : 0;
  const msg = () => {
    if (!A || !B || px() < 2) return read.innerHTML = '<b>Ruler:</b> drag on the chart to measure. Turn the ruler off to scroll.';
    const nm = px() / pxPerNm;
    read.innerHTML = `<b>${fmt(nm)} NM</b> · ${fmt(nm * SM_PER_NM)} SM <span class="lb-note">(using the chart's scale)</span>`;
  };
  const draw = () => {
    svg.setAttribute('viewBox', `0 0 ${img.naturalWidth} ${img.naturalHeight}`);
    if (!A) { svg.innerHTML = ''; return msg(); }
    const b = B || A, r = Math.max(img.naturalWidth, img.naturalHeight) / 160;
    svg.innerHTML = `<line x1="${A.x}" y1="${A.y}" x2="${b.x}" y2="${b.y}" class="lb-line-bg"/><line x1="${A.x}" y1="${A.y}" x2="${b.x}" y2="${b.y}" class="lb-line"/><circle cx="${A.x}" cy="${A.y}" r="${r}" class="lb-dot"/>${B ? `<circle cx="${b.x}" cy="${b.y}" r="${r}" class="lb-dot"/>` : ''}`;
    msg();
  };
  const setRuler = on => { ruler = on; rbtn.setAttribute('aria-pressed', String(on)); rbtn.textContent = on ? 'Ruler on' : 'Ruler'; rbtn.classList.toggle('on', on); rbar.hidden = !on; stage.classList.toggle('measuring', on); svg.style.display = on ? '' : 'none'; if (on) { if (!img.complete) img.onload = draw; draw(); } };
  rbtn.onclick = () => setRuler(!ruler);
  ov.querySelector('#lb-clr').onclick = () => { A = B = null; draw(); };
  stage.addEventListener('pointerdown', e => { if (!ruler) return; e.preventDefault(); stage.setPointerCapture(e.pointerId);
    const p = pt(e); if (A && !B && !drag) { B = p; } else { A = p; B = null; } drag = true; draw(); });
  stage.addEventListener('pointermove', e => { if (!ruler || !drag || !A) return; const p = pt(e); if (Math.hypot(p.x - A.x, p.y - A.y) > 3) { B = p; draw(); } });
  stage.addEventListener('pointerup', () => { if (ruler) { drag = false; draw(); } });
}

/* ---------------- terms acceptance ---------------- */
async function showTermsGate() {
  hideChrome();
  const t = await fetch('/api/terms').then(r => r.json());
  app.innerHTML = `<section class="auth" style="max-width:760px"><div class="eyebrow">${esc(CONFIG.schoolName)}</div><h1>Terms of Use and Disclaimer</h1>
    <p class="sub">Please read and accept the current terms (version ${esc(t.version)}) to continue.</p>
    <div class="terms-scroll" tabindex="0">${t.html}</div>
    <div class="field terms-box" style="margin-top:14px"><label class="check"><input id="t-ok" type="checkbox"> <span>I have read and agree to the Terms of Use and Disclaimer. I understand this course does not guarantee that I will pass the FAA knowledge test.</span></label></div>
    <div id="t-msg"></div><div class="row" style="margin-top:12px"><button class="btn primary" type="button" id="t-accept">Accept and continue</button><button class="btn" type="button" id="t-out">Sign out</button></div></section>`;
  $('t-accept').onclick = async () => {
    if (!$('t-ok').checked) return errorBox($('t-msg'), 'Check the box to accept the terms.');
    try { await api('/terms/accept', { body: { accept: true, version: t.version } }); await refreshMe(); enter(); } catch (e) { errorBox($('t-msg'), e.message); }
  };
  $('t-out').onclick = async () => { await api('/logout', { body: {} }); location.reload(); };
}


/* ---------------- mobile tables ---------------- */
function labelTables(root = app) {
  root.querySelectorAll('table.stack').forEach(t => {
    const heads = [...t.querySelectorAll('thead th')].map(th => th.textContent.trim());
    t.querySelectorAll('tbody tr').forEach(tr => [...tr.children].forEach((td, i) => { if (heads[i]) td.setAttribute('data-label', heads[i]); }));
  });
}

/* ---------------- location numbers ---------------- */
// Every page has a fixed number (P01, P02 …). Lessons, quizzes and students add the lesson code, so a report
// reads like "P02-I.A" = the lesson for ACS task I.A. The full list is in README.md under "Location numbers".
const PAGE_NO = { home: 'P01', lesson: 'P02', quiz: 'P03', exam: 'P04', examrun: 'P05', results: 'P06', ref: 'P07', faa: 'P08', review: 'P09',
  account: 'P10', questions: 'P11', students: 'P12', student: 'P13', codes: 'P14', bank: 'P15', instructors: 'P16', beta: 'P17', feedback: 'P18', cards: 'P19', deep: 'P20', usng: 'P21', capgrid: 'P22', night: 'P23', story: 'P24', survey: 'P25', reviews: 'P26', sharekit: 'P27', mygroups: 'P28' };
function locNo() {
  let n = PAGE_NO[S.view] || 'P00';
  if (S.view === 'feedback' || (S.view === 'beta' && S.tab === 'feedback')) n = 'P18';
  if (S.view === 'lesson' && S.task) n += '-' + S.task;
  else if (S.view === 'cards' && S.deck) n += '-' + S.deck;
  else if (S.view === 'quiz' && S.id) n += '-' + (S.scope === 'area' ? 'AREA.' : '') + S.id;
  else if (S.view === 'quiz' && S.scope) n += '-' + S.scope.toUpperCase();
  return n.replace(/[^A-Za-z0-9.-]/g, '').slice(0, 24);
}
const locName = () => {
  const g = guideFor(S.view), t = (S.view === 'lesson' || (S.view === 'quiz' && S.scope === 'task')) && TASKS.find(x => x.id === (S.task || S.id));
  return (g ? g[0] : S.view) + (t ? ` ${t.id}: ${t.title}` : '');
};

/* ---------------- beta test mode: suggestion box ---------------- */
// Testers get a "Suggest a change" box at the bottom of every page. It goes to the real feedback inbox
// as a Beta suggestion, with the page and the tester's priority attached.
const SUGG_TYPES = ['Suggestion', 'Wording', 'Missing feature', 'Layout or design', 'Bug', 'Content error'];
const SUGG_PRI = [['nice', 'Nice to have'], ['important', 'Important'], ['must', 'Must fix before launch']];
function suggestBox() {
  const old = $('sugg'); if (old) old.remove();
  if (!inTesting() || !app.firstElementChild) return;
  const loc = locNo(), page = locName();
  let closed = false; try { closed = localStorage.getItem('rr-sugg-closed') === '1'; } catch {}
  app.insertAdjacentHTML('beforeend', `<details class="sugg" id="sugg" ${closed ? '' : 'open'}><summary><span class="gp-tag">Beta tester</span> Suggest a change to this page <span class="locno" title="Location number of this page">Location ${esc(loc)}</span></summary>
    <form id="sg-f" novalidate><p class="muted" style="font-size:14px;margin:0 0 10px">Anything that should be added, changed, reworded, or fixed. It goes straight to the team's feedback inbox with this page's location number: <b>${esc(loc)}</b> (${esc(page)}).</p>
    <div class="sugg-grid"><div class="field"><label for="sg-type">Type</label><select id="sg-type">${SUGG_TYPES.map(t => `<option>${t}</option>`).join('')}</select></div>
    <fieldset class="field sg-pri"><legend>How important?</legend>${SUGG_PRI.map(([v, l], i) => `<label class="check"><input type="radio" name="sg-pri" value="${v}" ${i === 0 ? 'checked' : ''}> <span>${l}</span></label>`).join('')}</fieldset></div>
    <div class="field" style="margin-top:10px"><label for="sg-what">What should change?</label><textarea id="sg-what" rows="3" maxlength="3000" placeholder="Example: Put the airspace chart next to the paragraph that explains it."></textarea></div>
    <div class="field" style="margin-top:10px"><label for="sg-why">Why would it help? <span class="muted">(optional)</span></label><textarea id="sg-why" rows="2" maxlength="1000" placeholder="Example: I had to scroll back and forth to compare them."></textarea></div>
    <div id="sg-out" style="margin-top:10px"></div>
    <div class="row" style="margin-top:10px;gap:8px"><button class="btn primary" type="submit">Send suggestion</button>${ME.user.sandbox ? '<button class="btn" type="button" id="sg-mine">See my suggestions</button>' : ''}</div></form></details>`);
  const d = $('sugg');
  d.addEventListener('toggle', () => { try { localStorage.setItem('rr-sugg-closed', d.open ? '0' : '1'); } catch {} });
  const mine = $('sg-mine'); if (mine) mine.onclick = () => go('feedback', { tab: 'feedback', fkind: 'suggestions', fstatus: 'all' });
  $('sg-f').onsubmit = async e => { e.preventDefault(); const out = $('sg-out'); errorBox(out, '');
    const what = $('sg-what').value.trim(), why = $('sg-why').value.trim();
    if (!what) { errorBox(out, 'Type what should change.'); $('sg-what').focus(); return; }
    const pri = (document.querySelector('input[name="sg-pri"]:checked') || {}).value || 'nice';
    try {
      const r = await api('/feedback', { body: { where: 'page', loc, ref: (location.hash || '#/home').slice(0, 40), context: 'Page: ' + page, category: $('sg-type').value, priority: pri, message: what + (why ? '\n\nWhy: ' + why : '') } });
      $('sg-what').value = ''; $('sg-why').value = '';
      out.innerHTML = `<div class="msg ok" role="status">Thanks, your suggestion was sent as <b>${esc(r.ticket)}</b> (location ${esc(loc)}). You can send another.</div>`;
    } catch (err) { errorBox(out, err.message); } };
}

/* ---------------- feedback ---------------- */
function bindFeedback(root = app) {
  root.querySelectorAll('[data-fbw]').forEach(b => b.onclick = () => openFeedback({ where: b.dataset.fbw, ref: b.dataset.fbref, context: b.dataset.fbctx }));
}
function openFeedback({ where, ref, context }) {
  const loc = locNo();
  const cats = where === 'question' ? ['Wrong answer', 'Unclear question', 'Typo', 'Content error', 'Suggestion', 'Other']
    : where === 'lesson' ? ['Content error', 'Typo', 'Suggestion', 'Bug', 'Other'] : ['Bug', 'Suggestion', 'Content error', 'Other'];
  const ov = document.createElement('div'); ov.className = 'modal-wrap'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'Send feedback');
  ov.innerHTML = `<form class="modal" id="fbf" novalidate><h3 style="margin-top:0">${where === 'question' ? 'Report a problem with this question' : where === 'lesson' ? 'Report a problem with this lesson' : 'Send feedback'}</h3>
    <p class="locline"><span class="locno">Location ${esc(loc)}</span> <span class="muted">${esc(locName())}</span></p>
    ${context && where !== 'general' ? `<p class="muted" style="font-size:14px;margin:0 0 12px">${ref ? `<span class="code">${esc(ref)}</span> ` : ''}${esc(context.length > 180 ? context.slice(0, 180) + '…' : context)}</p>` : ''}
    <div class="field"><label for="fb-cat">Type</label><select id="fb-cat">${cats.map(c => `<option>${c}</option>`).join('')}</select></div>
    <div class="field" style="margin-top:10px"><label for="fb-msg">Details</label><textarea id="fb-msg" rows="5" maxlength="4000" placeholder="What is wrong, and what should it say? Include the regulation or source if you have it."></textarea></div>
    <div id="fb-out" style="margin-top:10px"></div>
    <div class="row" style="margin-top:12px"><button class="btn primary" type="submit">Send</button><button class="btn" type="button" id="fb-x">Cancel</button></div></form>`;
  document.body.appendChild(ov);
  const close = () => ov.remove();
  ov.addEventListener('click', e => { if (e.target === ov) close(); });
  $('fb-x').onclick = close; $('fb-msg').focus();
  $('fbf').onsubmit = async e => { e.preventDefault();
    try { const r = await api('/feedback', { body: { where, ref, loc, context, category: $('fb-cat').value, message: $('fb-msg').value } });
      $('fbf').innerHTML = `<h3 style="margin-top:0">Thanks</h3><p>Your feedback was sent as <b>${esc(r.ticket)}</b> from location <b>${esc(loc)}</b>.</p><button class="btn primary" type="button" id="fb-done">Close</button>`; $('fb-done').onclick = close; $('fb-done').focus();
    } catch (err) { errorBox($('fb-out'), err.message); } };
}

/* ---------------- beta link: the tester's sign-in ---------------- */
async function showBetaRegister(token) {
  hideChrome();
  let info = { valid: false };
  try { info = await fetch('/api/beta/' + token).then(r => r.json()); } catch {}
  const head = `<section class="auth"><div class="logo-card">${brandLogo('', esc(CONFIG.schoolName))}</div><div class="eyebrow">Beta testing</div>`;
  const inside = async () => { try { localStorage.setItem('rr-beta-link', token); } catch {} history.replaceState(null, '', '/#/home'); await refreshMe(); enter(); };
  if (!info.valid) {
    app.innerHTML = head + (info.pending
      ? `<h1>Waiting for approval</h1><p class="sub">Your beta access hasn't been approved yet. Open this same link again once it has.</p></section>`
      : `<h1>This beta link is off</h1><p class="sub">The person who invited you has turned this link off, or it has expired. Ask them to turn it back on or send you a new one.</p></section>`);
    return;
  }
  if (info.returning) {
    app.innerHTML = head + '<p class="loading">Opening the course…</p></section>';
    try { await api(`/beta/${token}/enter`, { body: {} }); return inside(); }
    catch (err) { app.innerHTML = head + `<h1>This beta link is off</h1><p class="sub">${esc(err.message)}</p></section>`; return; }
  }
  app.innerHTML = head + `<h1>Welcome to the beta</h1><p class="sub">Thanks for helping test ${esc(CONFIG.schoolName)}. There's no account to make and no password: <b>this link is how you get in</b>, so bookmark it or keep the message it came in. It is just for you, so please don't share it.</p>
    <p class="sub">You'll test the course from both sides, as a student and as an instructor, using made-up practice data. Use "Report a problem" or the "Suggest a change" box on any page to send corrections and ideas.</p>
    <form class="form" id="bf" novalidate>
      <div class="field"><label for="a-name">Your name</label><input id="a-name" autocomplete="name" value="${esc(info.name || '')}"><span class="hint">Shown with the feedback you send.</span></div>
      <div class="field terms-box"><label class="check"><input id="a-terms" type="checkbox"> <span>I have read and agree to the <a href="/terms" target="_blank" rel="noopener">Terms of Use and Disclaimer</a>, including the beta-testing section. I will not share this beta link.</span></label></div>
      <div id="a-msg"></div><button class="btn primary" type="submit">Start testing</button></form></section>`;
  $('bf').onsubmit = async e => { e.preventDefault(); const msg = $('a-msg'); errorBox(msg, '');
    if (!$('a-terms').checked) return errorBox(msg, 'Check the box to accept the Terms of Use and Disclaimer.');
    try { await api(`/beta/${token}/enter`, { body: { name: $('a-name').value.trim(), acceptTerms: true } }); inside(); }
    catch (err) { errorBox(msg, err.message); } };
}

/* ---------------- SUPER: BETA ---------------- */
async function vBeta() {
  const tab = S.tab || 'links';
  app.innerHTML = '<p class="loading">Loading…</p>';
  const head = `<div class="eyebrow">Super instructor${inTestMode() ? ' · test mode' : ''}</div><h1>${tab === 'feedback' ? 'Feedback' : 'Beta testing'}</h1>
    <div class="subtabs" role="tablist" ${S.view === 'feedback' ? 'hidden' : ''}><button type="button" role="tab" data-tab="links" aria-selected="${tab === 'links'}">Beta links</button><button type="button" role="tab" data-tab="feedback" aria-selected="${tab === 'feedback'}">${inTestMode() ? 'Feedback inbox (your reports)' : 'Feedback inbox (all users)'}</button></div>`;
  if (tab === 'feedback') {
    const status = S.fstatus || 'open', kind = S.fkind || 'all';
    const d = await api('/feedback?status=' + status + (kind === 'suggestions' ? '&kind=suggestions' : '') + (S.fuser ? '&user=' + S.fuser : ''));
    const PRI = { must: ['Must fix', 'bad'], important: ['Important', 'warn'], nice: ['Nice to have', 'read'] };
    app.innerHTML = head + `<div class="toolbar"><div class="row" style="gap:6px"><button class="btn smallbtn ${kind === 'all' ? 'primary' : ''}" type="button" data-fk="all">All reports</button><button class="btn smallbtn ${kind === 'suggestions' ? 'primary' : ''}" type="button" data-fk="suggestions">Beta suggestions${d.openSuggestions ? ` (${d.openSuggestions} open)` : ''}</button></div></div>
    <div class="toolbar"><div class="row" style="gap:6px"><button class="btn smallbtn ${status === 'open' ? 'primary' : ''}" type="button" data-fs="open">Open (${d.counts.open || 0})</button><button class="btn smallbtn ${status === 'resolved' ? 'primary' : ''}" type="button" data-fs="resolved">Resolved (${d.counts.resolved || 0})</button><button class="btn smallbtn ${status === 'all' ? 'primary' : ''}" type="button" data-fs="all">All</button></div>${d.feedback.length ? `<button class="btn smallbtn" type="button" id="fb-export">Copy ${status === 'all' ? 'all' : status} ${kind === 'suggestions' ? 'suggestions' : 'feedback'} as text</button>` : ''}</div>
    ${S.fuser ? `<div class="msg" style="margin:0 0 10px">Showing reports from <b>${esc(d.feedback[0] ? d.feedback[0].user_name : 'this tester')}</b> only. <a href="#" id="fb-everyone">Show everyone's</a></div>` : ''}
    <p class="muted" style="font-size:14px;margin:0 0 6px;max-width:70ch">Reports from beta testers, students and instructors are all saved here, in your Cloudflare database. Beta testers are marked BETA. To have Claude make the fixes, select <b>Copy … feedback as text</b>, paste it into your Claude chat, and ask for the changes. Mark items resolved once they are fixed.</p>
    ${d.feedback.length ? d.feedback.map(f => `<div class="fbitem"><div class="row" style="gap:8px;justify-content:space-between"><span><b class="ticket">FB-${String(f.id).padStart(4, '0')}</b> ${f.location ? `<span class="locno">Location ${esc(f.location)}</span> ` : ''}<span class="chip ${f.category === 'Wrong answer' || f.category === 'Content error' ? 'bad' : 'read'}">${esc(f.category)}</span> ${f.where_ref ? `<span class="code">${esc(f.where_ref)}</span>` : ''} <span class="muted" style="font-size:13px">${f.where_kind === 'page' ? 'beta suggestion' : esc(f.where_kind)}</span>${f.priority && PRI[f.priority] ? ` <span class="chip ${PRI[f.priority][1]}">${PRI[f.priority][0]}</span>` : ''}</span><span class="muted" style="font-size:13px">${esc(f.user_name)}${f.beta_link_id ? ' <span class="beta-chip sm">BETA</span>' : ''} · ${fmtDate(f.created_at)}</span></div>
      ${f.context ? `<p class="muted" style="font-size:14px;margin:8px 0 0">${esc(f.context)}</p>` : ''}<p style="margin:8px 0 0;white-space:pre-wrap">${esc(f.message)}</p>
      <div class="row" style="margin-top:10px;gap:8px"><span class="muted" style="font-size:13px">${/@beta\.invalid$/.test(f.user_email) ? 'Beta link' : esc(f.user_email)}</span>${f.status === 'open' ? `<button class="btn smallbtn" type="button" data-res="${f.id}">Mark resolved</button>` : `<span class="chip good">Resolved</span><button class="btn smallbtn" type="button" data-reo="${f.id}">Reopen</button>`}</div></div>`).join('')
      : '<div class="empty">No feedback here.</div>'}`;
    const ex = $('fb-export');
    if (ex) ex.onclick = () => {
      const lines = [`${CONFIG.schoolName} feedback (${status}), exported ${new Date().toLocaleString()}`, `${d.feedback.length} item${d.feedback.length > 1 ? 's' : ''}`, ''];
      d.feedback.forEach((f, i) => {
        lines.push(`FB-${String(f.id).padStart(4, '0')}${f.location ? ' @ ' + f.location : ''} [${f.category}]${f.priority && PRI[f.priority] ? ' [' + PRI[f.priority][0] + ']' : ''} ${f.where_kind === 'page' ? 'beta suggestion' : f.where_kind}${f.where_ref ? ' ' + f.where_ref : ''}${f.k ? ' (' + f.k + ')' : ''}`);
        if (f.context) lines.push(`   Question/page: ${f.context}`);
        lines.push(`   Tester note: ${f.message.replace(/\s*\n\s*/g, ' / ')}`);
        lines.push(`   From: ${f.user_name}${/@beta\.invalid$/.test(f.user_email) ? ' (beta link)' : ' <' + f.user_email + '>'} on ${fmtDate(f.created_at)}${f.status === 'resolved' ? ' (resolved)' : ''}`, '');
      });
      const text = lines.join('\n');
      copy(text, ex);
      let box = $('fb-export-box');
      if (!box) { ex.closest('.toolbar').insertAdjacentHTML('afterend', '<textarea id="fb-export-box" class="export-box" readonly rows="8" aria-label="Exported feedback"></textarea>'); box = $('fb-export-box'); }
      box.value = text; box.focus(); box.select();
    };
    const fe = $('fb-everyone'); if (fe) fe.onclick = e => { e.preventDefault(); S.fuser = 0; vBeta().then(() => { bindFigs(); testModeBanner(); suggestBox(); }); };
    app.querySelectorAll('[data-fs]').forEach(b => b.onclick = () => { S.fstatus = b.dataset.fs; vBeta().then(() => { bindFigs(); testModeBanner(); suggestBox(); }); });
    app.querySelectorAll('[data-fk]').forEach(b => b.onclick = () => { S.fkind = b.dataset.fk; vBeta().then(() => { bindFigs(); testModeBanner(); suggestBox(); }); });
    app.querySelectorAll('[data-res]').forEach(b => b.onclick = async () => { await api(`/feedback/${b.dataset.res}/resolve`, { body: {} }); await vBeta(); testModeBanner(); });
    app.querySelectorAll('[data-reo]').forEach(b => b.onclick = async () => { await api(`/feedback/${b.dataset.reo}/reopen`, { body: {} }); await vBeta(); testModeBanner(); });
  } else {
    const d = await api('/beta-links');
    const isOn = l => !l.closed_at && !l.ended_at && (l.testers.length ? l.testers.some(t => t.active && !t.pending) : l.expires_at >= d.now && l.uses < l.max_uses);
    const cell = l => {
      const t = l.testers[0], urlTxt = location.origin + '/beta/' + l.id, on = isOn(l), pend = t && t.pending;
      const who = `<b>${esc(t ? t.name : (l.note || 'Beta tester'))}</b>${t && l.note && l.note !== t.name ? `<br><span class="muted" style="font-size:13px">Link label: ${esc(l.note)}</span>` : ''}${t && !/@beta\.invalid$/.test(t.email) ? `<br><span class="muted" style="font-size:13px">${esc(t.email)}</span>` : ''}`;
      const link = `<div class="linkcell"><span class="linktxt">${esc(urlTxt)}</span><button class="btn smallbtn" type="button" data-cp="${esc(urlTxt)}">Copy link</button></div><span class="muted" style="font-size:12.5px">${t ? 'First used ' + fmtDate(t.created_at) + ' · last visit ' + fmtAgo(t.last_seen) : 'Not used yet'}</span>`;
      const status = l.ended_at ? '<span class="chip bad">Ended</span>' : pend ? '<span class="chip warn">Waiting for approval</span>' : on ? '<span class="chip good">On</span>' : '<span class="chip">Off</span>';
      const prog = t && !pend ? `${t.lessons ?? '—'}/${d.totalTasks} lessons · ${t.quizzes ?? '—'}/${d.totalTasks} quizzes · best exam ${t.bestExam == null ? '—' : t.bestExam + '%'} · <a href="#" data-fbof="${t.id}">${t.feedback} report${t.feedback === 1 ? '' : 's'}</a>` : '<span class="muted">—</span>';
      const acts = [];
      if (pend) acts.push(`<button class="btn smallbtn primary" type="button" data-t="${t.id}" data-tact="approve">Approve</button>`, `<button class="btn smallbtn" type="button" data-t="${t.id}" data-tact="deny">Deny</button>`);
      else if (!l.ended_at) acts.push(on ? `<button class="btn smallbtn danger" type="button" data-bl="${l.id}" data-act="off">Turn off</button>` : `<button class="btn smallbtn primary" type="button" data-bl="${l.id}" data-act="on">Turn on</button>`);
      return `<tr><td>${who}</td><td>${link}</td><td>${status}</td><td style="font-size:14px">${prog}</td><td><div class="row" style="gap:6px">${acts.join('')}</div></td></tr>`;
    };
    const anyOpen = d.links.some(l => !l.ended_at);
    app.innerHTML = head + `<p class="muted" style="max-width:70ch">Each tester gets their own link, and <b>the link is how they get in</b>: no sign-up, email, or password. The first time they open it they type their name and accept the Terms; after that the link opens the course straight away. Everything they send through "Report a problem" or "Suggest a change" is saved under their name. <b>Turn off</b> signs the tester out and keeps the link from working until you select <b>Turn on</b>. Because the link is the key, anyone the tester forwards it to gets in as that tester, so ask testers not to share it.</p>
    <form class="panel" id="blf" novalidate><h3>Create beta links</h3>
      <div class="field"><label for="bl-names">Testers, one name per line</label><textarea id="bl-names" rows="4" maxlength="6000" placeholder="Pat Smith&#10;Chris Jones" style="font:inherit;width:100%;padding:10px 12px;border:1px solid var(--line);border-radius:8px;background:var(--paper);color:var(--ink)"></textarea><span class="hint">One link is made for each name (up to 50 at a time). The name is filled in for the tester, and they can change it the first time they open the link.</span></div>
      <div class="row" style="margin-top:14px"><button class="btn primary" type="submit">Create links</button></div><div id="bl-out"></div></form>
    ${d.links.length ? `<div class="toolbar" style="margin-top:18px"><h3 style="margin:0">Beta links</h3>${anyOpen ? '<button class="btn smallbtn danger" type="button" id="bl-endall">End the whole beta</button>' : ''}</div>
      <div class="table-wrap"><table class="dtable stack"><thead><tr><th>Tester</th><th>Link</th><th>Status</th><th>Progress and feedback</th><th></th></tr></thead><tbody>${d.links.map(cell).join('')}</tbody></table></div>` : '<div class="empty">No beta links yet.</div>'}`;
    $('blf').onsubmit = async e => { e.preventDefault();
      const names = $('bl-names').value.split('\n').map(x => x.trim()).filter(Boolean);
      if (!names.length) return errorBox($('bl-out'), 'Enter at least one tester name.');
      try { const r = await api('/beta-links', { body: { names: names.join('\n') } });
        await vBeta(); testModeBanner();
        const box = $('bl-out'); if (box) box.innerHTML = `<div class="msg ok" style="margin-top:12px">Created ${r.ids.length} link${r.ids.length > 1 ? 's' : ''}. Copy each one from the list below and send it to that tester only.</div>`;
      } catch (err) { errorBox($('bl-out'), err.message); } };
    app.querySelectorAll('[data-cp]').forEach(b => b.onclick = () => copy(b.dataset.cp, b));
    app.querySelectorAll('[data-fbof]').forEach(a => a.onclick = e => { e.preventDefault(); S.fuser = +a.dataset.fbof; S.fstatus = 'all'; S.tab = 'feedback'; vBeta().then(() => { bindFigs(); testModeBanner(); suggestBox(); }); });
    const ea = $('bl-endall'); if (ea) ea.onclick = async () => { if (!ea.dataset.arm) { ea.dataset.arm = 1; ea.textContent = 'Select again: turn off every link for good'; return; } await api('/beta-links/end-all', { body: {} }); await vBeta(); testModeBanner(); };
    app.querySelectorAll('[data-bl]').forEach(b => b.onclick = async () => {
      if (b.dataset.act === 'off' && !b.dataset.arm) { b.dataset.arm = 1; b.textContent = 'Confirm turn off'; return; }
      await api(`/beta-links/${b.dataset.bl}/${b.dataset.act}`, { body: {} }); await vBeta(); testModeBanner(); });
    app.querySelectorAll('[data-tact]').forEach(b => b.onclick = async () => {
      if (b.dataset.tact === 'remove' && !b.dataset.arm) { b.dataset.arm = 1; b.textContent = 'Confirm'; return; }
      await api(`/testers/${b.dataset.t}/${b.dataset.tact}`, { body: {} }); await vBeta(); testModeBanner(); });
  }
  app.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { S.tab = b.dataset.tab; S.fuser = 0; vBeta().then(testModeBanner); });
  labelTables(); bindFeedback();
}


/* ---------------- access: expired panel, reactivation, FAA test review ---------------- */
function expiredPanel(compact) {
  return `<section class="access-panel"><div><h2>${compact ? 'Reopen your course' : 'Your course access has ended'}</h2>
    ${compact ? '' : `<p>Access ended on ${fmtDate(ME.access.until)}. Your lessons read, quiz and exam scores, and any certificate are saved and will be here when access is reopened.</p>`}
    <p class="muted" style="margin:6px 0 0">Your certificate and the <button type="button" class="linkbtn" data-guide>FAA knowledge test guide</button> stay available whether or not your access is active.</p></div>
    <div class="access-forms">
      <form class="access-form" id="rx-form" novalidate><h3>Have a reactivation code?</h3><p class="muted">Your instructor can give you one. It reopens the full course.</p>
        <div class="field"><label for="rx-code">Reactivation code</label><input id="rx-code" class="codebox" autocomplete="off" placeholder="ABCD-2345"></div>
        <div id="rx-msg"></div><button class="btn primary" type="submit">Reactivate my access</button></form>
      <div class="access-form"><h3>Took the FAA test and did not pass?</h3><p class="muted">Enter the ACS codes printed on your FAA test report. The subjects they cover reopen for ${CONFIG.reviewDays || 30} days, with focused practice.</p>
        <button class="btn" type="button" data-goreview>Enter my test report codes</button></div>
    </div></section>`;
}
// The FAA knowledge test result, reported by the student. "Didn't pass" leads to entering the test report codes,
// which build a review plan that stays until the student reports a new result or clears it.
function reviewCard() {
  const r = ME.user.faaResult, rc = ME.access.reviewCodes, when = ME.user.faaResultAt ? fmtDate(ME.user.faaResultAt) : '';
  const change = '<button type="button" class="linkbtn" id="faa-change">Change my result</button>';
  if (r === 'passed') {
    // Recurrent training is due by the end of the 24th calendar month after the test (14 CFR 107.65). We only know when the
    // student reported the result, so the month is worded as "if you took the test in ...".
    let rec = '';
    if (ME.user.faaResultAt) { const d = new Date(ME.user.faaResultAt), m = o => o.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
      rec = `<p class="muted" style="margin-top:8px"><b>Your result is good for 24 calendar months:</b> if you took the test in ${m(d)}, take your checkride by the end of ${m(new Date(d.getFullYear(), d.getMonth() + 24, 1))}. Before the checkride, take a practice exam here as a refresher and review the codes on your test report with your instructor.</p>`; }
    return `<section class="review-card faa-card passed"><div><div class="eyebrow">FAA knowledge test</div><h3>You passed. Congratulations!</h3>
    <p class="muted">Reported ${when}. Next, review the codes on your test report with your instructor and get ready for the checkride. Your course access doesn’t expire, so come back to review any time. ${change}</p>${rec}</div>
    <div class="row"><button class="btn primary" type="button" data-guide>Open the FAA test guide</button>${rec ? '<button class="btn" type="button" data-refresher>Refresher practice exam</button>' : ''}</div></section>`;
  }
  if (r === 'failed') return `<section class="review-card faa-card failed"><div><div class="eyebrow">FAA knowledge test</div><h3>${rc.length ? `Your review plan: ${rc.length} code${rc.length > 1 ? 's' : ''} from your test report` : 'Not this time. Let\'s get you ready for the retest'}</h3>
    <p class="muted">${rc.length ? 'Restudy the lessons behind each code, then use focused practice on just those subjects.' : 'Enter the ACS codes printed on your FAA test report. Each one points to a lesson here, and you get focused practice on exactly what you missed.'} The FAA requires a 14-day wait before retesting. ${change}</p></div>
    <div class="row">${rc.length ? '<button class="btn primary" type="button" id="rv-start">Focused practice</button><button class="btn" type="button" data-goreview>View or add codes</button>' : '<button class="btn primary" type="button" data-goreview>Enter my test report codes</button>'}</div></section>`;
  return `<section class="review-card quiet faa-card"><div><h3>Taken the FAA knowledge test?</h3><p class="muted">Tell us how it went. If you didn't pass, you can enter the codes from your test report and restudy exactly those subjects.</p></div>
    <div class="row"><button class="btn" type="button" data-faa="passed">I passed</button><button class="btn" type="button" data-faa="failed">I didn't pass</button></div></section>`;
}
async function setFaaResult(result) {
  try { await api('/faa-result', { body: { result } }); } catch (e) { return; }
  await refreshMe(); if (result === 'failed') return go('review'); render();
}
function faaChooser() {
  const sec = app.querySelector('.faa-card'); if (!sec) return;
  sec.outerHTML = `<section class="review-card quiet faa-card"><div><h3>Update your FAA test result</h3><p class="muted">Reporting a new result starts a fresh review plan.</p></div>
    <div class="row"><button class="btn" type="button" data-faa="passed">I passed</button><button class="btn" type="button" data-faa="failed">I didn't pass</button><button class="btn" type="button" data-faa="none">Not taken yet</button></div></section>`;
  bindAccessForms();
}
function bindAccessForms() {
  app.querySelectorAll('[data-goreview]').forEach(b => b.onclick = () => go('review'));
  app.querySelectorAll('[data-refresher]').forEach(b => b.onclick = () => go('exam'));
  app.querySelectorAll('[data-faa]').forEach(b => b.onclick = () => setFaaResult(b.dataset.faa === 'none' ? null : b.dataset.faa));
  const fc = $('faa-change'); if (fc) fc.onclick = faaChooser;
  if (PENDING_RX && ME && isStudent()) {
    const rx = $('rx-code');
    if (rx) { rx.value = PENDING_RX; PENDING_RX = null; setTimeout(() => rx.closest('form').scrollIntoView({ block: 'center' }), 50); }
    else if (S.view === 'home') { PENDING_RX = null; app.insertAdjacentHTML('afterbegin', '<div class="msg ok" style="margin-bottom:16px">Course access no longer expires, so there is nothing to reactivate. You can keep studying.</div>'); }
  }
  const st = $('rv-start'); if (st) st.onclick = () => startQuiz('review');
  const f = $('rx-form');
  if (f) f.onsubmit = async e => { e.preventDefault();
    try { const r = await api('/reactivate', { body: { code: $('rx-code').value } });
      await refreshMe(); await loadLessons();
      app.innerHTML = `<section class="auth" style="margin-top:0"><div class="msg ok">Welcome back. Your course is open through ${fmtDate(r.until)}, and all your progress is right where you left it.</div><div class="row" style="margin-top:14px"><button class="btn primary" type="button" id="rx-go">Go to my course</button></div></section>`;
      $('rx-go').onclick = () => go('home');
    } catch (err) { errorBox($('rx-msg'), err.message); } };
}
async function vReview() {
  await refreshMe();
  const rc = ME.access.reviewCodes, byTask = {};
  rc.forEach(r => { (byTask[r.task] = byTask[r.task] || []).push(r); });
  app.innerHTML = `<nav class="crumbs"><button type="button" id="back">Syllabus</button><span>/</span><span>FAA test report review</span></nav>
  <header class="lesson-head"><div class="eyebrow">After the FAA knowledge test</div><h1>Review what you missed</h1>
  <p class="obj">Your FAA Airman Knowledge Test Report lists an ACS code for each question you missed, such as <span class="code">PA.I.C.K2a</span>. Enter them here. Each code points to a lesson in this course, and together they make your review plan: restudy those lessons, then use focused practice on just those subjects. Your plan stays here until you report a new test result or clear it.</p></header>
  <div class="grid2" style="margin-top:18px"><form class="panel" id="rvf" novalidate style="margin-top:0"><h3>Enter codes from your test report</h3>
    <div class="field"><label for="rv-text">ACS codes</label><textarea id="rv-text" rows="6" placeholder="PA.I.A.K3  PA.I.C.K2a  PA.I.E.K1" style="font:inherit;font-family:var(--f-mono);width:100%;padding:10px 12px;border:1px solid var(--line);border-radius:8px;background:var(--paper);color:var(--ink)"></textarea>
    <span class="hint">Type or paste them in any order, separated by spaces, commas or new lines. Letters can be upper or lower case.</span></div>
    <div id="rv-msg" style="margin-top:10px"></div><button class="btn primary" type="submit" style="margin-top:10px">Add to my review plan</button>
    <p class="muted" style="font-size:13px;margin:12px 0 0">The FAA requires a 14-day wait before retesting. No instructor endorsement is needed to retest.</p></form>
  <div class="panel" style="margin-top:0"><h3>Your review plan</h3>${rc.length ? `
    ${Object.entries(byTask).map(([task, list]) => { const t = TASKS.find(x => x.id === task); return `<div class="rv-task"><button type="button" class="linkbtn" data-t="${task}"><b>${task}</b>&nbsp;${esc(t ? t.title : '')}</button><div class="codechips">${list.map(r => `<span class="code" title="${esc(r.k)}">${esc(r.c)}</span>`).join(' ')}</div></div>`; }).join('')}
    <div class="row" style="margin-top:14px;gap:8px"><button class="btn primary" type="button" id="rv-start">Start focused practice</button><button class="btn" type="button" id="rv-clear">Clear my review plan</button></div>` : '<p class="muted">No codes entered yet.</p>'}</div></div>
  ${accessExpired() ? expiredPanel(true) : ''}`;
  $('back').onclick = () => go('home');
  app.querySelectorAll('[data-t]').forEach(b => b.onclick = () => go('lesson', { task: b.dataset.t }));
  bindAccessForms();
  const clr = $('rv-clear'); if (clr) clr.onclick = async () => { if (!clr.dataset.arm) { clr.dataset.arm = 1; clr.textContent = 'Select again to clear it'; return; } await api('/review-codes/clear', { body: {} }); await loadLessons(); vReview(); };
  $('rvf').onsubmit = async e => { e.preventDefault(); const m = $('rv-msg');
    if (!ME.user.faaResult) await api('/faa-result', { body: { result: 'failed' } }).catch(() => {});
    try { const r = await api('/review-codes', { body: { text: $('rv-text').value } });
      await loadLessons(); await vReview();
      $('rv-msg').innerHTML = `<div class="msg ok">Added ${r.added.length} code${r.added.length > 1 ? 's' : ''} to your review plan.${r.ignored.length ? ` Not recognized: ${r.ignored.map(esc).join(', ')}.` : ''}</div>`;
    } catch (err) { errorBox(m, err.message); } };
}

/* ---------------- HOME / SYLLABUS ---------------- */
const getsCert = () => !!(ME && ME.user && ME.user.getsCertificate);
function reqCard() {
  const r = ME.progress.req, c = ME.progress.certificate, g = ME.progress.guide || {};
  const li = (on, label, val, frac) => `<li><span class="tick ${on ? 'on' : ''}" aria-hidden="true">${on ? '✓' : ''}</span><span>${label}</span><span class="num">${val}</span>${frac != null ? `<div class="meter"><span style="width:${frac * 100}%"></span></div>` : ''}</li>`;
  if (!getsCert()) return `<div class="req"><h3>Your course progress</h3><ul>
    ${li(r.lessons.met, 'Read every lesson', `${r.lessons.done}/${r.lessons.total}`, r.lessons.done / r.lessons.total)}
    ${li(r.quizzes.met, (r.quizzes.min >= 100 ? 'Score 100% on each section quiz' : `Score ${r.quizzes.min}%+ on each section quiz`), `${r.quizzes.done}/${r.quizzes.total}`, r.quizzes.done / r.quizzes.total)}
    ${li(r.exam.met, `Score ${r.exam.min}%+ on a full practice exam`, r.exam.best == null ? '—' : r.exam.best + '%', null)}
  </ul><p class="muted" style="margin:0;font-size:14px">${ME.user.beta ? 'Beta testers' : 'Instructors'} are already certificated pilots, so no course certificate is issued to you. ${r.lessons.met && r.quizzes.met && r.exam.met ? '<b>You have completed every course requirement.</b> ' : ''}Students see their certificate here when they finish. <a href="/api/certificate/sample" target="_blank" rel="noopener">View a sample certificate</a></p>
  <p style="margin:10px 0 0;font-size:14px"><button type="button" class="linkbtn" data-guide>FAA knowledge test guide</button>${ME.user.canReset ? ' · <button type="button" class="linkbtn" id="rq-reset">Reset my progress</button>' : ''}</p></div>`;
  return `<div class="req"><h3>Certificate and endorsement</h3><ul>
    ${li(r.lessons.met, 'Read every lesson', `${r.lessons.done}/${r.lessons.total}`, r.lessons.done / r.lessons.total)}
    ${li(r.quizzes.met, (r.quizzes.min >= 100 ? 'Score 100% on each section quiz' : `Score ${r.quizzes.min}%+ on each section quiz`), `${r.quizzes.done}/${r.quizzes.total}`, r.quizzes.done / r.quizzes.total)}
    ${li(r.exam.met, `Score ${r.exam.min}%+ on a full practice exam`, r.exam.best == null ? '—' : r.exam.best + '%', null)}
    ${li(g.acked, 'Read and acknowledge the FAA knowledge test guide', g.acked ? '✓' : '—', null)}
  </ul>${(c || ME.progress.eligible) && g.acked ? `<div class="en-pair"><div class="en-cell"><h4>Course certificate</h4>${certButtons('mine')}${c ? `<p class="muted" style="font-size:13px;margin:8px 0 0">No. ${esc(c.cert_no)} · issued ${fmtDate(c.issued_at)}</p>` : ''}</div><div class="en-cell" id="endorse-box"></div></div>`
    : (c || ME.progress.eligible) ? `<p style="margin:0 0 8px;font-size:14.5px"><b>You have met the course requirements.</b> One last step: read the FAA knowledge test guide, then confirm you have read it. Your certificate and your knowledge test endorsement appear right after.</p><button class="btn primary" type="button" data-guide>Read the FAA test &amp; IACRA guide</button>` : ''}
  <p style="margin:10px 0 0;font-size:14px"><button type="button" class="linkbtn" data-guide>FAA knowledge test guide${g.acked ? ` (acknowledged ${fmtDate(g.ackAt)})` : ''}</button></p>
  ${isStudent() ? '<p class="access-line">Lifetime course access</p>' : ''}</div>`;
}
// View, print, and download buttons for a certificate. who = 'mine' for the signed-in student, or a student id for staff.
function certUrls(who) {
  if (who === 'mine') return { view: '/api/certificate?inline=1', dl: '/api/certificate' };
  if (who === 'sample') return { view: '/api/certificate/sample', dl: '/api/certificate/sample?download=1' };
  return { view: `/api/students/${who}/certificate`, dl: `/api/students/${who}/certificate?download=1` };
}
function certButtons(who, small) {
  const u = certUrls(who), sz = small ? ' smallbtn' : '';
  return `<span class="certbtns row" style="gap:8px"><a class="btn primary${sz}" href="${u.view}" target="_blank" rel="noopener">View certificate</a><button class="btn${sz}" type="button" data-print="${u.view}">Print</button><a class="btn${sz}" href="${u.dl}" download>Download PDF</a></span>`;
}
function bindCertButtons(root = app) {
  root.querySelectorAll('[data-print]').forEach(b => b.onclick = () => printPdf(b.dataset.print, b));
  root.querySelectorAll('.certbtns a').forEach(a => a.addEventListener('click', () => setTimeout(() => refreshMe().catch(() => {}), 1500)));
}
// Print a PDF: load it into a hidden frame and open the print dialog. Phones and tablets open it instead,
// where the share or print button prints it.
async function printPdf(url, btn) {
  if (matchMedia('(pointer: coarse)').matches) { window.open(url, '_blank'); return; }
  const o = btn.textContent; btn.disabled = true; btn.textContent = 'Preparing…';
  try {
    const res = await fetch(url, { credentials: 'same-origin' });
    if (!res.ok) { let m = 'The certificate could not be opened.'; try { m = (await res.json()).error || m; } catch {} throw new Error(m); }
    const blobUrl = URL.createObjectURL(await res.blob());
    let f = $('print-frame'); if (f) f.remove();
    f = document.createElement('iframe'); f.id = 'print-frame'; f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
    f.onload = () => { try { f.contentWindow.focus(); f.contentWindow.print(); } catch { window.open(blobUrl, '_blank'); } };
    f.src = blobUrl; document.body.appendChild(f);
  } catch (e) { btn.insertAdjacentHTML('afterend', `<div class="msg error" style="margin-top:8px">${esc(e.message)}</div>`); }
  btn.disabled = false; btn.textContent = o;
}
async function downloadCert(btn) {
  btn.disabled = true; const o = btn.textContent; btn.textContent = 'Preparing…';
  try {
    const res = await api('/certificate', { raw: true });
    if (!res.ok) { let m = 'The certificate could not be created.', j = {}; try { j = await res.json(); m = j.error || m; } catch {} if (j.needGuide) { await refreshMe(); return go('faa'); } throw new Error(m); }
    const blob = await res.blob(); const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = (res.headers.get('content-disposition') || '').match(/filename="([^"]+)"/)?.[1] || 'certificate.pdf';
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    await refreshMe();
  } catch (e) { btn.insertAdjacentHTML('afterend', `<div class="msg error" style="margin-top:8px">${esc(e.message)}</div>`); }
  btn.disabled = false; btn.textContent = o;
}
// Line icons for the lesson tiles (drawn for this course). Stroke uses currentColor; .ic-a parts take the accent color.
const LESSON_ICONS = {
  'G4': '<path d="M6 12c6-3 12-3 18 1 6-4 12-4 18-1v24c-6-3-12-3-18 1-6-4-12-4-18-1z"/><path d="M24 13v24"/><path class="ic-a" d="M11 19h8M11 24h8M29 19h8M29 24h8"/>',
  'G8': '<path d="M6 40h36"/><path class="ic-a" d="M10 14h28" stroke-dasharray="3 3"/><circle cx="24" cy="26" r="3"/><path d="M14 22h7M27 22h7M14 22l-2-3M34 22l2-3"/><path d="M24 29v6"/><path class="ic-a" d="M40 18v-8M37 13l3-3 3 3"/>',
  'G12': '<rect x="6" y="11" width="36" height="26" rx="3"/><circle class="ic-a" cx="16" cy="22" r="4"/><path class="ic-a" d="M10 32c1-4 11-4 12 0"/><path d="M27 19h10M27 24h10M27 29h6"/>',
  'G14': '<path d="M12 6h18l8 8v28H12z"/><path d="M30 6v8h8"/><path d="M17 20h14M17 25h10"/><path class="ic-a" d="M18 33l4 4 8-8"/>',
  'G11': '<circle cx="12" cy="31" r="4"/><circle cx="24" cy="29" r="4"/><circle cx="36" cy="31" r="4"/><path d="M5 42c1-5 13-5 14 0M17 41c1-6 13-6 14 0M29 42c1-5 13-5 14 0"/><path class="ic-a" d="M17 10h14M24 10v5M15 7l4 3M33 7l-4 3"/><rect class="ic-a" x="21" y="12" width="6" height="4" rx="1"/>',
  'G7': '<path d="M15 24h18M15 24l-3-4M33 24l3-4"/><rect x="20" y="22" width="8" height="6" rx="2"/><path class="ic-a" d="M9 15c-4 5-4 13 0 18M39 15c4 5 4 13 0 18M14 18c-2 3-2 9 0 12M34 18c2 3 2 9 0 12"/>',
  'G2': '<path d="M8 16l16-7 16 7-16 7z"/><path class="ic-a" d="M8 24l16 7 16-7"/><path d="M8 32l16 7 16-7"/>',
  'G13': '<path d="M6 12l11-4 14 4 11-4v28l-11 4-14-4-11 4z"/><path d="M17 8v28M31 12v28"/><path class="ic-a" d="M24 30s-6-6-6-10a6 6 0 0 1 12 0c0 4-6 10-6 10z"/>',
  'G3': '<path d="M14 30h-1a7 7 0 1 1 2-13.7A10 10 0 0 1 34 18a6 6 0 0 1 1 12"/><rect class="ic-a" x="20" y="26" width="16" height="16" rx="2"/><path class="ic-a" d="M24 31h8M24 36h6"/>',
  'G1': '<path d="M14 28h-1a7 7 0 1 1 2-13.7A10 10 0 0 1 34 16a6 6 0 0 1 1 12h-6"/><path class="ic-a" d="M25 24l-5 9h7l-4 9"/><path d="M6 34h8M4 39h8"/>',
  'G10': '<path d="M24 8v32M14 40h20"/><path d="M10 14h28"/><path class="ic-a" d="M10 14l-5 12h10zM38 14l-5 12h10z"/><path class="ic-a" d="M5 26a5 3 0 0 0 10 0M33 26a5 3 0 0 0 10 0"/>',
  'G6': '<rect x="15" y="14" width="18" height="28" rx="3"/><path d="M28 14V5"/><rect class="ic-a" x="19" y="18" width="10" height="7" rx="1"/><path d="M20 31h2M26 31h2M20 36h2M26 36h2"/>',
  'G5': '<path d="M18 42l4-30h4l4 30z"/><path class="ic-a" d="M24 18v4M24 27v4M24 36v3"/><path d="M8 42V10"/><path class="ic-a" d="M8 11l12 3-12 4z"/>',
  'G9': '<path d="M24 7L4 41h40z"/><path class="ic-a" d="M24 19v11"/><circle class="ic-a" cx="24" cy="35" r="1.3"/>',
  'G15': '<path d="M24 6v36"/><path d="M24 11h14l4 4-4 4H24"/><path class="ic-a" d="M24 23H10l-4 4 4 4h14"/><path d="M17 42h14"/>',
  'X.E': '<path d="M4 24s7-12 20-12 20 12 20 12-7 12-20 12S4 24 4 24z"/><circle class="ic-a" cx="24" cy="24" r="6"/><circle cx="24" cy="24" r="2"/>',
  'X.F': '<path d="M30 8a8 8 0 0 0-9 11L8 32a3.5 3.5 0 0 0 5 5l13-13a8 8 0 0 0 11-9l-5 5-4-1-1-4z"/><circle class="ic-a" cx="11" cy="34" r="1.5"/>',
  exam: '<rect x="11" y="8" width="26" height="34" rx="3"/><rect class="ic-a" x="18" y="5" width="12" height="6" rx="2"/><path class="ic-a" d="M17 22l3 3 5-6M17 33l3 3 5-6"/><path d="M29 23h3M29 34h3"/>',
};
const lessonIcon = id => `<svg class="lt-ic" viewBox="0 0 48 48" aria-hidden="true">${LESSON_ICONS[id] || ''}</svg>`;
async function vHome() {
  await refreshMe();
  const P = ME.progress, min = CONFIG.completion.taskQuizMinPct;
  const done = t => !!P.read[t.id] && (P.taskBest[t.id] ?? -1) >= min;
  const nDone = TASKS.filter(done).length, open = TASKS.filter(t => !t.locked);
  const next = open.find(t => !done(t)) || null;
  const allDone = nDone === TASKS.length, introDone = !!P.read.INTRO;
  let h = `<section class="home-top"><div>
    <h1>${nDone ? 'Keep going' : 'Start your private pilot ground school'}</h1>
    <p class="home-sub">${nDone} of ${TASKS.length} lessons done</p>
    <div class="home-bar" aria-hidden="true"><span style="width:${nDone / TASKS.length * 100}%"></span></div>
    <button class="btn primary big" type="button" id="cont">${!introDone && !nDone ? 'Start: Lesson 00 · How this course works' : allDone ? 'Take a practice exam' : next ? `${nDone || P.read[next.id] ? 'Continue' : 'Start'}: Lesson ${String(next.num).padStart(2, '0')} · ${esc(next.title)}` : 'Review your lessons'}</button>
  </div></section>`;
  if (isStudent() && accessExpired()) h += expiredPanel();
  if (isStudent() && ME.questions && ME.questions.newAnswers) h += `<section class="review-card"><div><div class="eyebrow">Questions for your instructor</div><h3>Your instructor answered ${ME.questions.newAnswers} question${ME.questions.newAnswers > 1 ? 's' : ''}</h3><p class="muted">Open the section to read the answer.</p></div><div class="row" id="qa-links"></div></section>`;
  h += `<section class="home-req home-req-top">${reqCard()}</section>`;   // course progress first, right under the welcome
  h += `<section class="tiles-area"><div class="ta-head"><h2><span>Before you start</span> Orientation</h2></div><div class="tiles">
    <button class="ltile${introDone ? ' done' : !nDone ? ' next' : ''}" type="button" id="to-intro">${introDone ? '<span class="lt-badge ok" aria-hidden="true">✓</span>' : ''}<svg class="lt-ic" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="18"/><path class="ic-a" d="M30 18l-4 8-8 4 4-8z"/><path d="M24 6v4M24 38v4M6 24h4M38 24h4"/></svg>
      <span class="lt-t">How this course works</span><span class="lt-n">Lesson 00</span>${introDone ? '<span class="lt-st ok">Done</span>' : !nDone ? '<span class="lt-st go">Start here</span>' : '<span class="lt-st">3 minutes</span>'}</button></div></section>`;
  LESSONS.areas.forEach(a => {
    h += `<section class="tiles-area"><div class="ta-head"><h2><span>Stage ${a.id}</span> ${esc(a.name)}</h2><span class="muted">${a.tasks.length} lesson${a.tasks.length === 1 ? '' : 's'} · about ${a.tasks.reduce((x, t) => x + (t.hours || 0), 0).toFixed(1).replace(/\.0$/, '')} hours</span></div><div class="tiles">`;
    a.tasks.forEach(t => {
      const n = String(t.num).padStart(2, '0'), best = P.taskBest[t.id], isDone = done(t), isNext = next && next.id === t.id && (introDone || nDone > 0);
      const status = t.locked ? `<span class="lt-st lock">${t.lock === 'order' ? `Opens after ${esc(t.after)}` : 'Locked'}</span>`
        : isDone ? '<span class="lt-st ok">Done</span>'
        : best != null ? `<span class="lt-st try">Quiz ${best}% · retake</span>`
        : P.read[t.id] ? '<span class="lt-st try">Quiz next</span>'
        : isNext ? '<span class="lt-st go">Start here</span>' : '<span class="lt-st">Not started</span>';
      h += `<button class="ltile${isDone ? ' done' : ''}${isNext ? ' next' : ''}${t.locked ? ' locked' : ''}" type="button" data-task="${t.id}" aria-label="Lesson ${n}: ${esc(t.title)}">
        ${isDone ? '<span class="lt-badge ok" aria-hidden="true">✓</span>' : t.locked ? '<span class="lt-badge lk" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg></span>' : ''}
        ${lessonIcon(t.id)}<span class="lt-t">${esc(t.title)}</span><span class="lt-n">Lesson ${n}</span>${status}</button>`;
    });
    h += `</div>${accessExpired() || a.tasks[0].lock === 'order' ? '' : `<button class="area-quiz" type="button" data-areaquiz="${a.id}">${openQ('area', a.id) ? `Resume the Stage ${a.id} knowledge review · ${openQ('area', a.id).answered} of ${openQ('area', a.id).total} answered` : `Stage ${a.id} knowledge review`} →</button>`}</section>`;
  });
  h += `<section class="tiles-area"><div class="ta-head"><h2><span>Final step</span> Test yourself</h2></div><div class="tiles">
    <button class="ltile final${allDone ? ' next' : ''}" type="button" id="toexam">${lessonIcon('exam')}<span class="lt-t">Practice exam</span><span class="lt-n">60 questions · 2.5 hours</span><span class="lt-st go">Like the FAA test</span></button>
    <button class="ltile final" type="button" id="to-faa"><svg class="lt-ic" viewBox="0 0 48 48" aria-hidden="true"><path d="M8 40V12l16-6 16 6v28"/><path class="ic-a" d="M17 40V28h14v12"/><path d="M14 18h20M14 23h20"/></svg><span class="lt-t">FAA knowledge test</span><span class="lt-n">Guide</span><span class="lt-st">Endorsement, booking, test day</span></button>
  </div></section>`;
  h += extraCourseAreas(P);
  if (isStudent()) h += `<div class="home-req">${reviewCard()}</div>`;
  if (isStudent()) h += voiceCards();
  h += disclaimer();
  app.innerHTML = h;
  app.querySelectorAll('[data-task]').forEach(b => b.onclick = () => go('lesson', { task: b.dataset.task }));
  app.querySelectorAll('[data-areaquiz]').forEach(b => b.onclick = () => startQuiz('area', b.dataset.areaquiz));
  $('cont').onclick = () => !introDone && !nDone ? go('intro') : allDone ? go('exam') : next ? go('lesson', { task: next.id }) : go('review');
  $('to-intro').onclick = () => go('intro');
  app.querySelectorAll('[data-xcourse]').forEach(b => b.onclick = () => go(b.dataset.xcourse));
  app.querySelectorAll('[data-voice]').forEach(b => b.onclick = () => go(b.dataset.voice));
  $('toexam').onclick = () => go('exam');
  $('to-faa').onclick = () => go('faa');
  if ($('qa-links')) api('/my-questions').then(d => { const box = $('qa-links'); if (!box) return;
    box.innerHTML = [...new Set(d.questions.filter(q => q.unread).map(q => q.task_id))].map(id => `<button class="btn" type="button" data-qt="${id}">Open ${id}</button>`).join('');
    box.querySelectorAll('[data-qt]').forEach(b => b.onclick = () => { go('lesson', { task: b.dataset.qt }); setTimeout(() => { const a = $('ask'); if (a) { const d = a.closest('details'); if (d) { d.hidden = false; d.open = true; } a.scrollIntoView({ block: 'start' }); } }, 400); }); }).catch(() => {});
  bindCertButtons();
  if ($('endorse-box')) loadEndorseCard();
  const rr = $('rq-reset'); if (rr) rr.onclick = () => $('m-reset').click();
  bindAccessForms();
}
function disclaimer() {
  return `<p class="note">Study aid, not FAA-approved training. Content reflects FAA-S-ACS-6C, 14 CFR parts 61 and 91, and current FAA handbooks; always check current regulations. Questions are original practice items, not actual FAA test questions. Completing this course does not guarantee a passing score. See the <a href="/terms" target="_blank" rel="noopener">Terms of Use and Disclaimer</a>.</p>`;
}

/* ---------------- Lesson 00: how this course works ---------------- */
// A short orientation in the same focused layout as the lessons. Reaching the last screen records it (read id INTRO).
function vIntro() {
  const C = CONFIG.completion || {}, areas = LESSONS.areas;
  const mock = `<div class="in-mock" aria-hidden="true"><div class="in-mtop">← Lessons &nbsp; <b>I.B Airworthiness Requirements</b><span>Screen 3 of 12</span></div><div class="in-mbar"><span></span></div>
    <div class="in-mbody"><b class="in-mh">Required inspections</b><div class="in-mbl"><small>BOTTOM LINE</small>The one fact to remember from this screen.</div><p>The reading for this screen…</p>
    <div class="in-mq"><small>CHECK YOURSELF</small>One question about what you just read.<span></span><span></span><span></span></div></div>
    <div class="in-mnav"><i>← Back</i><i class="p">Next →</i></div></div>`;
  const screens = [
    ['Welcome', `<h2>Welcome to ${esc(CONFIG.schoolName)}</h2><p>This course gets you ready for the FAA Private Pilot Airplane (PAR) knowledge test, the written test you pass before your private pilot checkride.</p>
      <div class="in-facts"><div><b>60</b><span>questions</span></div><div><b>2.5 hr</b><span>time limit</span></div><div><b>70%</b><span>to pass</span></div></div>
      <p>This short intro shows you how the course works. It takes about 3 minutes.</p>`],
    ['How the course is set up', `<h2>${TASKS.length} lessons in ${areas.length} stage${areas.length === 1 ? '' : 's'}</h2><p>The lessons follow your flight training: what you need before your first solo comes first, then navigation, cross-country, and night. Every lesson is built on the FAA's test standard, the Airman Certification Standards (ACS), and every section shows the ACS code it covers. Each stage ends with a knowledge review.</p>
      <ul class="in-areas">${areas.map(a => `<li><b>Stage ${a.id}</b> ${esc(a.name)} <span>${a.tasks.length} lessons</span></li>`).join('')}</ul>
      ${C.sequentialLessons ? '<p><b>Lessons open in order.</b> Finish a lesson to unlock the next one. Your Study page shows which lesson is next.</p>' : ''}`],
    ['Inside a lesson', `<h2>One short screen at a time</h2>${mock}
      <ol class="in-steps"><li><b>Read</b> the screen. The <b>Bottom line</b> box is the one fact to remember.</li><li><b>Answer</b> the Check yourself question at the bottom. You see right away if you got it, and why.</li><li><b>Press Next.</b> It unlocks once you answer, right or wrong.</li></ol>
      <p class="muted">Lines marked <b>Try it · optional</b> open small tools and games for extra practice. <b>← Lessons</b> takes you back to the Study page, and your place is saved.</p>`],
    ['Finishing a lesson', `<h2>End each lesson with its section quiz</h2><p>The last screen of a lesson gives you the answer to the lesson's opening "job" and 3 things to remember. Then you take the <b>section quiz</b>.</p>
      <ul class="in-list"><li>Each quiz is a short set of questions from that lesson.</li><li>Score <b>${C.taskQuizMinPct || 100}%</b> to complete the lesson${C.sequentialLessons ? ' and unlock the next one' : ''}.</li><li>Retake it as often as you need. You get different questions each time.</li></ul>`],
    ['More ways to study', `<h2>Flashcards and practice exams</h2><ul class="in-list">
      <li><b>Cards</b> (top menu): a flashcard deck for every lesson. Flip a card, then mark <i>Got it</i> or <i>Still learning</i>.</li>
      <li><b>Exam</b> (top menu): full practice exams of 60 questions in 2.5 hours, like the FAA test, plus short 20-question exams.</li>
      <li>Exam results list the codes of the topics you missed, each linked to its lesson, the same codes the FAA prints on a test report.</li>
      <li><b>Ref</b> (top menu): the FAA figures and official documents.</li>
      <li><b>Figures:</b> at the test you get the FAA's testing supplement book of charts and figures. Questions that use one say "Refer to Figure …" and show it on screen here.</li></ul>`],
    ['Help and your certificate', `<h2>Getting help, and finishing the course</h2><ul class="in-list">
      <li><b>Questions for your instructor:</b> on a lesson's last screen, open <i>More for this lesson</i> and send a question. The answer appears on that page.</li>
      <li><b>Something wrong?</b> Use <i>Report a problem</i> on any question.</li>
      <li><b>Certificate of completion:</b> read every lesson, pass every section quiz at ${C.taskQuizMinPct || 100}%, score ${C.examMinPct || 80}% on a full practice exam, then read the FAA knowledge test guide.</li>
      <li><b>After your FAA test:</b> record your result on the Study page. If you don't pass, enter the codes from your test report to get a review plan for exactly those topics.</li></ul>`],
    ['Try it', `<h2>Try it once</h2><p>This is what a Check yourself question looks like. This one doesn't count.</p>
      <div class="ckcard in-ck"><div class="ck-tag">Check yourself</div><p class="ck-q">On each lesson screen, what unlocks the Next button?</p><div class="ck-opts">
      ${['Answering the question at the bottom of the screen', 'Waiting one minute on the screen', 'Opening every optional tool'].map((o, k) => `<button type="button" class="ck-o" data-k="${k}"><span class="ck-l">${'ABC'[k]}</span><span>${o}</span></button>`).join('')}</div><div class="ck-out" aria-live="polite"></div></div>`],
  ];
  const nxt = TASKS[0];
  app.innerHTML = `<div class="fl-top"><div class="fl-row"><button type="button" class="linkbtn" id="fl-back">← Lessons</button><span class="fl-title">Lesson 00 · How this course works</span><span class="fl-count" id="st-count"></span></div>
    <div class="fl-row2"><span class="st-bar" aria-hidden="true"><span id="st-fill"></span></span></div><div class="fl-sec" id="st-sec"></div></div>
    <div class="lesson"><article class="body intro-body">${screens.map(([, h], k) => `<div class="step" ${k ? 'hidden' : ''}>${h}</div>`).join('')}
    <div class="step-nav" role="navigation" aria-label="Intro steps"><div class="st-in"><button class="btn" type="button" id="st-prev">← Back</button><div class="st-mid"><span id="st-hint" class="st-hint"></span></div><button class="btn primary" type="button" id="st-next">Next →</button></div></div></article></div>`;
  document.body.classList.add('focus-lesson');
  const steps = [...app.querySelectorAll('.step')], nav = app.querySelector('.step-nav');
  let i = 0, answered = false;
  const show = n => {
    i = n; steps.forEach((d, k) => d.hidden = k !== i);
    const last = i === steps.length - 1, wait = last && !answered;
    $('st-count').textContent = `Screen ${i + 1} of ${steps.length}`; $('st-sec').textContent = screens[i][0];
    $('st-fill').style.width = ((i + 1) / steps.length * 100) + '%';
    $('st-prev').disabled = i === 0; $('st-next').disabled = wait;
    $('st-next').textContent = last ? `Start Lesson 01 →` : 'Next →';
    $('st-hint').textContent = wait ? 'Answer the question first.' : ''; nav.classList.toggle('wait', wait);
    if (last && !(ME.progress.read || {}).INTRO) api('/intro/done', { body: {} }).then(() => { ME.progress.read.INTRO = true; }).catch(() => {});
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  app.querySelectorAll('.in-ck .ck-o').forEach(b => b.onclick = () => {
    const ok = b.dataset.k === '0', btns = app.querySelectorAll('.in-ck .ck-o');
    btns.forEach(z => { z.disabled = true; if (z.dataset.k === '0') z.classList.add('right'); }); if (!ok) b.classList.add('wrong');
    app.querySelector('.in-ck .ck-out').innerHTML = `<p class="ck-v ${ok ? 'good' : 'bad'}">${ok ? 'Correct.' : 'Not quite.'}</p><p>Answering the question at the bottom unlocks Next, whether you get it right or wrong. Now you're ready for Lesson 01.</p>`;
    answered = true; show(i);
  });
  $('fl-back').onclick = () => go('home');
  $('st-prev').onclick = () => i > 0 && show(i - 1);
  $('st-next').onclick = () => { if (i < steps.length - 1) show(i + 1); else if (answered) go('lesson', { task: nxt.id }); };
  show(0);
}

/* ---------------- LESSON ---------------- */
async function setRead(id, read) { await api(`/lessons/${id}/read`, { body: { read } }); ME.progress.read[id] = read || undefined; if (!read) delete ME.progress.read[id]; }
function vLesson() {
  const t = TASKS.find(x => x.id === S.task); if (!t) return go('home');
  if (t.locked && t.lock === 'order') {
    const pt = TASKS.find(x => x.id === t.after);
    app.innerHTML = `<nav class="crumbs"><button type="button" id="back">Syllabus</button></nav><header class="lesson-head"><div class="eyebrow">Lesson ${t.num}</div><h1>${esc(t.title)}</h1></header>
      <div class="lock-note"><p><b>This lesson unlocks when you finish lesson ${esc(t.after)}${pt ? ' ' + esc(pt.title) : ''}.</b></p>
      <p>Lessons open in order so each one builds on the last. To finish a lesson, read it and pass its section quiz at ${CONFIG.completion.taskQuizMinPct}%. You can retake the quiz as often as you need; each try draws different questions.</p>
      <button class="btn primary" type="button" id="to-prev">Go to lesson ${esc(t.after)}</button></div>`;
    $('back').onclick = () => go('home'); $('to-prev').onclick = () => go('lesson', { task: t.after }); return;
  }
  if (t.locked) {
    app.innerHTML = `<nav class="crumbs"><button type="button" id="back">Syllabus</button></nav><header class="lesson-head"><div class="eyebrow">Lesson ${t.num}</div><h1>${esc(t.title)}</h1></header>
      <div class="lock-note"><p><b>This lesson is locked because your course access has ended.</b> Your progress and scores are saved.</p>
      <p>To open it again, enter a reactivation code from your instructor. If you took the FAA test and did not pass, enter the codes from your test report; any that fall in this task reopen this lesson for ${CONFIG.reviewDays || 30} days.</p></div>
      ${expiredPanel(true)}`;
    $('back').onclick = () => go('home'); bindAccessForms(); return;
  }
  const a = AREA_OF[t.id], idx = TASKS.indexOf(t), prev = TASKS[idx - 1], next = TASKS[idx + 1];
  const read = !!ME.progress.read[t.id];
  const kl = t.k.map(k => `<li class="${/[a-z]$/.test(k[0]) ? 'sub' : ''}"><span class="kc">${k[0]}</span><span>${esc(k[1])}</span></li>`).join('');
  app.innerHTML = `<nav class="crumbs"><button type="button" id="back">Syllabus</button><span>/</span><span>Stage ${a.id}: ${esc(a.name)}</span></nav>
  <header class="lesson-head"><div class="eyebrow">Lesson ${t.num} · Stage ${a.id}${t.hours ? ` · about ${t.hours} hours` : ''}</div><h1>${esc(t.title)}</h1>
  <p class="obj"><b>Objective.</b> ${esc(t.obj)}</p><p class="refs">References: ${refHtml(t.refs)}</p></header>
  <div class="lesson"><article class="body">${aboutTop(t, a)}${jobTop(t)}<div class="lbody" id="lbody">${t.body}</div>${lessonEnd(t, next)}
    <div class="pager">${prev ? `<button class="btn" type="button" data-go="${prev.id}">← ${prev.id} ${esc(prev.title)}</button>` : '<span></span>'}${next ? `<button class="btn" type="button" data-go="${next.id}">${next.locked && next.lock === 'order' ? 'Locked: ' : ''}${next.id} ${esc(next.title)} →</button>` : `<button class="btn primary" type="button" id="toexam2">Take a practice exam →</button>`}</div>
    <section class="lesson-figs"><h3>All figures in this section</h3>
    ${t.figs.length ? `<p class="muted" style="margin-top:0">Each figure also appears above, where the text talks about it. Testing-supplement figures (FAA-CT-8080-2H) are the same ones you are handed at the testing center. Tap any figure to open it full screen and zoom in.</p>
      <div class="lfig-list">${t.figs.map(f => `<button type="button" class="lfig" data-fig="${esc(f.file)}" data-label="${esc(f.label)}"><img src="/figures/${esc(f.file)}" alt="${esc(f.label)}" loading="lazy"><span><b>${esc(f.label)}</b> <span class="src-tag ${f.src}">${f.src === 'phak' ? 'Handbook' : f.src === 'cc' ? 'Current chart' : 'Test supplement'}</span><br>${esc(f.note)}</span></button>`).join('')}</div>`
    : `<p class="muted" style="margin-top:0">The FAA testing supplement has no figure for this section. Every figure is in the gallery on the <a href="#/ref">Reference</a> page.</p>`}</section>
    ${isStudent() ? `<section class="ask" id="ask"><h3>Questions for your instructor</h3><p class="muted" style="margin-top:0">Stuck on something in this section? Ask here. The instructors see it with the section it came from, and one of them answers here; you'll see the reply on this page and a note on your Study page.</p><div id="ask-list"><p class="muted">Loading…</p></div>
      <form id="ask-form" novalidate><div class="field"><label for="ask-msg">Your question about ${esc(t.id)} ${esc(t.title)}</label><textarea id="ask-msg" rows="3" maxlength="4000"></textarea></div><div id="ask-out"></div><button class="btn primary" type="submit">Send to my instructor</button></form></section>` : ''}
  </article>
  <aside class="rail"><div class="rail-box"><h4>Knowledge elements</h4><ul class="klist">${kl}</ul></div>
    <div class="rail-box"><button class="btn primary" type="button" id="tq">${openQ('task', t.id) ? `Resume quiz · ${openQ('task', t.id).answered} of ${openQ('task', t.id).total} answered` : `Quiz this task · ${(LESSONS.quizSizes || {})[t.id] || LESSONS.counts[t.id]} Qs`}</button>
    <button class="linkbtn fb-link" type="button" data-fbw="lesson" data-fbref="${t.id}" data-fbctx="Lesson ${t.id}: ${esc(t.title)}">Report a problem with this lesson</button>
    <div style="height:8px"></div><button class="btn" type="button" id="mr">${read ? 'Marked as read ✓' : 'Mark as read'}</button>
    <p class="muted" style="font-size:13px;margin:8px 0 0">${ME.progress.taskBest[t.id] != null ? 'Best quiz score: ' + ME.progress.taskBest[t.id] + '%' : (CONFIG.completion.taskQuizMinPct >= 100 ? 'Answer every question correctly (100%) to complete this section. Each quiz draws a different set of questions from this section; retake as often as you need.' : `Score ${CONFIG.completion.taskQuizMinPct}% or better to complete this section.`)}</p></div></aside></div>`;
  const alpha = app.querySelector('.alpha');
  if (alpha) alpha.innerHTML = 'Alfa Bravo Charlie Delta Echo Foxtrot Golf Hotel India Juliett Kilo Lima Mike November Oscar Papa Quebec Romeo Sierra Tango Uniform Victor Whiskey X-ray Yankee Zulu'.split(' ').map(w => `<span><b>${w[0]}</b>${w}</span>`).join('') + ['Zero', 'One', 'Two', 'Tree', 'Four', 'Fife', 'Six', 'Seven', 'Eight', 'Niner'].map((w, i) => `<span><b>${i}</b>${w}</span>`).join('');
  $('back').onclick = () => go('home');
  $('tq').onclick = async () => { if (!ME.progress.read[t.id]) await setRead(t.id, true); startQuiz('task', t.id); };
  $('mr').onclick = async e => { const b = e.currentTarget; const now = !ME.progress.read[t.id]; b.disabled = true; await setRead(t.id, now); b.textContent = now ? 'Marked as read ✓' : 'Mark as read'; b.disabled = false; };
  app.querySelectorAll('[data-go]').forEach(b => b.onclick = async () => { if (!ME.progress.read[t.id]) setRead(t.id, true); go('lesson', { task: b.dataset.go }); });
  const te = $('toexam2'); if (te) te.onclick = async () => { if (!ME.progress.read[t.id]) await setRead(t.id, true); go('exam'); };
  if ($('ask')) loadAsk(t);
  enhanceLesson(t);
}

/* ---------------- FLASHCARDS ---------------- */
// One deck per lesson. Flip a card, then mark it "Got it" or "Still learning"; marks are saved to the account.
const CARD_PREF = 'rr-cards-shuffle';
async function vCards() {
  app.innerHTML = '<p class="loading">Loading flashcards…</p>';
  const d = await api('/flashcards');
  S.decks = d.decks;
  if (S.deck && !S.session) {
    const pick = S.deck === 'all' ? d.decks.filter(x => !x.locked) : S.deck === 'learning' ? d.decks : d.decks.filter(x => x.task === S.deck);
    let cards = pick.flatMap(x => x.cards.map(c => ({ ...c, task: x.task })));
    if (S.deck === 'learning') cards = cards.filter(c => c.known === false);
    const deck = d.decks.find(x => x.task === S.deck);
    if (deck && deck.locked) { S.deck = null; return cardsHome(d, `Deck ${deck.task} unlocks when lesson ${deck.after || deck.task} is complete.`); }
    if (cards.length) return cardsStudy(cards, S.deck === 'all' ? 'All open decks' : S.deck === 'learning' ? 'Cards you are still learning' : `${deck.task} ${deck.title}`);
    S.deck = null;
  }
  cardsHome(d);
}
function cardsHome(d, note) {
  const open = d.decks.filter(x => !x.locked), learning = open.reduce((n, x) => n + x.cards.filter(c => c.known === false).length, 0);
  const total = open.reduce((n, x) => n + x.total, 0), known = open.reduce((n, x) => n + x.known, 0);
  let h = `<div class="eyebrow">Study tools</div><h1>Flashcards</h1>
    <p class="sub" style="max-width:62ch">Quick cards for the numbers, definitions, and symbols the test asks about. Flip a card, say the answer to yourself first, then mark it. Cards you mark "Still learning" are easy to review again.</p>
    ${note ? `<div class="msg">${esc(note)}</div>` : ''}
    <div class="cards-top"><div class="cards-stat"><b>${known}</b> of ${total} cards known in your open decks</div>
      <div class="row" style="gap:8px"><button class="btn primary" type="button" id="c-all" ${open.length ? '' : 'disabled'}>Study all open decks</button><button class="btn" type="button" id="c-learn" ${learning ? '' : 'disabled'}>Still learning (${learning})</button></div></div>`;
  LESSONS.areas.forEach(a => {
    h += `<section class="area"><div class="area-head"><span class="area-num">${a.id}</span><h2>Stage ${a.id}: ${esc(a.name)}</h2></div><div class="decks">`;
    d.decks.filter(x => x.area === a.id).forEach(x => {
      const pct = x.total ? Math.round(x.known / x.total * 100) : 0;
      h += x.locked
        ? `<div class="deck locked"><span class="tc">${esc(lessonNo(x.task))}</span><span class="tt">${esc(x.title)}</span><span class="tk">${x.lock === 'order' ? `Unlocks when ${esc(x.after)} is complete` : 'Locked: course access ended'}</span><span class="chip locked">Locked</span></div>`
        : `<button type="button" class="deck" data-deck="${x.task}"><span class="tc">${esc(lessonNo(x.task))}</span><span class="tt">${esc(x.title)}</span><span class="tk">${x.total} cards · ${x.known} known</span><span class="dbar" aria-hidden="true"><span style="width:${pct}%"></span></span></button>`;
    });
    h += '</div></section>';
  });
  app.innerHTML = h;
  app.querySelectorAll('[data-deck]').forEach(b => b.onclick = () => go('cards', { deck: b.dataset.deck }));
  $('c-all').onclick = () => go('cards', { deck: 'all' });
  $('c-learn').onclick = () => go('cards', { deck: 'learning' });
}
function cardsStudy(all, title) {
  let shuffle = true; try { shuffle = localStorage.getItem(CARD_PREF) !== '0'; } catch {}
  const order = arr => shuffle ? arr.map(c => [Math.random(), c]).sort((a, b) => a[0] - b[0]).map(x => x[1]) : arr.slice();
  let queue = order(all), i = 0, flipped = false;
  const res = {};
  const draw = () => {
    if (i >= queue.length) return done();
    const c = queue[i];
    app.innerHTML = `<nav class="crumbs"><button type="button" id="c-back">Flashcards</button><span>/</span><span>${esc(title)}</span></nav>
      <div class="fc-wrap"><div class="fc-meta"><span>Card ${i + 1} of ${queue.length}</span><span class="code">${esc(lessonNo(c.task))}</span>
        <label class="check" style="margin:0"><input type="checkbox" id="c-shuf" ${shuffle ? 'checked' : ''}> <span>Shuffle</span></label></div>
      <div class="fc-prog" aria-hidden="true"><span style="width:${i / queue.length * 100}%"></span></div>
      <button type="button" class="fc ${flipped ? 'flipped' : ''}" id="fc" aria-live="polite" aria-label="${flipped ? 'Answer' : 'Question'}. Select to flip.">
        <span class="fc-in"><span class="fc-face fc-front"><small>Question</small><span class="fc-txt">${esc(c.f)}</span><small class="fc-tap">Tap to flip</small></span>
        <span class="fc-face fc-back"><small>Answer</small><span class="fc-txt">${esc(c.b)}</span></span></span></button>
      <div class="fc-acts" ${flipped ? '' : 'hidden'}><button class="btn fc-no" type="button" id="c-no">Still learning <kbd>1</kbd></button><button class="btn primary fc-yes" type="button" id="c-yes">Got it <kbd>2</kbd></button></div>
      <p class="muted fc-keys">${flipped ? 'Mark the card to move on.' : 'Say the answer to yourself, then flip. Space or Enter flips.'}</p>
      <div class="row" style="justify-content:center;gap:8px;margin-top:6px"><button class="btn smallbtn" type="button" id="c-end">End and see results</button></div></div>`;
    $('c-back').onclick = () => go('cards');
    $('c-end').onclick = done;
    $('c-shuf').onchange = e => { shuffle = e.target.checked; try { localStorage.setItem(CARD_PREF, shuffle ? '1' : '0'); } catch {}
      const rest = queue.slice(i + 1); queue = queue.slice(0, i + 1).concat(shuffle ? order(rest) : all.filter(x => rest.includes(x))); };
    $('fc').onclick = flip;
    if (flipped) { $('c-no').onclick = () => mark(false); $('c-yes').onclick = () => mark(true); }
    $('fc').focus();
  };
  const flip = () => { flipped = !flipped; const f = $('fc'); f.classList.toggle('flipped', flipped); f.setAttribute('aria-label', (flipped ? 'Answer' : 'Question') + '. Select to flip.');
    const acts = app.querySelector('.fc-acts'); acts.hidden = !flipped; app.querySelector('.fc-keys').textContent = flipped ? 'Mark the card to move on.' : 'Say the answer to yourself, then flip. Space or Enter flips.';
    if (flipped) { $('c-no').onclick = () => mark(false); $('c-yes').onclick = () => mark(true); } };
  const mark = known => { const c = queue[i]; res[c.id] = known; c.known = known; api('/flashcards/mark', { body: { id: c.id, known } }).catch(() => {}); i++; flipped = false; draw(); };
  const done = () => {
    document.removeEventListener('keydown', key);
    const ids = Object.keys(res), got = ids.filter(k => res[k]).length, miss = queue.filter(c => res[c.id] === false);
    app.innerHTML = `<nav class="crumbs"><button type="button" id="c-back">Flashcards</button><span>/</span><span>${esc(title)}</span></nav>
      <div class="fc-wrap fc-done"><h1>${ids.length ? `You knew ${got} of ${ids.length}` : 'No cards marked'}</h1>
      <p class="sub">${miss.length ? `${miss.length} card${miss.length > 1 ? 's' : ''} to keep working on. Going through them again now, and again tomorrow, is what makes them stick.` : ids.length ? 'Nice work. Come back in a few days and run through them again to keep them fresh.' : ''}</p>
      <div class="row" style="gap:8px;justify-content:center">${miss.length ? '<button class="btn primary" type="button" id="c-miss">Study the ones I missed</button>' : ''}<button class="btn" type="button" id="c-again">Go through this set again</button><button class="btn" type="button" id="c-home">All decks</button></div></div>`;
    $('c-back').onclick = $('c-home').onclick = () => go('cards');
    $('c-again').onclick = () => cardsStudy(all, title);
    const cm = $('c-miss'); if (cm) cm.onclick = () => cardsStudy(miss, title + ' · missed');
  };
  const key = e => {
    if (S.view !== 'cards' || !$('fc')) { if (!$('fc') && S.view !== 'cards') document.removeEventListener('keydown', key); return; }
    if (e.target.tagName === 'INPUT' || ((e.key === ' ' || e.key === 'Enter') && e.target.tagName === 'BUTTON')) return;
    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); flip(); }
    else if (flipped && (e.key === '1' || e.key === 'ArrowLeft')) mark(false);
    else if (flipped && (e.key === '2' || e.key === 'ArrowRight')) mark(true);
  };
  document.addEventListener('keydown', key);
  S.session = true;
  draw();
}

/* ---------------- lesson add-ons: the job, bottom lines, checks, hooks, diagrams, traps, takeaways ---------------- */
// "About this lesson": what the lesson covers and why it matters, its topics (the section headings), and its share of the test.
function aboutTop(t, a) {
  const ab = (t.extras || {}).about; if (!ab) return '';
  const topics = [...String(t.body || '').matchAll(/<h3>([\s\S]*?)<\/h3>/g)].map(m => m[1].replace(/<span class="code">[\s\S]*?<\/span>/g, '').replace(/<[^>]+>/g, '').trim()).filter(Boolean);
  return `<section class="about"><div class="about-tag">About this lesson</div>
    <h3 class="about-h">What it covers</h3><p>${esc(ab.what)}</p>
    <h3 class="about-h">Why it matters</h3><p>${esc(ab.why)}</p>
    ${topics.length ? `<p class="about-topics"><b>${topics.length} topics:</b> ${topics.map(esc).join(' · ')}</p>` : ''}
    ${a ? `<p class="muted about-weight">Stage ${esc(a.id)}: ${esc(a.name)}.${t.hours ? ` Plan on about ${t.hours} hours for this lesson.` : ''}</p>` : ''}</section>`;
}
function jobTop(t) {
  const j = (t.extras || {}).job; if (!j) return '';
  return `<section class="job"><div class="job-tag">The job</div><p>${esc(j.set)}</p><p class="job-ask">${esc(j.ask)}</p><p class="muted job-hint">Keep it in mind as you read. The answer is at the end of the lesson.</p></section>`;
}
function lessonEnd(t, next) {
  const x = t.extras || {};
  let h = '';
  if (x.traps && x.traps.length) h += `<section class="traps"><h3>Test traps</h3><p class="muted" style="margin-top:0">Where questions on this lesson often trip people up.</p><ul>${x.traps.map(z => `<li>${esc(z)}</li>`).join('')}</ul></section>`;
  if (x.job) h += `<section class="job job-end"><div class="job-tag">Back to the job</div><p class="job-ask">${esc(x.job.ask)}</p><details class="job-ans"><summary>Show the answer</summary><p>${esc(x.job.ans)}</p></details></section>`;
  if (x.take && x.take.length) h += `<section class="takeaways"><h3>3 things to remember</h3><ol>${x.take.map(z => `<li>${esc(z)}</li>`).join('')}</ol>
    <div class="row" style="gap:8px;margin-top:12px"><button class="btn primary" type="button" id="end-quiz">Take the section quiz</button><button class="btn" type="button" id="end-cards">Study the flashcards</button></div>
    ${next && next.locked && next.lock === 'order' ? `<p class="muted" style="font-size:14px;margin:10px 0 0">Pass the section quiz at ${CONFIG.completion.taskQuizMinPct}% to unlock ${esc(next.id)} ${esc(next.title)}.</p>` : ''}</section>`;
  return h;
}
// Lesson videos with Ace, one per section, in the same order as the lesson's headings (files in public/course-video).
const LESSON_VIDEOS = {};   // lesson videos, one per section, in the same order as the lesson's headings (files in public/course-video)
const INTRO_VIDEO = '';
const videoHtml = (name, label) => `<figure class="lvid"><video controls playsinline preload="none" poster="/course-video/${name}.jpg" src="/course-video/${name}.mp4" aria-label="${esc(label)}"></video><figcaption>Video: ${esc(label)} · captions are on screen</figcaption></figure>`;
// Leaving a screen stops its video.
document.addEventListener('click', e => { if (e.target.closest && e.target.closest('#st-next, #st-prev, #fl-back, #fl-one, header nav')) document.querySelectorAll('video').forEach(v => v.pause()); });
/* ---------------- motion graphics in lessons ----------------
   extras.js: anims: { sectionIndex: name }. Each is always shown (not folded) and animates only while visible. */
const reduceMotion = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };
const cssVar = (n, fb) => (getComputedStyle(document.documentElement).getPropertyValue(n) || '').trim() || fb;
// A guided 3D scene from /scenes.js. If WebGL or the module can't load, fall back to the 2D graphic (when there is one).
function scene3d(name, fallback) {
  return { tag: 'Try it', html: () => '<div class="scene-host"><p class="muted" style="padding:16px">Loading the 3D view…</p></div>',
    bind(el) {
      const host = el.querySelector('.scene-host');
      const flat = () => { if (fallback && ANIMS[fallback]) { host.innerHTML = ANIMS[fallback].html(); ANIMS[fallback].bind(host); } else host.innerHTML = '<p class="muted" style="padding:16px">The 3D view could not load. The text covers the same material.</p>'; };
      let ok = false; try { const c = document.createElement('canvas'); ok = !!(c.getContext('webgl2') || c.getContext('webgl')); } catch {}
      if (!ok) return flat();
      import('/scenes.js').then(m => m[name](host)).catch(flat);
    } };
}
const ANIMS = {
  // Guided 3D scenes live in /scenes.js (three.js), loaded only when a lesson screen has one.
  axes3d: scene3d('axes'), lift3d: scene3d('lift', 'lift'), venturi3d: scene3d('venturi', 'venturi'), drag3d: scene3d('drag', 'drag'), flaps3d: scene3d('flaps'), ground3d: scene3d('ground'), engine3d: scene3d('engine'), pitot3d: scene3d('pitot'), gyro3d: scene3d('gyro'), compass3d: scene3d('compass'),
  // Drag curve: parasite drag ~ V², induced drag ~ 1/V². Total is lowest where they are equal (L/Dmax).
  // Teaching model scaled so L/Dmax falls at 70 kt; not data for any airplane.
  drag: {
    html: () => `<h4>Parasite, induced, and total drag</h4>
      <p class="muted tool-lead">Watch the airspeed sweep from slow to fast, then drag the slider yourself.</p>
      <canvas class="anim-cv" width="720" height="420" aria-label="Animated drag chart. As airspeed increases, the induced drag curve falls and the parasite drag curve rises. The total drag curve is U-shaped, lowest where the two cross, at the best lift-to-drag speed."></canvas>
      <div class="anim-read" aria-live="polite"><span class="ar-state"></span></div>
      <label class="anim-sl">Airspeed <b class="v-spd"></b><input type="range" class="s-spd" min="45" max="130" step="1" value="70"></label>
      <div class="row" style="gap:8px;margin-top:6px"><button type="button" class="btn smallbtn a-play">Watch it again</button></div>
      <p class="muted" style="font-size:13px;margin:8px 0 0">A simplified model for learning, not data for any airplane.</p>`,
    bind(el) {
      const cv = el.querySelector('canvas'), g = cv.getContext('2d'), W = cv.width, H = cv.height, sV = el.querySelector('.s-spd');
      const VB = 70, Vmin = 45, Vmax = 130, Dmax = 4.2;
      const par = v => (v / VB) ** 2, ind = v => (VB / v) ** 2, tot = v => par(v) + ind(v);
      const L = 60, R = W - 20, T = 20, B = H - 60;
      const X = v => L + (v - Vmin) / (Vmax - Vmin) * (R - L), Y = d => B - Math.min(d, Dmax) / Dmax * (B - T);
      let auto = !reduceMotion(), t0 = performance.now();
      const C = { par: '#C9731A', ind: '#7A4FB5', tot: '#1373BE' };
      const curve = (f, col, w) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); for (let v = Vmin; v <= Vmax; v += 1) { const y = Y(f(v)); v === Vmin ? g.moveTo(X(v), y) : g.lineTo(X(v), y); } g.stroke(); };
      const frame = now => {
        if (!el.isConnected) return; requestAnimationFrame(frame); if (!el.offsetParent) return;
        if (auto) { const p = ((now - t0) / 1000) % 12, f = p < 6 ? p / 6 : p < 7 ? 1 : p < 11 ? 1 - (p - 7) / 4 * (1 - (VB - Vmin) / (Vmax - Vmin)) : (VB - Vmin) / (Vmax - Vmin); sV.value = Math.round(Vmin + f * (Vmax - Vmin)); }
        const v = +sV.value, ink = cssVar('--ink', '#18212C'), mu = cssVar('--muted', '#56606C');
        el.querySelector('.v-spd').textContent = v + ' kt';
        const st = el.querySelector('.ar-state');
        st.textContent = Math.abs(v - VB) <= 3 ? 'Best lift-to-drag (L/Dmax): parasite and induced drag are equal, total drag is lowest, and the airplane glides farthest.'
          : v < VB ? `Slower than L/Dmax: induced drag (high angle of attack) is the bigger part, so total drag rises as you slow down. ${v < 55 ? 'Near the stall, more drag needs more power: this is the region of reversed command.' : ''}`
          : 'Faster than L/Dmax: parasite drag is the bigger part, and it keeps growing with the square of the airspeed.';
        g.clearRect(0, 0, W, H);
        g.strokeStyle = mu; g.lineWidth = 2; g.beginPath(); g.moveTo(L, T); g.lineTo(L, B); g.lineTo(R, B); g.stroke();
        g.fillStyle = mu; g.font = '600 17px system-ui,sans-serif'; g.fillText('Airspeed →', R - 100, B + 26); g.save(); g.translate(22, B - 10); g.rotate(-Math.PI / 2); g.fillText('Drag →', 0, 0); g.restore();
        // L/Dmax marker
        g.setLineDash([5, 5]); g.strokeStyle = mu; g.lineWidth = 1.5; g.beginPath(); g.moveTo(X(VB), T); g.lineTo(X(VB), B); g.stroke(); g.setLineDash([]);
        g.fillStyle = mu; g.textAlign = 'center'; g.fillText('L/Dmax', X(VB), B + 26); g.textAlign = 'left';
        curve(par, C.par, 3); curve(ind, C.ind, 3); curve(tot, C.tot, 5);
        g.font = '700 18px system-ui,sans-serif';
        g.fillStyle = C.tot; g.fillText('Total drag', X(100), Y(tot(100)) - 14);
        g.fillStyle = C.par; g.fillText('Parasite', X(118), Y(par(118)) + 28);
        g.fillStyle = C.ind; g.fillText('Induced', X(92), Y(ind(92)) - 10);
        // moving airspeed line and dots
        g.strokeStyle = ink; g.lineWidth = 2; g.beginPath(); g.moveTo(X(v), T); g.lineTo(X(v), B); g.stroke();
        for (const [f, col] of [[par, C.par], [ind, C.ind], [tot, C.tot]]) { g.fillStyle = col; g.beginPath(); g.arc(X(v), Y(f(v)), 8, 0, 7); g.fill(); }
      };
      requestAnimationFrame(frame);
      sV.addEventListener('input', () => { auto = false; });
      el.querySelector('.a-play').onclick = () => { auto = true; t0 = performance.now(); };
    },
  },
  // Bernoulli's principle: a venturi tube. The same air must pass the narrow throat, so it speeds up and its pressure drops.
  venturi: {
    tag: 'Watch it',
    html: () => `<h4>Bernoulli's principle in a venturi tube</h4>
      <p class="muted tool-lead">Watch the air speed up in the narrow throat, and watch the pressure gauges.</p>
      <canvas class="anim-cv" width="720" height="330" aria-label="Animated venturi tube. Air enters from the left, speeds up through the narrow middle, and slows down again at the wide right end. Pressure gauges show lower pressure in the narrow middle and higher pressure at the wide ends."></canvas>
      <label class="anim-sl">How narrow the throat is <b class="v-thr"></b><input type="range" class="s-thr" min="0" max="60" step="1" value="45"></label>
      <p class="anim-read" style="min-height:0"></p>`,
    bind(el) {
      const cv = el.querySelector('canvas'), g = cv.getContext('2d'), W = cv.width, H = cv.height, sT = el.querySelector('.s-thr');
      const mid = 130, R0 = 100;                       // centerline and half-height of the wide ends
      const half = x => { const pinch = +sT.value / 100, u = (x - W / 2) / 150; return R0 * (1 - pinch * Math.exp(-u * u)); };
      const P = []; for (let i = 0; i < 90; i++) P.push({ x: Math.random() * W, f: (Math.random() * 2 - 1) * 0.9 });
      let last = performance.now();
      const gauge = (x, y, frac, label) => { // frac 0..1 = pressure
        g.lineWidth = 3; g.strokeStyle = cssVar('--ink', '#18212C'); g.fillStyle = cssVar('--surface', '#fff');
        g.beginPath(); g.arc(x, y, 30, 0, 7); g.fill(); g.stroke();
        const an = Math.PI * (0.8 + frac * 1.4); g.strokeStyle = frac < 0.6 ? '#B03737' : '#1373BE'; g.lineWidth = 4;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + 22 * Math.cos(an), y + 22 * Math.sin(an)); g.stroke();
        g.fillStyle = cssVar('--muted', '#56606C'); g.font = '600 16px system-ui,sans-serif'; g.textAlign = 'center'; g.font = '700 17px system-ui,sans-serif'; g.fillText(label, x, y - 40); g.textAlign = 'left'; };
      const frame = now => {
        if (!el.isConnected) return; requestAnimationFrame(frame);
        const dt = Math.min(0.05, (now - last) / 1000); last = now; if (!el.offsetParent) return;
        const th = half(W / 2), ratio = R0 / th;       // speed ratio in the throat (continuity)
        el.querySelector('.v-thr').textContent = Math.round(+sT.value) + '%';
        el.querySelector('.anim-read').textContent = +sT.value < 3 ? 'No narrowing: the air keeps the same speed and the same pressure all the way through.' : `In the throat the air moves about ${ratio.toFixed(1)} times as fast, and its pressure drops. At the wide end it slows down again and the pressure comes back up.`;
        g.clearRect(0, 0, W, H);
        // tube walls
        g.fillStyle = cssVar('--line', '#D5DBE2');
        g.beginPath(); g.moveTo(0, 0); for (let x = 0; x <= W; x += 6) g.lineTo(x, mid + 40 - half(x)); g.lineTo(W, 0); g.closePath(); g.fill();
        g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 6) g.lineTo(x, mid + 40 + half(x)); g.lineTo(W, H); g.closePath(); g.fill();
        // air particles: speed proportional to R0 / half-height
        for (const p of P) { const h = half(p.x); p.x += 140 * (R0 / h) * dt; if (p.x > W + 8) { p.x = -8; p.f = (Math.random() * 2 - 1) * 0.9; }
          const y = mid + 40 + p.f * h, fast = R0 / h;
          g.strokeStyle = fast > 1.4 ? '#B03737' : '#1373BE'; g.lineWidth = 3; g.beginPath(); g.moveTo(p.x, y); g.lineTo(p.x - 10 * fast, y); g.stroke(); }
        gauge(110, 62, 0.85, 'slow · higher pressure');
        gauge(W / 2, 62, Math.max(0.1, 0.85 - (ratio - 1) * 0.35), 'fast · lower pressure');
        gauge(W - 110, 62, 0.85, 'slow · higher pressure');
        g.fillStyle = cssVar('--muted', '#56606C'); g.font = '600 17px system-ui,sans-serif'; g.fillText('air in →', 12, H - 10);
      };
      requestAnimationFrame(frame);
    },
  },
  // How a wing makes lift: airflow over an airfoil at the chosen angle of attack and airspeed. Lift ~ CL × V².
  // A simple teaching model: CL rises about 0.1 per degree from -2° and peaks at the critical angle (16°), then falls.
  // Calibrated so that 4° at 100 kt makes lift equal to weight, which puts the 1 G stall speed near 58 kt.
  lift: {
    html: () => `<h4>Angle of attack, airspeed, and lift</h4>
      <p class="muted tool-lead">Watch the pilot slow down while raising the nose to hold altitude, until the wing passes the critical angle of attack and stalls. Then drag the sliders yourself.</p>
      <canvas class="anim-cv" width="720" height="400" aria-label="Animated airflow over a wing. Streamlines flow smoothly over the wing and bend downward behind it until the angle of attack passes the critical angle, when the flow separates from the upper surface and lift collapses."></canvas>
      <div class="anim-read" aria-live="polite"><span class="ar-state"></span><span class="ar-lift"></span></div>
      <div class="anim-bar"><span>Lift compared with weight</span><div class="ab-track"><i class="ab-w"></i><b class="ab-fill"></b></div></div>
      <label class="anim-sl">Angle of attack <b class="v-aoa"></b><input type="range" class="s-aoa" min="0" max="22" step="0.5" value="4"></label>
      <label class="anim-sl">Airspeed <b class="v-spd"></b><input type="range" class="s-spd" min="40" max="130" step="1" value="100"></label>
      <div class="row" style="gap:8px;margin-top:6px"><button type="button" class="btn smallbtn a-play">Watch it again</button><button type="button" class="btn smallbtn a-hold">Hold altitude: find the angle of attack</button></div>
      <p class="muted" style="font-size:13px;margin:8px 0 0">A simplified model for learning, not data for any airplane.</p>`,
    bind(el) {
      const cv = el.querySelector('canvas'), g = cv.getContext('2d'), W = cv.width, H = cv.height;
      const sA = el.querySelector('.s-aoa'), sV = el.querySelector('.s-spd'), CRIT = 16;
      const CL = a => a <= CRIT ? 0.1 * (a + 2) : Math.max(0.55, 1.8 - (a - CRIT) * 0.2);
      const liftRatio = (a, v) => CL(a) * v * v / (0.6 * 100 * 100);
      // Streamlines: offsets above (negative) and below (positive) the wing.
      const lines = [-150, -118, -90, -66, -46, -30, -18, 18, 34, 56, 84, 116];
      let auto = !reduceMotion(), t0 = performance.now(), last = performance.now(), dash = 0, holdMsg = '';
      const cx = 300, cy = 190, chord = 230, LE = -chord * 0.25, TE = chord * 0.75;
      const thick = u => u <= 0 || u >= 1 ? 0 : 34 * Math.sqrt(u) * (1 - u) * 1.6;   // upper-surface hump, front-loaded
      // height of a streamline at x
      const rawD = (s, tn, stalled) => s < LE ? LE * tn * Math.exp((s - LE) / 90)          // upwash ahead of the wing
        : s <= TE ? s * tn                                                                   // follows the wing
        : TE * tn + tn * 90 * (1 - Math.exp(-(s - TE) / 70)) * (stalled ? 0.3 : 1);         // downwash behind it
      const KW = [-4, -3, -2, -1, 0, 1, 2, 3, 4].map(k => [k * 12, Math.exp(-k * k / 6)]), KS = KW.reduce((t, k) => t + k[1], 0);
      // height of a streamline at x (smoothed so the flow bends gently)
      const flowY = (off, x, a, stalled) => {
        const tn = Math.tan(Math.min(a, CRIT) * Math.PI / 180), s = x - cx, d = Math.abs(off);
        let D = 0; for (const [dx, w] of KW) D += rawD(s + dx, tn, stalled) * w; D /= KS;
        const u = (s - LE) / chord, f = Math.exp(-((d - 18) / 55));
        let y = cy + off + D * Math.exp(-d / 150);
        if (off < 0) y -= 30 * Math.exp(-(((u - 0.3) / 0.38) ** 2)) * f;   // flow rises over the curved top
        else y += 6 * Math.exp(-(((u - 0.5) / 0.4) ** 2)) * f;
        return y;
      };
      const sep = (off, x, stalled) => stalled && off < 0 && off > -70 && x - cx > LE + 20;
      const airfoil = (a) => { const r = a * Math.PI / 180; g.save(); g.translate(cx, cy); g.rotate(r);
        g.beginPath(); g.moveTo(LE, 0);
        for (let i = 1; i <= 40; i++) { const u = i / 40; g.lineTo(LE + u * chord, -thick(u)); }
        for (let i = 39; i >= 0; i--) { const u = i / 40; g.lineTo(LE + u * chord, 6 * Math.sin(Math.PI * u)); }
        g.closePath(); g.fillStyle = cssVar('--ink', '#18212C'); g.globalAlpha = 0.9; g.fill(); g.globalAlpha = 1;
        g.setLineDash([6, 5]); g.strokeStyle = '#C9731A'; g.lineWidth = 2; g.beginPath(); g.moveTo(LE - 60, 0); g.lineTo(TE + 50, 0); g.stroke(); g.setLineDash([]);
        g.font = '600 19px system-ui,sans-serif'; g.lineWidth = 5; g.strokeStyle = cssVar('--surface', '#fff'); g.strokeText('chord line', TE - 40, 28); g.fillStyle = '#C9731A'; g.fillText('chord line', TE - 40, 28); g.restore(); };
      const arrow = (x1, y1, x2, y2, col, w) => { g.strokeStyle = g.fillStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
        const an = Math.atan2(y2 - y1, x2 - x1); g.beginPath(); g.moveTo(x2, y2); g.lineTo(x2 - 16 * Math.cos(an - 0.45), y2 - 16 * Math.sin(an - 0.45)); g.lineTo(x2 - 16 * Math.cos(an + 0.45), y2 - 16 * Math.sin(an + 0.45)); g.closePath(); g.fill(); };
      const levelSpeed = a => Math.round(100 * Math.sqrt(0.6 / CL(a)));
      const ink = () => cssVar('--ink', '#18212C'), muted = () => cssVar('--muted', '#56606C');
      const frame = now => {
        if (!el.isConnected) return;
        requestAnimationFrame(frame);
        const dt = Math.min(0.05, (now - last) / 1000); last = now;
        if (!el.offsetParent) return;   // not on screen (another lesson screen is showing)
        if (auto) { const p = ((now - t0) / 1000) % 18; let a;
          if (p < 9) a = 4 + p / 9 * 12; else if (p < 10.5) a = 16 + (p - 9) / 1.5 * 4; else if (p < 13) a = 20; else if (p < 15) a = 20 - (p - 13) / 2 * 16; else a = 4;
          sA.value = a.toFixed(1); sV.value = p < 9 ? levelSpeed(a) : p < 15 ? levelSpeed(CRIT) : Math.round(levelSpeed(CRIT) + (p - 15) / 3 * (100 - levelSpeed(CRIT))); }
        const a = +sA.value, v = +sV.value, stalled = a > CRIT, L = liftRatio(a, v);
        el.querySelector('.v-aoa').textContent = a.toFixed(1) + '°'; el.querySelector('.v-spd').textContent = v + ' kt';
        el.querySelector('.ar-state').textContent = stalled ? 'STALL: the critical angle of attack is exceeded. Air separates from the top of the wing and lift collapses. Recover by lowering the angle of attack.' : a > CRIT - 3 ? 'Approaching the critical angle of attack: the airflow is about to separate.' : 'Smooth airflow. Air speeds up over the curved top, pressure drops, and the wing pushes air down behind it.';
        el.querySelector('.ar-state').className = 'ar-state' + (stalled ? ' bad' : a > CRIT - 3 ? ' warn' : '');
        el.querySelector('.ar-lift').textContent = holdMsg || `Lift is ${Math.round(L * 100)}% of weight: ${L > 1.05 ? 'the airplane climbs.' : L < 0.95 ? 'the airplane sinks.' : 'level flight.'}`;
        el.querySelector('.ab-fill').style.width = Math.min(100, L / 2 * 100) + '%'; el.querySelector('.ab-fill').classList.toggle('lo', L < 0.95);
        const shake = stalled ? (Math.random() - 0.5) * 3 : 0; dash += v * 2.2 * dt;
        g.clearRect(0, 0, W, H); g.save(); g.translate(0, shake);
        // lower pressure above the wing (blue glow), gone once the flow separates
        const glow = stalled ? 0.05 : 0.05 + 0.3 * Math.min(1, a / CRIT);
        const gr = g.createRadialGradient(cx - 10, cy - 40, 10, cx - 10, cy - 40, 200); gr.addColorStop(0, `rgba(19,115,190,${glow})`); gr.addColorStop(1, 'rgba(19,115,190,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
        g.fillStyle = muted(); g.font = '600 17px system-ui,sans-serif';
        if (!stalled) g.fillText('lower pressure, faster air', cx - 120, 30);
        g.fillText('higher pressure', cx - 40, cy + 100);
        arrow(18, H - 22, 130, H - 22, muted(), 3); g.fillStyle = muted(); g.font = '600 19px system-ui,sans-serif'; g.fillText('relative wind', 140, H - 16);
        // streamlines with moving dashes; dashes above the wing move faster (faster air)
        for (const off of lines) {
          const above = off < 0, near = Math.abs(off) < 70;
          g.lineWidth = near ? 2.6 : 1.8; g.setLineDash([14, 12]); g.lineDashOffset = -dash * (above && near ? 1.35 : 1);
          g.strokeStyle = above ? 'rgba(19,115,190,.85)' : 'rgba(90,143,184,.75)'; g.beginPath();
          let red = false;
          for (let x = -10; x <= W + 10; x += 6) {
            let y = flowY(off, x, a, stalled);
            if (sep(off, x, stalled)) { const k = Math.min(1, (x - cx - LE - 20) / 120); y += k * (Math.sin(x / 14 + now / 90 + off) * 10 - 14);
              if (!red) { g.stroke(); g.beginPath(); g.moveTo(x - 6, y); g.strokeStyle = '#B03737'; red = true; } }
            x <= -10 ? g.moveTo(x, y) : g.lineTo(x, y);
          }
          g.stroke();
        }
        g.setLineDash([]);
        airfoil(a);
        // lift arrow (perpendicular to relative wind) and AOA label
        const len = Math.max(8, Math.min(140, L * 70));
        arrow(cx, cy - 36, cx, cy - 36 - len, stalled ? '#B03737' : '#1373BE', 7);
        g.font = '700 22px system-ui,sans-serif'; g.lineWidth = 6; g.strokeStyle = cssVar('--surface', '#fff'); g.strokeText('Lift', cx + 14, cy - 36 - Math.max(len, 30) + 22); g.fillStyle = stalled ? '#B03737' : '#1373BE'; g.fillText('Lift', cx + 14, cy - 36 - Math.max(len, 30) + 22);
        g.fillStyle = ink(); g.font = '700 22px system-ui,sans-serif'; g.fillText(`AOA ${a.toFixed(0)}°`, 24, 40);
        g.fillStyle = muted(); g.font = '600 18px system-ui,sans-serif'; g.fillText(`critical ≈ ${CRIT}°`, 24, 66);
        g.restore();
      };
      requestAnimationFrame(frame);
      const stopAuto = () => { auto = false; holdMsg = ''; };
      sA.addEventListener('input', stopAuto); sV.addEventListener('input', () => { stopAuto(); });
      el.querySelector('.a-play').onclick = () => { auto = true; holdMsg = ''; t0 = performance.now(); };
      // Find the angle of attack that makes lift equal weight at this airspeed (or show that none exists: below stall speed).
      el.querySelector('.a-hold').onclick = () => { auto = false; const v = +sV.value, need = 0.6 * (100 / v) ** 2 / 0.1 - 2;
        sA.value = Math.min(22, Math.max(0, need)).toFixed(1);
        holdMsg = need > CRIT ? `At ${v} kt even the critical angle of attack cannot make enough lift: this is below the stall speed (about 58 kt in this model).` : `At ${v} kt, level flight needs about ${need.toFixed(1)}° angle of attack. Slower needs more; faster needs less.`; };
    },
  },
};

function enhanceLesson(t) {
  const x = t.extras || {}, box = $('lbody'); if (!box) return;
  const hs = [...box.querySelectorAll('h3')];
  hs.forEach((h3, i) => {
    const add = [];
    if (x.bl && x.bl[i]) add.push(`<p class="bluf"><span>Bottom line</span>${esc(x.bl[i])}</p>`);
    if ((LESSON_VIDEOS[t.id] || [])[i]) add.push(videoHtml(LESSON_VIDEOS[t.id][i], h3.textContent.replace(/\s*(?:[IVX]+\.[A-Z]\.)?[KR]\d+[a-z]?\b/g, '').trim() + ' with Ace'));
    if (x.hooks && x.hooks[i]) add.push(`<div class="hook"><span class="hook-tag">Memory hook</span><p>${x.hooks[i]}</p></div>`);
    if (x.dia && x.dia[i] && DIAGRAMS[x.dia[i]]) add.push(`<figure class="dg">${DIAGRAMS[x.dia[i]]()}</figure>`);
    if (x.anims && x.anims[i] && ANIMS[x.anims[i]]) add.push(`<section class="anim" data-anim="${x.anims[i]}"><div class="tool-tag">Watch, then try it</div>${ANIMS[x.anims[i]].html()}</section>`);
    if (x.tools && x.tools[i] && TOOLS[x.tools[i]]) add.push(`<section class="tool" data-tool="${x.tools[i]}"><div class="tool-tag">Try it · optional</div>${TOOLS[x.tools[i]].html()}</section>`);
    if (add.length) h3.insertAdjacentHTML('afterend', add.join(''));
    // A quick game goes at the end of its section, after the reading.
    if (x.games && x.games[i]) { const g = `<section class="tool game" data-game="${i}"><div class="tool-tag">Quick game · optional</div>${gameHtml(x.games[i])}</section>`;
      if (hs[i + 1]) hs[i + 1].insertAdjacentHTML('beforebegin', g); else box.insertAdjacentHTML('beforeend', g); }
  });
  (x.checks || []).forEach(c => {
    const html = `<div class="ckcard" data-n="${c.n}"><div class="ck-tag">Check yourself <span class="muted">Q-${String(c.n).padStart(3, '0')}</span></div><p class="ck-q">${esc(c.q)}</p>
      <div class="ck-opts">${c.o.map((o, i) => `<button type="button" class="ck-o" data-i="${i}"><span class="ck-l">${'ABCD'[i]}</span><span>${esc(o)}</span></button>`).join('')}</div><div class="ck-out" aria-live="polite"></div></div>`;
    const anchor = hs[c.after + 1];
    if (anchor) anchor.insertAdjacentHTML('beforebegin', html); else box.insertAdjacentHTML('beforeend', html);
  });
  box.querySelectorAll('.ckcard').forEach(card => card.querySelectorAll('.ck-o').forEach(b => b.onclick = async () => {
    const btns = card.querySelectorAll('.ck-o'); btns.forEach(z => z.disabled = true);
    try {
      const r = await api('/check', { body: { n: +card.dataset.n, pick: +b.dataset.i } });
      btns.forEach(z => { if (+z.dataset.i === r.correctIndex) z.classList.add('right'); });
      if (!r.correct) b.classList.add('wrong');
      card.classList.add('answered'); document.dispatchEvent(new CustomEvent('rr-checked'));
      card.querySelector('.ck-out').innerHTML = `<p class="ck-v ${r.correct ? 'good' : 'bad'}">${r.correct ? 'Correct.' : 'Not quite.'}</p><p>${esc(r.explanation)}</p><p class="muted" style="font-size:13px">${esc(r.reference || '')}</p>${r.correct ? '' : '<button type="button" class="linkbtn ck-again">Try it again</button>'}`;
      const again = card.querySelector('.ck-again'); if (again) again.onclick = () => { btns.forEach(z => { z.disabled = false; z.classList.remove('right', 'wrong'); }); card.querySelector('.ck-out').innerHTML = ''; };
    } catch (err) { btns.forEach(z => z.disabled = false); errorBox(card.querySelector('.ck-out'), err.message); }
  }));
  const eq = $('end-quiz'); if (eq) eq.onclick = () => $('tq').click();
  const ec = $('end-cards'); if (ec) ec.onclick = () => go('cards', { deck: t.id });
  box.querySelectorAll('.tool[data-tool]').forEach(el => TOOLS[el.dataset.tool].bind(el));
  // Motion graphics placed inside the reading: <div class="anim-slot" data-anim="name"></div>
  box.querySelectorAll('.anim-slot[data-anim]').forEach(sl => { const n = sl.dataset.anim; if (!ANIMS[n]) return sl.remove();
    sl.outerHTML = `<section class="anim" data-anim="${n}"><div class="tool-tag">${ANIMS[n].tag || 'Watch, then try it'}</div>${ANIMS[n].html()}</section>`; });
  box.querySelectorAll('.anim[data-anim]').forEach(el => ANIMS[el.dataset.anim].bind(el));
  box.querySelectorAll('.tool[data-game]').forEach(el => bindGame(el, x.games[el.dataset.game]));
  lessonModeSwitch(t);
  if (x.steps && stepMode(t.id)) buildSteps(t);
}

/* ---------------- step-through lessons ---------------- */
// A lesson can be shown one section per screen: the job, each section with its bottom line, hook, diagram, tool and
// check question, then the test traps, then the answer to the job and the takeaways. A "Check yourself" question must be
// answered before moving on. Students can switch to the whole lesson on one page; the choice is remembered on the device.
// Step-through is the default for every lesson. "One page" is remembered for that lesson only.
try { localStorage.removeItem('rr-lesson-mode'); } catch {}   // older versions saved one choice for all lessons
const modeKey = id => 'rr-lesson-mode-' + id;
const stepMode = id => { try { return localStorage.getItem(modeKey(id)) !== 'scroll'; } catch { return true; } };
const setMode = (id, m) => { try { m === 'steps' ? localStorage.removeItem(modeKey(id)) : localStorage.setItem(modeKey(id), m); } catch {} };
function lessonModeSwitch(t) {
  if (!(t.extras || {}).steps) return;
  const head = app.querySelector('.lesson-head'); if (!head) return;
  head.insertAdjacentHTML('beforeend', `<p class="mode-switch"><button type="button" class="linkbtn" id="mode-sw">${stepMode(t.id) ? 'Show the whole lesson on one page' : 'Go through this lesson step by step'}</button></p>`);
  $('mode-sw').onclick = () => { setMode(t.id, stepMode(t.id) ? 'scroll' : 'steps'); go('lesson', { task: t.id }, true); };
}
function buildSteps(t) {
  const art = app.querySelector('article.body'), box = $('lbody'); if (!art || !box) return;
  const groups = []; let cur = [];
  const about = art.querySelector('.about'); if (about) groups.push([about]);
  const job = art.querySelector('.job:not(.job-end)'); if (job) cur.push(job);
  [...box.childNodes].forEach(n => { if (n.nodeType === 1 && n.tagName === 'H3') { if (cur.some(x => x.nodeType === 1)) groups.push(cur); cur = [n]; } else cur.push(n); });
  if (cur.some(x => x.nodeType === 1)) groups.push(cur);
  // Split a long section into two screens. The Check yourself question and any game stay at the end of the second.
  const LONG = 230, wc = n => n.nodeType !== 1 ? 0 : n.matches('figure, .fig, .dg') ? 60 : (n.textContent.match(/\S+/g) || []).length;
  for (let gi = groups.length - 1; gi >= 0; gi--) {
    const g = groups[gi]; if (!(g[0].nodeType === 1 && g[0].tagName === 'H3')) continue;
    const body = g.filter(n => n.nodeType === 1 && !n.matches('h3, .bluf, .hook, .ckcard, .tool.game'));
    const total = body.reduce((a, n) => a + wc(n), 0); if (total <= LONG || body.length < 3) continue;
    let acc = 0, cut = null;
    for (const n of body) { if (acc >= total / 2 && !n.matches('h4 + *')) { cut = n; break; } acc += wc(n); }
    if (!cut || cut === body[0]) continue;
    const k = g.indexOf(cut), first = g.slice(0, k), second = g.slice(k);
    const cont = document.createElement('p'); cont.className = 'st-cont'; cont.innerHTML = `Continued: <b>${esc(g[0].textContent.replace(/\s*(?:[IVX]+\.[A-Z]\.)?[KR]\d+[a-z]?/g, '').replace(/[–-]\s*$/, '').trim())}</b>`;
    groups.splice(gi, 1, first, [cont, ...second]);
  }
  const traps = art.querySelector('.traps'); if (traps) groups.push([traps]);
  const fin = [art.querySelector('.job-end'), art.querySelector('.takeaways')].filter(Boolean); if (fin.length) groups.push(fin);
  const wrap = document.createElement('div'); wrap.className = 'stepper';
  groups.forEach((g, i) => { const d = document.createElement('div'); d.className = 'step'; d.hidden = true; d.dataset.i = i; g.forEach(n => d.appendChild(n)); wrap.appendChild(d); });
  art.insertBefore(wrap, art.firstChild); box.remove(); art.classList.add('st-on');
  const tail = [...art.querySelectorAll('.pager, .lesson-figs, .ask')];
  const label = d => { const h = d.querySelector('h3'), c = d.querySelector('.st-cont b'); return d.querySelector('.about') ? 'About this lesson' : d.querySelector('.job:not(.job-end)') ? 'The job' : d.querySelector('.traps') ? 'Test traps' : d.querySelector('.takeaways') ? 'Wrap-up' : h ? h.textContent.replace(/\s*(?:[IVX]+\.[A-Z]\.)?[KR]\d+[a-z]?/g, '').replace(/[–-]\s*$/, '').trim() + (d.nextElementSibling && d.nextElementSibling.querySelector('.st-cont') ? ' (1 of 2)' : '') : c ? c.textContent + ' (2 of 2)' : ''; };
  // What to do on each screen, said plainly at the top.
  [...wrap.children].forEach((d, k) => {
    const job = d.querySelector('.job:not(.job-end)'), abt = d.querySelector('.about'), last = k === wrap.children.length - 1;
    const say = job || abt ? '' : d.querySelector('.ckcard') ? 'Read, then answer the question below.'
      : d.querySelector('.traps') ? 'Read, then press <b>Next</b>.'
      : last ? 'Read, then take the section quiz.'
      : 'Read, then press <b>Next</b>.';
    // Optional tools and games fold into one line so the screen stays short.
    d.querySelectorAll('.tool').forEach(tl => { const dt = document.createElement('details'); dt.className = 'optbox';
      dt.innerHTML = `<summary><span class="opt-tag">${tl.matches('.game') ? 'Quick game' : 'Try it'} · optional</span> ${esc((tl.querySelector('h4') || {}).textContent || '')}</summary>`;
      tl.replaceWith(dt); dt.appendChild(tl); });
    if (say) d.insertAdjacentHTML('afterbegin', `<p class="st-do">${say}</p>`);
    if (abt || (job && !art.querySelector('.about'))) (abt || job).insertAdjacentHTML(abt ? 'afterend' : 'beforebegin', `<section class="howto"><h3>How it works</h3><ol><li>Read a short screen.</li><li>Answer one question.</li><li>Press Next.</li></ol>
      <p class="muted" style="margin:6px 0 0;font-size:14px">At the end you take the section quiz. Your place is saved.</p></section>`);
  });
  // Focused layout: one column, the lesson name and progress at the top, Back and Next pinned to the bottom of the screen.
  // Everything else (knowledge elements, quiz button, figures list, questions for the instructor) waits for the last screen.
  document.body.classList.add('focus-lesson');
  const L0 = app.querySelector('.lesson');
  L0.insertAdjacentHTML('beforebegin', `<div class="fl-top"><div class="fl-row"><button type="button" class="linkbtn" id="fl-back">← Lessons</button><span class="fl-title">${esc(t.id)} ${esc(t.title)}</span><span class="fl-count" id="st-count"></span></div>
    <div class="fl-row2"><span class="st-bar" aria-hidden="true"><span id="st-fill"></span></span><button type="button" class="linkbtn fl-one" id="fl-one">One page</button></div><div class="fl-sec" id="st-sec"></div></div>`);
  $('fl-back').onclick = () => go('home');
  $('fl-one').onclick = () => { setMode(t.id, 'scroll'); go('lesson', { task: t.id }, true); };
  art.insertAdjacentHTML('beforeend', `<div class="step-nav" role="navigation" aria-label="Lesson steps"><div class="st-in"><button class="btn" type="button" id="st-prev">← Back</button>
    <div class="st-mid"><span id="st-hint" class="st-hint"></span></div>
    <button class="btn primary" type="button" id="st-next">Next →</button></div></div>`);
  const steps = [...wrap.children], key = 'rr-step-' + t.id, nav = art.querySelector('.step-nav');
  let i = 0; try { i = Math.min(steps.length - 1, Math.max(0, +localStorage.getItem(key) || 0)); } catch {}
  if (i === steps.length - 1) i = 0;   // a lesson you finished opens at the start again
  // The extras (figures list, questions for your instructor, knowledge elements, quiz button) fold into one line on the last screen.
  { const more = document.createElement('details'); more.className = 'more-lesson'; more.hidden = true;
    more.innerHTML = '<summary>More for this lesson: figures, ask an instructor, knowledge elements</summary>';
    [art.querySelector('.lesson-figs'), art.querySelector('.ask'), L0.querySelector('.rail')].filter(Boolean).forEach(n => more.appendChild(n));
    art.querySelector('.step-nav').insertAdjacentElement('beforebegin', more); tail.push(more); }
  const blocked = () => [...steps[i].querySelectorAll('.ckcard')].some(c => !c.classList.contains('answered'));
  const sync = () => {
    const last = i === steps.length - 1, wait = blocked();
    $('st-count').textContent = `Screen ${i + 1} of ${steps.length}`; $('st-sec').textContent = label(steps[i]);
    $('st-fill').style.width = ((i + 1) / steps.length * 100) + '%';
    $('st-prev').disabled = i === 0;
    $('st-next').disabled = wait;
    $('st-next').textContent = last ? 'Take the section quiz →' : 'Next →';
    $('st-hint').textContent = wait ? 'Answer the question first.' : '';
    nav.classList.toggle('wait', wait);
  };
  const show = (n, scroll = true) => {
    i = n; steps.forEach((d, k) => d.hidden = k !== i);
    tail.forEach(e => e.hidden = i !== steps.length - 1);
    L0.classList.toggle('mid-step', i !== steps.length - 1);   // the side panel shows only on the last screen
    try { localStorage.setItem(key, i); } catch {}
    if (i === steps.length - 1 && !ME.progress.read[t.id]) setRead(t.id, true).catch(() => {});
    sync();
    if (scroll) window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  $('st-prev').onclick = () => i > 0 && show(i - 1);
  $('st-next').onclick = () => { if (blocked()) return; if (i < steps.length - 1) show(i + 1); else $('tq').click(); };
  const onCheck = () => { if (document.body.contains(nav)) sync(); else document.removeEventListener('rr-checked', onCheck); };
  document.addEventListener('rr-checked', onCheck);
  show(i, false);
}

/* ---------------- quick sorting games inside lessons ----------------
   Content lives in src/content/extras.js under games: { sectionIdx: { title, lead, bins: [..], items: [{ t, a, why, sw? }] } }.
   One card at a time: the student taps a bin, sees right or wrong with the reason, and moves on. Score at the end. */
const SWATCH = {
  b: '<line x1="2" y1="10" x2="78" y2="10" stroke="var(--blue)" stroke-width="4"/>',
  c: '<line x1="2" y1="10" x2="78" y2="10" stroke="var(--magenta)" stroke-width="4"/>',
  d: '<line x1="2" y1="10" x2="78" y2="10" stroke="var(--blue)" stroke-width="3" stroke-dasharray="8 5"/>',
  e: '<line x1="2" y1="10" x2="78" y2="10" stroke="var(--magenta)" stroke-width="3" stroke-dasharray="8 5"/>',
  e7: '<rect x="2" y="3" width="76" height="14" fill="var(--magenta)" opacity=".28"/><line x1="2" y1="3" x2="78" y2="3" stroke="var(--magenta)" stroke-width="1.5"/>',
  e12: '<rect x="2" y="3" width="76" height="14" fill="var(--blue)" opacity=".25"/><line x1="2" y1="3" x2="78" y2="3" stroke="var(--blue)" stroke-width="1.5"/>',
};
function gameHtml(g) {
  return `<h4>${esc(g.title)}</h4>${g.lead ? `<p class="muted tool-lead">${esc(g.lead)}</p>` : ''}<div class="gm-play"></div>`;
}
function bindGame(el, g) {
  const play = el.querySelector('.gm-play');
  const start = () => {
    const deck = g.items.map((it, k) => ({ ...it, k })).sort(() => Math.random() - .5), missed = [];
    let i = 0, score = 0;
    const card = () => {
      if (i >= deck.length) {
        play.innerHTML = `<div class="gm-end"><p class="gm-score">${score} of ${deck.length} right</p>
          <p>${score === deck.length ? 'Perfect. You have this one down.' : score >= deck.length * .7 ? 'Good work. Look over the ones you missed:' : 'Read the section again, then try once more. You missed:'}</p>
          ${missed.length ? `<ul class="gm-missed">${missed.map(m => `<li><b>${esc(m.t)}</b> → ${esc(g.bins[m.a])}</li>`).join('')}</ul>` : ''}
          <button type="button" class="btn" data-again>Play again</button></div>`;
        play.querySelector('[data-again]').onclick = start; return;
      }
      const it = deck[i];
      play.innerHTML = `<div class="gm-prog"><span>${i + 1} of ${deck.length}</span><span class="st-bar" aria-hidden="true"><span style="width:${i / deck.length * 100}%"></span></span><span>${score} right</span></div>
        <div class="gm-card">${it.sw && SWATCH[it.sw] ? `<svg class="gm-sw" viewBox="0 0 80 20" aria-hidden="true">${SWATCH[it.sw]}</svg>` : ''}<p>${esc(it.t)}</p></div>
        <div class="gm-bins">${g.bins.map((b, k) => `<button type="button" class="gm-bin" data-b="${k}">${esc(b)}</button>`).join('')}</div>
        <div class="gm-out" aria-live="polite"></div>`;
      play.querySelectorAll('.gm-bin').forEach(btn => btn.onclick = () => {
        const ok = +btn.dataset.b === it.a; if (ok) score++; else missed.push(it);
        play.querySelectorAll('.gm-bin').forEach(z => { z.disabled = true; if (+z.dataset.b === it.a) z.classList.add('right'); });
        if (!ok) btn.classList.add('wrong');
        play.querySelector('.gm-out').innerHTML = `<p class="tool-out ${ok ? 'good' : 'bad'}"><b>${ok ? 'Right.' : `Not quite: ${esc(g.bins[it.a])}.`}</b> ${esc(it.why)}</p>
          <div class="row" style="justify-content:flex-end;margin-top:8px"><button type="button" class="btn primary" data-next>${i === deck.length - 1 ? 'See your score' : 'Next →'}</button></div>`;
        play.querySelector('[data-next]').onclick = () => { i++; card(); };
      });
    };
    card();
  };
  start();
}

// METARs for the decoder tool. KGGG is the study guide's example; the others are practice reports written for this course.
const METARS = [
  { label: 'Study guide', vis: 0.75, visTxt: '¾ SM', cloud: 800, note: 'A thunderstorm is also reported. Stay on the ground.',
    g: [['METAR', 'Routine weather report (SPECI would be a special report).'], ['KGGG', 'Gregg County Airport, Longview, Texas.'], ['161753Z', '16th day of the month, 1753 UTC (Zulu).'],
      ['AUTO', 'From an automated station.'], ['14021G26KT', 'Wind from 140° true at 21 knots, gusting to 26.'], ['3/4SM', 'Visibility ¾ statute mile.'],
      ['+TSRA', 'Thunderstorm with heavy rain (+ means heavy).'], ['BR', 'Mist.'], ['BKN008', 'Broken clouds at 800 ft AGL. This is the ceiling: the lowest broken or overcast layer.'],
      ['OVC012CB', 'Overcast at 1,200 ft AGL, with cumulonimbus.'], ['18/17', 'Temperature 18 °C, dewpoint 17 °C. A 1° spread: expect low clouds and fog.'], ['A2970', 'Altimeter setting 29.70 inHg.'],
      ['RMK', 'Remarks follow.'], ['PRESFR', 'Pressure falling rapidly.']] },
  { label: 'Practice 1', vis: 10, visTxt: '10 SM', cloud: 4500,
    g: [['METAR', 'Routine weather report.'], ['KBNA', 'Nashville International, Tennessee.'], ['211853Z', '21st day of the month, 1853 UTC.'], ['31008KT', 'Wind from 310° true at 8 knots.'],
      ['10SM', 'Visibility 10 statute miles.'], ['FEW045', 'Few clouds (up to 2/8 of the sky) at 4,500 ft AGL. Not a ceiling.'], ['BKN120', 'Broken at 12,000 ft AGL. The ceiling is 12,000 ft.'],
      ['24/09', 'Temperature 24 °C, dewpoint 9 °C. A wide spread: fog is unlikely.'], ['A3012', 'Altimeter setting 30.12 inHg.'], ['RMK', 'Remarks follow.'], ['AO2', 'Automated station with a precipitation sensor.']] },
  { label: 'Practice 2', vis: 2, visTxt: '2 SM', cloud: 600,
    g: [['SPECI', 'Special report, issued because conditions changed significantly.'], ['KTYS', 'McGhee Tyson Airport (Knoxville), Tennessee.'], ['091415Z', '9th day of the month, 1415 UTC.'],
      ['VRB03KT', 'Wind variable in direction at 3 knots.'], ['2SM', 'Visibility 2 statute miles.'], ['BR', 'Mist.'], ['OVC006', 'Overcast at 600 ft AGL. The ceiling is 600 ft.'],
      ['12/11', 'Temperature 12 °C, dewpoint 11 °C. A 1° spread, which fits the mist and low clouds.'], ['A3001', 'Altimeter setting 30.01 inHg.']] },
  { label: 'Practice 3', vis: 6, visTxt: '6 SM', cloud: 1800, note: 'Gusts to 24 knots: check your drone\'s wind limits before you launch.',
    g: [['METAR', 'Routine weather report.'], ['KMEM', 'Memphis International, Tennessee.'], ['151656Z', '15th day of the month, 1656 UTC.'], ['18015G24KT', 'Wind from 180° true at 15 knots, gusting to 24.'],
      ['6SM', 'Visibility 6 statute miles.'], ['HZ', 'Haze.'], ['BKN018', 'Broken at 1,800 ft AGL. The ceiling is 1,800 ft.'], ['OVC035', 'Overcast at 3,500 ft AGL.'],
      ['31/22', 'Temperature 31 °C, dewpoint 22 °C.'], ['A2994', 'Altimeter setting 29.94 inHg.']] },
];

/* ---------------- interactive tools inside lessons ---------------- */
const fmtFt = n => n.toLocaleString('en-US') + ' ft';
const TOOLS = {
  // Part 107 altitude limit: 400 ft AGL, or within 400 ft of a structure, up to 400 ft above its top (14 CFR 107.51(b)).
  altitude: {
    html: () => `<h4>How high can you fly here?</h4><p class="muted tool-lead">Move the drone. It turns red when the altitude is not allowed.</p>
      <svg class="tool-svg" viewBox="0 0 360 230" role="img" aria-label="Side view of the drone, the 400 ft limit, and the tower">
        <rect class="alt-zone" x="0" y="0" width="0" height="0"/><line class="dg-ground" x1="8" y1="214" x2="352" y2="214"/>
        <line class="dg-limit" x1="8" y1="0" x2="352" y2="0" id="alt-400"/><text class="dg-s" x="10" y="0" id="alt-400t">400 ft AGL</text>
        <g id="alt-tower"><line class="dg-tower" x1="0" y1="214" x2="0" y2="0"/><line class="dg-tower" x1="0" y1="214" x2="0" y2="0"/><line class="dg-tower" x1="0" y1="214" x2="0" y2="0"/></g>
        <text class="dg-s" id="alt-towert" x="0" y="0"></text>
        <g class="alt-drone" id="alt-drone"><circle r="6"/><line x1="-12" y1="-6" x2="12" y2="6"/><line x1="-12" y1="6" x2="12" y2="-6"/></g></svg>
      <div class="tool-ctrls">
        <label>Drone height <b id="alt-hv"></b><input type="range" id="alt-h" min="0" max="1500" step="10" value="350"></label>
        <label>Distance from the tower <b id="alt-dv"></b><input type="range" id="alt-d" min="0" max="1500" step="10" value="900"></label>
        <label>Tower height <select id="alt-t"><option value="200">200 ft</option><option value="600" selected>600 ft</option><option value="1000">1,000 ft</option></select></label></div>
      <p class="tool-out" id="alt-out" aria-live="polite"></p>`,
    bind(el) {
      const q = s => el.querySelector(s), G = 214, K = 190 / 1500, TX = 262, DK = 240 / 1500;
      const draw = () => {
        const h = +q('#alt-h').value, d = +q('#alt-d').value, T = +q('#alt-t').value;
        const y = ft => G - ft * K, near = d <= 400, ceil = near ? Math.max(400, T + 400) : 400, ok = h <= ceil;
        q('#alt-hv').textContent = fmtFt(h) + ' AGL'; q('#alt-dv').textContent = fmtFt(d);
        q('#alt-400').setAttribute('y1', y(400)); q('#alt-400').setAttribute('y2', y(400)); q('#alt-400t').setAttribute('y', y(400) - 5);
        const z = q('.alt-zone'); z.setAttribute('x', TX - 400 * DK); z.setAttribute('width', 400 * DK * 2); z.setAttribute('y', y(T + 400)); z.setAttribute('height', G - y(T + 400));
        q('#alt-tower').querySelectorAll('line').forEach((l, k) => { l.setAttribute('x1', TX + (k - 1) * 9); l.setAttribute('x2', TX); l.setAttribute('y2', y(T)); });
        q('#alt-towert').setAttribute('x', TX); q('#alt-towert').setAttribute('y', y(T) - 6); q('#alt-towert').setAttribute('text-anchor', 'middle'); q('#alt-towert').textContent = `tower ${fmtFt(T)}`;
        q('#alt-drone').setAttribute('transform', `translate(${Math.max(14, TX - d * DK)} ${y(h)})`);
        q('#alt-drone').classList.toggle('bad', !ok);
        const out = q('#alt-out'); out.className = 'tool-out ' + (ok ? 'good' : 'bad');
        out.textContent = ok ? (h <= 400 ? '✓ Allowed: at or below 400 ft AGL.' : `✓ Allowed: you are within 400 ft of the tower, so you may fly up to 400 ft above its top (${fmtFt(T + 400)} AGL).`)
          : near ? `✗ Too high: within 400 ft of a ${fmtFt(T)} tower, the limit is ${fmtFt(T + 400)} AGL.`
          : h <= T + 400 ? `✗ Too high: you are ${fmtFt(d)} from the tower. The extra height applies only within 400 ft of it, so the limit here is 400 ft AGL.`
          : '✗ Too high: the limit here is 400 ft AGL.';
      };
      el.querySelectorAll('input, select').forEach(c => c.oninput = c.onchange = draw); draw();
    },
  },
  // Civil twilight: 30 minutes before official sunrise and after official sunset (14 CFR 107.29).
  twilight: {
    html: () => `<h4>Do you need lights?</h4><p class="muted tool-lead">Enter official sunrise and sunset for your location, then pick a flight time.</p>
      <div class="tool-ctrls"><label>Official sunrise <input type="time" id="tw-r" value="06:52"></label><label>Official sunset <input type="time" id="tw-s" value="18:47"></label>
        <label class="wide">Flight time <b id="tw-tv"></b><input type="range" id="tw-t" min="0" max="1435" step="5" value="1140"></label></div>
      <div class="tw-bar" id="tw-bar" aria-hidden="true"></div>
      <p class="tool-out" id="tw-out" aria-live="polite"></p>`,
    bind(el) {
      const q = s => el.querySelector(s), mins = v => { const [h, m] = String(v || '0:0').split(':').map(Number); return h * 60 + m; };
      const hhmm = m => { m = ((m % 1440) + 1440) % 1440; const h = Math.floor(m / 60), mm = m % 60, ap = h < 12 ? 'am' : 'pm'; return `${(h % 12) || 12}:${String(mm).padStart(2, '0')} ${ap}`; };
      const draw = () => {
        const r = mins(q('#tw-r').value), s = mins(q('#tw-s').value), t = +q('#tw-t').value;
        q('#tw-tv').textContent = hhmm(t);
        const seg = (a, b, c, txt) => `<span class="${c}" style="left:${a / 1440 * 100}%;width:${(b - a) / 1440 * 100}%" title="${txt}"></span>`;
        q('#tw-bar').innerHTML = seg(0, r - 30, 'n', 'Night') + seg(r - 30, r, 'tw', 'Civil twilight') + seg(r, s, 'd', 'Day') + seg(s, s + 30, 'tw', 'Civil twilight') + seg(s + 30, 1440, 'n', 'Night') + `<i style="left:${t / 1440 * 100}%"></i>`;
        const out = q('#tw-out');
        if (s <= r) { out.className = 'tool-out bad'; out.textContent = 'Sunset must be later than sunrise.'; return; }
        const day = t >= r && t < s, tw = (t >= r - 30 && t < r) || (t >= s && t < s + 30);
        out.className = 'tool-out ' + (day ? 'good' : 'warn');
        out.innerHTML = day ? `<b>Daylight.</b> No anti-collision lighting required. Civil twilight runs ${hhmm(r - 30)} to ${hhmm(r)} and ${hhmm(s)} to ${hhmm(s + 30)}.`
          : tw ? `<b>Civil twilight.</b> Anti-collision lighting visible for at least 3 statute miles is required.`
          : `<b>Night.</b> Anti-collision lighting visible for at least 3 statute miles is required, and the remote PIC must have passed the current knowledge test or completed the current recurrent training.`;
      };
      el.querySelectorAll('input').forEach(c => c.oninput = c.onchange = draw); draw();
    },
  },
  // Currency: passed the test or recurrent training within the previous 24 calendar months (14 CFR 107.65);
  // change of address reported within 30 days (14 CFR 107.77).
  currency: {
    html: () => {
      const y = new Date().getFullYear(), M = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
      return `<h4>Are you current?</h4><p class="muted tool-lead">Pick when you last passed the test or finished recurrent training, and the day you want to fly.</p>
      <div class="tool-ctrls"><label>Passed the test or training in <span class="row" style="gap:6px;flex-wrap:nowrap"><select id="cu-m">${M.map((m, i) => `<option value="${i}">${m}</option>`).join('')}</select>
        <select id="cu-y">${[0, 1, 2, 3, 4, 5].map(k => `<option${k === 2 ? ' selected' : ''}>${y - k}</option>`).join('')}</select></span></label>
        <label>Day you want to fly <input type="date" id="cu-d"></label>
        <label class="wide">Your address <select id="cu-a"><option value="ok">Haven't moved, or already told the FAA</option><option value="new">Moved less than 30 days ago, not reported yet</option><option value="late">Moved more than 30 days ago, never reported</option></select></label></div>
      <p class="tool-out" id="cu-out" aria-live="polite"></p>`;
    },
    bind(el) {
      const q = s => el.querySelector(s), now = new Date(), pad = n => String(n).padStart(2, '0');
      q('#cu-m').value = now.getMonth(); q('#cu-d').value = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
      const long = d => d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
      const draw = () => {
        const m = +q('#cu-m').value, y = +q('#cu-y').value, [fy, fm, fd] = (q('#cu-d').value || '').split('-').map(Number), out = q('#cu-out');
        if (!fy) { out.className = 'tool-out warn'; out.textContent = 'Pick the day you want to fly.'; return; }
        const until = new Date(y, m + 25, 0), fly = new Date(fy, fm - 1, fd), passed = new Date(y, m, 1);
        if (fly < passed) { out.className = 'tool-out warn'; out.textContent = 'The flight date is before the month you passed. Pick a later date.'; return; }
        const cur = fly <= until, addr = q('#cu-a').value, ok = cur && addr !== 'late';
        out.className = 'tool-out ' + (ok ? (addr === 'new' ? 'warn' : 'good') : 'bad');
        out.innerHTML = (cur ? `✓ <b>Current.</b> 24 calendar months from that month runs through <b>${long(until)}</b>.`
          : `✗ <b>Not current.</b> That ran out on ${long(until)}. Complete the free recurrent training before acting as remote PIC: ${recurrentLinks()}.`)
          + (addr === 'late' ? ' ✗ <b>Address:</b> you may not use the certificate until you report the new address. It was due within 30 days of moving.'
            : addr === 'new' ? ' <b>Address:</b> report the new address to the FAA within 30 days of moving.' : '');
      };
      el.querySelectorAll('input, select').forEach(c => c.oninput = c.onchange = draw); draw();
    },
  },
  // Weather minimums: 3 SM visibility and 500 ft below clouds (14 CFR 107.51(c), (d)), and the 400 ft limit (107.51(b)).
  clouds: {
    html: () => `<h4>How high can you fly under these clouds?</h4><p class="muted tool-lead">Set the lowest cloud base above you and the visibility from your control station.</p>
      <svg class="tool-svg" viewBox="0 0 360 200" role="img" aria-label="Side view of the cloud base, the 500 ft buffer, and the highest altitude allowed">
        <rect class="cl-ok" x="40" y="0" width="300" height="0"/><line class="dg-ground" x1="8" y1="186" x2="352" y2="186"/>
        <line class="dg-limit" x1="8" y1="0" x2="352" y2="0" id="cl-400"/><text class="dg-s" x="350" y="0" id="cl-400t" text-anchor="end">400 ft AGL limit</text>
        <g class="dg-cloud" id="cl-cloud"><ellipse cx="200" cy="0" rx="120" ry="16"/><ellipse cx="150" cy="-10" rx="50" ry="16"/><ellipse cx="250" cy="-8" rx="56" ry="18"/></g>
        <line class="dg-arrow" id="cl-gap" x1="200" y1="0" x2="200" y2="0"/><text class="dg-s" id="cl-gapt" x="206" y="0">500 ft</text>
        <text class="dg-b" id="cl-max" x="12" y="0"></text></svg>
      <div class="tool-ctrls"><label>Lowest cloud base <b id="cl-bv"></b><input type="range" id="cl-b" min="300" max="2000" step="100" value="800"></label>
        <label>Visibility <select id="cl-v"><option value="1">1 SM</option><option value="2">2 SM</option><option value="3">3 SM</option><option value="5" selected>5 SM</option><option value="10">10 SM</option></select></label></div>
      <p class="tool-out" id="cl-out" aria-live="polite"></p>`,
    bind(el) {
      const q = s => el.querySelector(s), G = 186, K = 160 / 2000, y = ft => G - ft * K;
      const draw = () => {
        const b = +q('#cl-b').value, v = +q('#cl-v').value, top = Math.min(400, b - 500), out = q('#cl-out');
        q('#cl-bv').textContent = fmtFt(b) + ' AGL';
        q('#cl-400').setAttribute('y1', y(400)); q('#cl-400').setAttribute('y2', y(400)); q('#cl-400t').setAttribute('y', y(400) - 5);
        q('#cl-cloud').setAttribute('transform', `translate(0 ${y(b) - 14})`);
        q('#cl-gap').setAttribute('y1', y(b)); q('#cl-gap').setAttribute('y2', y(b - 500)); q('#cl-gapt').setAttribute('y', y(b - 250) + 4);
        const ok = q('.cl-ok'); ok.setAttribute('y', y(Math.max(0, top))); ok.setAttribute('height', G - y(Math.max(0, top)));
        q('#cl-max').setAttribute('y', top >= 200 ? y(top) + 15 : y(Math.max(0, top)) - 5); q('#cl-max').textContent = top > 0 && top < 400 ? 'highest: ' + fmtFt(top) : '';
        if (v < 3) { out.className = 'tool-out bad'; out.innerHTML = `✗ <b>Don't fly.</b> Visibility from the control station must be at least 3 statute miles.`; return; }
        if (top <= 0) { out.className = 'tool-out bad'; out.innerHTML = `✗ <b>Don't fly.</b> With clouds at ${fmtFt(b)}, staying 500 ft below them leaves no room to fly.`; return; }
        out.className = 'tool-out good';
        out.innerHTML = top === 400 ? `✓ <b>Up to 400 ft AGL.</b> The clouds are high enough that the 400 ft limit is the lower one.`
          : `✓ <b>Up to ${fmtFt(top)} AGL.</b> You must stay 500 ft below the ${fmtFt(b)} cloud base, so the clouds set the limit, not the 400 ft rule.`;
      };
      el.querySelectorAll('input, select').forEach(c => c.oninput = c.onchange = draw); draw();
    },
  },
  // Tap-to-decode METARs. The first is the study guide's example; the others are practice reports written for this course.
  metar: {
    html: () => `<h4>Decode the METAR</h4><p class="muted tool-lead">Pick a report, tap each group to decode it, then decide whether you can fly.</p>
      <div class="mt-pick" role="tablist">${METARS.map((m, i) => `<button type="button" class="chipbtn${i ? '' : ' on'}" data-m="${i}">${m.label}</button>`).join('')}</div>
      <div class="mt-groups" id="mt-g"></div><p class="mt-say" id="mt-say" aria-live="polite"></p>
      <p class="mt-ask"><b>Can you fly here under Part 107?</b></p>
      <div class="mt-yn"><button type="button" class="gm-bin" data-yn="1">Yes</button><button type="button" class="gm-bin" data-yn="0">No</button></div>
      <p class="tool-out" id="mt-out" aria-live="polite" hidden></p>`,
    bind(el) {
      const q = s => el.querySelector(s);
      const pick = i => {
        const m = METARS[i];
        el.querySelectorAll('[data-m]').forEach(b => b.classList.toggle('on', +b.dataset.m === i));
        q('#mt-g').innerHTML = m.g.map(([c], k) => `<button type="button" class="mt-tok" data-k="${k}">${esc(c)}</button>`).join('');
        q('#mt-say').innerHTML = '<span class="muted">Tap a group above.</span>'; q('#mt-out').hidden = true;
        q('#mt-g').querySelectorAll('.mt-tok').forEach(b => b.onclick = () => {
          q('#mt-g').querySelectorAll('.mt-tok').forEach(z => z.classList.toggle('on', z === b)); b.classList.add('seen');
          const [c, d] = m.g[+b.dataset.k]; q('#mt-say').innerHTML = `<code>${esc(c)}</code> ${esc(d)}`;
        });
        const top = m.cloud == null ? 400 : Math.min(400, m.cloud - 500), can = m.vis >= 3 && top > 0;
        el.querySelectorAll('[data-yn]').forEach(b => { b.disabled = false; b.classList.remove('right', 'wrong'); b.onclick = () => {
          const ok = (b.dataset.yn === '1') === can, out = q('#mt-out');
          el.querySelectorAll('[data-yn]').forEach(z => { z.disabled = true; if ((z.dataset.yn === '1') === can) z.classList.add('right'); });
          if (!ok) b.classList.add('wrong');
          out.hidden = false; out.className = 'tool-out ' + (ok ? 'good' : 'bad');
          out.innerHTML = `<b>${ok ? 'Right' : 'Not quite'}: ${can ? 'yes' : 'no'}.</b> ` + (m.vis < 3 ? `Visibility is ${m.visTxt}; Part 107 needs at least 3 SM.`
            : top <= 0 ? 'The clouds are too low to stay 500 ft below them.'
            : `Visibility ${m.visTxt} meets 3 SM${m.cloud == null ? '' : `, and the lowest cloud at ${fmtFt(m.cloud)} leaves room to stay 500 ft below it`}, so you can fly up to ${fmtFt(top)} AGL${top === 400 ? ' (the 400 ft limit is the lower one)' : ''}.`)
            + (m.note ? ' ' + m.note : '') + ' <button type="button" class="linkbtn" data-yn-again>Try again</button>';
          out.querySelector('[data-yn-again]').onclick = () => pick(i);
        }; });
      };
      el.querySelectorAll('[data-m]').forEach(b => b.onclick = () => pick(+b.dataset.m)); pick(0);
    },
  },
  // Density altitude estimate: pressure altitude = elevation + (29.92 - altimeter) x 1,000; standard temperature
  // = 15 °C - 2 °C per 1,000 ft; density altitude ≈ pressure altitude + 120 ft per °C above standard (rule of thumb).
  density: {
    html: () => `<h4>Hot, high, and thin</h4><p class="muted tool-lead">Change the elevation, altimeter setting, and temperature, and watch the density altitude.</p>
      <div class="tool-ctrls"><label>Field elevation <b id="da-ev"></b><input type="range" id="da-e" min="0" max="8000" step="100" value="1000"></label>
        <label>Altimeter setting <b id="da-av"></b><input type="range" id="da-a" min="29.00" max="30.80" step="0.01" value="29.92"></label>
        <label>Temperature <b id="da-tv"></b><input type="range" id="da-t" min="-20" max="45" step="1" value="15"></label></div>
      <div class="da-rows" id="da-rows"></div>
      <p class="tool-out" id="da-out" aria-live="polite"></p>
      <p class="muted" style="font-size:13px;margin:6px 0 0">An estimate using a common rule of thumb (about 120 ft per °C above standard). On the test, read the chart in Figure 8. Humidity raises density altitude a little more.</p>`,
    bind(el) {
      const q = s => el.querySelector(s), r100 = n => Math.round(n / 100) * 100;
      const draw = () => {
        const e = +q('#da-e').value, a = +q('#da-a').value, t = +q('#da-t').value;
        const pa = e + (29.92 - a) * 1000, isa = 15 - 2 * pa / 1000, da = pa + 120 * (t - isa), diff = da - e;
        q('#da-ev').textContent = fmtFt(e) + ' MSL'; q('#da-av').textContent = a.toFixed(2) + ' inHg'; q('#da-tv').textContent = `${t} °C (${Math.round(t * 9 / 5 + 32)} °F)`;
        q('#da-rows').innerHTML = `<div><span>Pressure altitude</span><b>${fmtFt(r100(pa))}</b></div><div><span>Standard temperature there</span><b>${isa.toFixed(0)} °C</b></div><div class="da-main"><span>Density altitude</span><b>${fmtFt(r100(da))}</b></div>`;
        const out = q('#da-out');
        out.className = 'tool-out ' + (diff > 1500 ? 'bad' : diff > 300 ? 'warn' : 'good');
        out.innerHTML = diff > 300 ? `<b>The air acts like it is ${fmtFt(r100(diff))} higher than the field.</b> Thinner air: the props make less thrust, so expect slower climbs, less lifting capacity, and shorter battery life.`
          : diff < -300 ? `<b>The air is denser than standard.</b> Better performance: more thrust, better climbs.`
          : '<b>Close to standard.</b> Performance about as published.';
      };
      el.querySelectorAll('input').forEach(c => c.oninput = c.onchange = draw); draw();
    },
  },
  // Load factor in a level, coordinated turn = 1 / cos(bank); stall speed rises with the square root of the load factor.
  loadfactor: {
    html: () => `<h4>Bank it and see the load</h4><p class="muted tool-lead">Steepen the turn. Watch the load factor, the weight the structure must carry, and the stall speed.</p>
      <svg class="tool-svg" viewBox="0 0 360 210" role="img" aria-label="Load factor rising with bank angle"><path class="lf-curve" id="lf-c"/><line class="dg-ground" x1="40" y1="170" x2="340" y2="170"/><line class="dg-ground" x1="40" y1="170" x2="40" y2="14"/>
        <text class="dg-s" x="190" y="204" text-anchor="middle">Bank angle</text><text class="dg-s" x="36" y="20" text-anchor="end">6 G</text><text class="dg-s" x="36" y="174" text-anchor="end">0</text>
        <text class="dg-s" x="40" y="184" text-anchor="middle">0°</text><text class="dg-s" x="190" y="184" text-anchor="middle">45°</text><text class="dg-s" x="340" y="184" text-anchor="middle">90°</text>
        <line class="dg-limit2" id="lf-v" x1="0" y1="170" x2="0" y2="0"/><circle class="lf-dot" id="lf-d" r="6"/></svg>
      <div class="tool-ctrls"><label class="wide">Bank angle <b id="lf-bv"></b><input type="range" id="lf-b" min="0" max="80" step="5" value="30"></label>
        <label>Aircraft weight (lb) <input type="number" id="lf-w" min="1" max="54" value="33" inputmode="decimal"></label>
        <label>Stall speed, wings level (kt) <input type="number" id="lf-s" min="10" max="150" value="50" inputmode="decimal"></label></div>
      <p class="tool-out" id="lf-out" aria-live="polite"></p>`,
    bind(el) {
      const q = s => el.querySelector(s), X = b => 40 + b / 90 * 300, Y = g => 170 - g / 6 * 156;
      const pts = []; for (let b = 0; b <= 80.5; b += 1) pts.push(`${X(b).toFixed(1)} ${Y(Math.min(6, 1 / Math.cos(b * Math.PI / 180))).toFixed(1)}`);
      q('#lf-c').setAttribute('d', 'M' + pts.join(' L'));
      const draw = () => {
        const b = +q('#lf-b').value, w = Math.max(0, +q('#lf-w').value || 0), s = Math.max(0, +q('#lf-s').value || 0);
        const lf = 1 / Math.cos(b * Math.PI / 180), vs = s * Math.sqrt(lf);
        q('#lf-bv').textContent = b + '°';
        q('#lf-d').setAttribute('cx', X(b)); q('#lf-d').setAttribute('cy', Y(lf)); q('#lf-v').setAttribute('x1', X(b)); q('#lf-v').setAttribute('x2', X(b)); q('#lf-v').setAttribute('y2', Y(lf));
        const out = q('#lf-out'); out.className = 'tool-out ' + (lf >= 2 ? 'bad' : lf > 1.42 ? 'warn' : 'good');
        out.innerHTML = `<b>Load factor ${lf.toFixed(2)} G.</b> A ${w} lb aircraft must be supported by ${(w * lf).toFixed(1)} lb of lift. Stall speed rises from ${s} to ${vs.toFixed(0)} kt (+${((Math.sqrt(lf) - 1) * 100).toFixed(0)}%).`
          + (b > 45 ? ' Past about 45°, load factor climbs steeply.' : '');
      };
      el.querySelectorAll('input').forEach(c => c.oninput = c.onchange = draw); draw();
    },
  },
  // Traffic pattern drill: where is an aircraft from its radio call? Standard patterns are left-hand unless charted otherwise.
  pattern: {
    html: () => `<h4>Where is that airplane?</h4><p class="muted tool-lead">You hear a call on the CTAF. Pick where the aircraft is and which way it is flying.</p>
      <p class="pt-call" id="pt-call"></p><div class="pt-opts" id="pt-opts"></div>
      <svg class="tool-svg pt-svg" id="pt-svg" viewBox="0 0 240 240" role="img" aria-label="Airport diagram with the aircraft's position" hidden></svg>
      <p class="tool-out" id="pt-out" aria-live="polite" hidden></p>
      <div class="row" style="gap:8px;justify-content:space-between;align-items:center"><span class="muted" id="pt-score"></span><button type="button" class="btn" id="pt-next" hidden>Next call →</button></div>`,
    bind(el) {
      const q = s => el.querySelector(s), D = ['north', 'east', 'south', 'west'], V = { north: [0, -1], east: [1, 0], south: [0, 1], west: [-1, 0] };
      const towns = ['Town and Country', 'Cedar Valley', 'Mill Creek', 'Pine Ridge'];
      let right = 0, total = 0, last = '';
      const make = () => {
        let c; do {
          const rw = [36, 18, 9, 27][Math.floor(Math.random() * 4)], side = Math.random() < .8 ? 'left' : 'right', leg = ['downwind', 'downwind', 'final', 'departing'][Math.floor(Math.random() * 4)];
          const land = D[{ 36: 0, 9: 1, 18: 2, 27: 3 }[rw]], rev = D[(D.indexOf(land) + 2) % 4];
          const pside = D[(D.indexOf(land) + (side === 'left' ? 3 : 1)) % 4];
          const where = leg === 'downwind' ? pside : leg === 'final' ? rev : land, fly = leg === 'downwind' ? rev : land;
          const town = towns[Math.floor(Math.random() * towns.length)];
          const say = leg === 'downwind' ? `${side} downwind runway ${rw}` : leg === 'final' ? `final runway ${rw}` : `departing runway ${rw}`;
          c = { rw, side, leg, land, where, fly, call: `"${town} traffic, Cessna 4 2 Tango, ${say}, ${town}."` };
        } while (c.call === last);
        last = c.call; return c;
      };
      const label = (w, f) => `${w[0].toUpperCase() + w.slice(1)} of the runway, flying ${f}`;
      const svg = c => {
        const ns = c.rw === 36 || c.rw === 18, C = 120, [wx, wy] = V[c.where], [fx, fy] = V[c.fly], px = C + wx * 78, py = C + wy * 78;
        const lo = ns ? 36 : 9, hi = ns ? 18 : 27;  // number painted at the south (or west) end, and at the north (or east) end
        return `<rect class="dg-rwy" x="${ns ? C - 7 : C - 60}" y="${ns ? C - 60 : C - 7}" width="${ns ? 14 : 120}" height="${ns ? 120 : 14}"/>
          <text class="dg-rn" x="${ns ? C : C - 74}" y="${ns ? C + 76 : C + 5}" text-anchor="middle">${lo}</text><text class="dg-rn" x="${ns ? C : C + 74}" y="${ns ? C - 66 : C + 5}" text-anchor="middle">${hi}</text>
          <line class="pt-arrow" x1="${px - fx * 18}" y1="${py - fy * 18}" x2="${px + fx * 18}" y2="${py + fy * 18}" marker-end="url(#ptah)"/>
          <g transform="translate(222 24)"><line class="dg-arrow" x1="0" y1="10" x2="0" y2="-8" marker-end="url(#ptah2)"/><text x="0" y="22" class="dg-s" text-anchor="middle">N</text></g>
          <defs><marker id="ptah" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L10 5L0 10z" class="pt-head"/></marker>
          <marker id="ptah2" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10z" class="dg-head"/></marker></defs>`;
      };
      const ask = () => {
        const c = make(), good = label(c.where, c.fly), opts = new Set([good]);
        const alt = [label(D[(D.indexOf(c.where) + 2) % 4], c.fly), label(c.where, D[(D.indexOf(c.fly) + 2) % 4]), label(D[(D.indexOf(c.where) + 2) % 4], D[(D.indexOf(c.fly) + 2) % 4])];
        alt.forEach(a => opts.add(a)); while (opts.size < 4) opts.add(label(D[Math.floor(Math.random() * 4)], D[Math.floor(Math.random() * 4)]));
        const list = [...opts].sort(() => Math.random() - .5);
        q('#pt-call').textContent = c.call; q('#pt-svg').hidden = true; q('#pt-out').hidden = true; q('#pt-next').hidden = true;
        q('#pt-opts').innerHTML = list.map(o => `<button type="button" class="gm-bin">${o}</button>`).join('');
        q('#pt-opts').querySelectorAll('button').forEach(b => b.onclick = () => {
          const ok = b.textContent === good; total++; if (ok) right++;
          q('#pt-opts').querySelectorAll('button').forEach(z => { z.disabled = true; if (z.textContent === good) z.classList.add('right'); });
          if (!ok) b.classList.add('wrong');
          const why = c.leg === 'downwind' ? `Runway ${c.rw} lands ${c.land}. A ${c.side} pattern is flown on the ${c.side} side of the landing direction, which is the ${c.where} side, and the downwind leg runs opposite the landing direction, so it is flying ${c.fly}.`
            : c.leg === 'final' ? `Runway ${c.rw} lands ${c.land}, so an aircraft on final is ${c.where} of the runway, lined up and flying ${c.fly}.`
            : `Runway ${c.rw} takes off toward the ${c.land}, so a departing aircraft is ${c.where} of the runway, climbing out ${c.fly}.`;
          const out = q('#pt-out'); out.hidden = false; out.className = 'tool-out ' + (ok ? 'good' : 'bad'); out.innerHTML = `<b>${ok ? 'Right.' : 'Not quite.'}</b> ${why}`;
          q('#pt-svg').innerHTML = svg(c); q('#pt-svg').hidden = false; q('#pt-next').hidden = false; q('#pt-score').textContent = `${right} of ${total} right`;
        });
      };
      q('#pt-next').onclick = ask; ask();
    },
  },
  // Runway numbers: magnetic heading divided by 10 and rounded; the opposite end differs by 18.
  runway: {
    html: () => `<h4>Name that runway</h4><p class="muted tool-lead">A runway points the magnetic heading shown. Pick the number painted on this end and the number at the other end.</p>
      <p class="pt-call" id="rw-q"></p><div class="pt-opts" id="rw-opts"></div><p class="tool-out" id="rw-out" aria-live="polite" hidden></p>
      <div class="row" style="gap:8px;justify-content:space-between;align-items:center"><span class="muted" id="rw-score"></span><button type="button" class="btn" id="rw-next" hidden>Next runway →</button></div>`,
    bind(el) {
      const q = s => el.querySelector(s), num = h => { const n = Math.round(h / 10) % 36; return n === 0 ? 36 : n; }, opp = n => ((n + 17) % 36) + 1;
      const pair = (a, b) => `Runway ${a}, other end ${b}`;
      let right = 0, total = 0;
      const ask = () => {
        let h; do { h = 1 + Math.floor(Math.random() * 360); } while (h % 10 === 5);
        const n = num(h), good = pair(n, opp(n)), opts = new Set([good]);
        const up = n === 36 ? 1 : n + 1, dn = n === 1 ? 36 : n - 1;
        const wrong = [pair(opp(n), n), pair(Math.random() < .5 ? up : dn, opp(Math.random() < .5 ? up : dn)), pair(n, n > 18 ? n - 10 : n + 10), pair(up, opp(up))];
        wrong.forEach(w => opts.size < 4 && opts.add(w));
        while (opts.size < 4) { const k = 1 + Math.floor(Math.random() * 36); opts.add(pair(k, opp(k))); }
        const list = [...opts].sort(() => Math.random() - .5);
        q('#rw-q').textContent = `Magnetic heading ${String(h).padStart(3, '0')}°`; q('#rw-out').hidden = true; q('#rw-next').hidden = true;
        q('#rw-opts').innerHTML = list.map(o => `<button type="button" class="gm-bin">${o}</button>`).join('');
        q('#rw-opts').querySelectorAll('button').forEach(b => b.onclick = () => {
          const ok = b.textContent === good; total++; if (ok) right++;
          q('#rw-opts').querySelectorAll('button').forEach(z => { z.disabled = true; if (z.textContent === good) z.classList.add('right'); });
          if (!ok) b.classList.add('wrong');
          const out = q('#rw-out'); out.hidden = false; out.className = 'tool-out ' + (ok ? 'good' : 'bad');
          out.innerHTML = `<b>${ok ? 'Right.' : 'Not quite.'}</b> ${String(h).padStart(3, '0')}° divided by 10 and rounded is ${n}. The other end points the opposite way (${(n * 10 + 180 - 1) % 360 + 1}°), so add or subtract 18: Runway ${opp(n)}.`;
          q('#rw-next').hidden = false; q('#rw-score').textContent = `${right} of ${total} right`;
        });
      };
      q('#rw-next').onclick = ask; ask();
    },
  },
};

/* Diagrams drawn in the app (theme colors come from CSS variables). Names are used in src/content/extras.js. */
const DIAGRAMS = {
  limits: () => `<svg viewBox="0 0 360 240" role="img" aria-label="Altitude limits: 400 feet above ground level, or up to 400 feet above a structure when within 400 feet of it">
    <rect class="dg-zone" x="196" y="38" width="128" height="167"/>
    <line class="dg-ground" x1="10" y1="205" x2="350" y2="205"/>
    <line class="dg-limit" x1="10" y1="150" x2="350" y2="150"/>
    <text x="14" y="143" class="dg-b">400 ft AGL limit</text>
    <g class="dg-drone" transform="translate(70 150)"><circle r="5"/><line x1="-11" y1="-6" x2="11" y2="6"/><line x1="-11" y1="6" x2="11" y2="-6"/></g>
    <line class="dg-tower" x1="260" y1="205" x2="260" y2="95"/><line class="dg-tower" x1="248" y1="205" x2="260" y2="95"/><line class="dg-tower" x1="272" y1="205" x2="260" y2="95"/>
    <text x="268" y="118" class="dg-s">tower top</text>
    <line class="dg-limit2" x1="196" y1="38" x2="324" y2="38"/>
    <line class="dg-arrow" x1="232" y1="92" x2="232" y2="42" marker-end="url(#ah)" marker-start="url(#ah)"/>
    <text x="146" y="30" class="dg-b">Up to 400 ft above the top</text>
    <line class="dg-arrow" x1="262" y1="216" x2="322" y2="216" marker-end="url(#ah)" marker-start="url(#ah)"/>
    <text x="292" y="234" class="dg-s" text-anchor="middle">400 ft from it</text>
    <defs><marker id="ah" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" class="dg-head"/></marker></defs></svg>
    <figcaption>Fly no higher than 400 ft AGL. Within 400 ft of a structure you may fly up to 400 ft above its top.</figcaption>`,
  clouds: () => `<svg viewBox="0 0 360 200" role="img" aria-label="Cloud clearance: 500 feet below and 2,000 feet horizontally; 3 statute miles visibility">
    <g class="dg-cloud"><ellipse cx="150" cy="44" rx="58" ry="22"/><ellipse cx="118" cy="36" rx="30" ry="20"/><ellipse cx="186" cy="34" rx="32" ry="22"/></g>
    <g class="dg-drone" transform="translate(150 132)"><circle r="5"/><line x1="-11" y1="-6" x2="11" y2="6"/><line x1="-11" y1="6" x2="11" y2="-6"/></g>
    <line class="dg-arrow" x1="150" y1="70" x2="150" y2="122" marker-end="url(#ah2)" marker-start="url(#ah2)"/><text x="158" y="100" class="dg-b">500 ft below</text>
    <line class="dg-arrow" x1="212" y1="44" x2="326" y2="44" marker-end="url(#ah2)" marker-start="url(#ah2)"/><text x="222" y="34" class="dg-b">2,000 ft horizontal</text>
    <line class="dg-ground" x1="10" y1="186" x2="350" y2="186"/>
    <circle class="dg-pilot" cx="30" cy="172" r="6"/><line class="dg-arrow" x1="42" y1="172" x2="340" y2="172" marker-end="url(#ah2)"/><text x="200" y="166" class="dg-b">3 SM visibility</text>
    <defs><marker id="ah2" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" class="dg-head"/></marker></defs></svg>
    <figcaption>The same in every class of airspace: 3 statute miles of visibility from the control station, 500 ft below clouds, and 2,000 ft horizontally from them.</figcaption>`,
  twilight: () => `<div class="dg-tl" role="img" aria-label="Civil twilight is 30 minutes before sunrise and 30 minutes after sunset; anti-collision lights are needed in twilight and at night">
    <div class="tl-row"><span class="n">Night</span><span class="tw">Civil twilight<br><b>30 min</b></span><span class="d">Day</span><span class="tw">Civil twilight<br><b>30 min</b></span><span class="n">Night</span></div>
    <div class="tl-marks"><span></span><span>Sunrise ↑</span><span></span><span>↑ Sunset</span><span></span></div>
    <div class="tl-row tl-req"><span class="y">Lights</span><span class="y">Lights</span><span class="no">No lights required</span><span class="y">Lights</span><span class="y">Lights</span></div></div>
    <figcaption>Twilight and night both require anti-collision lights visible for 3 SM. Night also requires the current knowledge test or recurrent training.</figcaption>`,
  auth: () => `<div class="dg-flow" role="img" aria-label="Authorization decision: Class B, C, D, or surface Class E needs ATC authorization; Class G or Class E above the surface does not">
    <div class="fl-q">Where will you fly?</div>
    <div class="fl-cols"><div class="fl-col"><div class="fl-in">Class B, C, D, or Class E to the surface (dashed magenta)</div><div class="fl-ar">↓</div><div class="fl-yes">ATC authorization required</div><div class="fl-ar">↓</div><div class="fl-in">LAANC: near-real-time, up to the facility map altitude.<br>Higher, or no LAANC: FAADroneZone.</div></div>
    <div class="fl-col"><div class="fl-in">Class G, or Class E that starts above the ground</div><div class="fl-ar">↓</div><div class="fl-no">No authorization needed</div><div class="fl-ar">↓</div><div class="fl-in">Still check NOTAMs and TFRs, and stay out of traffic patterns.</div></div></div></div>
    <figcaption>Every flight also has to meet the weather minimums and the 400 ft limit.</figcaption>`,
  symbols: () => {
    const row = (svg, cls, what, need) => `<tr><td><svg viewBox="0 0 70 16" width="70" height="16" aria-hidden="true">${svg}</svg></td><td><b>${cls}</b><br><span class="muted">${what}</span></td><td>${need ? '<span class="chip bad">Authorization</span>' : '<span class="chip good">None needed</span>'}</td></tr>`;
    return `<table class="dg-sym"><thead><tr><th>On the chart</th><th>Airspace</th><th>Part 107</th></tr></thead><tbody>
      ${row('<line x1="2" y1="8" x2="68" y2="8" stroke="var(--blue)" stroke-width="3.5"/>', 'Class B', 'Solid blue', true)}
      ${row('<line x1="2" y1="8" x2="68" y2="8" stroke="var(--magenta)" stroke-width="3.5"/>', 'Class C', 'Solid magenta', true)}
      ${row('<line x1="2" y1="8" x2="68" y2="8" stroke="var(--blue)" stroke-width="2.5" stroke-dasharray="7 4"/>', 'Class D', 'Dashed blue, ceiling in a box', true)}
      ${row('<line x1="2" y1="8" x2="68" y2="8" stroke="var(--magenta)" stroke-width="2.5" stroke-dasharray="7 4"/>', 'Class E to the surface', 'Dashed magenta', true)}
      ${row('<rect x="2" y="2" width="66" height="12" fill="var(--magenta)" opacity=".28"/><line x1="2" y1="2" x2="68" y2="2" stroke="var(--magenta)" stroke-width="1.5"/>', 'Class E at 700 ft AGL', 'Faded magenta band', false)}
      ${row('<rect x="2" y="2" width="66" height="12" fill="var(--blue)" opacity=".25"/><line x1="2" y1="2" x2="68" y2="2" stroke="var(--blue)" stroke-width="1.5"/>', 'Class E at 1,200 ft AGL', 'Faded blue band', false)}
      </tbody></table><figcaption>Solid lines mean the busiest airports; dashed lines mean smaller ones. Below a Class E floor of 700 or 1,200 ft AGL the airspace is Class G.</figcaption>`;
  },
  metar: () => {
    const parts = [['METAR', 'Report type'], ['KGGG', 'Station'], ['161753Z', 'Day 16, 1753 UTC'], ['AUTO', 'Automated'], ['14021G26KT', 'Wind 140° true, 21 kt, gusts 26'], ['3/4SM', 'Visibility ¾ SM'], ['+TSRA BR', 'Heavy thunderstorm rain, mist'], ['BKN008 OVC012CB', 'Ceiling 800 ft AGL'], ['18/17', 'Temp / dewpoint °C'], ['A2970', 'Altimeter 29.70'], ['RMK PRESFR', 'Pressure falling rapidly']];
    return `<div class="dg-metar">${parts.map(([c, l], i) => `<span class="mt mt${i % 4}"><code>${c}</code><small>${l}</small></span>`).join('')}</div><figcaption>The study guide's example METAR, piece by piece. Every METAR uses this order.</figcaption>`;
  },
  pattern: () => DIAGRAMS.pattern36(),
  pattern36: () => patternSvg(false),
  pattern18: () => patternSvg(true),
};
// Left traffic pattern. Runway 36 lands north with the pattern on the west side; runway 18 is the mirror image.
function patternSvg(r18) {
  const F = (x, y) => r18 ? [400 - x, 250 - y] : [x, y];
  const P = (x, y) => F(x, y).join(' ');
  const T = (x, y, txt, cls = 'dg-b', anchor = 'middle') => { const [a, b] = F(x, y); return `<text x="${a}" y="${b}" class="${cls}" text-anchor="${anchor}">${txt}</text>`; };
  const rwyTop = F(200, 70), rwyBot = F(200, 180), rx = Math.min(rwyTop[0], rwyBot[0]) - 8, ry = Math.min(rwyTop[1], rwyBot[1]);
  return `<svg viewBox="0 0 400 250" role="img" aria-label="Left traffic pattern for runway ${r18 ? 18 : 36}: the downwind leg is on the ${r18 ? 'east' : 'west'} side, flown ${r18 ? 'north' : 'south'}">
    <rect class="dg-rwy" x="${rx}" y="${ry}" width="16" height="110"/>
    <text x="200" y="${r18 ? 64 : 190}" class="dg-rn" text-anchor="middle">${r18 ? '18' : '36'}</text><text x="200" y="${r18 ? 192 : 64}" class="dg-rn" text-anchor="middle">${r18 ? '36' : '18'}</text>
    <path class="dg-path" d="M${P(200, 180)} L${P(200, 34)} L${P(80, 34)} L${P(80, 216)} L${P(200, 216)} L${P(200, 190)}" marker-mid="url(#ah3)"/>
    <line class="dg-entry" x1="${F(24, 70)[0]}" y1="${F(24, 70)[1]}" x2="${F(80, 125)[0]}" y2="${F(80, 125)[1]}" marker-end="url(#ah3)"/>
    ${T(214, 112, 'Upwind', 'dg-s', r18 ? 'end' : 'start')}${T(140, 26, 'Crosswind', 'dg-s')}${T(70, 125, 'Downwind', 'dg-b', r18 ? 'start' : 'end')}${T(140, 234, 'Base', 'dg-s')}${T(212, 206, 'Final', 'dg-s', r18 ? 'end' : 'start')}
    ${T(28, 60, '45° entry', 'dg-s', r18 ? 'end' : 'start')}
    <g transform="translate(372 30)"><line class="dg-arrow" x1="0" y1="16" x2="0" y2="-8" marker-end="url(#ah3)"/><text x="0" y="30" class="dg-s" text-anchor="middle">N</text></g>
    <defs><marker id="ah3" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10z" class="dg-head"/></marker></defs></svg>
    <figcaption>Left traffic for runway ${r18 ? '18 (landing south): the downwind leg is flown north, on the east side' : '36 (landing north): the downwind leg is flown south, on the west side'}. Pattern altitude is usually about 1,000 ft AGL.</figcaption>`;
}
function threadHtml(q, staff) {
  return `<div class="thread"><div class="row" style="justify-content:space-between;gap:8px"><span>${staff ? `<b>${esc(q.student_name)}</b> · ` : ''}<button type="button" class="linkbtn" data-t="${q.task_id}">${esc(q.task_id)} ${esc(q.taskTitle)}</button>${staff && q.instructor_name ? ` <span class="muted" style="font-size:13px">· instructor ${esc(q.instructor_name)}</span>` : ''}${q.student_practice ? ' <span class="chip warn">Practice</span>' : ''}</span>
    <span class="chip ${q.status === 'open' ? 'warn' : q.status === 'answered' ? 'good' : ''}">${q.status === 'open' ? (staff ? 'Needs an answer' : 'Waiting for your instructor') : q.status === 'answered' ? 'Answered' : 'Closed'}</span></div>
    ${q.messages.map(m => `<div class="bubble ${m.fromStudent ? 'from-student' : 'from-staff'}"><div class="who">${esc(m.author)}${m.fromStudent ? '' : ' (instructor)'} · ${new Date(m.at).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</div><div class="body">${esc(m.body)}</div></div>`).join('')}
    ${q.status === 'closed' && !staff ? '' : `<form class="reply" data-q="${q.id}" novalidate><textarea rows="2" maxlength="4000" aria-label="Reply" placeholder="${staff ? 'Write your answer' : 'Add a follow-up'}"></textarea><div class="row" style="gap:8px;margin-top:6px"><button class="btn smallbtn primary" type="submit">${staff ? 'Send answer' : 'Send follow-up'}</button>${staff ? (q.status === 'closed' ? `<button class="btn smallbtn" type="button" data-qa="reopen" data-q="${q.id}">Reopen</button>` : `<button class="btn smallbtn" type="button" data-qa="close" data-q="${q.id}">Close without answering</button>`) : ''}</div><div class="rmsg"></div></form>`}</div>`;
}
async function loadAsk(t) {
  const d = await api('/my-questions?task=' + encodeURIComponent(t.id));
  const list = $('ask-list'); if (!list) return;
  list.innerHTML = d.questions.length ? d.questions.map(q => threadHtml(q, false)).join('') : '<p class="muted">You have not asked anything about this section yet.</p>';
  list.querySelectorAll('[data-t]').forEach(b => b.onclick = () => go('lesson', { task: b.dataset.t }));
  list.querySelectorAll('form.reply').forEach(f => f.onsubmit = async e => { e.preventDefault();
    try { await api(`/my-questions/${f.dataset.q}/reply`, { body: { message: f.querySelector('textarea').value } }); loadAsk(t); } catch (err) { errorBox(f.querySelector('.rmsg'), err.message); } });
  d.questions.filter(q => q.unread).forEach(q => api(`/my-questions/${q.id}/seen`, { body: {} }).then(() => { if (ME.questions) ME.questions.newAnswers = Math.max(0, (ME.questions.newAnswers || 0) - 1); }).catch(() => {}));
  $('ask-form').onsubmit = async e => { e.preventDefault();
    try { await api('/my-questions', { body: { task: t.id, message: $('ask-msg').value } }); $('ask-msg').value = ''; await loadAsk(t);
      $('ask-out').innerHTML = '<div class="msg ok">Sent. Your instructor will answer here.</div>'; } catch (err) { errorBox($('ask-out'), err.message); } };
}

/* ---------------- STAFF: STUDENT QUESTIONS ---------------- */
// Questions from visitors who have not bought yet (start page "Ask a question"). Every instructor sees and can answer them.
async function visitorPanel() {
  if (inTestMode() || ME.user.practice) return;
  const host = app.querySelector('h1'); if (!host) return;
  host.insertAdjacentHTML('afterend', '<section class="vq" id="vq"><p class="loading">Loading visitor questions…</p></section>');
  const st = S.vqstatus || 'open';
  let d; try { d = await api('/visitor-questions?status=' + st); } catch { $('vq').remove(); return; }
  const box = $('vq'); if (!box) return;
  box.innerHTML = `<h2 class="ref-h" style="margin-top:6px">Visitor questions <span class="muted" style="font-size:15px;font-weight:500">· before buying</span></h2>
    <p class="muted" style="max-width:68ch;margin-top:0">Questions from people who have not bought the course yet, sent from <b>Ask a question</b> on the start page. Your answer appears on the visitor's private answer page. If they gave an email, you can also reply by email.</p>
    <div class="row" style="gap:6px;margin:8px 0"><button class="btn smallbtn ${st === 'open' ? 'primary' : ''}" type="button" data-vqs="open">Needs an answer (${d.counts.open || 0})</button><button class="btn smallbtn ${st === 'answered' ? 'primary' : ''}" type="button" data-vqs="answered">Answered (${d.counts.answered || 0})</button><button class="btn smallbtn ${st === 'all' ? 'primary' : ''}" type="button" data-vqs="all">All</button></div>
    ${d.questions.length ? d.questions.map(q => `<div class="fbitem vq-item"><div class="row" style="justify-content:space-between;gap:8px"><span><b>${esc(q.name)}</b>${q.email ? ` · <a href="mailto:${esc(q.email)}?subject=${encodeURIComponent('Your question about ' + CONFIG.schoolName)}">${esc(q.email)}</a>` : ' <span class="muted">· no email</span>'}</span><span class="muted" style="font-size:13px">${fmtDate(q.created_at)}${q.status === 'answered' ? ' · <span class="chip good">Answered</span>' : q.status === 'closed' ? ' · <span class="chip">Closed</span>' : ''}</span></div>
      <p style="white-space:pre-wrap;margin:8px 0">${esc(q.question)}</p>
      ${q.answer ? `<div class="va-a" style="margin:6px 0"><b>${esc(q.answered_by_name || '')}</b> <span class="muted">· ${fmtDate(q.answered_at)}</span><p style="white-space:pre-wrap;margin:4px 0 0">${esc(q.answer)}</p></div>` : ''}
      <div class="vq-reply" data-vq="${q.id}"><textarea rows="3" maxlength="4000" placeholder="${q.answer ? 'Change the answer' : 'Write your answer'}" style="font:inherit;width:100%;padding:8px 10px;border:1px solid var(--line);border-radius:8px;background:var(--paper);color:var(--ink)">${q.answer ? esc(q.answer) : ''}</textarea>
        <div class="row" style="gap:6px;margin-top:6px"><button class="btn smallbtn primary" type="button" data-vqa="${q.id}">${q.answer ? 'Update answer' : 'Send answer'}</button>${q.status === 'closed' ? `<button class="btn smallbtn" type="button" data-vqr="${q.id}">Reopen</button>` : `<button class="btn smallbtn" type="button" data-vqc="${q.id}">Close without answering</button>`}</div><div class="vq-out"></div></div></div>`).join('') : '<div class="empty">No visitor questions here.</div>'}`;
  box.querySelectorAll('[data-vqs]').forEach(b => b.onclick = () => { S.vqstatus = b.dataset.vqs; $('vq').remove(); visitorPanel(); });
  const again = async () => { await refreshMe(); buildChrome(); $('vq').remove(); visitorPanel(); };
  box.querySelectorAll('[data-vqa]').forEach(b => b.onclick = async () => { const w = b.closest('.vq-reply');
    try { await api(`/visitor-questions/${b.dataset.vqa}/answer`, { body: { answer: w.querySelector('textarea').value } }); again(); } catch (e) { errorBox(w.querySelector('.vq-out'), e.message); } });
  box.querySelectorAll('[data-vqc]').forEach(b => b.onclick = async () => { await api(`/visitor-questions/${b.dataset.vqc}/close`, { body: {} }); again(); });
  box.querySelectorAll('[data-vqr]').forEach(b => b.onclick = async () => { await api(`/visitor-questions/${b.dataset.vqr}/reopen`, { body: {} }); again(); });
}
async function vQuestions() {
  const status = S.qstatus || 'open';
  app.innerHTML = '<p class="loading">Loading questions…</p>';
  const d = await api('/questions?status=' + status);
  const sup = staffRole() === 'super';
  app.innerHTML = `<div class="eyebrow">All students</div><h1>Student questions</h1>
  <p class="muted" style="max-width:66ch">Questions students send from the "Questions for your instructor" box at the end of each lesson. Every instructor sees every student's questions, and any instructor can answer. Each thread shows the student's own instructor. Your answer appears on the student's lesson page and their Study page.</p>
  <div class="row" style="gap:6px;margin:12px 0"><button class="btn smallbtn ${status === 'open' ? 'primary' : ''}" type="button" data-qs="open">Needs an answer (${d.counts.open || 0})</button><button class="btn smallbtn ${status === 'answered' ? 'primary' : ''}" type="button" data-qs="answered">Answered (${d.counts.answered || 0})</button><button class="btn smallbtn ${status === 'closed' ? 'primary' : ''}" type="button" data-qs="closed">Closed (${d.counts.closed || 0})</button><button class="btn smallbtn ${status === 'all' ? 'primary' : ''}" type="button" data-qs="all">All</button></div>
  ${d.questions.length ? d.questions.map(q => threadHtml(q, true)).join('') : '<div class="empty">No questions here.</div>'}`;
  app.querySelectorAll('[data-qs]').forEach(b => b.onclick = () => { S.qstatus = b.dataset.qs; render(); });
  visitorPanel();
  app.querySelectorAll('[data-t]').forEach(b => b.onclick = () => go('lesson', { task: b.dataset.t }));
  const after = async () => { await refreshMe(); buildChrome(); render(); };
  app.querySelectorAll('form.reply').forEach(f => f.onsubmit = async e => { e.preventDefault();
    try { await api(`/questions/${f.dataset.q}/reply`, { body: { message: f.querySelector('textarea').value } }); await after(); } catch (err) { errorBox(f.querySelector('.rmsg'), err.message); } });
  app.querySelectorAll('[data-qa]').forEach(b => b.onclick = async () => { await api(`/questions/${b.dataset.q}/${b.dataset.qa}`, { body: {} }); await after(); });
}

/* ---------------- PRACTICE QUIZ (graded on the server) ---------------- */
async function startQuiz(scope, id, codes) {
  app.innerHTML = '<p class="loading">Loading questions…</p>';
  try {
    const r = await api('/quiz/start', { body: { scope, id, codes } });
    const items = r.questions.map((q, j) => ({ ...q, pick: r.picks ? r.picks[j] : null, res: r.results ? r.results[j] : null }));
    // Resume at the first unanswered question.
    let i = items.findIndex(x => !x.res); if (i < 0) i = items.length - 1;
    go('quiz', { scope, id, attemptId: r.attemptId, items, i, done: null, resumed: !!r.resumed && items.some(x => x.res) });
  } catch (e) { if (e.message !== 'signed-out') app.innerHTML = `<div class="msg error">${esc(e.message)}</div>`; }
}
// Open (unfinished) section or area quiz with at least one saved answer, if any.
function openQ(scope, id) { const o = ((ME.progress || {}).openQuizzes || {})[scope + ':' + id]; return o && o.answered ? o : null; }
function trackOpenQuiz() {
  if (!(S.scope === 'task' || S.scope === 'area') || !ME.progress) return;
  const oq = ME.progress.openQuizzes = ME.progress.openQuizzes || {}, k = S.scope + ':' + S.id;
  if (S.done || S.summary) delete oq[k]; else oq[k] = { answered: S.items.filter(x => x.res).length, total: S.items.length };
}
function quizLabel() {
  if (S.scope === 'task') return `Task ${S.id}: ${TASKS.find(t => t.id === S.id).title}`;
  if (S.scope === 'area') return `Stage ${S.id} knowledge review`;
  if (S.scope === 'review') return 'FAA test report review';
  return 'Practice on the topics you missed';
}
function vQuiz() {
  trackOpenQuiz();
  const it = S.items, i = S.i, label = quizLabel();
  if (S.done) {
    if (location.hash.startsWith('#/quiz/')) history.replaceState(null, '', S.scope === 'task' ? '#/lesson/' + S.id : '#/home');
    const d = S.done, missed = it.filter(x => x.res && !x.res.correct);
    const passMark = CONFIG.completion.taskQuizMinPct;
    app.innerHTML = `<div class="qwrap"><div class="eyebrow">${esc(label)}</div><h1>${d.correct} of ${d.total} correct · ${d.pct}%</h1>
    <p class="muted">${d.answered < d.total ? `You answered ${d.answered} of ${d.total}. Unanswered questions count as missed. ` : ''}${S.scope === 'task' ? (d.pct >= passMark ? 'This task meets the course requirement.' : (passMark >= 100 ? 'You need 100% on this section quiz to complete it. Review the missed questions and retake it. Each retake draws a new set of questions, starting with the ones you have seen least.' : `You need ${passMark}% on this section quiz to complete it. Each retake draws a new set of questions.`)) : 'Area and review quizzes are practice only.'}</p>
    <div class="row" style="margin-top:16px">${missed.length ? `<button class="btn primary" type="button" id="rm">Practice the ${missed.length} missed</button>` : ''}<button class="btn" type="button" id="again">Retake</button>${S.scope === 'task' ? '<button class="btn" type="button" id="bl">Back to lesson</button>' : ''}<button class="btn" type="button" id="bs">Syllabus</button></div>
    ${missed.length ? '<div class="review"><h3>Review</h3>' + missed.map(x => `<div class="ritem">${qtag(x.n)} <span class="code">${x.c}</span>${figLink(x.fig)}<div class="rq">${esc(x.q)}</div><div class="ra"><span class="x">Your answer: ${esc(x.opts[x.pick])}</span><br><span class="ok">Correct: ${esc(x.opts[x.res.correctIndex])}</span></div><div class="ra muted">${esc(x.res.explanation)} (${refHtml(x.res.reference)})</div></div>`).join('') + '</div>' : ''}</div>`;
    const rm = $('rm'); if (rm) rm.onclick = () => startQuiz('missed', null, missed.map(x => x.c));
    $('again').onclick = () => S.scope === 'missed' ? startQuiz('missed', null, it.map(x => x.c)) : startQuiz(S.scope, S.id);
    const bl = $('bl'); if (bl) bl.onclick = () => go('lesson', { task: S.id });
    $('bs').onclick = () => go('home');
    return;
  }
  const x = it[i], answered = !!x.res;
  const nAns = it.filter(z => z.res).length;
  let h = `<div class="qwrap">${S.resumed ? `<div class="msg ok" style="margin-bottom:12px">Welcome back. Your answers were saved: ${nAns} of ${it.length} answered. Picking up where you left off.</div>` : ''}<div class="qhead"><span class="eyebrow">${esc(label)}</span><span class="muted">${i + 1} / ${it.length}</span></div>
  <div class="progress"><span style="width:${i / it.length * 100}%"></span></div>
  <div class="row" style="gap:8px">${qtag(x.n)}<span class="code">${x.c}</span><span class="muted" style="font-size:13px">${esc(x.k)}</span></div>
  ${x.r ? `<p class="qref"><span class="qref-label">Reference</span> <span>${refHtml(x.r)}</span></p>` : ''}
  <p class="qtext">${esc(x.q)}</p>${figBlock(x.fig)}<div class="opts">`;
  x.opts.forEach((o, j) => { let cls = ''; if (answered) { if (j === x.res.correctIndex) cls = 'right'; else if (j === x.pick) cls = 'wrong'; }
    h += `<button class="opt ${cls}" type="button" data-o="${j}" ${answered || S.busy ? 'disabled' : ''}><span class="ol">${LET[j]}</span><span>${esc(o)}</span></button>`; });
  h += '</div>';
  if (answered) h += `<div class="feedback"><div class="verdict ${x.res.correct ? 'good' : 'bad'}">${x.res.correct ? 'Correct' : 'Not quite'}</div><div>${esc(x.res.explanation)}</div><div class="ref">Reference: ${refHtml(x.res.reference)}</div></div>`;
  h += `<button class="linkbtn fb-link" type="button" data-fbw="question" data-fbref="${x.c}" data-fbctx="${qnum(x.n)}: ${esc(x.q)}">Report a problem with this question</button>
  <p class="muted" style="font-size:13px;margin:10px 0 0">Your answers are saved as you go. If you leave or refresh, this quiz picks up where you left off; answered questions cannot be changed.</p>
  <div class="qfoot"><button class="btn" type="button" id="quit">${S.quitArm ? 'End now? Unanswered questions count as missed' : 'End quiz'}</button>${answered ? `<button class="btn primary" type="button" id="nx">${i + 1 < it.length ? 'Next question' : 'See results'}</button>` : ''}</div><div id="qerr"></div></div>`;
  app.innerHTML = h;
  app.querySelectorAll('[data-o]').forEach(b => b.onclick = async () => {
    if (S.busy) return; S.busy = true; S.resumed = false; S.quitArm = false; x.pick = +b.dataset.o; render();
    try { const r = await api('/quiz/answer', { body: { attemptId: S.attemptId, index: i, pick: x.pick } }); x.res = r; if (r.summary) S.summary = r.summary; }
    catch (e) { x.pick = null; S.busy = false; render(); errorBox($('qerr'), e.message); return; }
    S.busy = false; render();
  });
  $('quit').onclick = async () => {
    if (it.some(z => z.res) && it.some(z => !z.res) && !S.quitArm) { S.quitArm = true; render(); return; }
    if (!it.some(z => z.res)) { await api('/quiz/finish', { body: { attemptId: S.attemptId } }).catch(() => {}); return S.scope === 'task' ? go('lesson', { task: S.id }) : go('home'); }
    const r = S.summary ? { summary: S.summary } : await api('/quiz/finish', { body: { attemptId: S.attemptId } });
    S.done = r.summary; render(); window.scrollTo(0, 0);
  };
  const nx = $('nx'); if (nx) nx.onclick = () => { S.resumed = false; S.quitArm = false; if (i + 1 < it.length) { S.i++; render(); window.scrollTo(0, 0); } else { S.done = S.summary; render(); window.scrollTo(0, 0); } };
}

/* ---------------- EXAM (graded on submit) ---------------- */
const examName = e => { const t = ((CONFIG.exam || {}).tests || []).find(x => x.id === e.scope); return t ? esc(t.name) : e.scope === 'short' ? `Short · ${e.total} Qs` : `Full · ${e.total} Qs`; };
async function vExamIntro() {
  await refreshMe();
  const active = (await api('/exam/active')).active;
  const ex = CONFIG.exam, hist = ME.progress.exams;
  const rows = (ex.areas || []).map(a => `<tr><td>${a.id}. ${esc(a.name)}</td><td>${a.n} of ${ex.full.n}</td></tr>`).join('');
  const t1 = (ex.tests || [])[0], t2 = (ex.tests || [])[1];
  app.innerHTML = `<div class="eyebrow">Practice exams</div><h1>Test yourself like the real thing</h1>
  ${active ? `<div class="confirm" style="margin-top:16px"><b>You have an exam in progress.</b> Time keeps running while you are away. <div class="row" style="margin-top:10px"><button class="btn primary" type="button" id="resume">Resume exam</button><button class="btn danger" type="button" id="discard">Discard it and start over</button></div></div>` : ''}
  ${isStudent() && accessExpired() ? `<div class="lock-note" style="margin-top:16px"><b>Practice exams are closed because your course access has ended.</b> Your past results are below. Enter a reactivation code from your instructor on the <a href="#/home">Study</a> page to take exams again.</div>` : ''}
  <div class="exam-intro"><div>
    <p class="ex-lead">The FAA test is ${ex.full.n} questions in ${ex.full.minutes / 60} hours, and you need 70% to pass. These exams work the same way. Your answers are saved as you go, and when you finish you see your score and every topic you missed, each linked to its lesson.</p>
    <section class="ex-plan"><h3>A good order</h3><ol>
      <li><b>Finish the lessons</b> on the Study page.</li>
      ${t1 ? `<li><b>Take ${esc(t1.name)}</b> to see where you stand.</li>` : ''}
      <li><b>Restudy what you missed.</b> Your results link each missed topic to its lesson.</li>
      <li><b>Take full exams until you score ${CONFIG.completion.examMinPct}%.</b> ${getsCert() ? 'That score counts toward your certificate.' : 'That score counts toward completing the course.'} Each full exam gives you questions you haven't seen yet, when there are any left.</li>
      ${t2 ? `<li><b>Take ${esc(t2.name)}</b> as a final check before your FAA test.</li>` : ''}</ol></section>
    <div class="choice" role="radiogroup" aria-label="Exam length">
      <label><input type="radio" name="len" id="len-full" value="full" checked><span><span class="ct">Full exam · ${ex.full.n} questions · ${ex.full.minutes / 60} hours</span><br><span class="cd">Just like the real test, with new questions each time. <b class="ex-counts">${getsCert() ? 'Counts toward your certificate' : 'Counts toward completing the course'} at ${CONFIG.completion.examMinPct}% or better.</b></span></span></label>
      <label><input type="radio" name="len" id="len-short" value="short"><span><span class="ct">Short exam · ${ex.short.n} questions · ${ex.short.minutes} minutes</span><br><span class="cd">A quick check when you are short on time. Practice only.</span></span></label>
      ${(ex.tests || []).map(t => { const best = hist.filter(e => e.scope === t.id).reduce((m, e) => Math.max(m, e.pct), -1);
        return `<label><input type="radio" name="len" value="${t.id}"><span><span class="ct">${esc(t.name)} · ${t.n} questions · ${t.minutes / 60} hours</span><br><span class="cd">The same questions every time, so a retake shows how much you've improved. Practice only.${best >= 0 ? ` Your best: ${best}%.` : ''}</span></span></label>`; }).join('')}
    </div>
    <div class="row" style="margin-top:18px"><button class="btn primary" type="button" id="begin" ${active || (isStudent() && accessExpired()) ? 'disabled' : ''}>Start exam</button></div>
    <h3>Your attempts</h3>
    ${hist.length ? `<div class="table-wrap"><table class="dtable"><thead><tr><th>Date</th><th>Exam</th><th>Score</th><th>Result</th></tr></thead><tbody>${hist.map(e => `<tr class="click" data-x="${e.id}"><td>${fmtDate(e.finished_at)}</td><td>${examName(e)}</td><td class="num">${e.pct}%</td><td><span class="chip ${e.pct >= 70 ? 'good' : 'bad'}">${e.pct >= 70 ? 'Pass' : 'Fail'}</span></td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">No attempts yet.</div>'}
  </div><aside><div class="rail-box"><h4>What the FAA test covers</h4>
    <div class="table-wrap" style="margin:0"><table class="blueprint"><thead><tr><th>Area</th><th>Share</th></tr></thead><tbody>${rows}</tbody></table></div>
    <p class="muted" style="font-size:13.5px;margin:10px 0 0">Share of the test's questions from each area. Practice exams use the same mix. The FAA passing score is 70%. If you don't pass, you must wait 14 days to retest.</p></div></aside></div>`;
  if (active) $('resume').onclick = () => runExam(active);
  if (active) $('discard').onclick = async e => { const b = e.currentTarget;
    if (!b.dataset.arm) { b.dataset.arm = 1; b.textContent = 'Select again to discard it'; return; }
    await api('/exam/discard', { body: { attemptId: active.attemptId } }); vExamIntro(); };
  $('begin').onclick = async e => {
    e.currentTarget.disabled = true;
    try { runExam(await api('/exam/start', { body: { length: (document.querySelector('input[name="len"]:checked') || {}).value || 'full' } })); }
    catch (err) { app.insertAdjacentHTML('afterbegin', `<div class="msg error">${esc(err.message)}</div>`); }
  };
  app.querySelectorAll('[data-x]').forEach(r => r.onclick = async () => go('results', { result: await api('/exam/' + r.dataset.x) }));
}
function runExam(d) {
  clockOffset = d.serverNow - Date.now();
  go('examrun', { attemptId: d.attemptId, deadline: d.deadline, items: d.questions.map((q, i) => ({ ...q, pick: d.picks ? d.picks[i] : null, flag: false })), i: 0 });
  timerId = setInterval(tick, 1000);
}
const fmt = ms => { ms = Math.max(0, ms); const s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), ss = s % 60; return (h ? h + ':' : '') + String(m).padStart(h ? 2 : 1, '0') + ':' + String(ss).padStart(2, '0'); };
const leftMs = () => S.deadline - (Date.now() + clockOffset);
function tick() {
  const el = $('timer'), left = leftMs();
  if (el) { el.textContent = fmt(left); el.classList.toggle('low', left < 5 * 60000); }
  if (left <= 0) { clearInterval(timerId); timerId = null; submitExam(); }
}
function queueSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => api('/exam/save', { body: { attemptId: S.attemptId, picks: S.items.map(x => x.pick) } }).catch(() => {}), 1200);
}
async function submitExam() {
  clearTimeout(saveTimer); if (timerId) { clearInterval(timerId); timerId = null; }
  app.innerHTML = '<p class="loading">Grading…</p>';
  try { const result = await api('/exam/submit', { body: { attemptId: S.attemptId, picks: S.items.map(x => x.pick) } }); go('results', { result }); }
  catch (e) { app.innerHTML = `<div class="msg error">${esc(e.message)}</div>`; }
}
function vExamRun() {
  const it = S.items, i = S.i, x = it[i];
  const unanswered = it.filter(z => z.pick == null).length;
  let h = '';
  if (S.leaveAsk) h += `<div class="confirm leave-box" id="leave-box" style="margin-bottom:16px"><b>Leave the exam?</b>
    <div class="leave-opts">
      <div><button class="btn primary" type="button" id="stay">Keep going</button></div>
      <div><button class="btn" type="button" id="leave">Pause and resume later</button><p class="muted">Your answers are saved and the clock keeps running. Resume from the Practice Exam page.</p></div>
      <div><button class="btn danger" type="button" id="leave-reset">Leave and reset</button><p class="muted">Throws this exam away. Nothing is scored or saved, and you can start a fresh exam any time.</p></div>
    </div></div>`;
  h += `<div class="qwrap"><div class="qhead"><span class="eyebrow">Practice exam · Question ${i + 1} of ${it.length}</span><span class="row" style="gap:8px"><button class="flag" type="button" id="flag" aria-pressed="${x.flag}">${x.flag ? 'Flagged' : 'Flag for review'}</button><span class="timer" id="timer">${fmt(leftMs())}</span></span></div>
  <div class="progress"><span style="width:${(it.length - unanswered) / it.length * 100}%"></span></div>
  <div class="row" style="gap:8px">${qtag(x.n)}</div><p class="qtext">${esc(x.q)}</p>${figBlock(x.fig)}<div class="opts">`;
  x.opts.forEach((o, j) => { h += `<button class="opt ${x.pick === j ? 'sel' : ''}" type="button" data-o="${j}" aria-pressed="${x.pick === j}"><span class="ol">${LET[j]}</span><span>${esc(o)}</span></button>`; });
  h += `</div><button class="linkbtn fb-link" type="button" data-fbw="question" data-fbref="${x.c}" data-fbctx="${qnum(x.n)}: ${esc(x.q)}">Report a problem with this question</button><div class="qfoot"><button class="btn" type="button" id="pv" ${i === 0 ? 'disabled' : ''}>← Previous</button><button class="btn" type="button" id="nx" ${i === it.length - 1 ? 'disabled' : ''}>Next →</button></div>
  <div class="navgrid" aria-label="Question navigator">${it.map((z, k) => `<button type="button" data-q="${k}" class="${z.pick != null ? 'ans' : ''} ${k === i ? 'cur' : ''} ${z.flag ? 'flg' : ''}" aria-label="Question ${k + 1}">${k + 1}</button>`).join('')}</div>
  <div class="legend"><span>Shaded = answered</span><span>Dot = flagged</span><span>${unanswered} unanswered</span></div>
  <div class="row" style="margin-top:22px"><button class="btn primary" type="button" id="sub">Submit exam</button><button class="btn" type="button" id="exam-leave">Leave exam</button></div>
  ${S.confirm ? `<div class="confirm" id="confirm"><b>Submit now?</b> ${unanswered ? unanswered + ' question' + (unanswered > 1 ? 's are' : ' is') + ' unanswered and will be scored wrong.' : 'All questions are answered.'}<div class="row" style="margin-top:10px"><button class="btn primary" type="button" id="sub2">Submit and score</button><button class="btn" type="button" id="cn">Keep working</button></div></div>` : ''}</div>`;
  app.innerHTML = h;
  app.querySelectorAll('[data-o]').forEach(b => b.onclick = () => { x.pick = +b.dataset.o; S.confirm = false; queueSave(); render(); });
  $('flag').onclick = () => { x.flag = !x.flag; render(); };
  const toTop = () => { const q = app.querySelector('.qwrap'); if (q && q.getBoundingClientRect().top < 0) q.scrollIntoView({ block: 'start' }); };
  $('pv').onclick = () => { S.i--; render(); toTop(); };
  $('nx').onclick = () => { S.i++; render(); toTop(); };
  app.querySelectorAll('[data-q]').forEach(b => b.onclick = () => { S.i = +b.dataset.q; render(); toTop(); });
  $('sub').onclick = () => { S.confirm = true; render(); $('confirm')?.scrollIntoView({ block: 'center' }); };
  const s2 = $('sub2'); if (s2) s2.onclick = submitExam;
  const cn = $('cn'); if (cn) cn.onclick = () => { S.confirm = false; render(); };
  const lv = $('leave'); if (lv) lv.onclick = async () => { clearTimeout(saveTimer); await api('/exam/save', { body: { attemptId: S.attemptId, picks: S.items.map(z => z.pick) } }).catch(() => {}); const v = S.leaveAsk === 'exam-leave' ? 'exam' : S.leaveAsk; S.view = 'x'; location.hash = '#/' + v; if (location.hash === '#/' + v) route(); };
  const st = $('stay'); if (st) st.onclick = () => { S.leaveAsk = null; render(); };
  const lr = $('leave-reset'); if (lr) lr.onclick = async () => {
    if (!lr.dataset.arm) { lr.dataset.arm = 1; lr.textContent = 'Select again to discard this exam'; return; }
    clearTimeout(saveTimer); if (timerId) { clearInterval(timerId); timerId = null; }
    await api('/exam/discard', { body: { attemptId: S.attemptId } }).catch(() => {});
    const v = S.leaveAsk === 'exam-leave' ? 'exam' : S.leaveAsk; S.view = 'x'; location.hash = '#/' + v; if (location.hash === '#/' + v) route(); };
  const le = $('exam-leave'); if (le) le.onclick = () => { S.leaveAsk = 'exam-leave'; render(); $('leave-box')?.scrollIntoView({ block: 'center' }); };
}
let LAST_RESULT = null;   // the exam result a deep dive was opened from, so it can go back to it
// "Your weak spots": score by lesson, weakest first, each with a deep dive and focused practice.
function weakPanel(r) {
  const w = r.byTask || []; if (!w.length) return '';
  const weak = w.filter(x => x.pct < 70), shown = (weak.length ? weak : w).slice(0, 6);
  return `<div class="weak"><h3>Your weak spots</h3><p class="muted" style="margin:0 0 8px;font-size:14px">${weak.length ? 'Lessons where you scored under 70% on this exam, weakest first.' : 'You scored 70% or better in every lesson. These are where you still missed questions.'} Each deep dive goes further than the lesson, with worked examples and where to read more in the FAA's own material.</p>
  <ul class="weak-list">${shown.map(x => `<li><div class="wk-top"><span class="code">${x.task}</span> <b>${esc(x.title)}</b><span class="wk-score ${x.pct < 70 ? 'bad' : ''}">${x.right} of ${x.total} right</span></div>
    <div class="wk-codes">Missed: ${x.missed.map(m => `<span title="${esc(m.k)}">${esc(m.k || m.c)}</span>`).join(' · ')}</div>
    <div class="row" style="gap:6px;margin-top:8px"><button class="btn smallbtn primary" type="button" data-deep="${x.task}">Deep dive</button><button class="btn smallbtn" type="button" data-wq="${x.task}">Practice these topics</button></div></li>`).join('')}</ul>
  ${w.length > shown.length ? `<p class="muted" style="font-size:13.5px;margin:6px 0 0">${w.length - shown.length} more lesson${w.length - shown.length > 1 ? 's' : ''} with a missed question ${w.length - shown.length > 1 ? 'are' : 'is'} listed under the codes below.</p>` : ''}</div>`;
}
/* ---------------- BEYOND THE TEST: U.S. National Grid ---------------- */
// Optional; not on the FAA test and not counted toward the certificate. Coordinates were computed from latitude and
// longitude (NAD83/WGS84) and checked against UTM zone 16: Lovell Field 35.0353 N, 85.2038 W; Collegedale 35.0446 N, 85.0207 W.
/* ---------------- BEYOND THE TEST: optional courses, laid out like the main course ----------------
   Each course shows on the Study page as its own area of lesson tiles with progress, and opens one section per screen
   with Back and Next, like a main lesson. The screens are the course page's <h3> sections, plus its practice or final quiz.
   Sections reached are saved on the server (POST /extras/read). Screen counts must match EXTRA_SECTIONS in src/worker.js. */
const EXTRA_COURSES = [];   // optional "Beyond the test" courses; none yet for the private pilot course
const xRead = (P, c, i) => !!P.read['X.' + c + '.' + i];
// A section is done once reached; the Night Operations final quiz is done once passed.
const xDone = (P, c, i) => c.id === 'night' && i === c.secs.length - 1 ? !!(P.courses && P.courses.night && P.courses.night.best != null && P.courses.night.best >= P.courses.night.passPct) : xRead(P, c.id, i);
function extraCourseAreas(P) {
  const tile = c => { const n = c.secs.filter((_, i) => xDone(P, c, i)).length, all = n === c.secs.length, night = c.id === 'night' && P.courses ? P.courses.night : null;
    const st = night && night.cert ? '<span class="lt-st ok">Certificate earned</span>' : all ? '<span class="lt-st ok">Done</span>' : n ? `<span class="lt-st try">${n} of ${c.secs.length} done</span>` : `<span class="lt-st">${esc(c.time)}</span>`;
    return `<button class="ltile${all || (night && night.cert) ? ' done' : ''}" type="button" data-xcourse="${c.id}">${all || (night && night.cert) ? '<span class="lt-badge ok" aria-hidden="true">✓</span>' : ''}<svg class="lt-ic" viewBox="0 0 48 48" aria-hidden="true">${c.icon}</svg><span class="lt-t">${esc(c.title)}</span><span class="lt-n">${esc(c.sub)}</span>${st}</button>`; };
  if (!EXTRA_COURSES.length) return '';
  return `<section class="tiles-area"><div class="ta-head"><h2><span>Beyond the test</span> Optional extras</h2><span class="muted">Not on the FAA test</span></div><div class="tiles">${EXTRA_COURSES.map(tile).join('')}</div></section>`;
}
// A course's own page: its sections as lesson tiles with progress, like the main Study page.
function extraCoursePage(id) {
  const c = EXTRA_COURSES.find(x => x.id === id), P = ME.progress;
  const n = c.secs.filter((_, i) => xDone(P, c, i)).length, next = c.secs.findIndex((_, i) => !xDone(P, c, i));
  const night = c.id === 'night' && P.courses ? P.courses.night : null;
  let h = `<nav class="crumbs"><button type="button" id="back">Study</button><span>/</span><span>Beyond the test</span></nav>
  <section class="home-top"><div><div class="eyebrow">Beyond the test · optional course · not on the FAA test</div><h1>${esc(c.title)}</h1>
    <p class="home-sub">${n} of ${c.secs.length} sections done${night && night.cert ? ' · certificate earned' : ''} · ${esc(c.lead)}</p>
    <div class="home-bar" aria-hidden="true"><span style="width:${n / c.secs.length * 100}%"></span></div>
    ${night && night.cert ? '<div class="row" style="gap:8px;margin-bottom:12px"><a class="btn primary" href="/api/night/certificate" download>Download your certificate</a><a class="btn" href="/api/night/certificate?inline=1" target="_blank" rel="noopener">View</a></div>' : ''}
    <button class="btn primary big" type="button" data-xs="${next < 0 ? 0 : next}">${next < 0 ? 'Review from the start' : n ? `Continue: ${esc(c.secs[next])}` : `Start: ${esc(c.secs[0])}`}</button>
  </div></section>
  <section class="tiles-area"><div class="ta-head"><h2><span>Sections</span> ${esc(c.title)}</h2></div><div class="tiles">`;
  c.secs.forEach((t, i) => {
    const done = xDone(P, c, i), isNext = i === next, last = i === c.secs.length - 1;
    const st = done ? `<span class="lt-st ok">${night && last ? `Passed ${night.best}%` : 'Done'}</span>`
      : night && last && night.best != null ? `<span class="lt-st try">Quiz ${night.best}% · retake</span>`
      : isNext ? `<span class="lt-st go">${n ? 'Continue here' : 'Start here'}</span>` : '<span class="lt-st">Not started</span>';
    h += `<button class="ltile${done ? ' done' : ''}${isNext ? ' next' : ''}" type="button" data-xs="${i}" aria-label="Section ${i + 1}: ${esc(t)}">
      ${done ? '<span class="lt-badge ok" aria-hidden="true">✓</span>' : ''}<svg class="lt-ic" viewBox="0 0 48 48" aria-hidden="true">${c.icon}</svg><span class="lt-t">${esc(t)}</span><span class="lt-n">${last ? (c.id === 'night' ? 'Final quiz · certificate' : 'Practice questions') : 'Section ' + (i + 1)}</span>${st}</button>`;
  });
  h += `</div></section>${disclaimer()}`;
  app.innerHTML = h;
  $('back').onclick = () => go('home');
  app.querySelectorAll('[data-xs]').forEach(b => b.onclick = () => go(id, { sec: +b.dataset.xs }));
}
// Turn a rendered optional-course page into one screen per section, with the same top bar and Back / Next as a main lesson.
function extraSteps(id) {
  const c = EXTRA_COURSES.find(x => x.id === id), art = app.querySelector('article.body'); if (!c || !art) return;
  const head = app.querySelector('.lesson-head'), steps = [];
  let cur = null;
  [...art.children].forEach(el => {
    if (el.tagName === 'H3' || el.classList.contains('ug-practice')) { cur = document.createElement('div'); cur.className = 'step'; steps.push(cur); }
    if (!cur) { cur = document.createElement('div'); cur.className = 'step'; steps.push(cur); }
    cur.appendChild(el);
  });
  // The page intro (what the course is, "not on the FAA test") opens the first screen; a certificate already earned shows with the quiz.
  if (head) [...head.querySelectorAll('.obj, .obj ~ p')].reverse().forEach(p => steps[0].prepend(p));
  const cert = app.querySelector('.night-cert'); if (cert && steps.length) steps[steps.length - 1].prepend(cert);
  if (steps.length !== c.secs.length) console.warn('Course screens do not match EXTRA_COURSES', id, steps.length, c.secs.length);
  const wrap = document.createElement('div'); wrap.className = 'stepper'; steps.forEach(x => wrap.appendChild(x)); art.appendChild(wrap);
  document.body.classList.add('focus-lesson');
  art.insertAdjacentHTML('beforebegin', `<div class="fl-top"><div class="fl-row"><button type="button" class="linkbtn" id="fl-back">← Sections</button><span class="fl-title">${esc(c.title)}</span><span class="fl-count" id="st-count"></span></div>
    <div class="fl-row2"><span class="st-bar" aria-hidden="true"><span id="st-fill"></span></span></div><div class="fl-sec" id="st-sec"></div></div>`);
  art.insertAdjacentHTML('beforeend', `<div class="step-nav" role="navigation" aria-label="Course steps"><div class="st-in"><button class="btn" type="button" id="st-prev">← Back</button>
    <div class="st-mid"><span id="st-hint" class="st-hint"></span></div><button class="btn primary" type="button" id="st-next">Next →</button></div></div>`);
  $('fl-back').onclick = () => go(id);
  let i = Math.min(steps.length - 1, Math.max(0, +S.sec || 0));
  const show = (n, scroll = true) => {
    i = n; steps.forEach((d, k) => d.hidden = k !== i);
    $('st-count').textContent = `Screen ${i + 1} of ${steps.length}`; $('st-sec').textContent = c.secs[i] || '';
    $('st-fill').style.width = ((i + 1) / steps.length * 100) + '%';
    $('st-prev').disabled = i === 0;
    $('st-next').textContent = i === steps.length - 1 ? 'Back to sections →' : 'Next →';
    if (ME && ME.progress && !xRead(ME.progress, id, i)) api('/extras/read', { body: { course: id, idx: i } }).then(() => { ME.progress.read['X.' + id + '.' + i] = true; }).catch(() => {});
    if (scroll) window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  $('st-prev').onclick = () => i > 0 && show(i - 1);
  $('st-next').onclick = () => i < steps.length - 1 ? show(i + 1) : go(id);
  show(i, false);
}
function vUsng() {
  if (S.sec == null) return extraCoursePage('usng');
  const Q = [
    ['In 16S FD 638 784, which numbers are the easting?', ['638', '784', 'FD'], 0, 'The digits split in half. The first half is the easting (how far right), the second half the northing (how far up).'],
    ['How precise is a grid reference with 6 digits, such as 638 784?', ['100 meters', '1 meter', '1 kilometer'], 0, '2 digits = 10 km, 4 = 1 km, 6 = 100 m, 8 = 10 m, 10 = 1 m.'],
    ['Shorten 16S FD 80528 79779 to 100-meter precision.', ['16S FD 805 797', '16S FD 805 798', '16S FD 806 798'], 0, 'Truncate, never round: keep the first three digits of each half. 79779 becomes 797, not 798.'],
    ['Two points are FD 638 784 and FD 648 784. How far apart are they?', ['1 kilometer, east and west', '10 kilometers, north and south', '100 meters'], 0, 'Only the easting changes, by 10 units of 100 m: 1,000 m apart, side by side east and west.'],
    ['On a USNG map, which do you read first?', ['Right (the easting), then up (the northing)', 'Up, then right', 'Whichever number is larger'], 0, 'Always read right, then up.'],
  ];
  const part = (t, cls, lab) => `<span class="ug-p ${cls}"><b>${t}</b><small>${lab}</small></span>`;
  app.innerHTML = `<nav class="crumbs"><button type="button" id="back">Study</button><span>/</span><span>Beyond the test</span></nav>
  <header class="lesson-head"><div class="eyebrow">Beyond the test · optional</div><h1>U.S. National Grid (USNG)</h1>
  <p class="obj"><b>Not on the FAA Part 107 test.</b> This page is for remote pilots who work with public safety, emergency management, or search and rescue, where locations are often given as grid references instead of latitude and longitude. It does not count toward your certificate.</p></header>
  <article class="body usng">
  <h3>Why it matters</h3>
  <p>FEMA uses the USNG as its standard for land-based operations (FEMA Directive 092-5, 2015), and the National Search and Rescue Committee names it the primary coordinate system for land search and rescue (2011), with latitude and longitude as the backup. If your drone team finds something, incident command may ask for its grid, and a grid is quick to say on the radio and plot on a map. The USNG is built on UTM coordinates and is, for practical purposes, the same as the military's MGRS.</p>
  <h3>Reading a USNG coordinate</h3>
  <p>Here is Lovell Field (Chattanooga) to 100-meter precision:</p>
  <div class="ug-anat">${part('16S', 'z', 'Grid zone')}${part('FD', 'q', '100 km square')}${part('638', 'e', 'Easting')}${part('784', 'n', 'Northing')}</div>
  <ul><li><b>Grid zone (16S):</b> one of the 6°-wide UTM zones (16 covers most of Tennessee) plus a letter for an 8° band of latitude.</li>
  <li><b>100,000-meter square (FD):</b> two letters naming a 100 km by 100 km square inside the zone.</li>
  <li><b>Easting and northing:</b> an even number of digits, split in half. The first half is how far right (east) from the square's left edge; the second half is how far up (north) from its bottom edge.</li></ul>
  <h3>More digits, more precise</h3>
  <div class="table-wrap"><table class="dtable"><thead><tr><th>Digits</th><th>Example</th><th>Precision</th><th>About the size of</th></tr></thead><tbody>
    <tr><td>2</td><td class="mono">6 7</td><td>10 km</td><td>a town</td></tr><tr><td>4</td><td class="mono">63 78</td><td>1 km</td><td>a neighborhood</td></tr>
    <tr><td>6</td><td class="mono">638 784</td><td>100 m</td><td>a soccer field</td></tr><tr><td>8</td><td class="mono">6384 7843</td><td>10 m</td><td>a house</td></tr>
    <tr><td>10</td><td class="mono">63845 78432</td><td>1 m</td><td>a parking space</td></tr></tbody></table></div>
  <h3>Read right, then up</h3>
  <div class="ug-row"><svg class="ug-grid" viewBox="0 0 220 220" role="img" aria-label="A 1 kilometer grid square divided into tenths; the point is 8 tenths to the right and 4 tenths up from the lower-left corner">
    <rect x="10" y="10" width="200" height="200" fill="none" stroke="currentColor" stroke-width="2"/>
    ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => `<path d="M${10 + i * 20} 10V210M10 ${10 + i * 20}H210" stroke="currentColor" stroke-width=".6" opacity=".35"/>`).join('')}
    <path d="M10 210H170" stroke="var(--blue)" stroke-width="3"/><path d="M170 210V130" stroke="var(--magenta)" stroke-width="3"/><circle cx="170" cy="130" r="7" fill="var(--bad)"/>
    <text x="90" y="204" font-size="12" fill="var(--blue)" text-anchor="middle">right 8</text><text x="178" y="174" font-size="12" fill="var(--magenta)">up 4</text></svg>
    <p>On a USNG map with 1 km grid lines, find the square labeled <b>63</b> across and <b>78</b> up. Inside it, Lovell Field is about 8 tenths of the way to the right and 4 tenths of the way up, so its 100-meter grid is <b>638 784</b>. Always read the easting first, then the northing.</p></div>
  <h3>Truncate, never round</h3>
  <p>To shorten a grid, drop digits from the end of each half. Collegedale Airport is about <span class="mono">16S FD 80528 79779</span> to the meter. To 100 meters it is <span class="mono">16S FD 805 797</span>, not 798: the point is somewhere inside the 100-meter square that starts at 797, and rounding up would put it in the wrong square.</p>
  <h3>Short grids and distances</h3>
  <p>When everyone is working in the same area, you can drop the zone and square letters and just say "grid 638 784." Because USNG numbers are in meters, distances are easy: from Lovell Field (<span class="mono">63845 78432</span>) to Collegedale (<span class="mono">80528 79779</span>) is about 16.7 km east and 1.3 km north, roughly 16.7 km, or about 9 nautical miles (1 km is about 0.54 NM).</p>
  <h3>Getting a grid in the field</h3>
  <p>Many GPS receivers and mapping apps can show MGRS or USNG coordinates, and printed USNG maps have the grid lines and labels. Your drone's flight app usually shows latitude and longitude, so know how you will convert before a mission, and agree with incident command which system and precision to use.</p>
  <section class="ug-practice"><h3>Practice <span class="muted" style="font-size:14px;font-weight:500">· not saved, not on the FAA test</span></h3>
    ${Q.map((q, i) => `<div class="ug-q" data-q="${i}"><p class="ug-qt"><b>${i + 1}.</b> ${esc(q[0])}</p><div class="ug-opts">${q[1].map((o, j) => `<button type="button" class="btn ug-o" data-o="${j}">${esc(o)}</button>`).join('')}</div><p class="ug-fb" aria-live="polite"></p></div>`).join('')}</section>
  <p class="deep-src"><b>Read more:</b> <a href="https://www.fgdc.gov/usng/how-to-read-usng" target="_blank" rel="noopener">FGDC: How to read USNG</a> (FGDC-STD-011-2001); FEMA Directive 092-5; NSARC Land Search and Rescue Addendum.</p>
  </article>${disclaimer()}`;
  $('back').onclick = () => go('home');
  extraSteps('usng');
  app.querySelectorAll('.ug-q').forEach(div => { const q = Q[+div.dataset.q];
    div.querySelectorAll('.ug-o').forEach(b => b.onclick = () => { const ok = +b.dataset.o === q[2];
      div.querySelectorAll('.ug-o').forEach(x => { x.classList.remove('right', 'wrong'); if (+x.dataset.o === q[2] && ok) x.classList.add('right'); });
      b.classList.add(ok ? 'right' : 'wrong');
      div.querySelector('.ug-fb').innerHTML = `<b>${ok ? 'Right.' : 'Not quite.'}</b> ${esc(q[3])}`; }); });
}
/* ---------------- instructor share kit: personal link, QR code, printables ---------------- */
let QR_LIB = null;
function loadQr() {
  if (window.qrcode) return Promise.resolve(window.qrcode);
  return QR_LIB || (QR_LIB = new Promise((ok, no) => { const sc = document.createElement('script'); sc.src = '/vendor/qrcode.js'; sc.onload = () => ok(window.qrcode); sc.onerror = no; document.head.appendChild(sc); }));
}
function qrMatrix(lib, text) { const q = lib(0, 'M'); q.addData(text); q.make(); const n = q.getModuleCount(); return { n, dark: (r, c) => q.isDark(r, c) }; }
function qrSvg(m, { fg = '#0B2440', bg = '#FFFFFF', quiet = 4 } = {}) {
  const N = m.n + quiet * 2; let d = '';
  for (let r = 0; r < m.n; r++) for (let c = 0; c < m.n; c++) if (m.dark(r, c)) d += `M${c + quiet} ${r + quiet}h1v1h-1z`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${N} ${N}" shape-rendering="crispEdges"><rect width="${N}" height="${N}" fill="${bg}"/><path d="${d}" fill="${fg}"/></svg>`;
}
function qrPng(m, px, { fg = '#0B2440', bg = '#FFFFFF', quiet = 4 } = {}) {
  const N = m.n + quiet * 2, k = Math.max(1, Math.floor(px / N)), cv = document.createElement('canvas'); cv.width = cv.height = N * k;
  const g = cv.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, cv.width, cv.height); g.fillStyle = fg;
  for (let r = 0; r < m.n; r++) for (let c = 0; c < m.n; c++) if (m.dark(r, c)) g.fillRect((c + quiet) * k, (r + quiet) * k, k, k);
  return cv.toDataURL('image/png');
}
function saveFile(name, href) { const a = document.createElement('a'); a.href = href; a.download = name; document.body.appendChild(a); a.click(); a.remove(); }
async function vShareKit() {
  app.innerHTML = '<p class="loading">Loading your share kit…</p>';
  const [d, lib] = await Promise.all([api('/share-kit'), loadQr()]);
  const main = !!d.main; // the super instructor's kit is the generic main-site kit: plain address, no name
  const m = qrMatrix(lib, d.link), svg = qrSvg(m), file = 'ground-school-' + d.slug;
  app.innerHTML = `<div class="eyebrow">Instructors</div><h1>Share kit</h1>
  <p class="muted" style="max-width:68ch">${main ? `The main ${esc(CONFIG.schoolName)} address, with no personal name or instructor attached. Use it for official ads and posts. Sales through it are not credited to any instructor.` : `Your personal link to ${esc(CONFIG.schoolName)}. Share it anywhere: in person with the QR code, on printed flyers and cards, by text or email, or on social media. Visits are counted below, and when course sales are open, people who buy after coming through your link are credited to you.`}</p>
  <div class="sk-top">
    <section class="panel sk-link"><h3>${main ? 'Main site link' : 'Your link'}</h3><p class="row" style="gap:8px;margin:0 0 10px"><code class="sel sk-url">${esc(d.link)}</code><button class="btn smallbtn primary" type="button" id="sk-copy">Copy link</button></p>
      ${main ? '' : `<div class="stats" style="grid-template-columns:repeat(3,1fr);margin-top:12px"><div><span class="n">${d.visits}</span><span class="l">Visits, all time</span></div><div><span class="n">${d.visits30}</span><span class="l">Last 30 days</span></div><div><span class="n">${d.referred}</span><span class="l">Students credited to you</span></div></div>`}
      <h3 style="margin-top:18px">Ready-to-paste message</h3><textarea id="sk-msg" rows="4" style="font:inherit;width:100%;padding:10px 12px;border:1px solid var(--line);border-radius:8px;background:var(--paper);color:var(--ink)">${main ? `Getting your FAA Part 107 drone license? ${CONFIG.schoolName} has lessons built on the FAA test standard, real FAA chart practice, and full practice exams. Try the free sample test: ${d.link}` : `Getting your FAA Part 107 drone license? I recommend ${CONFIG.schoolName}: lessons built on the FAA test standard, real FAA chart practice, and full practice exams. Try the free sample test: ${d.link}`}</textarea>
      <div class="row" style="gap:8px;margin-top:6px"><button class="btn smallbtn" type="button" id="sk-copymsg">Copy message</button>${navigator.share ? '<button class="btn smallbtn" type="button" id="sk-share">Share…</button>' : ''}</div></section>
    <section class="panel sk-qr"><h3>QR code</h3><div class="sk-qrbox" aria-label="QR code for your link">${svg}</div>
      <div class="row" style="gap:8px;justify-content:center;margin-top:10px"><button class="btn smallbtn primary" type="button" id="sk-png">Download PNG</button><button class="btn smallbtn" type="button" id="sk-svg">Download SVG</button></div>
      <p class="muted" style="font-size:13px;text-align:center;margin:8px 0 0">PNG for documents and social posts; SVG stays sharp at any size for printing.</p></section>
  </div>
  <h2 class="ref-h">Print</h2>
  <div class="sk-prints">
    <button type="button" class="sk-print" data-print="flyer"><b>Poster flyer</b><span>Letter size, full color. For a bulletin board, a hangar, a class, or a counter.</span></button>
  </div>
  <p class="muted" style="font-size:13.5px">In the print window, turn on "Background graphics" so the colors print.</p>
  <h2 class="ref-h">Social media posts</h2>
  <p class="muted" style="max-width:70ch">Ready-made images with ${main ? 'the main site address' : 'your link'} and QR code. Download one, then post it with the message above. Instagram doesn't make links in posts clickable, so the QR code and address on the image do the work; ${main ? 'also put the address' : 'also put your link'} in your profile bio.</p>
  <div class="sk-soc-ctl row" style="gap:14px;align-items:flex-end;flex-wrap:wrap;margin:6px 0 12px">
    <div class="field" style="margin:0;min-width:200px"><label for="sk-design">Design</label><select id="sk-design">${SOCIAL_DESIGNS.map(([k, l]) => `<option value="${k}">${esc(l)}</option>`).join('')}</select></div>
    <div class="field" style="margin:0;min-width:260px"><label for="sk-head">Headline</label><select id="sk-head">${SOCIAL_HEADLINES.map((h, i) => `<option value="${i}">${esc(h.join(' '))}</option>`).join('')}</select></div></div>
  <div class="sk-soc" id="sk-soc">${Object.entries(SOCIAL_FORMATS).map(([k, f]) => `<figure class="sk-socitem"><div class="sk-socprev sk-socprev-${k}"><canvas data-skf="${k}" aria-label="${esc(f[0])} preview"></canvas></div>
    <figcaption><b>${f[0]}</b><span>${f[1]}</span><div class="row" style="gap:6px;margin-top:8px"><button type="button" class="btn smallbtn primary" data-skdl="${k}">Download</button>${navigator.canShare ? `<button type="button" class="btn smallbtn" data-sksh="${k}">Share…</button>` : ''}</div></figcaption></figure>`).join('')}</div>
  ${d.earnings ? (() => { const e = d.earnings; return `<section class="panel sk-earn" style="margin-top:18px"><h3>Your commissions${e.test ? ' <span class="chip warn">Test orders</span>' : ''}</h3>
    <p class="muted" style="margin:0 0 10px;font-size:14.5px">You earn <b>${e.rate}%</b> of the course price (before tax) on every purchase made by someone who came through your link, and on every group that pays a checkout link you make on your Groups page. A commission is owed once the ${e.refundDays}-day refund window passes, and the course owner pays it directly to you.${d.salesLive ? '' : ' Course sales are not open yet.'}</p>
    <div class="oc-tiles">${[[e.sales, 'sales through your link'], [usd2(e.pending), 'in the refund window'], [usd2(Math.max(0, e.due)), 'owed to you now'], [usd2(e.paidTotal), 'paid to you so far']].map(([v, l]) => `<div class="oc-tile"><b>${v}</b><span>${l}</span></div>`).join('')}</div>
    ${e.items.length ? `<div style="margin-top:10px">${e.items.map(i => `<div class="comm-item">Order #${i.order} · ${fmtDate(i.at)} · ${i.group ? `Group: ${esc(i.group.org)}, ${i.group.seats} seats` : esc(i.firstName)} · ${usd2(i.cents)} <span class="chip ${COMM_STATE[i.state][1]}">${COMM_STATE[i.state][0]}</span></div>`).join('')}</div>` : ''}
    <details class="ptx-more" style="margin-top:12px"><summary>How payments, taxes, and your information work</summary>${payTaxExplainer(e.rate)}</details>
    ${e.optOut ? `<div class="msg warn" style="margin-top:12px">You chose not to receive commissions, so sales through your link do not earn any. <button type="button" class="linkbtn" id="sk-optin">I'd like to receive commissions</button></div>`
      : !e.taxAckAt ? `<div class="msg warn" style="margin-top:12px">Read and answer the commissions and taxes notice before any payment can be made to you. <button type="button" class="linkbtn" id="sk-optin">Open the notice</button></div>`
      : `<p class="muted" style="font-size:13.5px;margin:10px 0 0">You accepted the commissions and taxes notice on ${fmtDate(e.taxAckAt)}. <button type="button" class="linkbtn" id="sk-renotice" style="font-size:13.5px">Read it again</button></p>`}
    ${!e.optOut && e.w9OnFile ? `<p class="muted" style="font-size:13.5px;margin:10px 0 0">✓ Your W-9 is on file.</p>`
      : !e.optOut && e.w9Avalara ? `<div class="msg warn" style="margin-top:12px"><b>Please complete your W-9.</b> Avalara, the course's tax-form service, emailed a secure W-9 request to <b>${esc(ME.user.email)}</b> on ${fmtDate(e.w9RequestedAt)}. Fill it out on Avalara's site; your Social Security number goes only to Avalara, never to this site.${e.w9Due ? ' Your next payment is held until it is done.' : ''} <button type="button" class="linkbtn" id="sk-w9resend">Resend the email</button> <span id="sk-w9out"></span></div>`
      : !e.optOut && e.w9Due ? `<div class="msg warn" style="margin-top:12px"><b>W-9 needed.</b> Your next payment brings your ${e.year} commissions to ${usd2(e.paidYear + e.due)}, which reaches the ${usd2(e.w9Threshold)} Form 1099-NEC threshold. ${e.avalara ? 'You will get a secure email from Avalara to fill out your W-9 online.' : 'The course owner will send you a secure W-9 request.'} Never type your Social Security number on this site.</div>` : ''}
    ${e.payouts && e.payouts.length ? `<div class="sk-paid"><h4>Payments to you</h4>${e.payouts.map(p => `<div class="comm-item">${fmtDate(p.paid_at)} · <b>${usd2(p.amount_cents)}</b>${p.note ? ' · ' + esc(p.note) : ''} ${!p.amount_cents ? '' : p.confirmed_at ? `<span class="chip good">You confirmed receipt</span>` : `<button class="btn smallbtn" type="button" data-rcv="${p.id}">I received this</button>`}</div>`).join('')}
      <p class="muted" style="font-size:13px;margin:6px 0 0">If a payment shown here never reached you, tell the course owner right away.</p></div>` : ''}
    ${e.optOut ? '' : `<form class="sk-pay" id="sk-pay" novalidate><h4>How you get paid</h4>
      <p class="muted" style="margin:0 0 8px;font-size:14px">Only you and the course owner can see this. Enter your payment app's email, phone number, or username; never a bank account, card, or Social Security number.</p>
      <div class="inline"><div class="field"><label for="sk-pm">Payment method</label><select id="sk-pm"><option value="">Choose…</option>${Object.entries(PAYOUT_METHODS).map(([k, l]) => `<option value="${k}"${e.payoutMethod === k ? ' selected' : ''}>${l}</option>`).join('')}</select></div>
      <div class="field"><label for="sk-pt" id="sk-ptl">${PAYOUT_TO[e.payoutMethod] || 'Send payments to'}</label><input id="sk-pt" maxlength="300" value="${esc(e.payoutTo)}" autocomplete="off"></div></div>
      <div class="row" style="gap:8px;align-items:center"><button class="btn primary smallbtn" type="submit">Save payment details</button><span id="sk-payout"></span></div></form>`}</section>`; })() : ''}
  <p class="muted" style="font-size:13.5px;margin-top:14px">Coming later: more printables (wallet cards, square cards, stickers).</p>`;
  socialPosts(d, m, file);
  $('sk-copy').onclick = e => copy(d.link, e.currentTarget);
  $('sk-copymsg').onclick = e => copy($('sk-msg').value, e.currentTarget);
  if ($('sk-share')) $('sk-share').onclick = () => navigator.share({ title: CONFIG.schoolName, text: $('sk-msg').value }).catch(() => {});
  $('sk-png').onclick = () => saveFile(file + '-qr.png', qrPng(m, 1200));
  $('sk-svg').onclick = () => saveFile(file + '-qr.svg', 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg));
  app.querySelectorAll('[data-print]').forEach(b => b.onclick = () => printKit(b.dataset.print, d, svg));
  if ($('sk-optin')) $('sk-optin').onclick = () => showCommissionNotice({ after: () => go('sharekit') });
  if ($('sk-w9resend')) $('sk-w9resend').onclick = async () => { const o = $('sk-w9out'); try { await api('/w9/resend', { body: {} }); o.textContent = 'Sent. Check your inbox and spam folder.'; } catch (e) { o.textContent = e.message; } };
  if ($('sk-renotice')) $('sk-renotice').onclick = () => showCommissionNotice({ after: () => go('sharekit') });
  app.querySelectorAll('[data-rcv]').forEach(b => b.onclick = async () => { try { await api(`/commission-payouts/${b.dataset.rcv}/confirm`, { body: {} }); go('sharekit'); } catch (e) { alert(e.message); } });
  if ($('sk-pay')) { $('sk-pm').onchange = () => { $('sk-ptl').textContent = PAYOUT_TO[$('sk-pm').value] || 'Send payments to'; };
    $('sk-pay').onsubmit = async ev => { ev.preventDefault(); const out = $('sk-payout');
      try { await api('/share-kit', { body: { payoutMethod: $('sk-pm').value, payoutTo: $('sk-pt').value } }); out.innerHTML = '<span class="chip good">Saved</span>'; }
      catch (err) { out.innerHTML = `<span class="msg error" style="display:inline-block;padding:4px 10px;margin:0">${esc(err.message)}</span>`; } }; }
}
/* ---------------- group checkout links (instructors' Groups page and the owner's Purchases page) ---------------- */
// An instructor makes a checkout link for an organization. The coordinator pays it on the site's private pay page;
// the site then makes the group (or adds the seats), the people who join become the instructor's students, and the sale
// is credited to the instructor. Prices come from the group price list; only the owner can enter a quoted price.
const gsPerSeat = (pr, total) => { const t = pr.tiers.filter(x => total >= x.min).pop(); return t ? t.perSeat : pr.base; };
function gsFormHtml(d, groups, owner, pre = {}) {
  const pr = d.pricing;
  return `<form class="panel" id="gs-form" novalidate><h3>Make a group checkout link</h3>
    <p class="muted" style="margin:0 0 10px;font-size:14.5px">Fill this in, then send the link to the group's coordinator. They pay on a secure Stripe page, and the site sets up their group right away${owner ? '' : ' with you as their instructor'}.</p>
    ${groups.length ? `<div class="field"><label for="gs-kind">This link is for</label><select id="gs-kind"><option value="">A new group</option>${groups.filter(g => !g.closed).map(g => `<option value="${esc(g.code)}" data-seats="${g.seats}"${pre.addTo === g.code ? ' selected' : ''}>More seats for ${esc(g.org)} (now ${g.seats})</option>`).join('')}</select></div>` : ''}
    <div class="inline" id="gs-neworg"><div class="field"><label for="gs-org">Organization</label><input id="gs-org" maxlength="120" value="${esc(pre.org || '')}"></div></div>
    <div class="inline"><div class="field"><label for="gs-cname">Coordinator name</label><input id="gs-cname" maxlength="80" value="${esc(pre.name || '')}"></div>
      <div class="field"><label for="gs-email">Coordinator email</label><input id="gs-email" type="email" maxlength="200" value="${esc(pre.email || '')}"><span class="hint">Stripe sends the receipt here.</span></div></div>
    <div class="inline"><div class="field"><label for="gs-seats" id="gs-seatsl">How many people?</label><input id="gs-seats" type="number" min="1" max="1000" inputmode="numeric" style="max-width:9em" value="${pre.seats || ''}"></div>
      ${owner ? `<div class="field"><label for="gs-per">Quoted price per person <span class="muted">(optional, for ${pr.quoteMin}+ people)</span></label><input id="gs-per" inputmode="decimal" style="max-width:9em" placeholder="$"></div>` : ''}</div>
    <p id="gs-price" class="gs-price" aria-live="polite"></p>
    <input type="hidden" id="gs-req" value="${pre.requestId || ''}">
    <div class="row" style="margin-top:6px"><button class="btn primary" type="submit">Make checkout link</button></div><div id="gs-out"></div></form>`;
}
function gsOrdersHtml(d, owner) {
  const open = d.orders.filter(o => o.status === 'open'), paid = d.orders.filter(o => o.status === 'paid');
  const row = o => `<tr><td><b>${esc(o.org)}</b>${o.addTo ? ' <span class="chip">More seats</span>' : ''}<br><span class="muted" style="font-size:13px">${esc(o.contactName || '')} ${esc(o.contactEmail || '')}</span></td>
    <td class="num"><b>${o.seats}</b><br><span class="muted" style="font-size:13px">${usd2(o.perSeat)} each</span></td><td class="num">${usd2(o.total)}<br><span class="muted" style="font-size:13px">plus any tax</span></td>
    ${owner ? `<td>${esc(o.instructor || '')}</td>` : ''}
    <td>${o.status === 'paid' ? `${o.refunded ? '<span class="chip bad">Refunded</span>' : `<span class="chip good">Paid ${fmtDate(o.paidAt)}</span>`}${o.groupCode ? `<br><span class="codebox">${esc(o.groupCode)}</span>` : ''}` : `<span class="chip warn">Waiting for payment</span><br><span class="muted" style="font-size:13px">Made ${fmtDate(o.createdAt)}</span>`}</td>
    <td><div class="row" style="gap:6px">${o.status === 'open' ? `<button class="btn smallbtn primary" type="button" data-gscopy="${esc(o.link)}">Copy link</button><a class="btn smallbtn" href="${esc(o.link)}" target="_blank" rel="noopener">Open</a><button class="btn smallbtn danger" type="button" data-gscancel="${o.id}">Cancel</button>` : `<a class="btn smallbtn" href="${esc(o.link)}" target="_blank" rel="noopener">Coordinator page</a>`}</div></td></tr>`;
  const table = (list, h) => list.length ? `<h3 style="margin:18px 0 6px">${h}</h3><div class="table-wrap"><table class="dtable stack"><thead><tr><th>Organization</th><th class="num">People</th><th class="num">Total</th>${owner ? '<th>Made by</th>' : ''}<th>Status</th><th></th></tr></thead><tbody>${list.map(row).join('')}</tbody></table></div>` : '';
  return table(open, 'Checkout links waiting for payment') + table(paid, 'Paid group checkouts');
}
function gsBind(root, d, groups, owner, reload) {
  const pr = d.pricing, f = $('gs-form'); if (!f) return;
  const kind = () => $('gs-kind') ? $('gs-kind').value : '';
  const price = () => { const out = $('gs-price'), n = parseInt($('gs-seats').value, 10), k = kind(), opt = k ? $('gs-kind').selectedOptions[0] : null;
    $('gs-neworg').hidden = !!k; $('gs-seatsl').textContent = k ? 'How many seats to add?' : 'How many people?';
    if (!(n >= 1)) { out.textContent = ''; return; }
    const total = k ? +opt.dataset.seats + n : n, q = owner && $('gs-per') && $('gs-per').value.trim() ? parseFloat($('gs-per').value.replace(/[$,]/g, '')) : null;
    if (!owner && !k && n < pr.min) { out.innerHTML = `<span class="msg warn" style="display:inline-block;margin:0">Group prices start at ${pr.min} people.</span>`; return; }
    if (!owner && total >= pr.quoteMin) { out.innerHTML = `<span class="msg warn" style="display:inline-block;margin:0">Groups of ${pr.quoteMin} or more are priced by quote. Ask the course owner.</span>`; return; }
    const per = q != null && q > 0 ? q : gsPerSeat(pr, total);
    out.innerHTML = `<b>$${per.toFixed(per % 1 ? 2 : 0)}</b> per person × ${n} = <b>$${(per * n).toLocaleString('en-US', { minimumFractionDigits: per % 1 ? 2 : 0, maximumFractionDigits: 2 })}</b>, plus any sales tax Stripe adds at checkout.${k ? ` Price for a group of ${total}.` : ''}`; };
  ['gs-seats', 'gs-per'].forEach(id => { if ($(id)) $(id).oninput = price; }); if ($('gs-kind')) $('gs-kind').onchange = price; price();
  f.onsubmit = async e => { e.preventDefault(); const out = $('gs-out');
    try { const r = await api('/my-groups/orders', { body: { org: $('gs-org').value, contactName: $('gs-cname').value, contactEmail: $('gs-email').value, seats: $('gs-seats').value, addTo: kind() || null, perSeat: $('gs-per') ? $('gs-per').value : null, requestId: $('gs-req').value || null } });
      const msg = `Here is the secure checkout link for ${r.addTo ? `${r.seats} more seat${r.seats === 1 ? '' : 's'} for ${r.org}` : `${r.org}'s ${CONFIG.schoolName} group (${r.seats} people)`}: ${r.link}\n\nIt shows the price (${usd2(r.perSeat)} per person, ${usd2(r.total)} plus any sales tax) and opens a Stripe checkout. As soon as it is paid, the same page gives you your group link to share with your people and a private group leader link to follow their progress.`;
      out.innerHTML = `<div class="msg ok" style="margin-top:10px"><b>Checkout link ready.</b> Send it to the coordinator. It keeps working until it is paid or you cancel it.
        <p class="row" style="gap:8px;margin:8px 0 0"><code class="sel">${esc(r.link)}</code></p><div class="row" style="gap:8px;margin-top:8px"><button class="btn smallbtn primary" type="button" id="gs-c1">Copy link</button><button class="btn smallbtn" type="button" id="gs-c2">Copy a message with the link</button></div></div>`;
      $('gs-c1').onclick = ev => copy(r.link, ev.currentTarget); $('gs-c2').onclick = ev => copy(msg, ev.currentTarget);
      const ob = $('gs-orders'); if (ob) { const d2 = await api('/my-groups'); d.orders = d2.orders; ob.innerHTML = gsOrdersHtml(d, owner); gsBindOrders(root, d, owner, reload); }
    } catch (err) { errorBox(out, err.message); } };
  gsBindOrders(root, d, owner, reload);
}
function gsBindOrders(root, d, owner, reload) {
  root.querySelectorAll('[data-gscopy]').forEach(b => b.onclick = () => copy(b.dataset.gscopy, b));
  root.querySelectorAll('[data-gscancel]').forEach(b => b.onclick = async () => { if (!b.dataset.arm) { b.dataset.arm = 1; b.textContent = 'Confirm cancel'; return; }
    try { await api(`/my-groups/orders/${b.dataset.gscancel}/cancel`, { body: {} }); reload(); } catch (e) { alert(e.message); } });
}
async function vMyGroups(pre) {
  app.innerHTML = '<p class="loading">Loading your groups…</p>';
  const d = await api('/my-groups'), pr = d.pricing;
  const reqNew = d.requests.filter(r => r.status === 'new');
  app.innerHTML = `<div class="eyebrow">Instructors</div><h1>Groups</h1>
    <p class="muted" style="max-width:70ch">Sell group access to a company, agency, school, or club. Make a checkout link here and send it to the group's coordinator. When they pay, the site makes their group link and a private group leader link, everyone who joins with it becomes your student, and the sale is credited to you like a sale through your share link (see Share kit for your commissions). Prices: ${pr.tiers.map(t => `${t.min}–${t.max} people $${t.perSeat} each`).join(' · ')}. For ${pr.quoteMin} or more people, ask the course owner for a quote.</p>
    ${d.open ? '' : '<div class="msg warn">Group checkout links open when course sales are live.</div>'}
    ${d.requests.length ? `<h2 class="ref-h">Requests from your share link${reqNew.length ? ` <span class="chip warn">${reqNew.length} new</span>` : ''}</h2>
      <p class="muted" style="margin-top:0;font-size:14.5px">These people asked for group access on the Group pricing page after coming through your link.</p>
      <div class="table-wrap"><table class="dtable stack"><thead><tr><th>Organization</th><th>Contact</th><th class="num">People</th><th>Message</th><th></th></tr></thead><tbody>${d.requests.map(r => `<tr class="${r.status === 'done' ? 'muted' : ''}"><td><b>${esc(r.org)}</b><br><span class="muted" style="font-size:13px">${fmtDate(r.created_at)}</span></td>
        <td>${esc(r.name)}<br><a href="mailto:${esc(r.email)}">${esc(r.email)}</a>${r.phone ? '<br>' + esc(r.phone) : ''}</td><td class="num"><b>${r.seats}</b><br><span class="muted" style="font-size:13px">${r.quote ? 'by quote' : '$' + r.perSeat + ' each'}</span></td>
        <td style="max-width:28ch;font-size:14px">${esc(r.message || '')}</td><td>${r.status === 'new' && !r.quote && d.open ? `<button class="btn smallbtn primary" type="button" data-gsreq="${r.id}">Make checkout link</button>` : r.status === 'done' ? '<span class="chip good">Handled</span>' : r.quote ? '<span class="muted" style="font-size:13px">Ask the course owner for a quote</span>' : ''}</td></tr>`).join('')}</tbody></table></div>` : ''}
    ${d.open ? gsFormHtml(d, d.groups, false, pre || {}) : ''}
    <div id="gs-orders">${gsOrdersHtml(d, false)}</div>
    <h2 class="ref-h">Your groups</h2>
    ${d.groups.length ? `<div class="table-wrap"><table class="dtable stack"><thead><tr><th>Group</th><th class="num">Seats</th><th>Links to send the coordinator</th></tr></thead><tbody>${d.groups.map(g => `<tr><td><b>${esc(g.org)}</b>${g.closed ? ' <span class="chip">Closed</span>' : ''}<br><span class="muted" style="font-size:13px">${fmtDate(g.createdAt)} · <span class="codebox">${esc(g.code)}</span></span></td>
      <td class="num"><b>${g.used}</b> of ${g.seats}<br><span class="muted" style="font-size:13px">${Math.max(0, g.seats - g.used)} left</span></td>
      <td><div class="row" style="gap:6px"><button class="btn smallbtn" type="button" data-gscopy="${esc(g.joinLink)}">Copy group link</button>${g.leaderLink ? `<button class="btn smallbtn" type="button" data-gscopy="${esc(g.leaderLink)}">Copy leader link</button><a class="btn smallbtn" href="${esc(g.leaderLink)}" target="_blank" rel="noopener">Open leader view</a>` : ''}${!g.closed && d.open ? `<button class="btn smallbtn" type="button" data-gsadd="${esc(g.code)}">Add seats</button>` : ''}</div></td></tr>`).join('')}</tbody></table></div>
      <p class="muted" style="font-size:13.5px">The group link is for the people in the group. The leader link shows everyone's progress, so send it only to the coordinator.</p>` : '<div class="empty">No groups yet. When a coordinator pays your checkout link, their group shows up here.</div>'}`;
  const reload = () => vMyGroups();
  gsBind(app, d, d.groups, false, reload);
  app.querySelectorAll('[data-gsreq]').forEach(b => b.onclick = () => { const r = d.requests.find(x => x.id === +b.dataset.gsreq); vMyGroups({ org: r.org, name: r.name, email: r.email, seats: r.seats, requestId: r.id }).then(() => $('gs-form').scrollIntoView({ behavior: 'smooth', block: 'start' })); });
  app.querySelectorAll('[data-gsadd]').forEach(b => b.onclick = () => { $('gs-kind').value = b.dataset.gsadd; $('gs-kind').onchange(); $('gs-form').scrollIntoView({ behavior: 'smooth', block: 'start' }); $('gs-seats').focus(); });
}
/* ---------------- public: a group's private checkout page ---------------- */
async function showGroupPay(token, session) {
  publicChrome(''); window.scrollTo(0, 0);
  app.innerHTML = '<p class="loading">Loading your checkout…</p>';
  let d; try { d = await api('/gpay/' + token + (session ? '?session=' + encodeURIComponent(session) : '')); }
  catch (e) { app.innerHTML = `<section class="auth"><div class="logo-card">${brandLogo('', esc(CONFIG.schoolName))}</div><h1>Link not valid</h1><p class="sub">${esc(e.message)}</p></section>`; return; }
  const who = d.instructor ? esc(d.instructor) : 'your instructor', money = c => '$' + (c / 100).toLocaleString('en-US', { minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 });
  if (d.status === 'canceled') { app.innerHTML = `<section class="groups gpay"><div class="eyebrow">Group checkout · ${esc(CONFIG.schoolName)}</div><h1>${esc(d.org)}</h1><div class="msg warn">This checkout link was canceled. Ask ${who} for a new one.</div></section>`; return; }
  if (d.status === 'paid') {
    const g = d.group;
    app.innerHTML = `<section class="groups gpay"><div class="eyebrow">Group checkout · ${esc(CONFIG.schoolName)}</div><h1>${esc(d.org)}</h1>
      <div class="msg ok"><b>Payment received. ${d.add ? 'Your new seats are ready.' : 'Your group is ready.'}</b> Stripe emails your receipt. Bookmark this page: it keeps your links.</div>
      ${g ? `<section class="gp-card"><h2>1. Share the group link with your people</h2><p class="muted" style="margin-top:0">Each person opens it, creates their own account, and uses one seat. ${g.used} of ${g.seats} seats used so far.</p>
        <p class="row" style="gap:8px;flex-wrap:wrap"><code class="sel">${esc(g.joinLink)}</code><button class="btn smallbtn primary" type="button" data-gpc="${esc(g.joinLink)}">Copy group link</button></p>
        <p class="muted" style="font-size:14px;margin:0">Or they can sign up with the group code <span class="codebox">${esc(g.code)}</span>.</p></section>
      ${g.leaderLink ? `<section class="gp-card"><h2>2. Keep the group leader link for yourself</h2><p class="muted" style="margin-top:0">It shows each person's lessons and quizzes finished, practice exam scores, who has finished the course, and FAA test results they report. Anyone with it can see that page, so don't share it with the group.</p>
        <p class="row" style="gap:8px;flex-wrap:wrap"><button class="btn smallbtn primary" type="button" data-gpc="${esc(g.leaderLink)}">Copy leader link</button><a class="btn smallbtn" href="${esc(g.leaderLink)}" target="_blank" rel="noopener">Open the leader view</a></p></section>` : ''}
      <p class="muted" style="font-size:14px">Need more seats later? Ask ${who}. Questions? <a href="/#/ask">Ask us</a>.</p>` : `<p class="muted">Your group is being set up. Refresh this page in a minute.</p>`}</section>`;
    app.querySelectorAll('[data-gpc]').forEach(b => b.onclick = () => copy(b.dataset.gpc, b)); return;
  }
  app.innerHTML = `<section class="groups gpay"><div class="eyebrow">Group checkout · ${esc(CONFIG.schoolName)}</div><h1>${esc(d.org)}</h1>
    <p class="lead">${d.add ? `${d.seats} more seat${d.seats === 1 ? '' : 's'} for your ${esc(CONFIG.schoolName)} group.` : `Group access to ${esc(CONFIG.schoolName)}, the online ground school for the FAA Part 107 knowledge test, for ${d.seats} people.`}${d.instructor ? ` Set up by ${esc(d.instructor)}.` : ''}</p>
    ${session ? '<div class="msg warn">We have not seen your payment go through yet. If you just paid, refresh this page in a minute. Otherwise, use the button below to try again.</div>' : ''}
    <div class="grid2 gp-top"><section class="gp-card"><h2>Your price</h2>
      <table class="dtable"><tbody><tr><td>Per person</td><td class="num"><b>${money(d.perSeat)}</b>${d.perSeat < d.regular ? ` <span class="muted" style="font-size:13px">(regular ${money(d.regular)})</span>` : ''}</td></tr><tr><td>People</td><td class="num">${d.seats}</td></tr><tr><td><b>Total</b></td><td class="num"><b>${money(d.total)}</b></td></tr></tbody></table>
      <p class="muted" style="font-size:13.5px;margin:6px 0 12px">Any sales tax is added at checkout. Payment is handled by Stripe, which emails your receipt.</p>
      ${d.open ? '<button class="btn primary big" type="button" id="gp-pay">Pay securely with Stripe</button><div id="gp-payout"></div>' : '<div class="msg warn">Course sales are not open right now.</div>'}</section>
    <section class="gp-card"><h2>What happens next</h2><ol class="gp-steps">
      <li><b>Pay</b> on Stripe's secure checkout page.</li>
      <li><b>Come right back here</b> for ${d.add ? 'your updated group' : 'your group link'}. Share it with your people: each person creates their own account and uses one seat.</li>
      <li><b>Follow their progress</b> with your private group leader link: lessons and quizzes finished, practice exam scores, who has finished, and FAA test results they report.</li></ol>
      <p class="muted" style="font-size:13.5px;margin:8px 0 0">Everyone gets the full course with access that doesn't expire. Refunds follow the ${d.refundDays}-day rule in our <a href="/terms" target="_blank" rel="noopener">Terms</a>, for seats no one has used yet.</p></section></div></section>`;
  if ($('gp-pay')) $('gp-pay').onclick = async e => { const b = e.currentTarget; b.disabled = true; b.textContent = 'Opening checkout…';
    try { const r = await api(`/gpay/${token}/checkout`, { body: {} }); location.href = r.url; } catch (err) { b.disabled = false; b.textContent = 'Pay securely with Stripe'; errorBox($('gp-payout'), err.message); } };
}
const SOCIAL_FORMATS = { post: ['Instagram or Facebook post', '1080 × 1350, portrait'], story: ['Story or Reel cover', '1080 × 1920, full screen'], wide: ['Link image for Facebook, X, or LinkedIn', '1200 × 630, wide'] };
const SOCIAL_HEADLINES = [['Pass your private', 'pilot written.'], ['Know the airplane.', 'Know the rules.'], ['Study on your phone.', 'Test when ready.'], ['Built on the FAA', 'test standard.']];
const SOCIAL_DESIGNS = [['light', 'Light'], ['dark', 'Dark'], ['blue', 'Blue'], ['chart', 'Sectional chart'], ['split', 'Split'], ['scan', 'Big QR code']];
let SOCIAL_LIB = null;
function loadSocial() {
  if (window.SocialPosts) return Promise.resolve(window.SocialPosts);
  return SOCIAL_LIB || (SOCIAL_LIB = new Promise((ok, no) => { const sc = document.createElement('script'); sc.src = '/social.js'; sc.onload = () => ok(window.SocialPosts); sc.onerror = no; document.head.appendChild(sc); }));
}
const loadImg = src => new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = src; });
async function socialPosts(d, m, file) {
  const box = $('sk-soc'); if (!box) return;
  const [lib, light, dark] = await Promise.all([loadSocial(), loadImg('/brand/certificate-logo.png'), loadImg('/brand/certificate-logo-dark.png')]);
  const n = CONFIG.counts || {}, qn = n.questions ? Math.floor(n.questions / 10) * 10 + '+' : '500+';
  const st = { theme: 'light', head: 0 };
  const spec = format => ({ format, theme: st.theme, headline: SOCIAL_HEADLINES[st.head], short: d.link.replace(/^https?:\/\//, '').replace(/\/$/, ''), qr: m, name: d.name || '', logos: { light, dark },
    feats: [`${n.lessons || ''} lessons built on the FAA's Private Pilot ACS`, `${qn} practice questions, with FAA test figures`, 'Timed 60-question practice exams'] });
  const paint = () => Promise.all([...box.querySelectorAll('canvas[data-skf]')].map(cv => lib.draw(cv, spec(cv.dataset.skf))));
  const blob = k => new Promise(ok => box.querySelector(`canvas[data-skf="${k}"]`).toBlob(ok, 'image/png'));
  const name = k => `${file}-${k}-${st.theme}.png`;
  $('sk-design').onchange = e => { st.theme = e.target.value; paint(); };
  $('sk-head').onchange = e => { st.head = +e.target.value; paint(); };
  box.querySelectorAll('[data-skdl]').forEach(b => b.onclick = async () => { const u = URL.createObjectURL(await blob(b.dataset.skdl)); saveFile(name(b.dataset.skdl), u); setTimeout(() => URL.revokeObjectURL(u), 4000); });
  box.querySelectorAll('[data-sksh]').forEach(b => b.onclick = async () => { const f = new File([await blob(b.dataset.sksh)], name(b.dataset.sksh), { type: 'image/png' });
    if (navigator.canShare({ files: [f] })) navigator.share({ files: [f], text: ($('sk-msg') || {}).value || d.link }).catch(() => {}); else alert('Your browser can\'t share images. Use Download instead.'); });
  await paint();
}
function printKit(kind, d, svg) {
  const logo = location.origin + '/brand/certificate-logo-dark.png', short = d.link.replace(/^https?:\/\//, '');
  const n = CONFIG.counts || {};
  // Background art: a stylized sectional chart (contour lines, a Class C ring, a dashed Class D ring).
  const art = `<svg class="art" viewBox="0 0 850 520" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <g fill="none" stroke="#2a4a6b" stroke-width="2" opacity=".55"><path d="M-20 120C120 80 220 160 380 120S640 40 870 90"/><path d="M-20 200C140 160 250 240 420 200S660 120 870 170"/><path d="M-20 290C160 250 280 330 460 290S700 210 870 260"/><path d="M-20 380C150 350 300 420 480 380S720 300 870 350"/><path d="M-20 470C170 440 320 500 500 470S740 400 870 440"/></g>
    <circle cx="720" cy="200" r="160" fill="none" stroke="#c05aa0" stroke-width="7" opacity=".85"/><circle cx="720" cy="200" r="80" fill="none" stroke="#c05aa0" stroke-width="7" opacity=".85"/>
    <g fill="#c05aa0" font-family="Helvetica,Arial,sans-serif" font-weight="700" opacity=".95"><text x="590" y="130" font-size="28">40</text><rect x="586" y="137" width="40" height="3"/><text x="590" y="168" font-size="28">12</text></g>
    <circle cx="775" cy="420" r="62" fill="none" stroke="#5aa9ee" stroke-width="5" stroke-dasharray="14 10" opacity=".9"/>
    <g fill="#5aa9ee" font-family="Helvetica,Arial,sans-serif" font-weight="700"><rect x="744" y="400" width="62" height="40" fill="none" stroke="#5aa9ee" stroke-width="3" stroke-dasharray="6 4"/><text x="753" y="430" font-size="26">-28</text></g>
    <path d="M520 525C550 505 580 485 605 465" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="4 10" stroke-linecap="round" opacity=".7"/></svg>`;
  const feat = (icon, t, s2) => `<div class="f"><div class="fi">${icon}</div><div><b>${t}</b><span>${s2}</span></div></div>`;
  const I = p => `<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
  const body = `<div class="sheet">
    <div class="top">${art}<div class="topin"><img class="lg" src="${logo}" alt="${esc(CONFIG.schoolName)}">
      <div class="kick">FAA PRIVATE PILOT TEST PREP</div><h1>Pass your<br>private pilot <span>written.</span></h1>
      <p class="lead">Online ground school for the FAA private pilot knowledge test. Study on your phone, at your own pace.</p></div></div>
    <div class="band"><div><b>${n.lessons || ''}</b><span>lessons</span></div><div><b>${n.questions ? Math.floor(n.questions / 50) * 50 + '+' : '500+'}</b><span>practice questions</span></div><div><b>60</b><span>question practice exams</span></div><div><b>∞</b><span>access</span></div></div>
    <div class="bottom"><div class="feats">
      ${feat(I('<path d="M4 4h16v16H4z"/><path d="M4 10h16M10 4v16"/>'), 'Real FAA figures', 'The testing supplement charts you get on test day')}
      ${feat(I('<path d="M9 11l3 3 8-8"/><path d="M20 12v7a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h11"/>'), 'Built on the FAA test standard', 'Every lesson and question follows the Private Pilot ACS')}
      ${feat(I('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/>'), 'Practice like test day', 'Timed 60-question exams that score like your FAA test report')}
      ${feat(I('<path d="M4 19V5l8 4 8-4v14l-8 4z"/>'), 'Ask an instructor', 'Questions answered from the end of any lesson')}
      </div>
      <div class="qrcard"><div class="qt">Scan to see<br><b>the course</b></div><div class="q">${svg}</div><div class="u">${esc(short)}</div>${d.name ? `<div class="by">Recommended by<br><b>${esc(d.name)}</b></div>` : ''}</div></div>
    <div class="fine">Not affiliated with or endorsed by the FAA. Completing the course does not guarantee a passing score on the FAA knowledge test.</div></div>`;
  const css = `@page{size:letter;margin:0}*{box-sizing:border-box}html,body{margin:0}body{font-family:"Helvetica Neue",Helvetica,Arial,sans-serif;color:#0B2440;-webkit-print-color-adjust:exact;print-color-adjust:exact;background:#fff}
    .note{position:fixed;top:8px;left:8px;right:8px;background:#FFF4D6;padding:8px 12px;border-radius:6px;font-size:13px;z-index:9}@media print{.note{display:none}}
    .sheet{width:8.5in;height:11in;position:relative;overflow:hidden;display:flex;flex-direction:column;background:#fff}
    .top{position:relative;height:5.3in;background:linear-gradient(160deg,#0a1830 0%,#0d2a4d 55%,#11406f 100%);color:#fff;overflow:hidden}
    .top .art{position:absolute;inset:0;width:100%;height:100%}
    .topin{position:relative;padding:.45in .6in}
    .lg{height:1.35in;display:block}
    .kick{margin-top:.25in;font-weight:800;letter-spacing:.18em;font-size:12pt;color:#5aa9ee}
    h1{margin:.06in 0 .12in;font-size:46pt;line-height:.98;font-weight:900;letter-spacing:-.01em}h1 span{color:#5aa9ee}
    .lead{font-size:14pt;line-height:1.35;max-width:4.4in;margin:0;color:#d6e3f0}
    .band{display:grid;grid-template-columns:repeat(4,1fr);background:#1373BE;color:#fff;text-align:center;padding:.14in .3in}
    .band b{display:block;font-size:24pt;font-weight:900;line-height:1}.band span{font-size:9.5pt;text-transform:uppercase;letter-spacing:.06em;opacity:.95}
    .bottom{flex:1;display:grid;grid-template-columns:1fr 2.75in;gap:.35in;padding:.4in .6in .2in}
    .feats{display:flex;flex-direction:column;gap:.2in;justify-content:center}
    .f{display:flex;gap:.16in;align-items:flex-start}.fi{flex:0 0 .55in;height:.55in;border-radius:.14in;background:linear-gradient(135deg,#1373BE,#0B2440);display:grid;place-items:center}
    .f b{display:block;font-size:14pt;margin-bottom:2px}.f span{font-size:10.5pt;color:#4b5d70;line-height:1.3}
    .qrcard{align-self:center;border-radius:.2in;padding:.2in;text-align:center;background:#fff;border:3px solid #1373BE;box-shadow:0 .08in .25in rgba(11,36,64,.18)}
    .qt{font-size:12pt;line-height:1.2;margin-bottom:.08in}.qt b{font-size:17pt;color:#1373BE}
    .q svg{width:2.15in;height:2.15in;display:block;margin:0 auto}
    .u{font-weight:800;font-size:10.5pt;margin-top:.06in;word-break:break-all}.by{margin-top:.1in;padding-top:.08in;border-top:1px solid #d5dde6;font-size:9.5pt;color:#4b5d70}.by b{font-size:12pt;color:#0B2440}
    .fine{padding:0 .6in .3in;font-size:7.5pt;color:#7a8796;text-align:center}`;
  const w = window.open('', '_blank'); if (!w) { alert('Allow pop-ups for this site to print.'); return; }
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(CONFIG.schoolName)} poster</title><style>${css}</style></head><body><div class="note">Turn on "Background graphics" in the print window so the colors print. The print dialog opens in a moment.</div>${body}<script>window.onload=()=>setTimeout(()=>window.print(),500)<\/script></body></html>`);
  w.document.close();
}

/* ---------------- student voice: reviews after passing, end-of-course survey ---------------- */
function voiceCards() {
  const v = ME.voice || {}, t = v.testimonial, done = !!(ME.progress && (ME.progress.eligible || ME.progress.certificate));
  let h = '';
  if (ME.user.faaResult === 'passed') h += t
    ? `<section class="review-card quiet voice-card"><div><h3>Thanks for your review</h3><p class="muted">${t.status === 'approved' ? 'It has been approved.' : t.status === 'hidden' ? 'It is not being shown.' : 'It is waiting for review.'} You gave the course ${'★'.repeat(t.rating)}${'☆'.repeat(5 - t.rating)}.</p></div><button class="btn" type="button" data-voice="story">Edit my review</button></section>`
    : `<section class="review-card voice-card"><div><div class="eyebrow">You passed!</div><h3>Share your story</h3><p class="muted">Tell future students how ${esc(CONFIG.schoolName)} helped. It takes two minutes, and you choose how your name is shown.</p></div><button class="btn primary" type="button" data-voice="story">Leave a review</button></section>`;
  if (done || ME.user.faaResult) h += v.survey
    ? ''
    : `<section class="review-card quiet voice-card"><div><h3>Tell us about the course</h3><p class="muted">A two-minute survey about what worked and what didn't. Your answers help us improve the course.</p></div><button class="btn" type="button" data-voice="survey">Take the survey</button></section>`;
  return h ? `<div class="home-req">${h}</div>` : '';
}
async function vStory() {
  app.innerHTML = '<p class="loading">Loading…</p>';
  if (ME.user.faaResult !== 'passed') { app.innerHTML = `<section class="auth" style="margin-top:0"><h1>Reviews open after you pass</h1><p class="sub">Report your FAA test result on the Study page first.</p><button class="btn" type="button" id="st-back">Study page</button></section>`; $('st-back').onclick = () => go('home'); return; }
  const t = (await api('/testimonial')).testimonial || {};
  const parts = ME.user.name.trim().split(/\s+/), fi = parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0]}.` : parts[0];
  const style = t.name_style || 'first_initial';
  app.innerHTML = `<section class="auth" style="margin-top:0;max-width:640px"><div class="eyebrow">You passed the FAA knowledge test</div><h1>Share your story</h1>
    <p class="sub">How did ${esc(CONFIG.schoolName)} help you get ready? Your review helps people decide whether this course is right for them.</p>
    <form class="form" id="sf" novalidate>
      <fieldset class="field" style="border:0;padding:0;margin:0 0 12px"><legend><b>Your rating</b></legend><div class="stars" role="radiogroup">${[1, 2, 3, 4, 5].map(n => `<label><input type="radio" name="sr" value="${n}" ${t.rating === n ? 'checked' : ''}><span aria-hidden="true">★</span><span class="sr-only">${n} star${n > 1 ? 's' : ''}</span></label>`).join('')}</div></fieldset>
      <div class="field"><label for="sf-body">Your review</label><textarea id="sf-body" rows="6" maxlength="1500" style="font:inherit;width:100%;padding:10px 12px;border:1px solid var(--line);border-radius:8px;background:var(--paper);color:var(--ink)" placeholder="What helped most? How did the FAA test go?">${esc(t.body || '')}</textarea><span class="hint">Please write about your own experience. We don't edit reviews; we only choose whether to show them.</span></div>
      <fieldset class="field" style="border:0;padding:0"><legend><b>Show my name as</b></legend>
        <label class="check"><input type="radio" name="sn" value="first_initial" ${style === 'first_initial' ? 'checked' : ''}> <span>${esc(fi)}</span></label>
        <label class="check"><input type="radio" name="sn" value="full" ${style === 'full' ? 'checked' : ''}> <span>${esc(ME.user.name)}</span></label>
        <label class="check"><input type="radio" name="sn" value="anonymous" ${style === 'anonymous' ? 'checked' : ''}> <span>Don't show my name</span></label></fieldset>
      <div class="field"><label for="sf-loc">Where you're from <span class="muted">(optional)</span></label><input id="sf-loc" maxlength="60" placeholder="For example Knoxville, TN" value="${esc(t.location || '')}"></div>
      <div class="field terms-box"><label class="check"><input id="sf-ok" type="checkbox" ${t.consent ? 'checked' : ''}> <span>${esc(CONFIG.schoolName)} may show my review, rating, name as chosen above, and location on its website and in its advertising. I can ask for it to be removed at any time.</span></label><span class="hint">Without this, your review is only seen by the course team.</span></div>
      <div id="sf-msg"></div><div class="row" style="gap:8px"><button class="btn primary" type="submit">${t.body ? 'Update my review' : 'Send my review'}</button>${t.body ? '<button class="btn danger" type="button" id="sf-del">Delete my review</button>' : ''}<button class="btn" type="button" id="sf-back">Study page</button></div></form></section>`;
  $('sf-back').onclick = () => go('home');
  if ($('sf-del')) $('sf-del').onclick = async () => { await api('/testimonial/delete', { body: {} }); await refreshMe(); go('home'); };
  $('sf').onsubmit = async e => { e.preventDefault(); const msg = $('sf-msg'); errorBox(msg, '');
    const r = app.querySelector('input[name="sr"]:checked'), sn = app.querySelector('input[name="sn"]:checked');
    if (!r) return errorBox(msg, 'Choose a star rating.');
    try { await api('/testimonial', { body: { rating: +r.value, body: $('sf-body').value, nameStyle: sn ? sn.value : 'first_initial', location: $('sf-loc').value, consent: $('sf-ok').checked } });
      await refreshMe(); app.innerHTML = `<section class="auth" style="margin-top:0"><h1>Thank you!</h1><p class="sub">Your review was sent. Congratulations again on passing.</p><button class="btn primary" type="button" id="sf-done">Study page</button></section>`; $('sf-done').onclick = () => go('home');
    } catch (err) { errorBox(msg, err.message); } };
}
async function vSurvey() {
  app.innerHTML = '<p class="loading">Loading…</p>';
  const v = (await api('/survey')).survey || {};
  let prev = []; try { prev = JSON.parse(v.helpful || '[]'); } catch {}
  const scale = (name, lo, hi, cur, loL, hiL) => `<div class="sv-scale" role="radiogroup">${Array.from({ length: hi - lo + 1 }, (_, i) => lo + i).map(n => `<label><input type="radio" name="${name}" value="${n}" ${cur === n ? 'checked' : ''}><span>${n}</span></label>`).join('')}</div><div class="sv-ends"><span>${loL}</span><span>${hiL}</span></div>`;
  const parts = ['Lessons', 'Check yourself questions', 'Section quizzes', 'Practice exams', 'Flashcards', 'Chart figures and the ruler', 'Weak spots and deep dives', 'Asking an instructor', 'FAA test and IACRA guide', 'Beyond the test extras'];
  app.innerHTML = `<section class="auth survey" style="margin-top:0;max-width:680px"><div class="eyebrow">End of course</div><h1>Course survey</h1>
    <p class="sub">About two minutes. Only the first and last rating questions are required.</p>
    <form class="form" id="svf" novalidate>
      <fieldset class="sv-q"><legend>Overall, how would you rate the course? <span class="sv-req">*</span></legend>${scale('overall', 1, 5, v.overall, 'Poor', 'Excellent')}</fieldset>
      <fieldset class="sv-q"><legend>How ready did you feel for the FAA knowledge test?</legend>${scale('prepared', 1, 5, v.prepared, 'Not ready', 'Very ready')}</fieldset>
      <fieldset class="sv-q"><legend>How easy was the course to use?</legend>${scale('ease', 1, 5, v.ease, 'Hard', 'Very easy')}</fieldset>
      <fieldset class="sv-q"><legend>About how many hours did you study in total?</legend><select id="sv-hours"><option value="">Choose…</option>${['Under 5', '5 to 10', '10 to 20', '20 to 40', 'Over 40'].map(o => `<option ${v.hours === o ? 'selected' : ''}>${o}</option>`).join('')}</select></fieldset>
      <fieldset class="sv-q"><legend>Which parts helped you most? Pick any.</legend><div class="sv-multi">${parts.map(o => `<label class="check"><input type="checkbox" value="${esc(o)}" ${prev.includes(o) ? 'checked' : ''}> <span>${esc(o)}</span></label>`).join('')}</div></fieldset>
      <fieldset class="sv-q"><legend>What should we improve?</legend><textarea id="sv-imp" rows="3" maxlength="2000">${esc(v.improve || '')}</textarea></fieldset>
      <fieldset class="sv-q"><legend>How likely are you to recommend ${esc(CONFIG.schoolName)} to a friend? <span class="sv-req">*</span></legend>${scale('nps', 0, 10, v.nps, 'Not likely', 'Very likely')}</fieldset>
      <fieldset class="sv-q"><legend>Anything else?</legend><textarea id="sv-extra" rows="3" maxlength="2000">${esc(v.extra || '')}</textarea></fieldset>
      <div id="sv-msg"></div><div class="row" style="gap:8px"><button class="btn primary" type="submit">${v.created_at ? 'Update my answers' : 'Send survey'}</button><button class="btn" type="button" id="sv-back">Study page</button></div></form></section>`;
  $('sv-back').onclick = () => go('home');
  const val = n => { const r = app.querySelector(`input[name="${n}"]:checked`); return r ? +r.value : null; };
  $('svf').onsubmit = async e => { e.preventDefault(); const msg = $('sv-msg'); errorBox(msg, '');
    if (val('overall') == null || val('nps') == null) return errorBox(msg, 'Answer the overall rating and the recommend question.');
    try { await api('/survey', { body: { overall: val('overall'), prepared: val('prepared'), ease: val('ease'), nps: val('nps'), hours: $('sv-hours').value, helpful: [...app.querySelectorAll('.sv-multi input:checked')].map(x => x.value), improve: $('sv-imp').value, extra: $('sv-extra').value } });
      await refreshMe(); app.innerHTML = `<section class="auth" style="margin-top:0"><h1>Thank you!</h1><p class="sub">Your answers help us make the course better.</p><button class="btn primary" type="button" id="sv-done">Study page</button></section>`; $('sv-done').onclick = () => go('home');
    } catch (err) { errorBox(msg, err.message); } };
}
async function vReviews() {
  app.innerHTML = '<p class="loading">Loading…</p>';
  const tab = S.rtab || 'reviews';
  const head = `<div class="eyebrow">Super instructor</div><h1>Reviews and survey</h1><div class="subtabs" role="tablist"><button type="button" role="tab" data-rt="reviews" aria-selected="${tab === 'reviews'}">Student reviews</button><button type="button" role="tab" data-rt="survey" aria-selected="${tab === 'survey'}">Survey results</button></div>`;
  if (tab === 'reviews') {
    const d = await api('/reviews/admin'), stars = n => '★'.repeat(n) + '☆'.repeat(5 - n);
    app.innerHTML = head + `<p class="muted" style="max-width:70ch">Reviews from students who reported passing the FAA test. Only reviews whose writer agreed to share them can be approved, and only approved ones appear on the start page. Use them in other advertising only as written, with the name shown as the student chose, and remove any the student asks you to.</p>
      ${d.testimonials.length ? d.testimonials.map(t => `<div class="fbitem"><div class="row" style="justify-content:space-between;gap:8px"><span><span class="stars-ro">${stars(t.rating)}</span> <b>${esc(t.shownAs)}</b>${t.location ? ', ' + esc(t.location) : ''} <span class="muted" style="font-size:13px">(${esc(t.name)}, ${esc(t.email)})</span></span>
        <span>${t.status === 'approved' ? '<span class="chip good">Approved</span>' : t.status === 'hidden' ? '<span class="chip">Hidden</span>' : '<span class="chip warn">Waiting</span>'} ${t.consent ? '<span class="chip read">May be shared</span>' : '<span class="chip bad">Private: not for advertising</span>'}</span></div>
        <p style="white-space:pre-wrap;margin:8px 0">${esc(t.body)}</p><div class="row" style="gap:6px"><span class="muted" style="font-size:13px">${fmtDate(t.updated_at)}</span>
        ${t.status !== 'approved' && t.consent ? `<button class="btn smallbtn primary" type="button" data-ra="${t.id}" data-act="approve">Approve for site and ads</button>` : ''}${t.status !== 'hidden' ? `<button class="btn smallbtn" type="button" data-ra="${t.id}" data-act="hide">Hide</button>` : `<button class="btn smallbtn" type="button" data-ra="${t.id}" data-act="pending">Move to waiting</button>`}
        ${t.consent && t.status === 'approved' ? `<button class="btn smallbtn" type="button" data-rcopy="${t.id}">Copy for an ad</button>` : ''}</div></div>`).join('') : '<div class="empty">No reviews yet. Students who report passing see a "Share your story" card on their Study page.</div>'}`;
    app.querySelectorAll('[data-ra]').forEach(b => b.onclick = async () => { try { await api(`/reviews/admin/${b.dataset.ra}/${b.dataset.act}`, { body: {} }); vReviews(); } catch (e) { alert(e.message); } });
    app.querySelectorAll('[data-rcopy]').forEach(b => b.onclick = () => { const t = d.testimonials.find(x => x.id === +b.dataset.rcopy); copy(`"${t.body}" (${stars(t.rating)}) — ${t.shownAs}${t.location ? ', ' + t.location : ''}`, b); });
  } else {
    const d = await api('/survey-results');
    const stat = (v, l, of) => `<div><span class="n">${v == null ? '—' : v + (of ? ' / ' + of : '')}</span><span class="l">${l}</span></div>`;
    app.innerHTML = head + `<p class="muted" style="max-width:70ch">End-of-course survey answers from students (practice students in test mode are left out). ${d.n} response${d.n === 1 ? '' : 's'}.</p>
      <div class="stats" style="max-width:760px;grid-template-columns:repeat(4,1fr)">${stat(d.overall, 'Overall rating', 5)}${stat(d.prepared, 'Felt ready for the test', 5)}${stat(d.ease, 'Easy to use', 5)}${stat(d.nps, `Net Promoter Score (${d.npsN})`)}</div>
      <div class="grid2" style="margin-top:16px"><section class="panel"><h3>Most helpful parts</h3>${d.helpful.length ? `<ul class="plain">${d.helpful.map(([k, n]) => `<li>${esc(k)} <b>${n}</b></li>`).join('')}</ul>` : '<p class="muted">No answers yet.</p>'}</section>
      <section class="panel"><h3>Hours studied</h3>${Object.keys(d.hours).length ? `<ul class="plain">${['Under 5', '5 to 10', '10 to 20', '20 to 40', 'Over 40'].filter(k => d.hours[k]).map(k => `<li>${k} hours <b>${d.hours[k]}</b></li>`).join('')}</ul>` : '<p class="muted">No answers yet.</p>'}</section></div>
      <h3 style="margin-top:18px">Comments</h3>${d.comments.length ? d.comments.map(c => `<div class="fbitem"><div class="muted" style="font-size:13px">${esc(c.name)} · ${fmtDate(c.at)} · overall ${c.overall}/5</div>${c.improve ? `<p style="margin:6px 0"><b>Improve:</b> ${esc(c.improve)}</p>` : ''}${c.extra ? `<p style="margin:6px 0"><b>Anything else:</b> ${esc(c.extra)}</p>` : ''}</div>`).join('') : '<div class="empty">No comments yet.</div>'}
      <p class="muted" style="font-size:13px">Net Promoter Score = percent who answered 9–10 minus percent who answered 0–6 on "How likely are you to recommend…". Survey answers are for improving the course; use reviews, not survey comments, in advertising.</p>`;
  }
  app.querySelectorAll('[data-rt]').forEach(b => b.onclick = () => { S.rtab = b.dataset.rt; vReviews(); });
}

/* ---------------- BEYOND THE TEST: CAP grid system ---------------- */
// Optional; not on the FAA test. Grid rules follow the CAP Mission Pilot and Mission Scanner task guides (sectional grid task):
// 15-minute squares numbered from the northwest corner, west to east, row by row (28 per row on a 448-grid chart),
// quarters A (NW), B (NE), C (SW), D (SE). The worked example uses a made-up chart corner, not real CAP grid numbers.
function vCapGrid() {
  if (S.sec == null) return extraCoursePage('capgrid');
  const Q = [
    ['On a standard 448-grid sectional, which grid is directly below grid 1?', ['29', '2', '17'], 0, 'Each row has 28 grids, so the grid below 1 is 1 + 28 = 29.'],
    ['Which quarter of a grid is the southeast quarter?', ['D', 'B', 'C'], 0, 'A is northwest, B northeast, C southwest, D southeast. Read them like a book: top row A B, bottom row C D.'],
    ['How big is one CAP grid?', ['15 minutes of latitude by 15 minutes of longitude', '1 degree by 1 degree', '15 statute miles on each side, exactly'], 0, 'Each 1-degree block is split into 30-minute squares, and those into 15-minute grids.'],
    ['You are told "Search STL 5D." What does that mean?', ['The southeast quarter of grid 5 on the St. Louis sectional', 'Grid 5D on any chart near St. Louis', 'Five grids southeast of St. Louis'], 0, 'Sectional abbreviation, grid number, then the quarter letter.'],
    ['North to south, about how far is one 15-minute grid?', ['15 nautical miles', '15 kilometers', '7.5 statute miles'], 0, 'One minute of latitude is one nautical mile, so 15 minutes north to south is 15 NM. East to west it is a little less, about 12 NM at 35° N.'],
  ];
  // Worked example on a made-up chart whose northwest corner is 36°00' N, 88°00' W, 28 grids per row.
  const cells = []; for (let r = 0; r < 3; r++) for (let c = 9; c < 12; c++) cells.push({ r, c, n: r * 28 + c + 1 });
  const svg = `<svg class="cg-svg" viewBox="0 0 330 262" role="img" aria-label="Part of a made-up gridded chart: rows 1 to 3 and columns 10 to 12, with grid 39 split into quarters A, B, C, D and a point in quarter B">
    ${cells.map(x => { const X = 15 + (x.c - 9) * 100, Y = 10 + x.r * 76; return `<rect x="${X}" y="${Y}" width="100" height="76" fill="${x.n === 39 ? 'color-mix(in srgb, var(--blue) 10%, transparent)' : 'none'}" stroke="currentColor" stroke-width="1.5"/><text x="${X + 6}" y="${Y + 16}" font-size="13" fill="currentColor">${x.n}</text>`; }).join('')}
    <path d="M165 86V162M115 124H215" stroke="var(--blue)" stroke-dasharray="4 3"/>
    <text x="135" y="113" font-size="13" fill="var(--blue)">A</text><text x="185" y="113" font-size="13" fill="var(--blue)">B</text><text x="135" y="152" font-size="13" fill="var(--blue)">C</text><text x="185" y="152" font-size="13" fill="var(--blue)">D</text>
    <circle cx="198" cy="118" r="5" fill="var(--bad)"/><text x="15" y="257" font-size="11" fill="currentColor" opacity=".7">North is up. Made-up example, not real CAP grid numbers.</text></svg>`;
  app.innerHTML = `<nav class="crumbs"><button type="button" id="back">Study</button><span>/</span><span>Beyond the test</span></nav>
  <header class="lesson-head"><div class="eyebrow">Beyond the test · optional</div><h1>CAP grid system</h1>
  <p class="obj"><b>Not on the FAA Part 107 test.</b> Civil Air Patrol and some search and rescue teams divide sectional charts into numbered grids so a whole search area can be named in a few words. If you fly drones with a SAR team, you may be handed a grid assignment. ${esc(CONFIG.schoolName)} is not affiliated with or endorsed by Civil Air Patrol.</p></header>
  <article class="body usng">
  <h3>How the grids are drawn</h3>
  <p>A sectional chart is divided by its lines of latitude and longitude. Each 1° block is split into four 30-minute squares, and each of those into four <b>15-minute grids</b>, using the 15- and 45-minute lines. A full-size chart that is 4° tall and 7° wide holds 16 rows of 28 grids: <b>448 grids</b>.</p>
  <h3>How they are numbered</h3>
  <p>Numbering starts with <b>grid 1 in the northwest (top-left) corner</b> and runs <b>east</b> across the top row to 28. The next row starts with <b>29 directly below 1</b>, 30 below 2, and so on, row by row down the chart. Charts are different sizes, so their grid totals differ, and where two charts overlap, the western chart's numbers are used. Always number from a gridded chart or your team's grid list rather than counting by hand in the field.</p>
  <h3>Naming a grid, and quarter grids</h3>
  <p>A grid is named by the <b>sectional's abbreviation and the grid number</b>, such as <span class="mono">STL 5</span> for grid 5 on the St. Louis sectional. To be more exact, a grid can be split into four quarters (7.5 minutes on a side), lettered like a page of text:</p>
  <div class="cg-q"><span>A<small>northwest</small></span><span>B<small>northeast</small></span><span>C<small>southwest</small></span><span>D<small>southeast</small></span></div>
  <p>"Search STL 5D" means the southeast quarter of St. Louis grid 5.</p>
  <h3>Worked example</h3>
  <div class="ug-row cg-row">${svg}<div><p>Picture a made-up chart whose northwest corner is 36°00' N, 88°00' W, with 28 grids per row. Where is a point at <b>35°38' N, 85°20' W</b>?</p>
    <ol><li><b>Row:</b> 36°00' − 35°38' = 22' south of the top edge. Rows are 15' tall, so it is in row 2.</li>
    <li><b>Column:</b> 88°00' − 85°20' = 2°40' = 160' east of the left edge. Columns are 15' wide, so it is in column 11.</li>
    <li><b>Grid:</b> (row 2 − 1) × 28 + column 11 = <b>39</b>.</li>
    <li><b>Quarter:</b> grid 39 runs from 35°45' to 35°30' N and 85°30' to 85°15' W. The point is in the north half (above 35°37.5') and the east half (east of 85°22.5'): <b>quarter B</b>, so grid <b>39B</b>.</li></ol></div></div>
  <h3>Grids and your drone</h3>
  <ul><li>A 15-minute grid is about 15 NM north to south and roughly 12 NM east to west at 35° N, far larger than a drone can search. Drone teams usually get a quarter grid or a smaller area inside one.</li>
  <li>Your flight app shows latitude and longitude. Mark the grid's corner coordinates on the map before launch so you know when you reach its edges.</li>
  <li>Teams may also use the U.S. National Grid. Confirm which system and boundaries incident command is using.</li></ul>
  <section class="ug-practice"><h3>Practice <span class="muted" style="font-size:14px;font-weight:500">· not saved, not on the FAA test</span></h3>
    ${Q.map((q, i) => `<div class="ug-q" data-q="${i}"><p class="ug-qt"><b>${i + 1}.</b> ${esc(q[0])}</p><div class="ug-opts">${q[1].map((o, j) => `<button type="button" class="btn ug-o" data-o="${j}">${esc(o)}</button>`).join('')}</div><p class="ug-fb" aria-live="polite"></p></div>`).join('')}</section>
  <p class="deep-src"><b>Read more:</b> Civil Air Patrol Mission Pilot and Mission Scanner task guides (the sectional chart grid task).</p>
  </article>${disclaimer()}`;
  $('back').onclick = () => go('home');
  extraSteps('capgrid');
  bindPractice(Q);
}
function bindPractice(Q) {
  app.querySelectorAll('.ug-q').forEach(div => { const q = Q[+div.dataset.q];
    div.querySelectorAll('.ug-o').forEach(b => b.onclick = () => { const ok = +b.dataset.o === q[2];
      div.querySelectorAll('.ug-o').forEach(x => x.classList.remove('right', 'wrong'));
      b.classList.add(ok ? 'right' : 'wrong');
      div.querySelector('.ug-fb').innerHTML = `<b>${ok ? 'Right.' : 'Not quite.'}</b> ${esc(q[3])}`; }); });
}

/* ---------------- BEYOND THE TEST: Night Operations course (own certificate) ---------------- */
async function vNight() {
  if (S.sec == null) { await refreshMe(); return extraCoursePage('night'); }
  app.innerHTML = '<p class="loading">Loading…</p>';
  const d = await api('/night');
  const certBox = c => `<section class="night-cert"><div><div class="eyebrow">Certificate earned</div><h3>Night Operations certificate of completion</h3><p class="muted" style="margin:0">No. ${esc(c.cert_no)} · ${fmtDate(c.issued_at)} · final quiz ${c.score_pct}%</p></div>
    <div class="row" style="gap:8px"><a class="btn primary" href="/api/night/certificate" download>Download certificate</a><a class="btn" href="/api/night/certificate?inline=1" target="_blank" rel="noopener">View</a></div></section>`;
  app.innerHTML = `<nav class="crumbs"><button type="button" id="back">Study</button><span>/</span><span>Beyond the test</span></nav>
  <header class="lesson-head"><div class="eyebrow">Beyond the test · optional course · about ${d.minutes} minutes</div><h1>${esc(d.title)}</h1>
  <p class="obj">Flying at night is allowed under part 107, but it takes more planning and different habits. This short course goes past what the knowledge test asks: the rule in detail, planning in daylight, how your eyes work in the dark, night illusions, crews and fatigue, and emergencies. Get every question right on the final quiz (${d.passPct}%) to earn your own Night Operations certificate of completion. It is open to everyone, including pilots who already hold a Part 107 or a part 61 certificate. You can retake the quiz as many times as you need.</p>
  <p class="muted" style="font-size:14px;margin:0">This is a training certificate. It is not an FAA certificate, rating, or waiver and gives no flying privileges.</p></header>
  ${d.cert ? certBox(d.cert) : ''}
  <article class="body usng">
  ${d.sections.map((x, i) => `<h3><span class="night-n">${i + 1}</span> ${esc(x.h)}</h3>${x.b}`).join('')}
  <section class="ug-practice" id="nq"><h3>Final quiz <span class="muted" style="font-size:14px;font-weight:500">· ${d.quiz.length} questions · ${d.passPct === 100 ? 'all correct to pass' : d.passPct + '% to pass'}${d.best != null ? ` · your best ${d.best}%` : ''}</span></h3>

    <form id="nq-form">${d.quiz.map((q, i) => `<fieldset class="ug-q nq-q"><legend class="ug-qt"><b>${i + 1}.</b> ${esc(q.q)}</legend>${q.opts.map((o, j) => `<label class="nq-o"><input type="radio" name="n${i}" value="${j}"> ${esc(o)}</label>`).join('')}<p class="ug-fb"></p></fieldset>`).join('')}
    <div id="nq-msg"></div><button class="btn primary" type="submit">Submit answers</button></form><div id="nq-out" aria-live="polite"></div></section>
  </article>${disclaimer()}`;
  $('back').onclick = () => go('home');
  extraSteps('night');
  // Answers in progress are kept on this device, so leaving the quiz and coming back does not clear them.
  const nqKey = 'rr-nq-' + ME.user.id;
  try { const saved = JSON.parse(localStorage.getItem(nqKey) || '[]'); saved.forEach((v, i) => { if (v == null) return; const r = app.querySelector(`input[name="n${i}"][value="${v}"]`); if (r) r.checked = true; }); } catch {}
  $('nq-form').addEventListener('change', () => { try { localStorage.setItem(nqKey, JSON.stringify(d.quiz.map((_, i) => { const r = app.querySelector(`input[name="n${i}"]:checked`); return r ? +r.value : null; }))); } catch {} });
  $('nq-form').onsubmit = async e => { e.preventDefault();
    const picks = d.quiz.map((_, i) => { const r = app.querySelector(`input[name="n${i}"]:checked`); return r ? +r.value : null; });
    if (picks.some(x => x == null)) return errorBox($('nq-msg'), 'Answer every question first.');
    try { const r = await api('/night/submit', { body: { picks } });
      try { localStorage.removeItem(nqKey); } catch {}
      app.querySelectorAll('.nq-q').forEach((f, i) => { const x = r.review[i]; f.classList.add(x.ok ? 'ok' : 'bad'); f.querySelector('.ug-fb').innerHTML = x.ok ? '<b>Right.</b>' : `<b>Not quite.</b> Correct answer: ${esc(x.answer)}`; });
      $('nq-out').innerHTML = `<div class="msg ${r.pass ? 'ok' : 'err'}" style="margin-top:12px"><b>${r.pct}%.</b> ${r.pass ? (r.cert ? 'You passed. Your certificate is ready.' : 'You passed.') : `You need ${d.passPct === 100 ? 'every question right' : d.passPct + '%'} to pass. Review the sections and try again.`}</div>${r.cert ? certBox(r.cert) : ''}<p><button class="btn" type="button" id="nq-again">${r.pass ? 'Take it again' : 'Try again'}</button></p>`;
      $('nq-again').onclick = () => { go('night', { sec: EXTRA_COURSES[0].secs.length - 1 }, true); };
      $('nq-out').scrollIntoView({ behavior: 'smooth', block: 'center' });
    } catch (err) { errorBox($('nq-msg'), err.message); } };
}
/* ---------------- DEEP DIVE ---------------- */
async function vDeep() {
  app.innerHTML = '<p class="loading">Loading…</p>';
  let d; try { d = await api('/deep/' + encodeURIComponent(S.task)); } catch (e) { app.innerHTML = `<div class="msg err">${esc(e.message)}</div>`; return; }
  const missed = new Set(S.codes || []);
  const hit = b => b.k.some(c => missed.has(c));
  const first = d.blocks.filter(hit), rest = d.blocks.filter(b => !hit(b));
  const block = (b, mark) => `<section class="deep-b${mark ? ' hit' : ''}">${mark ? '<span class="chip bad">You missed this</span> ' : ''}${b.k.map(c => `<span class="code" title="${esc(d.k[c] || '')}">${c}</span>`).join(' ')}
    <h3>${esc(b.h)}</h3>${b.b}<p class="deep-src"><b>Read more:</b> ${refHtml(b.src)}</p></section>`;
  const codesFull = [...missed].map(c => 'PA.' + c);
  app.innerHTML = `<div class="eyebrow">Deep dive · ${esc(lessonNo(d.task))}</div><h1>${esc(d.title)}</h1>
  <p class="obj" style="max-width:68ch">${missed.size ? `On your exam you missed questions on ${[...missed].map(c => `<b>${esc(d.k[c] || c)}</b>`).join(', ')}. Those notes come first. ` : ''}These notes go further than the lesson: how to reason through the question, worked examples, the usual traps, and exactly where the FAA covers it.</p>
  ${LAST_RESULT ? '<p style="margin:0 0 14px"><button class="linkbtn" type="button" id="dp-back">← Back to your exam result</button></p>' : ''}
  ${first.map(b => block(b, true)).join('')}
  ${rest.length ? (first.length ? `<details class="ref-fold deep-more"><summary><span>More on this lesson</span> <span class="muted">${rest.length} more note${rest.length > 1 ? 's' : ''} · tap to show</span></summary>${rest.map(b => block(b, false)).join('')}</details>` : rest.map(b => block(b, false)).join('')) : ''}
  <div class="deep-next"><h3>Then check yourself</h3><p class="muted" style="margin:0 0 10px">Practice questions on just these topics, with an explanation after each answer.</p>
  <div class="row" style="gap:8px">${codesFull.length ? '<button class="btn primary" type="button" id="dp-q">Practice these topics</button>' : ''}<button class="btn${codesFull.length ? '' : ' primary'}" type="button" id="dp-qt">Section quiz</button><button class="btn" type="button" id="dp-l">Open the lesson</button><button class="btn" type="button" id="dp-c">Flashcards</button></div></div>
  ${disclaimer()}`;
  const bk = $('dp-back'); if (bk) bk.onclick = () => go('results', { result: LAST_RESULT });
  const q = $('dp-q'); if (q) q.onclick = () => startQuiz('missed', null, codesFull);
  $('dp-qt').onclick = () => startQuiz('task', d.task);
  $('dp-l').onclick = () => go('lesson', { task: d.task });
  $('dp-c').onclick = () => go('cards', { deck: d.task });
}
function vResults() {
  const r = S.result, pass = r.pct >= 70, NAMES = { I: 'Regulations', II: 'Airspace', III: 'Weather', IV: 'Loading & Perf.', V: 'Operations' };
  const bars = Object.keys(NAMES).filter(a => r.byArea[a]).map(a => { const v = r.byArea[a], p = Math.round(v.right / v.total * 100);
    return `<div class="abar"><span>${a}. ${NAMES[a]}</span><div class="track"><span style="width:${p}%;background:${p >= 70 ? 'var(--good)' : 'var(--bad)'}"></span></div><span class="v">${v.right}/${v.total}</span></div>`; }).join('');
  const fixedT = ((CONFIG.exam || {}).tests || []).find(t => t.id === r.scope);
  const certNote = fixedT ? `${fixedT.name} is practice only. Retake it any time to see how much you have improved; the random full exam is the one that counts toward the course.` : !getsCert() ? (r.scope === 'full' ? (r.pct >= CONFIG.completion.examMinPct ? 'This exam meets the course requirement.' : `A full exam at ${CONFIG.completion.examMinPct}% or better is needed to complete the course.`) : 'Short exams are practice only.') : r.scope === 'full' ? (r.pct >= CONFIG.completion.examMinPct ? 'This exam meets the certificate requirement.' : `A full exam at ${CONFIG.completion.examMinPct}% or better is needed for the certificate.`) : 'Short exams are practice only.';
  app.innerHTML = `<div class="eyebrow">Practice exam result${r.timedOut ? ' · time expired' : ''} · ${fmtDate(r.finishedAt)}</div><h1>${pass ? 'Passed' : 'Not passed yet'}</h1>
  <div class="aktr"><div class="aktr-top"><span class="score">${r.pct}%</span><span><b>${r.correct} of ${r.total}</b> correct<br><span class="muted">${certNote}</span></span><span class="stamp ${pass ? 'pass' : 'fail'}">${pass ? 'PASS' : 'FAIL'}</span></div>
  <div class="abars">${bars}</div>
  ${weakPanel(r)}
  <div class="codes"><h3>ACS codes to review</h3><p class="muted" style="margin:0;font-size:14px">The knowledge elements behind each missed question. Select one to open its lesson.</p>
  ${r.codes.length ? `<div class="codelist">${r.codes.map(c => `<button type="button" data-t="${lessonOf(c.c)}"><span class="kc">${c.c}</span><span class="kt">${esc(c.k)}</span></button>`).join('')}</div>` : '<p>No missed questions.</p>'}</div></div>
  <p class="muted" style="font-size:13.5px;margin-top:12px">Practice exam scores do not predict or guarantee your score on the FAA knowledge test.</p>
  <div class="row" style="margin-top:12px">${r.review.length ? `<button class="btn primary" type="button" id="drill">Practice the ${r.review.length} missed</button>` : ''}<button class="btn" type="button" id="newx">Practice exam page</button><button class="btn" type="button" id="syl">Syllabus</button></div>
  ${r.review.length ? '<div class="review"><h3>Missed questions</h3>' + r.review.map(x => `<div class="ritem">${qtag(x.n)} <span class="code">${x.c}</span>${figLink(x.fig)}<div class="rq">${esc(x.q)}</div><div class="ra"><span class="x">Your answer: ${esc(x.yours ?? '(no answer)')}</span><br><span class="ok">Correct: ${esc(x.answer)}</span></div><div class="ra muted">${esc(x.e)} (${refHtml(x.r)})</div></div>`).join('') + '</div>' : ''}`;
  app.querySelectorAll('[data-t]').forEach(b => b.onclick = () => go('lesson', { task: b.dataset.t }));
  const dr = $('drill'); if (dr) dr.onclick = () => startQuiz('missed', null, r.review.map(x => x.c));
  LAST_RESULT = r;
  app.querySelectorAll('[data-deep]').forEach(b => b.onclick = () => { const w = r.byTask.find(x => x.task === b.dataset.deep); go('deep', { task: w.task, codes: w.missed.map(m => m.c.replace(/^PA\./, '')) }); });
  app.querySelectorAll('[data-wq]').forEach(b => b.onclick = () => { const w = r.byTask.find(x => x.task === b.dataset.wq); startQuiz('missed', null, w.missed.map(m => m.c)); });
  $('newx').onclick = () => go('exam'); $('syl').onclick = () => go('home');
}

/* ---------------- REFERENCE ---------------- */
function vRef() {
  // Only cards whose lesson is in the course are shown, so every code links to a real lesson.
  const cards = [['17 / 16 / 15', 'Minimum age: private certificate / solo / knowledge test', 'PA.I.A.K1'], ['40 hr', 'Part 61 minimum: 20 dual, 10 solo', 'PA.I.A.K1'], ['24 cal. mo.', 'Flight review; knowledge test result valid', 'PA.I.A.K1'], ['3 in 90', 'Takeoffs and landings to carry passengers (full stop at night)', 'PA.I.A.K1'], ['60 / 24 mo.', 'Medical for private privileges: under 40 / 40 and older on the exam date', 'PA.I.A.K3'], ['8 hr / 0.04', 'Alcohol: hours since last drink / maximum BAC', 'PA.I.A.K3'], ['12,500 lb / 7', 'BasicMed: max takeoff weight / occupants', 'PA.I.A.K5'], ['12 cal. mo.', 'Annual inspection; ELT inspection', 'PA.I.B.K1b'], ['24 cal. mo.', 'Transponder check', 'PA.I.B.K1b'], ['100 hr (+10)', 'Inspection if used for hire', 'PA.I.B.K1b'], ['3 SM / 152', 'VFR in C, D, E below 10,000 MSL', 'PA.I.E.K1'], ['5 SM / 1,000 / 1 SM', 'VFR at or above 10,000 MSL', 'PA.I.E.K1'], ['250 / 200 kt', 'Below 10,000 MSL / near C and D airports, under Class B', 'PA.I.E.K1'], ['30 NM', 'Mode C veil around Class B', 'PA.I.E.K1'], ['1,000 ft / 3 SM', 'Ceiling / ground visibility for basic VFR in a surface area', 'PA.I.E.K1'], ['1 SM', 'Special VFR: clear of clouds', 'PA.I.E.K4']]
    .filter(c => TASKS.some(t => t.id === lessonOf(c[2])));
  app.innerHTML = `<div class="eyebrow">Reference</div><h1 style="margin-bottom:6px">Reference</h1>
  <nav class="ref-jump" aria-label="Jump to"><a href="#r-nums">Numbers to know</a><a href="#r-figs">Test figures (${FIGS.length})</a><a href="#r-links">Official links</a></nav>
  <button type="button" class="guide-card" id="ref-faa"><span class="eyebrow">FAA knowledge test guide</span><b>Your endorsement, booking the FAA test, test day, and what comes next</b><span class="muted">FTN and IACRA, PSI booking, what to bring, results, retests, and the checkride →</span></button>
  <h2 id="r-nums" class="ref-h">Numbers to know cold</h2>
  <div class="refgrid">${cards.map(c => `<div class="refcard"><span class="n">${c[0]}</span><span class="l">${esc(c[1])}</span><div class="c"><button class="code" style="border:0;cursor:pointer" type="button" data-t="${lessonOf(c[2])}">${c[2]}</button></div></div>`).join('')}</div>
  <details class="ref-fold" id="r-figs"><summary><span>Testing supplement figures</span> <span class="muted">${FIGS.length} figures · tap to show</span></summary>
  <p class="muted" style="max-width:62ch">From FAA-CT-8080-2H, the book you are handed at the testing center. Chart and performance questions on the real test refer to these by number.</p>
  <div class="figgrid">${FIGS.map(f => `<button type="button" class="figcard" data-fig="${f[0]}" data-label="${esc(f[1])}"><img src="/figures/${f[0]}" alt="" loading="lazy"><span><b>${f[1]}</b><br>${esc(f[2])}</span></button>`).join('')}</div>
  </details>
  <h2 id="r-links" class="ref-h">Official links</h2><ul class="links">
    <li><a href="${FAA_DOCS['FAA-S-ACS-6C']}" target="_blank" rel="noopener">Private Pilot for Airplane Category ACS (FAA-S-ACS-6C)</a></li>
    <li><a href="https://www.faa.gov/training_testing/testing/supplements" target="_blank" rel="noopener">Airman Knowledge Testing Supplements (figures used on the test)</a></li>
    <li><a href="${FAA_DOCS['FAA-H-8083-25C']}" target="_blank" rel="noopener">Pilot's Handbook of Aeronautical Knowledge (FAA-H-8083-25C)</a></li>
    <li><a href="${FAA_DOCS['FAA-H-8083-3C']}" target="_blank" rel="noopener">Airplane Flying Handbook (FAA-H-8083-3C)</a></li>
    <li><a href="${FAA_DOCS['FAA-H-8083-28B']}" target="_blank" rel="noopener">Aviation Weather Handbook (FAA-H-8083-28B)</a></li>
    <li><a href="${FAA_DOCS['FAA-H-8083-2A']}" target="_blank" rel="noopener">Risk Management Handbook (FAA-H-8083-2A)</a></li>
    <li><a href="https://www.faa.gov/air_traffic/publications/atpubs/aim_html/" target="_blank" rel="noopener">Aeronautical Information Manual (AIM)</a></li>
    <li><a href="https://www.ecfr.gov/current/title-14/chapter-I/subchapter-D/part-61" target="_blank" rel="noopener">14 CFR part 61 (eCFR)</a></li>
    <li><a href="https://www.ecfr.gov/current/title-14/chapter-I/subchapter-F/part-91" target="_blank" rel="noopener">14 CFR part 91 (eCFR)</a></li>
    <li><a href="https://www.faa.gov/air_traffic/flight_info/aeronav/digital_products/vfr/" target="_blank" rel="noopener">FAA sectional charts, current editions</a></li>
    <li><a href="https://www.faa.gov/air_traffic/flight_info/aeronav/digital_products/aero_guide/" target="_blank" rel="noopener">FAA Aeronautical Chart User's Guide</a></li>
    <li><a href="https://aviationweather.gov/" target="_blank" rel="noopener">aviationweather.gov</a></li>
    <li><a href="https://iacra.faa.gov/IACRA/" target="_blank" rel="noopener">IACRA, apply for your student pilot certificate and FTN</a></li>
    <li><a href="https://faa.psiexams.com/faa/login" target="_blank" rel="noopener">PSI, schedule the knowledge test</a></li>
  </ul>${disclaimer()}`;
  $('ref-faa').onclick = () => go('faa');
  app.querySelectorAll('[data-t]').forEach(b => b.onclick = () => go('lesson', { task: b.dataset.t }));
  // Jump links scroll within the page (the address bar hash is used for page routing), and open a folded section.
  app.querySelectorAll('.ref-jump a').forEach(a => a.onclick = e => { e.preventDefault(); const t = document.querySelector(a.getAttribute('href'));
    if (t) { if (t.tagName === 'DETAILS') t.open = true; t.scrollIntoView({ behavior: 'smooth', block: 'start' }); } });
}


/* ---------------- knowledge test endorsements ---------------- */
// Student side: the Study page card. One endorsement per page (PDF), signed by the course's instructor.
const endUrl = (no, dl) => `/api/endorsements/${encodeURIComponent(no)}.pdf${dl ? '?download=1' : ''}`;
const endButtons = no => `<span class="certbtns row" style="gap:8px"><a class="btn primary" href="${endUrl(no)}" target="_blank" rel="noopener">View endorsement</a><button class="btn" type="button" data-print="${endUrl(no)}">Print</button><a class="btn" href="${endUrl(no, true)}" download>Download PDF</a></span>`;
async function loadEndorseCard() {
  const box = $('endorse-box'); if (!box) return;
  let d; try { d = await api('/endorsements'); } catch { return; }
  if (!d || (!d.knowledge && !d.retest)) return;
  const k = d.retest ? 'retest' : 'knowledge', it = d[k];
  const title = k === 'retest' ? 'Endorsement to retake the knowledge test' : 'Endorsement to take the knowledge test';
  const claimForm = `<form id="en-form" class="en-form" novalidate><div class="field"><label for="en-name">Your full legal name, as on your photo ID</label><input id="en-name" autocomplete="name" value="${esc(d.name)}" maxlength="80"></div>
    <label class="check"><input type="checkbox" id="en-ok"> <span>This is my legal name exactly as it appears on the ID I will bring to the testing center (first name, middle initial, last name).</span></label>
    <div id="en-msg"></div><button class="btn primary" type="submit" id="en-go" disabled>Get my endorsement</button></form>`;
  const plan = it.plan ? `<ul class="en-plan">${it.plan.map(x => `<li class="${x.done ? 'ok' : ''}"><span class="tick ${x.done ? 'on' : ''}">${x.done ? '✓' : ''}</span>Lesson ${esc(x.task)} ${esc(x.title)}: section quiz at ${CONFIG.completion.taskQuizMinPct}% <span class="muted">${x.best == null ? 'not retaken yet' : 'best ' + x.best + '%'}</span></li>`).join('')}
    <li class="${it.exam.done ? 'ok' : ''}"><span class="tick ${it.exam.done ? 'on' : ''}">${it.exam.done ? '✓' : ''}</span>Full practice exam at ${it.exam.min}% <span class="muted">${it.exam.best == null ? 'not taken yet' : 'best ' + it.exam.best + '%'}</span></li></ul>` : '';
  const body = it.state === 'issued' ? `<p class="muted">Issued ${fmtDate(it.issuedAt)} · No. ${esc(it.endNo)}. Print it and bring it to the testing center${k === 'retest' ? ' with your failed test report' : ''}, with a government-issued photo ID.</p>${plan}${endButtons(it.endNo)}`
    : it.state === 'ready' ? `<p>You have done everything needed. Confirm your name and your endorsement is issued and signed by your instructor, one page you can print.</p>${plan}${claimForm}`
    : `<p class="muted">${esc(it.why)}</p>${plan}${k === 'retest' && it.state === 'locked' && !(it.plan || []).length ? '<button class="btn" type="button" id="en-codes">Enter my test report codes</button>' : ''}`;
  const others = (d.list || []).filter(e => e.end_no !== it.endNo);
  const more = others.length ? `<details class="en-more"><summary>Your other endorsements (${others.length})</summary>${others.map(e => `<div class="en-row"><p style="margin:8px 0 6px"><b>${e.kind === 'retest' ? 'Retest' : 'Knowledge test'}</b> · ${fmtDate(e.issued_at)} · No. ${esc(e.end_no)}${e.revoked_at ? ' · <span class="chip bad">Revoked</span>' : ''}</p>${endButtons(e.end_no)}</div>`).join('')}</details>` : '';
  box.innerHTML = `<div><h4>${title}</h4>${body}${more}
    ${d.practice ? '<p class="muted" style="font-size:13px">Practice student: you get a SAMPLE endorsement with a made-up instructor.</p>' : ''}</div>`;
  bindCertButtons(box);
  if ($('en-codes')) $('en-codes').onclick = () => go('review');
  const f = $('en-form'); if (!f) return;
  const sync = () => { $('en-go').disabled = !($('en-ok').checked && $('en-name').value.trim().length >= 3); };
  $('en-ok').onchange = sync; $('en-name').oninput = sync;
  f.onsubmit = async e => { e.preventDefault(); $('en-go').disabled = true;
    try { await api('/endorsements/claim', { body: { kind: k, name: $('en-name').value.trim() } }); loadEndorseCard(); }
    catch (err) { errorBox($('en-msg'), err.message); sync(); } };
}

// Super instructor: endorsement settings, the signature pad, a sample, and the record of every endorsement issued.
async function vEndorse() {
  const [st, rec] = await Promise.all([api('/endorse/settings'), api('/endorse/records')]);
  const kinds = [['cfi_re', 'Flight instructor (no expiration date): recent experience (RE) end date'], ['cfi_exp', 'Flight instructor with an expiration date'], ['gi', 'Ground instructor']];
  app.innerHTML = `<div class="eyebrow">Manage</div><h1 style="margin-bottom:6px">Endorsements</h1>
  <p class="obj">Students who finish the course get a knowledge test endorsement, and students who report a failed test get a retest endorsement once they finish their review plan. Each is one printable page with your signature, the date, your certificate number, and your RE or expiration date (AC 61-65K). Endorse only while you hold a flight or ground instructor certificate.</p>
  <div class="msg ${st.problems.length ? 'warn' : 'ok'}" style="margin:14px 0">${st.problems.length ? `<b>Endorsements are off for students until:</b><ul style="margin:6px 0 0">${st.problems.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '<b>Endorsements are on.</b> Students who qualify can claim theirs now.'}</div>
  <section class="panel"><h2>Your certificate</h2><form id="es-f" novalidate>
    <div class="field"><label for="es-kind">Certificate</label><select id="es-kind">${kinds.map(([v, l]) => `<option value="${v}"${st.certKind === v ? ' selected' : ''}>${l}</option>`).join('')}</select></div>
    <div class="field"><label for="es-num">Certificate number</label><input id="es-num" value="${esc(st.certNumber)}" maxlength="20" autocapitalize="characters" placeholder="987654321"></div>
    <div class="field" id="es-date-f"><label for="es-date" id="es-date-l">Date</label><input id="es-date" type="date" value="${esc(st.certDate)}"></div>
    <label class="check"><input type="checkbox" id="es-on"${st.enabled ? ' checked' : ''}> <span>Turn on endorsements for students</span></label>
    <p class="muted" style="font-size:14px">Printed as: <b id="es-prev"></b></p>
    <div id="es-msg"></div><button class="btn primary" type="submit">Save</button></form></section>
  <section class="panel"><h2>Your signature</h2>
    <p class="muted" style="font-size:14.5px">${st.hasSignature ? `On file since ${fmtDate(st.sigUpdatedAt)}. ` : ''}Sign in the box with your finger or mouse. Your signature is encrypted before it is stored, is never sent back to any browser (this page included), and is drawn only onto endorsement pages issued to students who qualify, each with its own number and check page.</p>
    ${st.keyReady ? '' : '<div class="msg error">The SIGNATURE_KEY secret is not set in Cloudflare yet, so a signature cannot be saved.</div>'}
    <canvas id="sig-pad" class="sig-pad" width="900" height="300" aria-label="Signature pad"></canvas>
    <div class="row" style="gap:8px;margin-top:8px"><button class="btn" type="button" id="sig-clear">Clear the box</button></div>
    <div class="field" style="margin-top:12px"><label for="sig-pw">Your password, to confirm</label><input id="sig-pw" type="password" autocomplete="current-password"></div>
    <div id="sig-msg"></div><div class="row" style="gap:8px"><button class="btn primary" type="button" id="sig-save">Save signature</button>${st.hasSignature ? '<button class="btn" type="button" id="sig-del">Delete my stored signature</button>' : ''}</div>
    <p style="margin:14px 0 0">See a sample page (marked SAMPLE): <a href="/api/endorse/sample?kind=knowledge" target="_blank" rel="noopener">Knowledge test</a> · <a href="/api/endorse/sample?kind=retest" target="_blank" rel="noopener">Retest</a></p></section>
  <section class="panel"><h2>Endorsements issued</h2><p class="muted" style="font-size:14.5px">Your record under 14 CFR 61.189(d): the student, the kind of test, the date, and the result the student reported afterward. Keep it at least 3 years.</p>
    ${rec.records.length ? `<div class="tablewrap"><table><thead><tr><th>Date</th><th>Student</th><th>Endorsement</th><th>Result</th><th></th></tr></thead><tbody>${rec.records.map(r => `<tr><td>${fmtDate(r.issued_at)}</td><td>${esc(r.student_name)}<br><span class="muted" style="font-size:13px">${esc(r.email)}</span></td><td>${r.kind === 'retest' ? 'Retest' : 'Knowledge test'}<br><a href="${endUrl(r.end_no)}" target="_blank" rel="noopener" style="font-size:13px">${esc(r.end_no)}</a></td><td>${r.revoked_at ? `<span class="chip bad">Revoked</span>` : r.result === 'passed' ? '<span class="chip ok">Passed</span>' : r.result === 'failed' ? '<span class="chip bad">Failed</span>' : '<span class="muted">Not reported</span>'}</td><td>${r.revoked_at ? '' : `<button class="btn smallbtn" type="button" data-revoke="${esc(r.end_no)}">Revoke</button>`}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">None yet.</p>'}</section>`;
  const kindSel = $('es-kind');
  const prev = () => { const k = kindSel.value, n = $('es-num').value.toUpperCase().replace(/\s+/g, ''), dt = $('es-date').value, md = dt ? dt.slice(5, 7) + '-' + dt.slice(8) + '-' + dt.slice(0, 4) : 'MM-DD-YYYY';
    $('es-date-f').hidden = k === 'gi'; $('es-date-l').textContent = k === 'cfi_exp' ? 'Certificate expiration date' : 'Recent experience (RE) end date';
    $('es-prev').textContent = `/s/ [date] ${st.name} ${n ? (k === 'gi' ? n : (/CFI$/.test(n) ? n : n + 'CFI')) : '[number]'}${k === 'gi' ? '' : (k === 'cfi_exp' ? ' Exp. ' : ' RE ') + md}`; };
  kindSel.onchange = prev; $('es-num').oninput = prev; $('es-date').oninput = prev; prev();
  $('es-f').onsubmit = async e => { e.preventDefault();
    try { await api('/endorse/settings', { body: { certKind: kindSel.value, certNumber: $('es-num').value, certDate: $('es-date').value, enabled: $('es-on').checked } }); vEndorse(); }
    catch (err) { errorBox($('es-msg'), err.message); } };
  // Signature pad: smooth strokes in dark ink on a transparent background.
  const cv = $('sig-pad'), g = cv.getContext('2d'); let drawing = false, last = null, inked = false;
  g.lineWidth = 5; g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#0b1a33';
  const pt = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; };
  cv.onpointerdown = e => { drawing = true; last = pt(e); cv.setPointerCapture(e.pointerId); e.preventDefault(); };
  cv.onpointermove = e => { if (!drawing) return; const p2 = pt(e); g.beginPath(); g.moveTo(last[0], last[1]); g.lineTo(p2[0], p2[1]); g.stroke(); last = p2; inked = true; };
  cv.onpointerup = cv.onpointercancel = () => { drawing = false; };
  $('sig-clear').onclick = () => { g.clearRect(0, 0, cv.width, cv.height); inked = false; };
  $('sig-save').onclick = async () => {
    if (!inked) return errorBox($('sig-msg'), 'Sign in the box first.');
    try { await api('/endorse/signature', { body: { png: cv.toDataURL('image/png'), password: $('sig-pw').value } }); vEndorse(); }
    catch (err) { errorBox($('sig-msg'), err.message); } };
  if ($('sig-del')) $('sig-del').onclick = async () => {
    if (!confirm('Delete your stored signature? Endorsements turn off until you save a new one.')) return;
    try { await api('/endorse/signature', { body: { clear: true, password: $('sig-pw').value } }); vEndorse(); } catch (err) { errorBox($('sig-msg'), err.message); } };
  app.querySelectorAll('[data-revoke]').forEach(b => b.onclick = async () => {
    const note = prompt(`Revoke ${b.dataset.revoke}? Its check page will show it as revoked. Optional note:`); if (note === null) return;
    try { await api('/endorse/revoke', { body: { no: b.dataset.revoke, note } }); vEndorse(); } catch (err) { alert(err.message); } });
}


// Endorsements a student has been issued, on the student's page (instructors and test-mode profiles).
function endorsePanel(d) {
  const list = d.endorsements || [];
  app.insertAdjacentHTML('beforeend', `<section class="panel" style="margin-top:18px"><h2>Endorsements</h2>${list.length ? list.map(e => `<div class="en-row" style="margin:10px 0"><p style="margin:0 0 6px"><b>${e.kind === 'retest' ? 'Retest endorsement' : 'Knowledge test endorsement'}</b> · ${esc(e.student_name)} · ${fmtDate(e.issued_at)} · No. ${esc(e.end_no)}${e.revoked_at ? ' · <span class="chip bad">Revoked</span>' : ''}</p>${endButtons(e.end_no)}</div>`).join('')
    : '<p class="muted" style="margin:0">None yet. The student claims an endorsement from their Study page once they qualify.</p>'}</section>`);
  bindCertButtons(app.lastElementChild);
}

// Training record for one student (staff): a part 141 style record with study time, the log, and the chief instructor's certification.
async function recordPanel(id) {
  let d; try { d = (await api(`/students/${id}/record`)).record; } catch { return; }
  const sup = staffRole() === 'super', st = ['enrolled', 'graduated', 'terminated', 'transferred'];
  const html = `<section class="panel" id="rec-panel" style="margin-top:18px"><h2>Training record</h2>
    <p class="muted" style="font-size:14.5px;margin-top:0">Kept the way a part 141 school must keep one (14 CFR 141.101): enrollment date, a dated log of study time, subjects, and tests with grades, and graduation, termination, or transfer certified by the chief instructor. Records are never deleted.</p>
    <div class="refgrid" style="margin:10px 0"><div class="refcard"><span class="n">${esc(d.status[0].toUpperCase() + d.status.slice(1))}</span><span class="l">Status${d.statusAt ? ' since ' + fmtDate(d.statusAt) : ''}</span></div>
      <div class="refcard"><span class="n">${fmtDate(d.student.enrolledAt)}</span><span class="l">Enrolled</span></div>
      <div class="refcard"><span class="n">${Math.floor(d.totalSeconds / 3600)}:${String(Math.round(d.totalSeconds / 60) % 60).padStart(2, '0')}</span><span class="l">Ground training time (h:mm)</span></div>
      <div class="refcard"><span class="n">${d.log.length}</span><span class="l">Log entries</span></div></div>
    <p style="margin:0 0 12px">${d.certifiedBy ? `<b>Certified</b> by ${esc(d.certifiedBy)} on ${fmtDate(d.certifiedAt)}.` : '<span class="muted">Not certified yet.</span>'}</p>
    <span class="row" style="gap:8px"><a class="btn primary" href="/api/students/${id}/record.pdf" target="_blank" rel="noopener">View record (PDF)</a><a class="btn" href="/api/students/${id}/record.pdf?download=1" download>Download</a></span>
    ${sup ? `<form id="rec-f" novalidate style="margin-top:16px"><div class="field"><label for="rec-st">Status</label><select id="rec-st">${st.map(x => `<option value="${x}"${d.status === x ? ' selected' : ''}>${x[0].toUpperCase() + x.slice(1)}</option>`).join('')}</select></div>
      <div class="field"><label for="rec-note">Note (optional, printed on the record)</label><input id="rec-note" maxlength="300" value="${esc(d.note || '')}"></div>
      <label class="check"><input type="checkbox" id="rec-cert"${d.certifiedBy ? ' checked' : ''}> <span>As chief instructor, I certify this record is true and correct</span></label>
      <div id="rec-msg"></div><button class="btn" type="submit">Save status</button></form>` : ''}</section>`;
  app.insertAdjacentHTML('beforeend', html);
  const f = $('rec-f'); if (f) f.onsubmit = async e => { e.preventDefault();
    try { await api(`/students/${id}/record-status`, { body: { status: $('rec-st').value, note: $('rec-note').value, certify: $('rec-cert').checked } }); $('rec-panel').remove(); recordPanel(id); }
    catch (err) { errorBox($('rec-msg'), err.message); } };
}
// Study time for the training record: every 30 seconds while a study screen is open, visible, and in use
// (a tap, key, or scroll in the last 2 minutes), add 30 seconds to that subject for today.
let lastActive = Date.now();
['pointerdown', 'keydown', 'scroll', 'touchstart'].forEach(ev => addEventListener(ev, () => { lastActive = Date.now(); }, { passive: true }));
setInterval(() => {
  if (!ME || !ME.user || ME.user.role !== 'student' || document.visibilityState !== 'visible' || Date.now() - lastActive > 120000 || !S) return;
  const v = S.view, subject = (v === 'lesson' || v === 'deep') ? S.task : v === 'quiz' && S.scope === 'task' ? S.id : ['examrun', 'exam', 'results'].includes(v) ? 'exam' : v === 'cards' ? 'cards' : v === 'intro' ? 'intro' : v === 'review' || (v === 'quiz') ? 'review' : null;
  if (subject) api('/study/time', { body: { subject, seconds: 30 } }).catch(() => {});
}, 30000);

/* ---------------- ACCOUNT ---------------- */
function vAccount() {
  const noPw = !!ME.user.beta;   // beta testers get in through their link, not a password
  app.innerHTML = `<section class="auth" style="margin-top:0"><div class="eyebrow">Account</div><h1>${ME.user.canReset ? 'Your account' : 'Change password'}</h1>${noPw ? '<p class="sub">You sign in with your beta link, so there is no password to manage.</p>' : ME.user.canReset ? '<h2 style="font-size:20px;margin:18px 0 0">Change password</h2>' : ''}
  <form class="form" id="pwf" novalidate ${noPw ? 'hidden' : ''}><div class="field"><label for="p-cur">Current password</label><input id="p-cur" type="password" autocomplete="current-password"></div>
  <div class="field"><label for="p-new">New password</label><input id="p-new" type="password" autocomplete="new-password" minlength="10"><span class="hint">At least 10 characters. Other devices will be signed out.</span></div>
  <div class="field"><label for="p-new2">Confirm new password</label><input id="p-new2" type="password" autocomplete="new-password"></div><div id="p-msg"></div><button class="btn primary" type="submit">Update password</button></form>
  ${ME.user.canReset ? `<section class="reset-panel" id="reset"><h2>Reset my progress</h2>
    <p>Start the course over from the beginning, as a new student would. This permanently deletes <b>your own</b> lessons read, quiz and practice exam results, saved quizzes, and FAA test report codes. Your account${ME.user.beta ? '' : ', password,'} and feedback you sent are kept. Students' records are not affected.</p>
    <p class="muted" style="font-size:14px">${ME.user.beta ? 'This option is available to beta testers so you can test the course more than once.' : 'This option is available to instructors so you can test the course as a student.'} Regular students cannot reset their progress.</p>
    <div class="field"><label for="rs-confirm">Type RESET to confirm</label><input id="rs-confirm" autocomplete="off" autocapitalize="characters" spellcheck="false" style="max-width:220px"></div>
    <div id="rs-msg"></div><button class="btn danger" type="button" id="rs-btn" disabled>Reset my progress</button></section>` : ''}</section>`;
  const rc = $('rs-confirm');
  if (rc) {
    rc.oninput = () => { $('rs-btn').disabled = rc.value.trim().toUpperCase() !== 'RESET'; };
    $('rs-btn').onclick = async () => {
      try { await api('/progress/reset', { body: { confirm: rc.value } }); await refreshMe(); await loadLessons();
        $('rs-msg').innerHTML = '<div class="msg ok">Your progress was reset. Everything starts fresh from lesson I.A.</div>'; rc.value = ''; $('rs-btn').disabled = true;
      } catch (err) { errorBox($('rs-msg'), err.message); }
    };
  }
  if (isStudent()) api('/endorsements').then(d => { const l = (d && d.list) || [], sec = app.querySelector('section.auth'); if (!l.length || !sec) return;
    sec.insertAdjacentHTML('beforeend', `<section class="panel" style="margin-top:20px" id="acc-end"><h2>Your endorsements</h2>${l.map(e => `<div class="en-row" style="margin:10px 0"><p style="margin:0 0 6px"><b>${e.kind === 'retest' ? 'Retest endorsement' : 'Knowledge test endorsement'}</b> · ${fmtDate(e.issued_at)} · No. ${esc(e.end_no)}${e.revoked_at ? ' · <span class="chip bad">Revoked</span>' : ''}</p>${endButtons(e.end_no)}</div>`).join('')}</section>`); bindCertButtons($('acc-end')); }).catch(() => {});
  if (isStudent()) app.querySelector('section.auth').insertAdjacentHTML('beforeend', `<section class="panel" style="margin-top:20px"><h2>Your training record</h2><p class="muted" style="font-size:14.5px">Your enrollment date, study time by subject, every quiz and practice exam with its grade, and your certificate and endorsements, on one dated record.</p><span class="row" style="gap:8px"><a class="btn primary" href="/api/my-record.pdf" target="_blank" rel="noopener">View my training record</a><a class="btn" href="/api/my-record.pdf?download=1" download>Download</a></span></section>`);
  $('pwf').onsubmit = async e => { e.preventDefault(); const m = $('p-msg');
    if ($('p-new').value !== $('p-new2').value) return errorBox(m, 'The new passwords do not match.');
    try { await api('/password', { body: { current: $('p-cur').value, next: $('p-new').value } }); m.innerHTML = '<div class="msg ok">Password updated.</div>'; $('pwf').reset(); } catch (err) { errorBox(m, err.message); } };
}

/* ---------------- STAFF: STUDENTS ---------------- */
const faaChip = r => r === 'passed' ? '<span class="chip good">FAA test passed</span>' : r === 'failed' ? '<span class="chip bad">FAA test not passed</span>' : '<span class="chip">FAA test not reported</span>';
function statusChip(s) {
  if (!s.active) return '<span class="chip">Inactive</span>';
  if (s.beta_link_id) return s.eligible ? '<span class="chip good">Course complete</span>' : '<span class="chip read">In progress</span>';
  if (s.certificate) return '<span class="chip good">Certificate issued</span>';
  if (s.eligible) return '<span class="chip good">Ready for certificate</span>';
  return '<span class="chip read">In progress</span>';
}
async function vStudents() {
  app.innerHTML = '<p class="loading">Loading students…</p>';
  const d = await api('/students'), sup = staffRole() === 'super';
  const draw = filter => {
    const f = (filter || '').toLowerCase();
    const rows = d.students.filter(s => !f || s.name.toLowerCase().includes(f) || s.email.toLowerCase().includes(f) || (s.instructor_name || '').toLowerCase().includes(f));
    $('stbody').innerHTML = rows.length ? rows.map(s => `<tr class="click" data-s="${s.id}"><td><b>${esc(s.name)}</b>${s.beta_link_id ? ' <span class="beta-chip sm">BETA</span>' : ''}${s.practice ? ' <span class="chip warn">Practice</span>' : ''}<br><span class="muted" style="font-size:13px">${showEmail(s.email)}</span></td>${sup ? `<td>${esc(s.instructor_name || '—')}</td>` : ''}<td class="num">${s.lessons}/${d.totalTasks}</td><td class="num">${s.quizzes}/${d.totalTasks}</td><td class="num">${s.bestExam == null ? '—' : s.bestExam + '%'}</td><td>${statusChip(s)}${s.faa_result ? '<br><span style="display:inline-block;margin-top:4px">' + faaChip(s.faa_result) + '</span>' : ''}</td><td>${fmtAgo(s.last_seen)}</td></tr>`).join('')
      : `<tr><td colspan="${sup ? 7 : 6}" class="muted">No students match.</td></tr>`;
    app.querySelectorAll('[data-s]').forEach(r => r.onclick = () => go('student', { id: +r.dataset.s }));
    labelTables();
  };
  const total = d.students.filter(s => s.active).length, done = d.students.filter(s => s.certificate).length;
  app.innerHTML = `<div class="eyebrow">${sup ? 'All students' : 'Your students'}</div><h1>Student progress</h1>
  <div class="stats" style="margin-top:18px;max-width:520px"><div><span class="n">${total}</span><span class="l">Active students</span></div><div><span class="n">${d.students.filter(s => s.eligible && !s.certificate && !s.beta_link_id).length}</span><span class="l">Ready for certificate</span></div><div><span class="n">${done}</span><span class="l">Certificates issued</span></div></div>
  ${inTestMode() ? `<form class="panel" id="prf" novalidate><h3>Add a practice student</h3><p class="muted" style="margin:0 0 10px;font-size:14.5px">A practice student is a fake student account that only you can see. Open it to use the course exactly as a student would: lessons, quizzes, practice exams, the FAA test &amp; IACRA guide, expiring access, reactivation codes, FAA test report codes, and a sample certificate.</p>
    <div class="row" style="gap:10px;align-items:flex-end"><div class="field" style="flex:1 1 220px;margin:0"><label for="pr-name">Name to print on the sample certificate</label><input id="pr-name" maxlength="80" placeholder="Practice Student"></div><button class="btn primary" type="submit">Add practice student</button></div><div id="pr-msg"></div></form>` : ''}
  <div class="toolbar"><input type="search" id="sfilter" placeholder="Search by name or email" aria-label="Search students"><div class="row" style="gap:8px">${sup && !inTestMode() ? '<a class="btn" href="/api/records/export.csv" download>Export all training records (CSV)</a>' : ''}<a class="btn" href="/api/certificate/sample" target="_blank" rel="noopener">View a sample certificate</a><button class="btn" type="button" data-print="/api/certificate/sample">Print sample</button><button class="btn" type="button" id="newcode">Create invite codes</button></div></div>
  ${d.students.length ? `<div class="table-wrap"><table class="dtable stack"><thead><tr><th>Student</th>${sup ? '<th>Instructor</th>' : ''}<th>Lessons</th><th>Task quizzes</th><th>Best full exam</th><th>Status</th><th>Last active</th></tr></thead><tbody id="stbody"></tbody></table></div>`
    : `<div class="empty" style="margin-top:12px">No students yet. Create an invite code and give it to a student. They use it on the sign-in page under "I have an invite code."</div>`}`;
  if (d.students.length) { draw(''); $('sfilter').oninput = e => draw(e.target.value); }
  $('newcode').onclick = () => go('codes');
  bindCertButtons();
  if ($('prf')) $('prf').onsubmit = async e => { e.preventDefault();
    try { const r = await api('/practice/students', { body: { name: $('pr-name').value } }); go('student', { id: r.id }); } catch (err) { errorBox($('pr-msg'), err.message); } };
}
async function vStudent() {
  app.innerHTML = '<p class="loading">Loading…</p>';
  const d = await api('/students/' + S.id), s = d.student, pr = d.progress, sup = staffRole() === 'super';
  let instSel = '';
  if (sup) {
    const ins = (await api('/instructors')).instructors;
    instSel = `<div class="field" style="margin-top:12px"><label for="assign">Assigned instructor</label><select id="assign"><option value="${ME.user.id}">${esc(ME.user.name)} (you)</option>${ins.map(i => `<option value="${i.id}">${esc(i.name)}</option>`).join('')}</select></div>`;
  }
  const r = pr.req;
  app.innerHTML = `<nav class="crumbs"><button type="button" id="back">Students</button><span>/</span><span>${esc(s.name)}</span></nav>
  <header class="lesson-head"><div class="eyebrow">${showEmail(s.email)} · joined ${fmtDate(s.created_at)} · last active ${fmtAgo(s.last_seen)}</div><h1>${esc(s.name)}</h1></header>
  <div class="grid2" style="margin-top:18px"><div class="req"><h3>${s.beta ? 'Course progress' : 'Certificate requirements'}</h3><ul>
    <li><span class="tick ${r.lessons.met ? 'on' : ''}">${r.lessons.met ? '✓' : ''}</span><span>Lessons read</span><span class="num">${r.lessons.done}/${r.lessons.total}</span></li>
    <li><span class="tick ${r.quizzes.met ? 'on' : ''}">${r.quizzes.met ? '✓' : ''}</span><span>Section quizzes at ${r.quizzes.min >= 100 ? '100%' : r.quizzes.min + '%+'}</span><span class="num">${r.quizzes.done}/${r.quizzes.total}</span></li>
    <li><span class="tick ${r.exam.met ? 'on' : ''}">${r.exam.met ? '✓' : ''}</span><span>Full exam at ${r.exam.min}%+</span><span class="num">${r.exam.best == null ? '—' : r.exam.best + '%'}</span></li>
    ${s.beta ? '' : `<li><span class="tick ${pr.guide.acked ? 'on' : ''}">${pr.guide.acked ? '✓' : ''}</span><span>Acknowledged the FAA knowledge test guide</span><span class="num">${pr.guide.acked ? fmtDate(pr.guide.ackAt) : '—'}</span></li>`}</ul>${s.beta ? '<p class="muted" style="font-size:14px;margin:10px 0 0">Beta tester: already holds a Part 107 certificate, so no course certificate is issued.</p>' : ''}
    ${pr.certificate ? `<p style="margin:12px 0 0">Certificate <b>${esc(pr.certificate.cert_no)}</b> issued ${fmtDate(pr.certificate.issued_at)}.</p>
      <div class="row" style="gap:8px;margin-top:8px">${certButtons(s.id, true)}${/^(SAMPLE|TEST)-/.test(pr.certificate.cert_no) ? '' : `<a class="btn smallbtn" href="/verify/${esc(pr.certificate.cert_no)}" target="_blank" rel="noopener">Verification page</a>`}</div>` : ''}</div>
  <div class="panel" style="margin-top:4px"><h3>FAA knowledge test</h3>
    <p style="margin:0">${faaChip(s.faaResult)}${s.faaResultAt ? ` <span class="muted" style="font-size:14px">reported ${fmtDate(s.faaResultAt)}</span>` : ''}</p>
    <p class="muted" style="font-size:14px;margin:8px 0 0">The student reports this on their Study page. Course access never expires.</p>
    ${d.access.reviewCodes.length ? `<h4 class="minihead">Current review plan</h4><p class="muted" style="font-size:13.5px;margin:0 0 6px">Codes from the student's FAA test report, for focused restudy.</p><div class="codechips">${d.access.reviewCodes.map(r => `<span class="code" title="${esc(r.k)}">${esc(r.c)}</span>`).join(' ')}</div>` : ''}
    ${d.access.reviewHistory.length ? `<h4 class="minihead">All FAA test report codes entered</h4><div class="codechips">${[...new Map(d.access.reviewHistory.map(r => [r.code, r])).values()].map(r => `<span class="code" title="Entered ${fmtDate(r.created_at)}">${esc(r.code)}</span>`).join(' ')}</div>` : ''}
  </div>
  ${s.practice ? `<div class="panel testtools" style="margin-top:4px"><h3>Practice student test tools</h3>
    <p class="muted" style="margin:0 0 10px;font-size:14.5px">${ME.user.practice ? 'This is a made-up student in your test class. The tools below set up situations quickly, such as a finished course. Only you can see this student.' : 'Use the course as this student to try every student page for real. The tools below set up situations quickly. Only you can see this student.'}</p>
    ${ME.user.practice ? '<p class="muted" style="margin:0;font-size:14px">To use the course as a student, select <b>Student</b> in the yellow test mode bar.</p>' : `<div class="row" style="gap:8px"><button class="btn primary" type="button" id="pt-open">Use the course as ${esc(s.name)}</button></div>`}
    <div class="row" style="gap:8px;margin-top:10px"><button class="btn smallbtn" type="button" data-pt="complete">Complete every course requirement</button>
    <button class="btn smallbtn" type="button" data-pt="clear">Clear all progress</button>${ME.user.practice ? '' : '<button class="btn smallbtn danger" type="button" data-pt="delete">Delete practice student</button>'}</div><div id="ptmsg" style="margin-top:8px"></div></div>` : ''}
  <div class="panel" style="margin-top:4px"><h3>Account actions</h3>
    <div class="row"><button class="btn smallbtn" type="button" id="rc">Create password reset code</button><button class="btn smallbtn ${s.active ? 'danger' : ''}" type="button" id="act">${s.active ? 'Deactivate account' : 'Reactivate account'}</button></div>
    <div id="actmsg" style="margin-top:10px"></div>${instSel}</div></div>
  <div class="panel"><h3>Tasks</h3><div class="table-wrap" style="margin:0"><table class="dtable"><thead><tr><th>Task</th><th>Lesson</th><th>Best quiz</th></tr></thead><tbody>
    ${d.tasks.map(t => { const b = pr.taskBest[t.id]; return `<tr><td><span class="num">${t.id}</span> ${esc(t.title)}</td><td>${pr.read[t.id] ? '<span class="chip read">Read</span>' : '<span class="chip">—</span>'}</td><td>${b == null ? '<span class="chip">—</span>' : `<span class="chip ${b >= r.quizzes.min ? 'good' : 'bad'}">${b}%</span>`}</td></tr>`; }).join('')}</tbody></table></div></div>
  <div class="grid2"><div class="panel"><h3>Practice exams</h3>${pr.exams.length ? `<div class="table-wrap" style="margin:0"><table class="dtable"><thead><tr><th>Date</th><th>Exam</th><th>Score</th></tr></thead><tbody>${pr.exams.map(e => `<tr><td>${fmtDate(e.finished_at)}</td><td>${examName(e)}</td><td><span class="chip ${e.pct >= 70 ? 'good' : 'bad'}">${e.pct}%</span></td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">No exams yet.</p>'}</div>
  <div class="panel"><h3>Most-missed knowledge elements</h3>${d.weak.length ? `<div class="codelist">${d.weak.map(w => `<button type="button" data-t="${lessonOf(w.c)}"><span class="kc">${w.c} ×${w.n}</span><span class="kt">${esc(w.k)}</span></button>`).join('')}</div>` : '<p class="muted">Nothing missed yet.</p>'}</div></div>`;
  $('back').onclick = () => go('students');
  endorsePanel(d);
  recordPanel(S.id);
  app.querySelectorAll('[data-t]').forEach(b => b.onclick = () => go('lesson', { task: b.dataset.t }));
  bindCertButtons();
  if ($('pt-open')) $('pt-open').onclick = () => openPractice(s.id).catch(err => errorBox($('ptmsg'), err.message));
  app.querySelectorAll('[data-pt]').forEach(b => b.onclick = async () => {
    if ((b.dataset.pt === 'delete' || b.dataset.pt === 'clear') && !b.dataset.arm) { b.dataset.arm = 1; b.textContent = 'Select again to confirm'; return; }
    try { await api(`/practice/students/${s.id}/${b.dataset.pt}`, { body: {} }); b.dataset.pt === 'delete' ? go('students') : go('student', { id: s.id }, true); } catch (err) { errorBox($('ptmsg'), err.message); } });
  if ($('rxcp0')) $('rxcp0').onclick = e => copy(d.access.openReactivationCode.code, e.currentTarget);
  if ($('rxlk0')) $('rxlk0').onclick = e => copy(codeUrl('reactivate', d.access.openReactivationCode.code), e.currentTarget);
  if ($('rxcancel')) $('rxcancel').onclick = async e => { const b = e.currentTarget; if (!b.dataset.arm) { b.dataset.arm = 1; b.textContent = 'Select again to cancel the code'; return; }
    await api(`/students/${s.id}/reactivation-code/cancel`, { body: {} }); go('student', { id: s.id }, true); };
  if ($('rxc')) $('rxc').onclick = async () => {
    const days = +$('rx-days').value;
    if (!(days >= 1 && days <= CONFIG.maxAccessDays)) return errorBox($('rxmsg'), `Enter between 1 and ${CONFIG.maxAccessDays} days.`);
    let x; try { x = await api(`/students/${s.id}/reactivation-code`, { body: { accessDays: days } }); } catch (err) { return errorBox($('rxmsg'), err.message); }
    $('rx-days').value = CONFIG.reactivateDays; $('rxc').disabled = true;
    $('rxmsg').innerHTML = `<div class="msg ok">Reactivation code for ${esc(s.name)}: <b class="codebox">${x.code}</b> <button class="btn smallbtn" type="button" id="rxcp">Copy code</button> <button class="btn smallbtn" type="button" id="rxlk">Copy link</button><br>Send the code or the link. The link signs the student in and fills the code in; the code can also be typed on their Study page after signing in. It adds ${x.days} days of access and keeps all progress. It works only for this student, only once. No other code can be issued to them until this one is used or canceled. Valid until ${fmtDate(x.expiresAt)}; only works on this student's account.</div>`;
    $('rxcp').onclick = e => copy(x.code, e.currentTarget); $('rxlk').onclick = e => copy(codeUrl('reactivate', x.code), e.currentTarget); };
  $('rc').onclick = async () => { const x = await api(`/students/${s.id}/reset-code`, { body: {} });
    $('actmsg').innerHTML = `<div class="msg ok">Reset code for ${esc(x.email)}: <b class="codebox">${x.code}</b> <button class="btn smallbtn" type="button" id="cpy">Copy code</button> <button class="btn smallbtn" type="button" id="cpyl">Copy link</button><br>Valid until ${new Date(x.expiresAt).toLocaleString()}. The link opens the password reset page with the code filled in; the code can also be typed under "I have a reset code."</div>`;
    $('cpy').onclick = e => copy(x.code, e.currentTarget); $('cpyl').onclick = e => copy(codeUrl('reset', x.code), e.currentTarget); };
  $('act').onclick = async e => { const b = e.currentTarget;
    if (s.active && !b.dataset.arm) { b.dataset.arm = 1; b.textContent = 'Select again to deactivate'; return; }
    await api(`/students/${s.id}/active`, { body: { active: !s.active } }); go('student', { id: s.id }, true); };
  if (sup) { const a = $('assign'); const cur = (await api('/students')).students.find(x => x.id === s.id)?.instructor_id; if (cur) a.value = String(cur);
    a.onchange = async () => { await api(`/students/${s.id}/assign`, { body: { instructorId: +a.value } }); $('actmsg').innerHTML = '<div class="msg ok">Instructor updated.</div>'; }; }
}

/* ---------------- STAFF: INVITE CODES ---------------- */
async function vCodes() {
  app.innerHTML = '<p class="loading">Loading codes…</p>';
  const d = await api('/invites'), sup = staffRole() === 'super';
  const freeOnly = !sup && CONFIG.payments && CONFIG.payments.mode === 'live';
  const status = c => c.used_by ? `<span class="chip good">Used by ${esc(c.used_name || 'someone')}</span>` : c.expires_at < d.now ? '<span class="chip bad">Expired</span>' : '<span class="chip read">Unused</span>';
  app.innerHTML = `<div class="eyebrow">Invite codes</div><h1>Bring people in</h1>
  <p class="muted" style="max-width:62ch" ${freeOnly ? 'hidden' : ''}>Each code works once, for one person. After someone registers with it, it cannot be used again. ${sup ? 'Student codes put the new student under you. Instructor codes create an instructor account.' : 'Students who register with your code are assigned to you.'} Send either the code or its link. The link opens the account creation page with the code already filled in; the code can also be typed on the sign-in page under "I have an invite code."</p>
  ${sup && CONFIG.payments && CONFIG.payments.mode === 'live' ? `<div class="msg ok" style="max-width:70ch;margin-bottom:12px"><b>Student codes are free access.</b> Anyone who registers with one gets the full course without paying, and no commission is owed. Only you can make them. Use them for people you are sponsoring. For a whole unit or class, use <b>Purchases → Create a group</b> instead: one link, as many seats as you set, all free when you leave the order number blank.</div>` : ''}
  ${freeOnly ? `<div class="msg" style="max-width:70ch;margin-bottom:12px">Students now join by buying the course through <b>your share link</b>, so the sale is credited to you. Only the super instructor can make free student codes. <button class="btn smallbtn" type="button" id="to-share">Open Share kit</button></div>` : ''}
  <form class="panel" id="cf" novalidate ${freeOnly ? 'hidden' : ''}><h3>Create codes</h3><div class="inline">
    ${sup ? `<div class="field"><label for="c-role">Account type</label><select id="c-role"><option value="student">Student</option><option value="instructor" ${S.role === 'instructor' ? 'selected' : ''}>Instructor</option></select></div>` : ''}
    <div class="field"><label for="c-count">How many</label><input id="c-count" type="number" min="1" max="50" value="1"></div>
    <div class="field"><label for="c-days">Code valid for (days)</label><input id="c-days" type="number" min="1" max="365" value="30"></div>
    <div class="field" style="grid-column:span 2"><label for="c-note">Note (optional)</label><input id="c-note" maxlength="120" placeholder="Who it's for, or the class name"></div>
  </div><div class="row" style="margin-top:14px"><button class="btn primary" type="submit">Create</button></div><div id="c-out"></div></form>
  <h3>Your codes</h3>
  ${d.invites.length ? `<div class="table-wrap"><table class="dtable stack"><thead><tr><th>Code</th><th>Type</th><th>Note</th>${sup ? '<th>Created by</th>' : ''}<th>Expires</th><th>Status</th><th></th></tr></thead><tbody>
    ${d.invites.map(c => `<tr><td class="codebox">${c.code}</td><td>${c.role === 'instructor' ? '<span class="role">Instructor</span>' : 'Student'}</td><td>${esc(c.note || '')}</td>${sup ? `<td>${esc(c.creator)}</td>` : ''}<td>${fmtDate(c.expires_at)}</td><td>${status(c)}</td><td>${!c.used_by ? `<div class="row" style="gap:6px;flex-wrap:nowrap">${freeOnly && c.role === 'student' ? '' : `<button class="btn smallbtn" type="button" data-copy="${c.code}">Copy code</button><button class="btn smallbtn" type="button" data-copy="${codeUrl('invite', c.code)}">Copy link</button>`}<button class="btn smallbtn danger" type="button" data-rev="${c.code}">Revoke</button></div>` : ''}</td></tr>`).join('')}
  </tbody></table></div>` : '<div class="empty">No codes yet.</div>'}`;
  const resetCodeForm = () => { if (sup) $('c-role').value = 'student'; $('c-count').value = 1; $('c-days').value = 30; $('c-note').value = ''; };
  if ($('to-share')) $('to-share').onclick = () => go('sharekit');
  $('cf').onsubmit = async e => { e.preventDefault(); const out = $('c-out');
    try { const r = await api('/invites', { body: { role: sup ? $('c-role').value : 'student', count: +$('c-count').value, days: +$('c-days').value, note: $('c-note').value } });
      resetCodeForm();
      const all = r.codes.join('\n'), links = r.codes.map(c => codeUrl('invite', c)).join('\n');
      out.innerHTML = `<div class="msg ok" style="margin-top:12px">Created ${r.codes.length} ${r.role} code${r.codes.length > 1 ? 's' : ''}, valid until ${fmtDate(r.expiresAt)}. Send each person one code or its link; each works for one person only. The form is back to its defaults for the next code.
        <div class="newlinks">${r.codes.map(c => `<div class="newlink"><span class="codebox">${c}</span><span class="linktxt">${esc(codeUrl('invite', c))}</span><button class="btn smallbtn" type="button" data-copy="${codeUrl('invite', c)}">Copy link</button></div>`).join('')}</div>
        <button class="btn smallbtn" type="button" id="cpall" style="margin-top:10px">Copy ${r.codes.length > 1 ? 'all codes' : 'code'}</button> <button class="btn smallbtn" type="button" id="cplinks" style="margin-top:10px">Copy ${r.codes.length > 1 ? 'all links' : 'link'}</button> <button class="btn smallbtn" type="button" id="refresh" style="margin-top:10px">Update list</button></div>`;
      $('cpall').onclick = ev => copy(all, ev.currentTarget); $('cplinks').onclick = ev => copy(links, ev.currentTarget); $('refresh').onclick = () => go('codes', {}, true);
      out.querySelectorAll('[data-copy]').forEach(b => b.onclick = () => copy(b.dataset.copy, b));
    } catch (err) { errorBox(out, err.message); } };
  app.querySelectorAll('[data-copy]').forEach(b => b.onclick = () => copy(b.dataset.copy, b));
  app.querySelectorAll('[data-rev]').forEach(b => b.onclick = async () => { if (!b.dataset.arm) { b.dataset.arm = 1; b.textContent = 'Confirm'; return; } await api(`/invites/${b.dataset.rev}/revoke`, { body: {} }); go('codes', {}, true); });
}



/* ---------------- FAA TEST GUIDE ---------------- */
async function vFaa() {
  await refreshMe();
  const L = (href, text) => `<a href="${href}" target="_blank" rel="noopener">${text}</a>`;
  const g = ME.progress.guide || {}, c = ME.progress.certificate, ready = !!(c || ME.progress.eligible), gc = getsCert();
  const top = !gc ? '' : !g.acked && ready ? `<div class="msg ok" style="margin-top:14px"><b>You have met every course requirement.</b> Read this guide, then confirm at the bottom of the page. Your certificate appears right after.</div>`
    : !g.acked ? `<p class="muted" style="margin-top:10px">Before your course certificate is shown, you will be asked to confirm that you have read this guide. You can do that now or after you finish the course.</p>` : '';
  app.innerHTML = `<nav class="crumbs"><button type="button" id="back">Syllabus</button><span>/</span><span>FAA knowledge test guide</span></nav>
  <header class="lesson-head"><div class="eyebrow">Private Pilot Airplane (PAR)</div><h1>Taking the FAA knowledge test</h1>
  <p class="obj">How to get your endorsement, book the private pilot knowledge test, what happens on test day, and what to do with your results. Steps follow the FAA's own rules as of December 2026. Fees and procedures can change, so confirm on the linked FAA and PSI pages. This guide stays available to you at any time.</p>${top}</header>
  <div class="guide">
  <section><h2><span class="gstep">1</span> Before you schedule</h2>
    <ul><li>You must be at least <b>15</b> to take the test (14 CFR 61.35, 61.103).</li>
    <li>Finish this course first: every section quiz at ${CONFIG.completion.taskQuizMinPct}% and a full practice exam at ${CONFIG.completion.examMinPct}% or better.</li></ul></section>
  <section><h2><span class="gstep">2</span> Get your instructor's endorsement</h2>
    <ul><li>The testing center needs a <b>written endorsement</b> from an authorized instructor (a flight or ground instructor) certifying that you completed the required ground training or a home-study course and are prepared for the test (14 CFR 61.35(a)(1)).</li>
    <li>When you finish this course, your endorsement is issued on your Study page: one signed page to print and bring to the testing center. If it says endorsements are not available yet, get one from your own flight or ground instructor.</li></ul></section>
  <section><h2><span class="gstep">3</span> Get your FAA Tracking Number (FTN)</h2>
    <ol><li>Go to ${L('https://iacra.faa.gov/IACRA/', 'IACRA (iacra.faa.gov)')} and select <b>Register</b>. If you already applied for your student pilot certificate in IACRA, you have one.</li>
    <li>Choose the <b>Applicant</b> role and use your legal name exactly as it appears on your photo ID.</li>
    <li>Your <b>FTN</b> is shown on your IACRA profile. You need it to book the test.</li></ol></section>
  <section><h2><span class="gstep">4</span> Schedule the test with PSI</h2>
    <ol><li>Go to ${L('https://faa.psiexams.com/faa/login', 'PSI FAA testing (faa.psiexams.com)')} and create an account or sign in.</li>
    <li>Select the <b>Private Pilot Airplane (PAR)</b> exam.</li>
    <li>Pick a testing center, date, and time, and pay. PSI shows the current fee.</li>
    <li>Check PSI's rescheduling and cancellation rules when you book.</li></ol></section>
  <section><h2><span class="gstep">5</span> Test day</h2>
    <ul><li>Bring a <b>government-issued photo ID</b> whose name matches IACRA, and your <b>endorsement</b>.</li>
    <li>Phones, smartwatches, and notes go in a locker. The testing center gives you the testing supplement book, the same figures you practiced with here.</li>
    <li>An aviation calculator (E6B), plotter, and basic calculator are allowed under the FAA's rules for testing aids; the center makes the final call.</li>
    <li><b>60</b> multiple-choice questions, <b>2.5 hours</b>, <b>70% to pass</b> (42 correct). You can mark questions and come back to them.</li></ul></section>
  <section><h2><span class="gstep">6</span> Your results</h2>
    <ul><li>You get an <b>Airman Knowledge Test Report</b> (AKTR) right away. Keep the original; you bring it to the checkride.</li>
    <li>The AKTR lists an ACS code for every topic you missed. Your instructor must review those with you, and the examiner will check them on the checkride.</li>
    <li>A passing result is good for <b>24 calendar months</b>: take the checkride before it runs out.</li></ul></section>
  <section class="alt"><h2><span class="gstep">!</span> If you do not pass</h2>
    <ul><li>Before retesting you need an <b>endorsement from an authorized instructor</b> who gave you additional training and finds you competent to pass (14 CFR 61.49).</li>
    <li>Each attempt is a new fee.</li>
    <li>Enter the codes from your AKTR on the <button type="button" class="linkbtn" id="to-review">Review what you missed</button> page here. Those subjects reopen with focused practice.</li></ul></section>
  <section><h2><span class="gstep">7</span> On to the checkride</h2>
    <ul><li>Meet the aeronautical experience in 14 CFR 61.109 and get your instructor's endorsements for the practical test.</li>
    <li>Your instructor completes the FAA Form 8710-1 application with you in IACRA.</li>
    <li>The examiner's oral exam follows the same ACS this course is built on. Come back and review any lesson before it; your access doesn't expire.</li></ul></section>
  <p class="note">Official sources: 14 CFR 61.35, 61.39, 61.49, and the ${L('https://www.faa.gov/training_testing/testing/acs', 'FAA Airman Certification Standards')}. This guide is general information, not legal advice; the FAA's current instructions control.</p>
  ${!gc ? '' : `<section class="ack-panel" id="ack">${g.acked
    ? `<h2>Acknowledged</h2><p style="margin:0">You confirmed you read this guide on ${fmtDate(g.ackAt)}.</p>
       ${ready ? `<div style="margin-top:14px">${certButtons('mine')}</div>${c ? `<p class="muted" style="font-size:13px;margin:8px 0 0">No. ${esc(c.cert_no)} · issued ${fmtDate(c.issued_at)}</p>` : ''}` : '<p class="muted" style="margin:8px 0 0">Your certificate appears on the home page once you meet every course requirement.</p>'}`
    : `<h2>Confirm you have read this guide</h2>
       <label class="ack-check"><input type="checkbox" id="ack-cb"><span>I have read these instructions for the FAA private pilot knowledge test. I understand that the ${esc(CONFIG.schoolName)} course certificate is not an FAA certificate or an instructor endorsement; only an authorized instructor can endorse me for the test, and only the FAA can issue a pilot certificate.</span></label>
       <div id="ack-msg"></div><button class="btn primary" type="button" id="ack-btn" disabled>${ready ? 'Acknowledge and show my certificate' : 'Acknowledge'}</button>`}</section>`}
  </div>`;
  $('back').onclick = () => go('home');
  $('to-review').onclick = () => go('review');
  const cb = $('ack-cb');
  if (cb) {
    cb.onchange = () => { $('ack-btn').disabled = !cb.checked; };
    $('ack-btn').onclick = async () => {
      try { await api('/guide/ack', { body: { agree: cb.checked } }); await vFaa(); bindFigs(); app.querySelectorAll('[data-guide]').forEach(b => b.onclick = () => go('faa'));
        const a = $('ack'); if (a) a.scrollIntoView({ block: 'center' });
      } catch (e) { errorBox($('ack-msg'), e.message); }
    };
  }
  bindCertButtons();
}

/* ---------------- STAFF: QUESTION BANK ---------------- */
async function vBank() {
  app.innerHTML = '<p class="loading">Loading question bank…</p>';
  const d = await api('/bank');
  const all = d.questions;
  app.innerHTML = `<div class="eyebrow">Instructors</div><h1>Question bank</h1>
  <p class="muted" style="max-width:66ch">Every question has a permanent number (Q-001 to ${qnum(all[all.length - 1].n)}). Students see it on each question, and it is attached to any problem they report, so you can look it up here and tell Claude which one to fix. This page shows the correct answers, so it is visible to instructors only.</p>
  <div class="toolbar"><input type="search" id="bk-q" placeholder="Search: Q-042, 42, PA.I.E, or words" aria-label="Search the question bank"><span class="muted" id="bk-n"></span></div>
  <div id="bk-list"></div>`;
  const draw = term => {
    const t = term.trim().toLowerCase(), num = t.replace(/^q-?0*/, '');
    const rows = all.filter(q => !t || (/^\d+$/.test(num) && q.n === +num) || q.c.toLowerCase().startsWith(t) || ('ua.' + q.task.toLowerCase()).startsWith(t) || q.q.toLowerCase().includes(t) || q.answer.toLowerCase().includes(t));
    $('bk-n').textContent = `${rows.length} of ${all.length} questions`;
    $('bk-list').innerHTML = rows.slice(0, 250).map(q => `<div class="bkitem"><div class="row" style="gap:8px">${qtag(q.n)}<span class="code">${q.c}</span><span class="muted" style="font-size:13px">${esc(q.k)}</span></div>
      <p class="rq" style="margin:8px 0 6px">${esc(q.q)}</p>${q.fig ? `<p style="margin:0 0 6px">${figLink(q.fig)}</p>` : ''}
      <ul class="bk-opts"><li class="ok">✓ ${esc(q.answer)}</li>${q.wrong.map(w => `<li>✗ ${esc(w)}</li>`).join('')}</ul>
      <p class="muted" style="font-size:14px;margin:6px 0 0">${esc(q.e)}</p><p class="qref" style="margin-top:4px"><span class="qref-label">Reference</span> <span>${refHtml(q.r)}</span></p></div>`).join('')
      + (rows.length > 250 ? '<p class="muted">Showing the first 250. Narrow the search to see more.</p>' : '') || '<div class="empty">No questions match.</div>';
    bindFigs($('bk-list'));
  };
  $('bk-q').oninput = e => draw(e.target.value); draw('');
}

/* ---------------- SUPER: INSTRUCTORS ---------------- */
/* ---------------- course sales (Stripe) ---------------- */
// A visitor who came through an instructor's share link (/i/<slug> → /?ref=<slug>): remember it for 60 days.
const REF_KEY = 'rr-ref';
function captureRef() {
  let r = null; try { r = new URLSearchParams(location.search).get('ref'); } catch {}
  if (r && /^[a-z0-9-]{2,40}$/.test(r)) {
    try { localStorage.setItem(REF_KEY, JSON.stringify({ r, at: Date.now() })); } catch {}
    try { const u = new URL(location.href); u.searchParams.delete('ref'); history.replaceState(null, '', u.pathname + u.search + u.hash); } catch {}
  }
}
function savedRef() { try { const a = JSON.parse(localStorage.getItem(REF_KEY) || 'null'); return a && Date.now() - a.at < 60 * 864e5 ? a.r : null; } catch { return null; } }
// Buy: ask the server for a Stripe Checkout page, then go there.
async function buyCourse(btn) {
  const label = btn.textContent; btn.disabled = true; btn.textContent = 'Opening checkout…';
  try { const r = await api('/checkout', { body: { ref: savedRef() } }); location.href = r.url; }
  catch (e) { btn.disabled = false; btn.textContent = label; alertBox(e.message); }
}
function alertBox(text) { const m = document.createElement('div'); m.className = 'msg error buy-err'; m.setAttribute('role', 'alert'); m.textContent = text;
  document.querySelectorAll('.buy-err').forEach(x => x.remove()); (document.querySelector('.lh-ctas') || app).insertAdjacentElement('afterend', m); }
// After paying, Stripe sends the buyer back here with their order in the link; they choose a password to finish.
async function showClaim(prefill = {}) {
  hideChrome(); window.scrollTo(0, 0);
  const sid = prefill.session || '';
  const head = `<section class="auth"><div class="logo-card">${brandLogo('', esc(CONFIG.schoolName) + ' · Private Pilot Ground School')}</div>`;
  const foot = `<div class="links-row"><button type="button" id="cl-home">← Start page</button><button type="button" id="cl-login">Sign in</button><button type="button" id="cl-ask">Contact us</button></div></section>`;
  const wire = () => { $('cl-home').onclick = () => { history.replaceState(null, '', '/'); showLanding(); }; $('cl-login').onclick = () => showAuth('login');
    $('cl-ask').onclick = () => { history.replaceState(null, '', '/#/ask'); showAsk(); }; };
  if (!sid) { app.innerHTML = head + `<h1>Set up your course account</h1><p class="sub">Right after you pay, the checkout brings you back to a page where you choose your password. If you closed that page before finishing, use Contact us with the email you paid with, and we will send you a new link.</p>` + foot; wire(); return; }
  app.innerHTML = head + '<p class="loading">Checking your payment…</p></section>';
  let order; try { order = await api('/claim/check', { body: { session: sid, ref: savedRef() } }); }
  catch (e) { app.innerHTML = head + `<h1>Set up your course account</h1><div class="msg error">${esc(e.message)}</div>` + foot; wire(); return; }
  app.innerHTML = head + `<div class="eyebrow">Order #${esc(order.order)} · paid</div><h1>Thanks! Set up your account</h1>
    <p class="sub">Your payment went through. Choose a password to start the course. Stripe emails your receipt.</p>
    ${CONFIG.payments.mode === 'test' ? '<div class="msg warn" style="margin-bottom:12px"><b>Test mode.</b> This is a test order. Finishing creates a test student account and signs you in as that student.</div>' : ''}
    <form class="form" id="cl-form" novalidate>
      <div class="field"><label for="cl-email">Email</label><input id="cl-email" type="email" autocomplete="email" required value="${esc(order.email || '')}"><span class="hint">You sign in with this. It starts as the email you paid with; you can change it.</span></div>
      <div class="field"><label for="cl-name">Full name</label><input id="cl-name" autocomplete="name" required value="${esc(order.name || '')}"><span class="hint">Printed on your certificate exactly as entered.</span></div>
      <div class="field"><label for="cl-pw">Password</label><input id="cl-pw" type="password" autocomplete="new-password" minlength="10" required><span class="hint">At least 10 characters.</span></div>
      <div class="field"><label for="cl-pw2">Confirm password</label><input id="cl-pw2" type="password" autocomplete="new-password" required></div>
      ${order.instructors ? `<div class="field"><label for="cl-ref">Did an instructor refer you? <span class="muted">(optional)</span></label><select id="cl-ref"><option value="">No one / not sure</option>${order.instructors.map(i => `<option value="${i.id}"${order.suggested === i.id ? ' selected' : ''}>${esc(i.name)}</option>`).join('')}</select><span class="hint">If an instructor told you about the course, pick them so they get credit. They become your instructor.</span></div>` : ''}
      <div class="field terms-box"><label class="check"><input id="cl-terms" type="checkbox"> <span>I have read and agree to the <a href="/terms" target="_blank" rel="noopener">Terms of Use and Disclaimer</a>.</span></label></div>
      <div id="cl-msg"></div><button class="btn primary" type="submit" id="cl-go">Create my account</button></form>` + foot;
  wire(); enhancePasswords(app);
  $('cl-form').onsubmit = async e => {
    e.preventDefault(); const msg = $('cl-msg'), btn = $('cl-go'); errorBox(msg, ''); btn.disabled = true;
    try {
      if ($('cl-pw').value !== $('cl-pw2').value) throw new Error('The two passwords do not match.');
      if (!$('cl-terms').checked) throw new Error('Check the box to accept the Terms of Use and Disclaimer.');
      ME = await api('/claim', { body: { session: sid, email: $('cl-email').value.trim(), name: $('cl-name').value.trim(), password: $('cl-pw').value, acceptTerms: true, ref: savedRef(), referrerId: $('cl-ref') ? $('cl-ref').value || null : null } });
      await refreshMe(); LESSONS = null; history.replaceState(null, '', '/#/home'); enter();
    } catch (err) { errorBox(msg, err.message); btn.disabled = false; }
  };
}
// FAA test results that students report: the course's real pass rate, and what students miss on the FAA test.
async function vOutcomes() {
  app.innerHTML = '<p class="loading">Loading results…</p>';
  const d = await api('/course-results');
  const pct = (a, b) => b ? Math.round(a / b * 100) + '%' : '—';
  const tile = (v, l) => `<div class="oc-tile"><b>${v}</b><span>${l}</span></div>`;
  app.innerHTML = `<div class="eyebrow">Super instructor</div><h1>FAA test results</h1>
  <p class="muted" style="max-width:66ch">What students report after taking the FAA knowledge test (on their Study page), for real students only. A student who failed and later passed counts once, as passed. Students who never report a result are not counted in the pass rate.</p>
  <div class="oc-tiles">${tile(pct(d.passed, d.reported), 'pass rate')}${tile(d.passed, 'passed')}${tile(d.failed, 'did not pass')}${tile(d.reported + ' of ' + d.students, 'students reported a result')}</div>
  ${d.reported < 20 ? `<p class="msg warn" style="margin-top:12px">Only ${d.reported} result${d.reported === 1 ? '' : 's'} so far. Treat the numbers as early signs until there are at least 20 or so.</p>` : ''}
  <section class="panel"><h3>Does the ${d.examMinPct}% practice exam goal predict passing?</h3>
    <div class="table-wrap"><table class="dtable"><thead><tr><th>Before their FAA test, best full practice exam</th><th class="num">Students</th><th class="num">Passed</th><th class="num">Pass rate</th></tr></thead><tbody>
      <tr><td>${d.examMinPct}% or higher</td><td class="num">${d.ready.n}</td><td class="num">${d.ready.passed}</td><td class="num">${pct(d.ready.passed, d.ready.n)}</td></tr>
      <tr><td>Below ${d.examMinPct}%, or none taken</td><td class="num">${d.notReady.n}</td><td class="num">${d.notReady.passed}</td><td class="num">${pct(d.notReady.passed, d.notReady.n)}</td></tr></tbody></table></div>
    <p class="muted" style="font-size:14px;margin:8px 0 0">Average best full practice exam: ${d.avgPassed == null ? '—' : d.avgPassed + '%'} for students who passed, ${d.avgFailed == null ? '—' : d.avgFailed + '%'} for students who did not.</p></section>
  <section class="panel"><h3>Most-missed topics on the FAA test</h3><p class="muted" style="margin:0 0 8px;font-size:14px">From the codes students entered off their FAA test reports. These are the lessons to strengthen first.</p>
    ${d.codes.length ? `<div class="table-wrap"><table class="dtable"><thead><tr><th>Code</th><th>Topic</th><th class="num">Students</th></tr></thead><tbody>${d.codes.map(c => `<tr><td><button type="button" class="code" style="border:0;cursor:pointer" data-t="${esc(c.task_id)}">${esc(c.code)}</button></td><td>${esc(c.text || c.title)}<br><span class="muted" style="font-size:13px">Lesson ${esc(c.task_id)} ${esc(c.title)}</span></td><td class="num">${c.n}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">No codes entered yet.</div>'}</section>`;
  app.querySelectorAll('[data-t]').forEach(b => b.onclick = () => go('lesson', { task: b.dataset.t }));
}
async function vPurchases() {
  app.innerHTML = '<p class="loading">Loading purchases…</p>';
  const d = await api('/purchases'), st = d.setup;
  const money = c => c == null ? '' : '$' + (c / 100).toFixed(2);
  const chk = (ok, txt) => `<li class="${ok ? 'ok' : 'todo'}"><span aria-hidden="true">${ok ? '✓' : '○'}</span> ${txt}</li>`;
  const modeTxt = { off: 'Off: sales are disabled.', test: 'Test: nothing is shown to the public. Only test orders (Stripe sandbox) can be claimed.', live: 'Live: the start page shows the Buy button. Only real orders can be claimed.' }[st.mode];
  const refundNote = p => { if (p.status === 'refunded') return ''; const until = p.created_at + d.refundDays * 864e5;
    const why = p.cert_at ? 'certificate issued' : d.now > until ? `${d.refundDays} days passed` : '';
    return `<br><span class="muted" style="font-size:12.5px">${why ? 'Not refundable: ' + why : 'Refundable until ' + fmtDate(until)}</span>`; };
  const statusChip = p => p.status === 'refunded' ? '<span class="chip bad">Refunded</span>' : p.status === 'paid' ? '<span class="chip good">Paid</span>' : p.status === 'partial_refund' ? '<span class="chip warn">Partly refunded</span>' : `<span class="chip">${esc(p.status)}</span>`;
  const keyOk = st.secretKey && (st.mode !== 'live' || st.keyMode === 'live');
  app.innerHTML = `<div class="eyebrow">Super instructor</div><h1>Purchases</h1>
  <p class="muted" style="max-width:66ch">Course sales go through Stripe Managed Payments: Stripe is the merchant of record, takes the payment, collects sales tax, and emails the receipt. After paying, the buyer comes straight back here to choose a password, which creates their student account. A buyer who came through an instructor’s share link becomes that instructor’s student; anyone else becomes yours. Refund in Stripe (Transactions &gt; the payment &gt; Refund); a full refund closes the account that came with the order.</p>
  <section class="panel"><h3>Setup</h3><p style="margin:0 0 8px"><b>Mode:</b> ${esc(modeTxt)}</p>
    <ul class="setup-list">${chk(!!st.priceId, `Course price in Stripe (STRIPE_PRICE_ID)${st.priceId ? ': <code>' + esc(st.priceId) + '</code>' : ''}`)}${chk(keyOk, `Stripe secret key (STRIPE_SECRET_KEY)${st.secretKey ? ` · ${st.keyMode === 'live' ? 'live' : 'test (sandbox)'} key` : ''}${st.mode === 'live' && st.secretKey && st.keyMode !== 'live' ? ' · <b>a live key is needed in live mode</b>' : ''}`)}${chk(st.webhookSecret, 'Webhook signing secret (STRIPE_WEBHOOK_SECRET)')}${chk(!!st.price, `Price shown on the start page (COURSE_PRICE)${st.price ? ': ' + esc(st.price) : ''}`)}
      ${chk(st.avalara.token && st.avalara.company, `Avalara 1099 &amp; W-9 for instructor W-9s (AVALARA_1099_TOKEN, AVALARA_COMPANY_ID) · ${st.avalara.env}`)}${chk(st.avalara.issuer, 'Avalara issuer for 1099-NEC forms (AVALARA_ISSUER_ID)')}</ul>
    <p style="margin:10px 0 4px;font-size:14.5px"><b>Webhook URL</b> for Stripe (events: checkout.session.completed, checkout.session.async_payment_succeeded, charge.refunded):</p><p class="row" style="gap:6px;margin:0"><code class="sel">${esc(st.webhookUrl)}</code><button class="btn smallbtn" type="button" id="pu-cw">Copy</button></p>
    ${st.priceId && st.secretKey && st.mode !== 'off' ? `<div class="row" style="gap:8px;margin-top:12px"><button class="btn primary" type="button" id="pu-buy">${st.mode === 'test' ? 'Preview: buy with a test card' : 'Open the checkout'}</button></div>
      ${st.mode === 'test' ? '<p class="muted" style="font-size:13.5px;margin:6px 0 0">Test card: 4242 4242 4242 4242, any future date, any CVC. Finishing the account setup afterward signs you in as the new test student.</p>' : ''}` : ''}</section>
  <div id="pu-comm"></div><div id="pu-groups"></div><h2 class="ref-h" style="margin-top:22px">Orders</h2>
  ${st.secretKey ? `<div class="row" style="gap:8px;align-items:center;margin:0 0 10px"><button class="btn smallbtn" type="button" id="pu-sync">Check Stripe for missed orders</button><span id="pu-syncout" class="muted" style="font-size:14px">Normally not needed: orders arrive automatically. This double-checks the last 100 payments in Stripe.</span></div>` : ''}
  ${d.purchases.length ? `<div class="table-wrap"><table class="dtable stack"><thead><tr><th>Order</th><th>Buyer</th><th>Status</th><th>Student of</th><th>Account</th></tr></thead><tbody>
    ${d.purchases.map(p => `<tr><td><b>#${p.order_number}</b>${p.test_mode ? ' <span class="chip warn">Test</span>' : ''}<br><span class="muted" style="font-size:13px">${fmtDate(p.created_at)} · ${esc(money(p.total_usd))}</span></td>
      <td>${esc(p.name || '')}<br><span class="muted" style="font-size:13px">${esc(p.email)}</span></td><td>${statusChip(p)}${refundNote(p)}</td>
      <td>${esc(p.instructor_name || '')}${p.referrer_name ? `<br><span class="muted" style="font-size:13px">Referred by ${esc(p.referrer_name)}${p.referrer_source === 'buyer' ? ' (picked by the buyer)' : p.referrer_source === 'group' ? ' (group checkout link)' : ' (share link)'} · ${esc(money(p.commission_cents))} commission</span>` : ''}</td><td>${p.group_code ? `<span class="muted">Group: ${p.seats} seat${p.seats === 1 ? '' : 's'}</span><br><span class="codebox">${esc(p.group_code)}</span>` : p.claimed_by ? `<button type="button" class="linkbtn" data-st="${p.claimed_by}">${esc(p.claimed_name || 'Open')}</button>${p.status === 'refunded' ? '<br><span class="muted" style="font-size:13px">Closed by the refund</span>' : ''}`
        : p.claimLink ? `<span class="muted">Not set up yet</span><br><button type="button" class="btn smallbtn" data-cl="${esc(p.claimLink)}">Copy account setup link</button>` : '<span class="muted">Not set up</span>'}</td></tr>`).join('')}
  </tbody></table></div><p class="muted" style="font-size:13.5px">If a buyer closed the page before choosing a password, send them their order’s account setup link. Anyone with that link can create the account for that order, so send it only to the buyer.</p>` : '<div class="empty">No orders yet. Test orders appear here as soon as a test checkout is paid.</div>'}`;
  $('pu-cw').onclick = e => copy(st.webhookUrl, e.currentTarget);
  if ($('pu-sync')) $('pu-sync').onclick = async e => { const b = e.currentTarget, out = $('pu-syncout'); b.disabled = true; out.textContent = 'Checking Stripe…';
    try { const r = await api('/purchases/sync', { body: {} }); out.textContent = r.added ? `Found and added ${r.added} missed order${r.added === 1 ? '' : 's'}.` : `All ${r.checked} recent ClearedFor107 payments in Stripe are already here.`; if (r.added) setTimeout(vPurchases, 1500); }
    catch (err) { out.textContent = err.message; } b.disabled = false; };
  if ($('pu-buy')) $('pu-buy').onclick = async e => { const b = e.currentTarget; b.disabled = true; try { const r = await api('/checkout', { body: {} }); location.href = r.url; } catch (err) { b.disabled = false; alert(err.message); } };
  app.querySelectorAll('[data-cl]').forEach(b => b.onclick = e => copy(b.dataset.cl, e.currentTarget));
  app.querySelectorAll('[data-st]').forEach(b => b.onclick = () => go('student', { id: +b.dataset.st }));
  commissionsPanel(); groupsPanel();
}
// Instructor commissions: what each instructor has earned through their share link, and recording payments.
const usd2 = c => '$' + ((c || 0) / 100).toFixed(2);
const PAYOUT_METHODS = { zelle: 'Zelle', paypal: 'PayPal', venmo: 'Venmo', cashapp: 'Cash App' };
const PAYOUT_TO = { zelle: 'Zelle email or phone number', paypal: 'PayPal email', venmo: 'Venmo username (@name) or phone', cashapp: 'Cash App $cashtag' };
const COMM_STATE = { pending: ['In refund window', 'read'], owed: ['Owed', 'warn'], paid: ['Paid', 'good'], void: ['Refunded · no commission', ''], clawback: ['Refunded after payment · taken off next payment', 'bad'], clawed: ['Refunded after payment · taken back', ''] };
async function commissionsPanel() {
  const box = $('pu-comm'); if (!box) return;
  let d; try { d = await api('/commissions'); } catch (e) { box.innerHTML = `<div class="msg error">${esc(e.message)}</div>`; return; }
  const rows = d.instructors;
  const near = rows.filter(r => r.w9Level && !r.w9At && !r.optOut);
  box.innerHTML = `${near.length ? `<div class="msg warn w9-banner"><b>W-9 threshold ${near.some(r => r.w9Level === 2) ? 'reached' : 'approaching'}.</b> ${near.map(r => `${esc(r.name)}: ${usd2(r.earnedYear)} earned in ${r.year}${r.w9Level === 2 ? ' (W-9 needed before their next payment)' : ' (over 75% of ' + usd2(r.w9Threshold) + ')'}`).join('; ')}. ${d.avalara.ready ? 'Avalara requests the W-9 automatically at the threshold.' : 'Set up Avalara 1099 &amp; W-9 (start the W-9 trial) or collect a paper W-9.'}</div>` : ''}
  <section class="panel"><h3>Instructor commissions${d.test ? ' <span class="chip warn">Test orders</span>' : ''}</h3>
    <p class="muted" style="margin:0 0 10px;font-size:14.5px;max-width:72ch">Every instructor earns <b>${d.rate}%</b> of the course price before tax on each sale made through their share link (Share kit). New instructors get it automatically; change one instructor's rate on Manage &gt; Instructors. A commission is owed once the ${d.refundDays}-day refund window has passed. Pay instructors yourself (for example by bank transfer or Zelle), then record it here. If Stripe refunds an order after you paid its commission, the amount is taken off the next payment. A W-9 is asked for only when a payment would bring an instructor's commissions for the year to $2,000 (the 2026 Form 1099-NEC threshold). With Avalara set up, the request is emailed automatically and the W-9 is marked on file when they sign it; until then that payment can't be recorded. File Form 1099-NEC for anyone you pay $2,000 or more in a calendar year.</p>
    ${rows.length ? `<div class="table-wrap"><table class="dtable stack"><thead><tr><th>Instructor</th><th class="num">Rate</th><th class="num">Sales</th><th class="num">In refund window</th><th class="num">Owed now</th><th class="num">Paid to date</th><th></th></tr></thead><tbody>
      ${rows.map(r => `<tr><td><b>${esc(r.name)}</b>${r.removed ? ' <span class="muted" style="font-size:13px">(removed)</span>' : ''}<br><span class="muted" style="font-size:13px">${esc(r.email || '')}</span>
          <br><span style="font-size:13px">${r.optOut ? '<span class="chip">Declined commissions</span>' : r.taxAckAt ? `<span class="chip good">Tax notice accepted ${fmtDate(r.taxAckAt)}</span>` : '<span class="chip warn">Tax notice not answered yet</span>'}</span>
          ${r.optOut ? '' : `<br><span style="font-size:13px" class="${r.w9Due && !r.w9At ? 'w9-due' : 'muted'}">${usd2(r.paidYear || 0)} paid in ${r.year || new Date().getFullYear()}. ${r.w9At ? `W-9 on file${r.w9Avalara ? ' in Avalara' : ''} (${fmtDate(r.w9At)})${r.w9Tin ? ' · IRS TIN check: ' + esc(r.w9Tin) : ''}.`
              : r.w9Avalara ? `W-9 requested from Avalara ${fmtDate(r.w9RequestedAt)}; waiting for ${esc(r.name.split(' ')[0])} to fill it out.${r.w9Due ? ' <b>Needed before the next payment.</b>' : ''}`
              : r.w9Due ? `<b>W-9 needed before the next payment</b> (it reaches ${usd2(r.w9Threshold)}).` : `W-9 not needed until ${usd2(r.w9Threshold || 200000)} in a year.`}</span>
            ${r.w9Error ? `<br><span class="chip bad" style="font-size:12px">${esc(r.w9Error)}</span>` : ''}
            ${!r.w9At && d.avalara.ready ? `<br><button class="btn smallbtn" type="button" data-w9req="${r.id}" style="margin-top:4px">${r.w9Avalara ? 'Resend the Avalara W-9 email' : r.w9Due ? 'Send W-9 request now' : 'Send a W-9 request early'}</button>` : ''}
            ${r.w9Avalara ? '' : `<br><label class="check" style="font-size:13px;margin-top:4px"><input type="checkbox" data-w9="${r.id}"${r.w9At ? ' checked' : ''}> <span>Paper W-9 on file${r.w9At ? ' (' + fmtDate(r.w9At) + ')' : ''}</span></label>`}`}
          <br><span class="muted" style="font-size:13px">${r.payoutMethod ? `Pay by ${esc(PAYOUT_METHODS[r.payoutMethod] || r.payoutMethod)}: <span class="sel">${esc(r.payoutTo)}</span>` : 'No payment details yet (they add them in Share kit)'}</span>
          ${r.payoutUpdatedAt && Date.now() - r.payoutUpdatedAt < 14 * 864e5 ? `<br><span class="chip warn" style="font-size:12px">Payment details changed ${fmtDate(r.payoutUpdatedAt)}: confirm with ${esc(r.name.split(' ')[0])} before paying</span>` : ''}</td><td class="num">${r.rate}%${r.custom ? '' : ' <span class="muted" style="font-size:12px">default</span>'}</td><td class="num">${r.sales}</td><td class="num">${usd2(r.pending)}</td>
        <td class="num"><b>${usd2(Math.max(0, r.due))}</b>${r.clawback ? `<br><span class="muted" style="font-size:12.5px">${usd2(r.owed)} earned, less ${usd2(r.clawback)} already paid on orders refunded later${r.due < 0 ? `; ${usd2(-r.due)} comes off future commissions` : ''}</span>` : ''}</td><td class="num">${usd2(r.paidTotal)}</td>
        <td>${r.optOut ? '' : !r.taxAckAt && r.due > 0 ? '<span class="muted" style="font-size:13px">Can be paid after they accept the tax notice</span>' : r.due > 0 && r.w9Due && !r.w9At ? '<span class="muted" style="font-size:13px">Get their W-9 first, then check "W-9 on file"</span>' : r.due > 0 ? `<button class="btn smallbtn primary" type="button" data-pay="${r.id}" data-amt="${r.due}" data-name="${esc(r.name)}">Record ${usd2(r.due)} paid</button>` : r.due === 0 && r.clawback > 0 && r.owed > 0 ? `<button class="btn smallbtn" type="button" data-pay="${r.id}" data-amt="0" data-name="${esc(r.name)}">Settle: nothing to pay</button>` : ''}${r.items.length ? ` <button class="btn smallbtn" type="button" data-det="${r.id}">Sales</button>` : ''}</td></tr>
        <tr class="comm-det" id="cd-${r.id}" hidden><td colspan="7">${r.items.map(i => `<div class="comm-item">Order #${i.order} · ${fmtDate(i.at)} · ${i.group ? `Group: ${esc(i.group.org)}, ${i.group.seats} seats` : esc(i.firstName)} · ${usd2(i.cents)} <span class="chip ${COMM_STATE[i.state][1]}">${COMM_STATE[i.state][0]}</span>${i.state === 'pending' ? ` <span class="muted" style="font-size:12.5px">owed from ${fmtDate(i.earnedAt)}</span>` : ''}</div>`).join('')}</td></tr>`).join('')}
    </tbody></table></div>` : '<div class="empty">No instructors yet. Add instructors on Manage &gt; Instructors; each one gets a share link that earns commissions.</div>'}
    <div id="comm-msg"></div>
    ${Object.entries(d.yearEnd || {}).some(([, v]) => v.length) ? `<section class="ye"><h4>Year-end Form 1099-NEC</h4><p class="muted" style="margin:0 0 6px;font-size:14px">Instructors paid ${usd2(d.avalara.threshold)} or more in a calendar year. ${d.avalara.ready && d.avalara.issuer ? 'Create the drafts here in January, then review, schedule, and file them in Avalara (deadline January 31).' : 'Set up Avalara (token, company, and issuer) to create these automatically.'}</p>
      ${Object.entries(d.yearEnd).filter(([, v]) => v.length).map(([y, v]) => `<div class="ye-year"><b>${y}</b>${v.map(x => `<div class="comm-item">${esc(x.name)} · ${usd2(x.paid)} · ${x.formId ? `<span class="chip good">1099 draft created ${fmtDate(x.formAt)}</span>` : x.w9 ? (x.w9Avalara ? '<span class="chip">W-9 in Avalara</span>' : '<span class="chip warn">Paper W-9: create this 1099 in Avalara by hand</span>') : '<span class="chip bad">No W-9 yet</span>'}</div>`).join('')}
        ${d.avalara.ready && d.avalara.issuer && v.some(x => !x.formId && x.w9Avalara) ? `<button class="btn smallbtn primary" type="button" data-mk1099="${y}" style="margin-top:6px">Create ${y} 1099-NEC drafts in Avalara</button>` : ''}<div class="muted" id="ye-out-${y}" style="font-size:13.5px;margin-top:4px"></div></div>`).join('')}</section>` : ''}
    ${d.payouts.length ? `<details style="margin-top:12px"><summary><b>Payment history</b></summary><ul class="comm-hist">${d.payouts.map(p => `<li>${fmtDate(p.paid_at)} · ${esc(p.name)} · <b>${usd2(p.amount_cents)}</b>${p.note ? ' · ' + esc(p.note) : ''} ${!p.amount_cents ? '' : p.confirmed_at ? `<span class="chip good">Received, confirmed ${fmtDate(p.confirmed_at)}</span>` : '<span class="chip warn">Waiting for the instructor to confirm receipt</span>'}</li>`).join('')}</ul></details>` : ''}</section>`;
  box.querySelectorAll('[data-w9req]').forEach(b => b.onclick = async () => { b.disabled = true; try { const r = await api(`/instructors/${b.dataset.w9req}/w9-request`, { body: {} }); b.textContent = r.resent ? 'Email resent' : 'Request sent'; setTimeout(commissionsPanel, 1200); } catch (e) { b.disabled = false; errorBox($('comm-msg'), e.message); } });
  box.querySelectorAll('[data-mk1099]').forEach(b => b.onclick = async () => { if (!confirm(`Create ${b.dataset.mk1099} Form 1099-NEC drafts in Avalara for the instructors listed? Nothing is filed until you review and schedule them in Avalara.`)) return;
    b.disabled = true; const out = $('ye-out-' + b.dataset.mk1099); out.textContent = 'Creating…';
    try { const r = await api('/tax-forms/1099', { body: { year: +b.dataset.mk1099 } }); out.innerHTML = r.results.length ? r.results.map(x => `${esc(x.name)}: ${esc(x.status)}`).join('<br>') : 'No one reached the threshold.'; setTimeout(commissionsPanel, 2500); }
    catch (e) { out.textContent = e.message; b.disabled = false; } });
  box.querySelectorAll('[data-w9]').forEach(c => c.onchange = async () => { try { await api(`/instructors/${c.dataset.w9}/w9`, { body: { on: c.checked } }); commissionsPanel(); } catch (e) { errorBox($('comm-msg'), e.message); } });
  box.querySelectorAll('[data-det]').forEach(b => b.onclick = () => { const r = $('cd-' + b.dataset.det); r.hidden = !r.hidden; });
  box.querySelectorAll('[data-pay]').forEach(b => b.onclick = async () => {
    const note = +b.dataset.amt ? prompt(`Record that you paid ${b.dataset.name} ${usd2(+b.dataset.amt)}.\n\nOptional note (how you paid, for example "Zelle 11/15"):`, '') : (confirm(`${b.dataset.name}'s new commissions equal what was already paid on refunded orders, so nothing is owed. Close them out?`) ? 'Settled: refunds offset new commissions' : null);
    if (note === null) return;
    try { await api(`/commissions/${b.dataset.pay}/pay`, { body: { amountCents: +b.dataset.amt, note } }); commissionsPanel(); }
    catch (e) { errorBox($('comm-msg'), e.message); } });
}
// Group purchases: requests from the public Group pricing page, and the groups (one join code with N seats each).
async function groupsPanel() {
  const box = $('pu-groups'); if (!box) return;
  const [d, gs] = await Promise.all([api('/groups'), api('/my-groups')]);
  const usd = n => '$' + Number(n).toLocaleString('en-US');
  const reqNew = d.requests.filter(r => r.status === 'new');
  const gsGroups = d.groups.map(g => ({ code: g.code, org: g.org, seats: g.seats, closed: !!g.closed_at }));
  const reqRow = r => `<tr class="${r.status === 'done' ? 'muted' : ''}"><td><b>${esc(r.org)}</b><br><span class="muted" style="font-size:13px">${fmtDate(r.created_at)}${r.ref_name ? ` · via ${esc(r.ref_name)}'s link` : ''}</span></td>
    <td>${esc(r.name)}<br><a href="mailto:${esc(r.email)}">${esc(r.email)}</a>${r.phone ? '<br>' + esc(r.phone) : ''}</td>
    <td class="num"><b>${r.seats}</b><br><span class="muted" style="font-size:13px">${r.quote ? 'quote' : usd(r.perSeat) + ' each = ' + usd(r.perSeat * r.seats)}</span></td>
    <td style="max-width:28ch;font-size:14px">${esc(r.message || '')}</td>
    <td><div class="row" style="gap:6px">${r.status === 'new' ? `${gs.open ? `<button class="btn smallbtn primary" type="button" data-gsfill="${r.id}">Make checkout link</button>` : ''}<button class="btn smallbtn" type="button" data-gfill="${r.id}">Create group</button><button class="btn smallbtn" type="button" data-gdone="${r.id}">Mark handled</button>` : `<button class="btn smallbtn" type="button" data-gnew="${r.id}">Reopen</button>`}</div></td></tr>`;
  const grpRow = g => { const link = codeUrl('invite', g.code);
    return `<tr><td><b>${esc(g.org)}</b>${g.closed_at ? ' <span class="chip">Closed</span>' : ''}<br><span class="muted" style="font-size:13px">${fmtDate(g.created_at)}${g.order_number ? ' · order #' + g.order_number : ''}</span>${g.contact_email ? `<br><span class="muted" style="font-size:13px">${esc(g.contact_name || '')} ${esc(g.contact_email)}</span>` : ''}</td>
    <td><span class="codebox">${esc(g.code)}</span><div class="row" style="gap:6px;margin-top:6px"><button class="btn smallbtn" type="button" data-gcopy="${esc(link)}">Copy link</button><button class="btn smallbtn" type="button" data-gcopy="${esc(g.code)}">Copy code</button></div><div class="row" style="gap:6px;margin-top:6px">${g.leader_token ? `<button class="btn smallbtn" type="button" data-gcopy="${esc(location.origin + '/#/lead/' + g.leader_token)}">Copy leader link</button><a class="btn smallbtn" href="/#/lead/${esc(g.leader_token)}" target="_blank" rel="noopener">Open</a>` : ''}<button class="btn smallbtn" type="button" data-gact="newlead" data-gc="${esc(g.code)}" title="Makes the old leader link stop working">New leader link</button></div></td>
    <td class="num"><b>${g.used}</b> of ${g.seats}<br><span class="muted" style="font-size:13px">${Math.max(0, g.seats - g.used)} left</span></td><td>${esc(g.instructor_name || '')}${g.sold_by_name ? `<br><span class="muted" style="font-size:13px">Sold by ${esc(g.sold_by_name)}</span>` : ''}</td>
    <td><div class="row" style="gap:6px"><button class="btn smallbtn" type="button" data-gseats="${esc(g.code)}" data-cur="${g.seats}">Change seats</button>${g.closed_at ? `<button class="btn smallbtn" type="button" data-gact="reopen" data-gc="${esc(g.code)}">Reopen</button>` : `<button class="btn smallbtn danger" type="button" data-gact="close" data-gc="${esc(g.code)}">Close link</button>`}</div></td></tr>`; };
  box.innerHTML = `<h2 class="ref-h" style="margin-top:22px">Group purchases${reqNew.length ? ` <span class="chip warn">${reqNew.length} new request${reqNew.length > 1 ? 's' : ''}</span>` : ''}</h2>
    <p class="muted" style="max-width:70ch;margin-top:0">Organizations ask for group access on the public <a href="/group-pricing" target="_blank" rel="noopener">Group pricing</a> page. Answer with <b>Make checkout link</b>: the coordinator pays on a secure Stripe page, and the site makes the group and shows them their group link and private group leader link. Instructors make checkout links the same way from their <b>Groups</b> page (5–49 people, at the price list); those groups' students are theirs, and the sale earns their commission. Requests from a visitor who came through an instructor's share link also show on that instructor's Groups page. <b>Create a group</b> by hand is for groups paid some other way, or for <b>free access</b> to a unit you sponsor (for example, a cadet program): create it with no order number and nobody pays. Only you can create free groups or quote 50 or more. Prices: ${usd(d.pricing.base)} each; ${d.pricing.tiers.map(t => `${t.min}–${t.max} people ${usd(t.perSeat)} each (${t.pct}% off)`).join('; ')}; ${d.pricing.quoteMin}+ by quote.</p>
    ${d.requests.length ? `<details class="ref-fold" ${reqNew.length ? 'open' : ''}><summary><span>Requests</span> <span class="muted">${d.requests.length} · ${reqNew.length} new</span></summary><div class="table-wrap"><table class="dtable stack"><thead><tr><th>Organization</th><th>Contact</th><th class="num">People</th><th>Message</th><th></th></tr></thead><tbody>${d.requests.map(reqRow).join('')}</tbody></table></div></details>` : '<p class="muted">No group requests yet.</p>'}
    ${gs.open ? gsFormHtml(gs, gsGroups, true) : '<div class="msg warn">Group checkout links open when course sales are live.</div>'}
    <div id="gs-orders">${gsOrdersHtml(gs, true)}</div>
    <form class="panel" id="gf" novalidate><h3>Create a group by hand</h3>
      <div class="inline"><div class="field"><label for="gf-org">Organization</label><input id="gf-org" maxlength="120"></div><div class="field"><label for="gf-seats">Seats</label><input id="gf-seats" type="number" min="1" max="1000" style="max-width:8em"></div></div>
      <div class="inline"><div class="field"><label for="gf-cname">Coordinator name</label><input id="gf-cname" maxlength="80"></div><div class="field"><label for="gf-email">Coordinator email</label><input id="gf-email" type="email" maxlength="200"><span class="hint">With the group code, lets them check seats used on the Group pricing page.</span></div></div>
      <div class="inline"><div class="field"><label for="gf-order">Order number <span class="muted">(optional, for your records)</span></label><input id="gf-order" inputmode="numeric"></div><div class="field"><label for="gf-inst">Students go to</label><select id="gf-inst">${d.instructors.map(i => `<option value="${i.id}">${esc(i.name)}${i.role === 'super' ? ' (you)' : ''}</option>`).join('')}</select></div></div>
      <div class="field"><label for="gf-note">Note <span class="muted">(optional)</span></label><input id="gf-note" maxlength="500"></div>
      <input type="hidden" id="gf-req"><div class="row" style="margin-top:10px"><button class="btn primary" type="submit">Create group</button></div><div id="gf-out"></div></form>
    ${d.groups.length ? `<div class="table-wrap"><table class="dtable stack"><thead><tr><th>Group</th><th>Join code</th><th class="num">Seats</th><th>Students go to</th><th></th></tr></thead><tbody>${d.groups.map(grpRow).join('')}</tbody></table></div>` : ''}`;
  const reload = () => groupsPanel();
  labelTables(box);
  gsBind(box, gs, gsGroups, true, reload);
  box.querySelectorAll('[data-gsfill]').forEach(b => b.onclick = () => { const r = d.requests.find(x => x.id === +b.dataset.gsfill), f = $('gs-form'); if (!f) return;
    if ($('gs-kind')) { $('gs-kind').value = ''; } $('gs-org').value = r.org; $('gs-cname').value = r.name; $('gs-email').value = r.email; $('gs-seats').value = r.seats; $('gs-req').value = r.id;
    $('gs-seats').dispatchEvent(new Event('input')); f.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  box.querySelectorAll('[data-gcopy]').forEach(b => b.onclick = () => copy(b.dataset.gcopy, b));
  box.querySelectorAll('[data-gdone]').forEach(b => b.onclick = async () => { await api(`/group-requests/${b.dataset.gdone}/done`, { body: {} }); reload(); });
  box.querySelectorAll('[data-gnew]').forEach(b => b.onclick = async () => { await api(`/group-requests/${b.dataset.gnew}/new`, { body: {} }); reload(); });
  box.querySelectorAll('[data-gfill]').forEach(b => b.onclick = () => { const r = d.requests.find(x => x.id === +b.dataset.gfill);
    $('gf-org').value = r.org; $('gf-seats').value = r.seats; $('gf-cname').value = r.name; $('gf-email').value = r.email; $('gf-req').value = r.id; $('gf').scrollIntoView({ behavior: 'smooth', block: 'start' }); $('gf-order').focus(); });
  box.querySelectorAll('[data-gact]').forEach(b => b.onclick = async () => { if ((b.dataset.gact === 'close' || b.dataset.gact === 'newlead') && !b.dataset.arm) { b.dataset.arm = 1; b.textContent = b.dataset.gact === 'close' ? 'Confirm close' : 'Confirm: old link stops'; return; }
    await api(`/groups/${b.dataset.gc}/${b.dataset.gact}`, { body: {} }); reload(); });
  box.querySelectorAll('[data-gseats]').forEach(b => b.onclick = () => { const cell = b.parentElement;
    cell.innerHTML = `<input type="number" min="1" max="1000" value="${b.dataset.cur}" style="width:6em"> <button class="btn smallbtn primary" type="button">Save</button>`;
    cell.querySelector('button').onclick = async () => { try { await api(`/groups/${b.dataset.gseats}/seats`, { body: { seats: +cell.querySelector('input').value } }); reload(); } catch (e) { errorBox(cell, e.message); } }; });
  $('gf').onsubmit = async e => { e.preventDefault();
    try { const r = await api('/groups', { body: { org: $('gf-org').value, seats: $('gf-seats').value, contactName: $('gf-cname').value, email: $('gf-email').value, order: $('gf-order').value, instructorId: $('gf-inst').value, note: $('gf-note').value, requestId: $('gf-req').value || null } });
      await groupsPanel(); const out = $('gf-out'); if (out) out.innerHTML = `<div class="msg ok" style="margin-top:10px">Group created. Join code <b class="codebox">${esc(r.code)}</b>. Copy the group link and the leader link from the list below and send both to the coordinator.</div>`;
    } catch (err) { errorBox($('gf-out'), err.message); } };
}

async function vInstructors() {
  app.innerHTML = '<p class="loading">Loading instructors…</p>';
  const d = await api('/instructors');
  app.innerHTML = `<div class="eyebrow">Super instructor</div><h1>Instructors</h1>
  <p class="muted" style="max-width:62ch">Add an instructor by giving them an instructor invite code. Removing an instructor signs them out, disables their unused codes, and moves their students to you.${inTestMode() ? '' : ' Students who buy after coming through an instructor’s share link (Share kit) become that instructor’s students.'}</p>
  <div class="row" style="margin:14px 0"><button class="btn primary" type="button" id="addi">Create an instructor invite code</button></div>
  ${inTestMode() ? `<form class="panel" id="pif" novalidate><h3>Add a practice instructor</h3><p class="muted" style="margin:0 0 10px;font-size:14.5px">A practice instructor is a fake instructor account only you can see. Assign practice students to it (on a student's page, under Assigned instructor), then open it to use the site exactly as an instructor would: their students, invite codes, the question bank, and answering student questions.</p>
    <div class="row" style="gap:10px;align-items:flex-end"><div class="field" style="flex:1 1 220px;margin:0"><label for="pi-name">Instructor name</label><input id="pi-name" maxlength="80" placeholder="Practice Instructor"></div><button class="btn primary" type="submit">Add practice instructor</button></div><div id="pi-msg"></div></form>` : ''}
  ${d.instructors.length ? `<div class="table-wrap"><table class="dtable stack"><thead><tr><th>Instructor</th><th>Students</th><th>Joined</th><th>Last active</th>${inTestMode() ? '' : '<th>Commission</th><th>Email alerts</th>'}<th></th></tr></thead><tbody>
  ${d.instructors.map(i => `<tr><td><b>${esc(i.name)}</b>${i.practice ? ' <span class="chip warn">Practice</span>' : ''}<br><span class="muted" style="font-size:13px">${showEmail(i.email)}</span></td><td class="num">${i.students}</td><td>${fmtDate(i.created_at)}</td><td>${fmtAgo(i.last_seen)}</td>${inTestMode() || i.practice ? (inTestMode() ? '' : '<td></td>') : `<td><form class="row cm-f" data-cm="${i.id}" style="gap:6px;flex-wrap:nowrap" novalidate><input class="cm-in" inputmode="numeric" aria-label="Commission percent for ${esc(i.name)}" value="${i.commission_pct == null ? '' : i.commission_pct}" placeholder="${d.commissionPct}" style="width:4.5em"><span>%</span><button class="btn smallbtn" type="submit">Save</button></form></td><td style="font-size:13px">${i.email_alerts ? 'On' : 'Off'}<br><label class="check"><input type="checkbox" data-ev="${i.id}"${i.email_verified_at ? ' checked' : ''}> <span>Address verified</span></label></td>`}
    <td><div class="row" style="gap:6px">${i.practice ? `<button class="btn smallbtn primary" type="button" data-open-i="${i.id}">Use the site as ${esc(i.name.split(' ')[0])}</button>` : ''}<button class="btn smallbtn" type="button" data-rc="${i.id}">Reset code</button><button class="btn smallbtn danger" type="button" data-rm="${i.id}">${i.practice ? 'Delete' : 'Remove'}</button></div></td></tr>`).join('')}
  </tbody></table></div><div id="imsg" style="margin-top:12px"></div>` : '<div class="empty">No instructors yet.</div>'}`;
  $('addi').onclick = () => go('codes', { role: 'instructor' });
  app.querySelectorAll('[data-ev]').forEach(c => c.onchange = async () => { try { await api(`/users/${c.dataset.ev}/email-verified`, { body: { on: c.checked } }); } catch (err) { errorBox($('imsg'), err.message); } });
  app.querySelectorAll('form.cm-f').forEach(f => f.onsubmit = async e => { e.preventDefault(); const btn = f.querySelector('button');
    try { await api(`/instructors/${f.dataset.cm}/commission`, { body: { pct: f.querySelector('input').value } }); btn.textContent = 'Saved'; setTimeout(() => btn.textContent = 'Save', 1400); }
    catch (err) { errorBox($('imsg'), err.message); } });
  if ($('pif')) $('pif').onsubmit = async e => { e.preventDefault();
    try { await api('/practice/instructors', { body: { name: $('pi-name').value } }); go('instructors', {}, true); } catch (err) { errorBox($('pi-msg'), err.message); } };
  app.querySelectorAll('[data-open-i]').forEach(b => b.onclick = () => openPractice(+b.dataset.openI, 'instructors').catch(err => errorBox($('imsg') || $('pi-msg'), err.message)));
  app.querySelectorAll('[data-rc]').forEach(b => b.onclick = async () => { const x = await api(`/instructors/${b.dataset.rc}/reset-code`, { body: {} });
    $('imsg').innerHTML = `<div class="msg ok">Reset code for ${esc(x.email)}: <b class="codebox">${x.code}</b> <button class="btn smallbtn" type="button" id="icp">Copy code</button> <button class="btn smallbtn" type="button" id="icl">Copy link</button><br>Valid until ${new Date(x.expiresAt).toLocaleString()}. The link opens the password reset page with the code filled in.</div>`;
    $('icp').onclick = e => copy(x.code, e.currentTarget); $('icl').onclick = e => copy(codeUrl('reset', x.code), e.currentTarget); });
  app.querySelectorAll('[data-rm]').forEach(b => b.onclick = async () => { if (!b.dataset.arm) { b.dataset.arm = 1; b.textContent = 'Confirm remove'; return; } await api(`/instructors/${b.dataset.rm}/remove`, { body: {} }); go('instructors', {}, true); });
}

/* ---------------- show / hide password ---------------- */
function enhancePasswords(root = document) {
  root.querySelectorAll('input[type="password"]:not([data-pw])').forEach(inp => {
    inp.dataset.pw = '1';
    const wrap = document.createElement('div'); wrap.className = 'pw-wrap';
    inp.parentNode.insertBefore(wrap, inp); wrap.appendChild(inp);
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'pw-toggle'; btn.textContent = 'Show';
    btn.setAttribute('aria-label', 'Show password'); btn.setAttribute('aria-pressed', 'false');
    btn.onclick = () => {
      const show = inp.type === 'password';
      inp.type = show ? 'text' : 'password';
      btn.textContent = show ? 'Hide' : 'Show';
      btn.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
      btn.setAttribute('aria-pressed', String(show));
      inp.focus({ preventScroll: true });
    };
    wrap.appendChild(btn);
  });
}
new MutationObserver(() => enhancePasswords()).observe(document.body, { childList: true, subtree: true });

boot();
// Footer "Contact us": visitors get the ask-a-question page; signed-in users get the feedback form from their account menu.
{ const fc = document.getElementById('foot-contact');
  if (fc) fc.onclick = e => { e.preventDefault(); const fb = document.getElementById('m-fb');
    if (ME && fb) fb.click(); else { history.replaceState(null, '', '/#/ask'); showAsk(); } }; }
