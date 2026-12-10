import { REFUND_DAYS } from './config.js';
// Terms of Use. Bump TERMS_BASE whenever the text changes in a meaningful way;
// every user is then asked to accept the new version at their next sign-in.
// When course sales go live (PAYMENTS_MODE "live"), section 9 switches to the purchase terms below and the version
// gets a "-sales" ending, so everyone is asked to accept the new terms automatically.
export const TERMS_BASE = '2026-10-20';
const salesLive = env => env.PAYMENTS_MODE === 'live' && !!env.STRIPE_PRICE_ID;
export const termsVersion = env => TERMS_BASE + (salesLive(env) ? '-sales' : '');

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function termsVars(env) {
  const school = env.SCHOOL_NAME || 'Private Pilot Ground School';
  return {
    school,
    operator: env.OPERATOR_NAME || school,
    state: env.GOVERNING_STATE || 'Tennessee',
    contact: env.CONTACT_EMAIL || '',
  };
}

// Short notice used on every page footer, exam results, and certificates.
export const SHORT_NOTICE =
  'For educational use only. Not affiliated with or endorsed by the FAA. Completing this course or passing a practice exam does not guarantee a passing score on the FAA knowledge test or issuance of any FAA certificate.';

export function termsHtmlBody(env) {
  const v = termsVars(env);
  const S = esc(v.school), O = esc(v.operator);
  return `
<h2>1. What this site is</h2>
<p>${S} (the "Site") is an independent study aid operated by ${O} ("we," "us"). It provides lessons, interactive exercises, practice questions, flashcards, practice exams, and training records to help people prepare for the FAA Private Pilot Airplane (PAR) knowledge test under 14 CFR part 61. These Terms apply to everyone who uses the Site, including visitors who take the free sample test without an account.</p>
<p>The Site is <b>not</b> affiliated with, approved by, or endorsed by the Federal Aviation Administration or any government agency, and it is not an FAA-approved training course. Figures reproduced from FAA publications are public-domain government works and are included for study only. Links to outside sites, such as the FAA, IACRA, and PSI, are provided for convenience; we do not control those sites and are not responsible for their content, fees, or availability.</p>

<h2>2. No guarantee of results</h2>
<p><b>We do not guarantee that you will pass the FAA knowledge test, earn a knowledge test endorsement or a pilot certificate, or achieve any other result.</b> Scores on practice questions and practice exams are not predictions of your score on the FAA test. The practice questions are original; the FAA test draws on its own question bank, which we do not have and do not reproduce. Your results depend on your own study, preparation, and performance.</p>

<h2>3. Accuracy of content</h2>
<p>We try to keep the content accurate and current, but it may contain errors or omissions, and regulations, advisory circulars, and testing standards change. The official sources control, including 14 CFR (in particular parts 61 and 91), the Aeronautical Information Manual, the current Private Pilot Airplane Airman Certification Standards, and current FAA testing materials. If anything on the Site conflicts with an official source, follow the official source.</p>

<h2>4. Not professional advice; your responsibility as a pilot</h2>
<p>Content on the Site is general educational information. It is not legal, aviation-operational, or other professional advice, and it does not replace instruction from a qualified instructor or your own review of the regulations. You alone are responsible for complying with all laws and regulations that apply to any aircraft you operate, for determining whether a flight can be conducted safely, and for every decision you make as a pilot in command. The Site is ground training only; it is not flight instruction and does not replace your instructor's endorsements.</p>

<h2>5. Certificates of completion</h2>
<p>A certificate of completion from the Site records only that you met the Site's course requirements. It is <b>not</b> an FAA airman certificate, rating, endorsement, waiver, or authorization, and it does not permit you to operate any aircraft.</p>

<h2>6. Accounts</h2>
<p>Accounts are created by invitation. Keep your password private; you are responsible for activity under your account. Instructors can see the progress, scores, and reported FAA test results of the students assigned to them. Questions you send to an instructor can be seen and answered by any instructor on the Site. We may suspend or remove any account at our discretion, including for misuse or for sharing exam content. The Site is not intended for children under 13, and we do not knowingly collect information from them.</p>

<h2 id="privacy">7. Course access and your records (privacy)</h2>
<p>Student course access does not expire: you can use the lessons, quizzes, flashcards, and practice exams for as long as the Site is offered. Certificates of completion do not expire either: you can download yours at any time, and its verification page stays available indefinitely. You can record whether you passed the FAA knowledge test. If you did not pass, you may enter the ACS codes from your FAA test report to build a review plan for those subjects. Progress, scores, and certificates are kept and are not reset.</p>
<p>Your account information (name, email, a securely hashed password), study progress, quiz and exam results, flashcard progress, certificate records, the FAA test result you report, FAA test report codes you enter, questions you send your instructor, and feedback you send are stored in a database hosted by Cloudflare, Inc., our hosting provider, and are processed on its servers. Your instructor and the site administrator can see this information. If you joined with a group link, your organization's group leader can see your course progress: lessons and section quizzes finished, your best practice exam score, whether you finished the course, the FAA test result you report, and when you were last active. Answers to the free sample test are graded but not saved. Your browser also keeps a few preferences on your device, such as your color theme and your place in a lesson; these stay on your device. If you write a review of the course and check the box agreeing to share it, we may show your review, rating, name in the form you chose, and location on the Site and in our advertising; you can ask us to remove it at any time. End-of-course survey answers are used only to improve the course. We do not sell your information. To ask for your account to be deleted, contact your instructor or the site administrator.</p>

<h2>8. Beta testing</h2>
<p>If you join through a beta-testing link, you are using a pre-release version of the Site. Features and content may be incomplete, change, or contain errors. Beta access does not expire on its own, but it can be ended at any time, with or without notice, and your account and data from the beta may be removed. Each beta link works for one person only; please do not share it. Beta testers test the Site through a practice student profile and a practice instructor profile that use made-up data; nothing done in test mode affects real students, instructors, or accounts. Problem reports, suggestions, and feedback that testers send are real and are kept.</p>
<p>Any feedback, suggestions, or corrections you send are voluntary. You grant us a free, permanent, worldwide right to use them to improve the Site or any related product, without compensation or attribution.</p>

${salesLive(env) ? `<h2>9. Purchases and refunds</h2>
<p>Course purchases are processed through Stripe Managed Payments, Stripe's merchant of record service: a Stripe company is the seller of record for the payment, takes the payment, collects any sales tax, and sends your receipt, and its own terms apply to the payment. The price is shown at checkout before you pay. A purchase gives one person an account with the course access described in section 7; accounts may not be shared.</p>
<p><b>Refunds.</b> You may ask for a full refund within ${REFUND_DAYS} days of your purchase, as long as a certificate of completion has not been issued to your account. To ask, use the Contact us link on the Site and include the email you paid with, or use the support details on your receipt. Approved refunds are paid back to your original payment method through Stripe. When an order is refunded, the account created with that order is closed. After ${REFUND_DAYS} days, or once a certificate of completion has been issued, purchases are not refundable, except where the law requires otherwise. As the merchant of record, Stripe may also review refund requests and grant refunds under its own policies.</p>
<p>Your card or bank statement shows the charge as <b>LINK.COM*</b> followed by our name, and your receipt and any refund notice come from Stripe's Link service.</p>
<p><b>Group purchases.</b> An organization can buy access for several people at a group price. Each seat gives one person their own account, and a seat that has been used can not be moved to someone else. If you join with a group link, the organization's group leader can see your course progress: lessons and section quizzes finished, your best practice exam score, whether you finished the course and received a certificate, the FAA test result you report, and when you were last active. They cannot see your answers, your email address, or your password. A refund of a group purchase follows the same ${REFUND_DAYS}-day rule, for seats no one has used yet.</p>
<p>Some people come to the Site through an instructor's share link. That does not change your price.</p>` : `<h2>9. Fees</h2>
<p>The Site is currently provided free of charge. We may introduce fees in the future. If we do, we will tell you in advance, and you will not be charged unless you agree to the fees and the payment terms at that time.</p>`}

<h2>10. Disclaimer of warranties</h2>
<p>THE SITE AND ALL CONTENT ARE PROVIDED "AS IS" AND "AS AVAILABLE," WITHOUT WARRANTIES OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING ANY WARRANTIES OF ACCURACY, COMPLETENESS, MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, NON-INFRINGEMENT, OR UNINTERRUPTED OR ERROR-FREE OPERATION.</p>

<h2>11. Limitation of liability</h2>
<p>TO THE FULLEST EXTENT PERMITTED BY LAW, ${O.toUpperCase()} AND ITS INSTRUCTORS WILL NOT BE LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, EXEMPLARY, OR PUNITIVE DAMAGES, OR FOR ANY LOSS ARISING FROM YOUR USE OF OR RELIANCE ON THE SITE, INCLUDING TEST OR RETEST FEES, LOST INCOME OR OPPORTUNITY, DAMAGE TO AIRCRAFT OR PROPERTY, PERSONAL INJURY, OR FINES, PENALTIES, OR ENFORCEMENT ACTIONS. OUR TOTAL LIABILITY FOR ANY CLAIM RELATING TO THE SITE WILL NOT EXCEED THE AMOUNT YOU PAID TO USE THE SITE IN THE 12 MONTHS BEFORE THE CLAIM, OR FIFTY U.S. DOLLARS (US $50) IF YOU PAID NOTHING. Some jurisdictions do not allow certain limitations, so some of these may not apply to you.</p>

<h2>12. Indemnification</h2>
<p>You agree to defend, indemnify, and hold harmless ${O} and its instructors from any claims, losses, or expenses (including reasonable attorneys' fees) arising from your use of the Site, your operation of any aircraft, or your violation of these Terms or any law.</p>

<h2>13. Changes</h2>
<p>We may update these Terms. When we make a material change, you will be asked to accept the new version before continuing to use the Site.</p>

<h2>14. Governing law</h2>
<p>These Terms are governed by the laws of the State of ${esc(v.state)}, without regard to its conflict-of-law rules. Any dispute will be brought in the state or federal courts located in ${esc(v.state)}, and you consent to their jurisdiction. If any part of these Terms is found unenforceable, the rest remains in effect.</p>
${v.contact ? `<h2>15. Contact</h2><p>Questions about these Terms: <span class="sel">${esc(v.contact)}</span></p>` : ''}`;
}

