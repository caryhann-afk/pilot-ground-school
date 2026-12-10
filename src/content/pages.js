// Public pages with their own addresses, so search engines can list each one. The worker serves index.html with each
// page's own title, description and canonical link (seoRoute in worker.js). "app" pages are drawn by app.js
// (showGroups); "static" pages are rendered here on the server, so their full text is in the HTML.
// Facts follow 14 CFR part 61, the Private Pilot Airplane ACS (FAA-S-ACS-6C), and the FAA pages linked below, as of
// December 2026. Keep them in step with the course: the FAA test guide in app.js (vFaa) and lesson I.A.
const BRAND = 'Private Pilot Ground School';   // working name; also in worker.js and app.js
const A = (href, text) => `<a href="${href}" target="_blank" rel="noopener">${text}</a>`;
const FAA = {
  iacra: 'https://iacra.faa.gov/IACRA/',
  psi: 'https://faa.psiexams.com/faa/login',
  acs: 'https://www.faa.gov/training_testing/testing/acs',
  medical: 'https://www.faa.gov/pilots/medical',
};
const cta = `<div class="land-cta sp-cta"><div><h2>Start studying</h2><p>Every lesson follows the FAA's Private Pilot ACS, with practice questions tagged to the same codes the FAA prints on your test report.</p></div><a class="btn primary big" href="/">See the course</a></div>`;
const step = (n, h, body) => `<section><h2><span class="gstep">${n}</span> ${h}</h2>${body}</section>`;

export const GUIDES = [
  {
    path: '/guides/how-to-get-your-private-pilot-certificate',
    title: `How to Get Your Private Pilot Certificate (Step by Step) · ${BRAND}`,
    short: 'How to get your private pilot certificate',
    description: 'The steps to an FAA private pilot certificate for airplanes: student pilot certificate, medical, training hours, the knowledge test, and the checkride.',
    lead: 'A private pilot certificate lets you fly an airplane for fun, travel, and carrying friends and family. Here is the path from your first lesson to your checkride.',
    body: () => `
${step(1, 'Check the requirements', `<ul><li>Be at least <b>17</b> for the certificate (16 to solo, 15 for the knowledge test).</li>
<li>Read, speak, write, and understand English.</li>
<li>Hold a <b>third-class medical certificate</b> or higher to solo. Many students get theirs early so there are no surprises. See ${A(FAA.medical, 'FAA: Medical certification')}.</li></ul>`)}
${step(2, 'Get a student pilot certificate', `<p>Apply in ${A(FAA.iacra, 'IACRA')} with your flight instructor (or a designated examiner or FSDO). The application also gives you an <b>FAA Tracking Number (FTN)</b>, which you need to book the knowledge test.</p>`)}
${step(3, 'Fly and study', `<p>Under part 61 you need at least <b>40 hours</b> of flight time, with at least <b>20 hours of instruction</b> (including cross-country, night, and instrument training) and <b>10 hours solo</b> (including a 150 NM solo cross-country). Most students need more than the minimum. Study the ground school material at the same time: it makes every lesson in the airplane more useful.</p>`)}
${step(4, 'Pass the knowledge test', `<p>The <b>Private Pilot Airplane (PAR)</b> test has <b>60 questions</b>, a <b>2.5-hour</b> time limit, and a passing score of <b>70%</b>. Before you can take it you need an <b>endorsement</b> from an authorized instructor saying you completed the required ground training or reviewed your home study. Book it through ${A(FAA.psi, 'PSI')} with your FTN. Your result is good for <b>24 calendar months</b>. <a href="/guides/private-pilot-knowledge-test">More about the test</a>.</p>`)}
${step(5, 'Pass the checkride', `<p>With your hours, endorsements, and passed knowledge test, you take the practical test with an FAA designated pilot examiner: an oral exam on the ground and a flight. The examiner will review the areas you missed on the knowledge test, using the ACS codes on your test report.</p>`)}
<p class="note">Official sources: 14 CFR 61.83, 61.103, 61.105, 61.107, 61.109, and the ${A(FAA.acs, 'Private Pilot Airplane ACS')}.</p>`,
  },
  {
    path: '/guides/private-pilot-knowledge-test',
    title: `The Private Pilot Knowledge Test (PAR): What's on It · ${BRAND}`,
    short: 'The private pilot knowledge test',
    description: 'What to expect on the FAA Private Pilot Airplane (PAR) knowledge test: format, topics from the ACS, the endorsement you need, booking with PSI, and what happens if you miss questions.',
    lead: 'The FAA written test for private pilots, in plain language.',
    body: () => `
<section><h2>Format</h2><ul><li><b>60</b> multiple-choice questions, each with three answers.</li><li><b>2.5 hours</b>.</li><li><b>70%</b> to pass.</li><li>You must be at least <b>15</b>.</li><li>You are given the FAA testing supplement with the charts and figures the questions refer to.</li></ul></section>
<section><h2>What it covers</h2><p>The questions come from the knowledge and risk management elements of the Private Pilot Airplane ACS (FAA-S-ACS-6C). Most fall under <b>Preflight Preparation</b>: pilot qualifications, airworthiness, weather, cross-country planning, airspace, performance and limitations, aircraft systems, and human factors. The rest cover airport operations, takeoffs and landings, maneuvers, navigation, stalls and spins, emergencies, and night flight.</p></section>
<section><h2>What you need on test day</h2><ul><li>Your instructor's <b>endorsement</b> for the knowledge test.</li><li>A government-issued <b>photo ID</b>.</li><li>Your <b>FTN</b> from IACRA, used when you book.</li><li>An approved calculator and plotter or E6B if you use one; the testing center provides the supplement.</li></ul></section>
<section><h2>After the test</h2><p>Your Airman Knowledge Test Report lists an ACS code for each topic you missed. Your instructor reviews those with you, and the examiner checks them on the checkride. If you do not pass, you need an instructor's endorsement after additional training before you retest.</p></section>
<p class="note">Official source: ${A(FAA.acs, 'FAA Airman Certification Standards')}.</p>`,
  },
];

