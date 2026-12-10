// Deep dives: more in-depth study notes, offered after a practice exam for the lessons a student is weak in.
// Each block is tied to ACS codes (k), so the student's missed codes are shown first.
// h = heading, b = HTML body (worked examples, reasoning, traps), src = where to read more in the FAA's own material.
// Keep every fact consistent with lessons.js and the question bank; this is extra depth, not new rules.
export const DEEP = {
'I.A': [
  { k: ['K3'], h: 'Working out a medical certificate\'s expiration',
    b: `<ol><li>Find your <b>age on the exam date</b>. Under 40: 60 calendar months for private privileges. 40 or older: 24.</li>
<li>Count calendar months from the month of the exam. A calendar month ends on its last day, so an exam on March 3, 2026 at age 45 runs through <b>March 31, 2028</b>.</li>
<li>Class does not matter for private privileges: a first- or second-class medical drops to third-class privileges and lasts as long as a third-class would.</li></ol>
<p><b>Trap:</b> turning 40 after the exam does not shorten it. The age on the exam date decides.</p>`, src: '14 CFR 61.23(d)' },
  { k: ['K1'], h: 'Am I current? A checklist before carrying passengers',
    b: `<ul><li>Flight review within 24 calendar months (or a checkride for a new certificate or rating)?</li><li>3 takeoffs and landings in this category and class in the last 90 days? Full stop if it is a tailwheel.</li><li>Flying after 1 hour past sunset? 3 full-stop landings at night in the last 90 days.</li><li>Medical or BasicMed current, and you feel fit (IMSAFE)?</li></ul>
<p><b>Worked example:</b> your last landings were 3 touch-and-goes at dusk 60 days ago, 30 minutes after sunset. You are current for daytime passengers but not night ones: the landings were not to a full stop and were not more than 1 hour after sunset.</p>`, src: '14 CFR 61.56, 61.57' },
],
'I.B': [
  { k: ['K1b'], h: 'Reading the logbooks in five minutes',
    b: `<ol><li>Airframe log: find the last <b>annual</b> (within 12 calendar months) and, if the airplane is used for hire, the last <b>100-hour</b> with the tach time. Add 100 and compare with the tach.</li>
<li>Find the <b>transponder</b> check (24 calendar months) and the <b>ELT</b> inspection (12 calendar months) and battery date.</li>
<li>Look for the <b>AD compliance record</b>, especially recurring ADs with a next-due time.</li></ol>
<p><b>Worked example:</b> a rental's last 100-hour was at 2,341.6 tach. The tach now reads 2,438.9, so 2.7 hours remain before the next one is due.</p>`, src: '14 CFR 91.409, 91.413, 91.207, 91.417' },
  { k: ['K3a', 'K3d'], h: 'The 91.213(d) decision, step by step',
    b: `<p>Ask four questions about the broken item. Is it required by: (1) the VFR-day type certificate, (2) 91.205 or any other rule for this flight, (3) the equipment list or KOEL, (4) an AD? A yes to any means <b>no go</b> until it is fixed or a special flight permit is issued. Four noes: remove or deactivate it, <b>placard it "Inoperative,"</b> make sure it is no hazard, and go.</p>`, src: '14 CFR 91.213(d)' },
],
'I.E': [
  { k: ['K1'], h: 'Building the weather minimums table from memory',
    b: `<p>Start with <b>3-152</b> for almost everything below 10,000 ft. Then the exceptions: <b>Class B</b> is clear of clouds (ATC separates you); <b>at or above 10,000 MSL</b> is <b>5 SM and 1,000/1,000/1 SM</b> (higher speeds); <b>low Class G by day</b> is <b>1 SM, clear of clouds</b>; and Class G above 1,200 AGL by day keeps 1 SM but uses 152 clearances.</p>`, src: '14 CFR 91.155' },
  { k: ['K2'], h: 'Reading airspace numbers on a sectional',
    b: `<p>Top over bottom, in hundreds of feet <b>MSL</b>: <b>70 over 30</b> is 3,000 to 7,000 ft MSL. <b>SFC</b> is the surface. A boxed Class D ceiling such as <b>[30]</b> is up to and including 3,000 MSL; <b>[-30]</b> stops just below 3,000. Class E starting at 700 AGL hides inside a magenta fade; outside a blue fade it starts at 1,200 AGL.</p>`, src: 'FAA Aeronautical Chart User\'s Guide' },
],
};