export function termsPage(env) {
  const v = termsVars(env);
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Terms of Use · ${esc(v.school)}</title><link rel="icon" href="/brand/icon-v2-favicon-64.png"><link rel="canonical" href="${esc((env.SITE_URL || '').replace(/\/$/, ''))}/terms">
<style>:root{--bg:#EFF1E8;--card:#FAFBF6;--ink:#18212C;--muted:#56606C;--line:#D2D6C8;--blue:#1373BE}
@media (prefers-color-scheme:dark){:root{--bg:#0F151D;--card:#17202B;--ink:#E5E9EE;--muted:#9AA6B3;--line:#2A3542;--blue:#5AA9EE}}
body{margin:0;background:var(--bg);color:var(--ink);font:17px/1.6 system-ui,sans-serif;padding:40px 16px}
main{max-width:760px;margin:0 auto;background:var(--card);border:1px solid var(--line);border-radius:12px;padding:28px}
.school{font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--blue);font-size:13px}
h1{margin:6px 0 4px;font-size:32px;line-height:1.15}h2{font-size:19px;margin:26px 0 6px}.ver{color:var(--muted);font-size:14px;margin:0 0 10px}
a{color:var(--blue)}.sel{user-select:all;font-weight:600}</style></head>
<body><main><div class="school">${esc(v.school)}</div><h1>Terms of Use and Disclaimer</h1><p class="ver">Version ${termsVersion(env)}</p>
${termsHtmlBody(env)}<p style="margin-top:28px"><a href="/">Back to ${esc(v.school)}</a></p></main></body></html>`;
}