// FAQ page. Keep in step with the start page (asks in app.js).
export const FAQ = [
  ['What does a private pilot certificate let me do?', 'Fly an airplane for your own reasons: training, travel, and carrying passengers. You may share flight costs with passengers but may not fly for pay. <a href="/guides/how-to-get-your-private-pilot-certificate">See the full path</a>.'],
  [`Is ${BRAND} built on the FAA's own test standard?`, 'Yes. Every lesson follows a task in the Private Pilot Airplane Airman Certification Standards (FAA-S-ACS-6C), and every practice question is tagged with the same code the FAA prints on your test report.'],
  ['How long do I have access?', 'Course access doesn\'t expire, for as long as the course is offered. Study at your own pace and come back before your checkride or a flight review.'],
  ['Does practice look like the real test?', 'Full practice exams are 60 questions with a 2.5-hour limit, like the FAA PAR test. Results list the ACS codes you missed, each linked to its lesson.'],
  ['Does finishing the course give me the knowledge test endorsement?', 'The course gives you a completion certificate. The endorsement itself comes from an authorized instructor; show your instructor the certificate and your practice exam results when you ask for it.'],
  ['What if I don\'t pass the first time?', 'Enter the ACS codes from your FAA test report and the course builds a review plan: the lessons behind each code and focused practice on just those subjects.'],
  ['Is there a person to ask?', 'Yes. You can send a question from the end of any lesson and an instructor answers on the same page. Before buying, use <a href="/#/ask">Ask a question</a>.'],
  ['Is there group pricing for flight schools?', 'Yes. Groups of 5 or more get a discount per person and one shared sign-up link. <a href="/group-pricing">See group pricing</a>.'],
];

export const PAGES = {
  '/group-pricing': { kind: 'app', title: `Private Pilot Ground School for Flight Schools & Groups · ${BRAND}`, description: 'Private pilot knowledge test prep for flight schools, clubs, and organizations: per-person discounts from 5 people and one sign-up link.' },
  '/faq': { kind: 'static', title: `Private Pilot Ground School FAQ · ${BRAND}`, h1: 'Frequently asked questions', short: 'FAQ',
    description: 'Answers about the FAA private pilot knowledge test and this online ground school: practice exams, access, endorsements, retests, and group pricing.',
    lead: 'About the FAA Private Pilot Airplane knowledge test and the course.',
    body: () => `<dl class="asks">${FAQ.map(([q, a]) => `<div class="ask-row"><dt>${q}</dt><dd>${a}</dd></div>`).join('')}</dl>` },
  '/guides': { kind: 'static', title: `Private Pilot Guides · ${BRAND}`, h1: 'Private pilot guides', short: 'Guides',
    description: 'Free guides for student pilots: how to get your private pilot certificate and what is on the knowledge test.',
    lead: 'Plain-language guides to earning your FAA private pilot certificate.',
    body: () => `<div class="sp-guides">${GUIDES.map(g => `<a class="sp-guide" href="${g.path}"><h2>${g.short}</h2><p>${g.description}</p><span>Read the guide →</span></a>`).join('')}</div>` },
};
// Text copy of the app-drawn group page, placed in the HTML so search engines see it before the app draws it.
PAGES['/group-pricing'].prerender = '<h1>Group pricing</h1><p>Getting several student pilots ready for the FAA private pilot knowledge test? Buy access for 5 or more people and pay less for each one. Everyone gets the full course and their own account.</p>';
for (const g of GUIDES) PAGES[g.path] = { kind: 'static', title: g.title, h1: g.short.replace(/^./, c => c.toUpperCase()), short: g.short, description: g.description, lead: g.lead, body: g.body, guide: true };

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// The article placed inside <main> for a static page.
export function staticPageHtml(path) {
  const p = PAGES[path]; if (!p || p.kind !== 'static') return '';
  const crumbs = p.guide ? `<nav class="crumbs sp-crumbs"><a href="/guides">Guides</a><span>/</span><span>${esc(p.short)}</span></nav>` : '';
  const more = p.guide ? `<section class="sp-more"><h2>More guides</h2><ul>${GUIDES.filter(g => g.path !== path).map(g => `<li><a href="${g.path}">${g.short}</a></li>`).join('')}<li><a href="/faq">Frequently asked questions</a></li></ul></section>` : '';
  return `<article class="static-page${p.guide ? ' guide' : ''}">${crumbs}<div class="eyebrow">${BRAND}${p.guide ? ' · Guide' : ''}</div><h1>${esc(p.h1)}</h1><p class="lead">${p.lead}</p>${p.body()}${cta}${more}</article>`;
}
export const SITEMAP_PATHS = ['/group-pricing', '/faq', '/guides', ...GUIDES.map(g => g.path)];
