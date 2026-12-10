// Course rules. Change these numbers to adjust what a student must do to earn a certificate.
export const COMPLETION = {
  requireAllLessonsRead: true,   // every task lesson marked read
  taskQuizMinPct: 100,           // best score on each task (section) quiz: every question correct
  examMinPct: 80,                // best score on a FULL practice exam
  sequentialLessons: true,       // students open lessons in order: the next one unlocks when the one before it
                                 // is read and its section quiz is passed at taskQuizMinPct
};

// Section (task) quizzes draw a different set each time: about half the section's question pool,
// at least 5 and at most 10, taking the questions this student has seen least in earlier section quizzes first.
export const TASK_QUIZ = { min: 5, max: 10, share: 0.5 };
export const taskQuizSize = pool => Math.min(pool, Math.min(TASK_QUIZ.max, Math.max(TASK_QUIZ.min, Math.round(pool * TASK_QUIZ.share))));

// Private Pilot Airplane (PAR) knowledge test: 60 questions, 2.5 hours, 70% to pass (FAA-S-ACS-6C, Appendix 1).
// The FAA does not publish how the PAR questions split by area, so full exams are weighted by how much of the
// ACS each area covers (most knowledge elements sit in Area I, Preflight Preparation). Area ids are the ACS's.
export const EXAM = {
  full:  { minutes: 150, counts: { I: 26, II: 3, III: 6, IV: 4, V: 2, VI: 5, VII: 4, VIII: 2, IX: 4, XI: 2, XII: 2 } },  // 60 Qs
  short: { minutes: 50,  counts: { I: 9, II: 1, III: 2, IV: 1, V: 1, VI: 1, VII: 1, VIII: 1, IX: 1, XI: 1, XII: 1 } },   // 20 Qs
  graceSeconds: 60,              // late submissions inside this window still count
};
// ACS code prefix printed on the FAA test report: PA = Private Pilot Airplane (codes look like PA.I.C.K2a).
export const ACS_PREFIX = 'PA';

// Fixed practice tests: the same 60 questions every time (question numbers), weighted like the FAA test,
// with no question shared between them, with the free sample test, or with the lessons' "Check yourself" questions.
// Students can retake one to measure progress. They are practice only; the random full exam is what counts
// toward the course. Never change a test's list once students have taken it, or old results stop matching.
export const PRACTICE_TESTS = {
  // Filled in once the question bank covers every area: 60 question numbers each, no overlaps.
};

// Student access. Access starts when a student registers (or is approved, for beta testers).
// Progress, scores, and certificates are always kept, even after access expires.
export const ACCESS_DAYS = 90;       // course access length for students
export const REACTIVATE_DAYS = 90;   // access length granted by a reactivation code
export const REACTIVATE_CODE_DAYS = 14; // how long a reactivation code stays valid before it is used
export const REVIEW_DAYS = 30;       // how long subjects stay open after entering FAA test report codes
export const REVIEW_MAX_CODES = 60;  // most codes accepted in one entry (the FAA test has 60 questions)
export const MAX_ACCESS_DAYS = 730;  // longest access an instructor can set on a single code
// Certificates never expire: students can download them and anyone can verify them indefinitely.

export const INVITE_DAYS = 30;       // default invite code lifetime
export const RESET_HOURS = 48;       // password reset code lifetime
export const SESSION_DAYS = 30;

// FAA test and IACRA guide. Students must read and acknowledge it before the certificate is shown.
// Change this date when the guide's instructions change; everyone will be asked to acknowledge again.
export const GUIDE_VERSION = '2026-10-16';

// Free sample test on the public start page: these 20 questions, always the same, in this order, with no time limit.
// Weighted like a full exam. Numbers are the permanent question numbers (Q-###).
export const SAMPLE_TEST = [];   // 20 question numbers, chosen once the bank covers every area
// Refund window for course purchases (Terms section 9): full refund within this many days, unless a certificate has been issued.
export const REFUND_DAYS = 14;
// Instructor commission on a sale made through their share link: percent of the price before tax. An instructor can
// have their own rate (Manage > Instructors). A commission is owed once the refund window has passed.
export const COMMISSION_PCT = 20;
// Form 1099-NEC threshold: commissions paid to one instructor in a calendar year. A W-9 is asked for only when a payment
// would bring that year's total to this amount. $2,000 for payments made in 2026; the IRS adjusts it for inflation
// starting in 2027, so check it each January.
export const W9_THRESHOLD_CENTS = 200000;
// Course price and group discounts. One student is COURSE_PRICE_USD. Groups of GROUP_MIN or more get a per-seat discount
// by tier (rounded down to whole dollars); from GROUP_QUOTE_MIN seats up, the price is by quote.
export const COURSE_PRICE_USD = 59;
// Number of course videos (the intro plus one per lesson section, in public/course-video). Shown on the start page and to
// search engines; update it when videos are added or removed (ls public/course-video/*.mp4 | wc -l).
export const COURSE_VIDEOS = 0;
export const GROUP_MIN = 5;
export const GROUP_TIERS = [{ min: 5, pct: 10 }, { min: 10, pct: 20 }, { min: 25, pct: 30 }];
export const GROUP_QUOTE_MIN = 50;
export const groupSeatPrice = n => { const t = GROUP_TIERS.filter(x => n >= x.min).pop(); return t ? Math.floor(COURSE_PRICE_USD * (100 - t.pct) / 100) : COURSE_PRICE_USD; };
