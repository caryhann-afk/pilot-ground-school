// Deep dives: more in-depth study notes, offered after a practice exam for the lessons a student is weak in.
// Each block is tied to ACS codes (k), so the student's missed codes are shown first.
// h = heading, b = HTML body (worked examples, reasoning, traps), src = where to read more in the FAA's own material.
// Keep every fact consistent with lessons.js and the question bank; this is extra depth, not new rules.
export const DEEP = {
'G1': [
  { k: ['I.F.K3'], h: 'Angle of attack versus pitch attitude',
    b: `<p>Pitch attitude is where the nose points relative to the horizon. Angle of attack is where the wing meets the airflow. They differ whenever the airplane is not flying level: in a power-off descent the nose may be level or slightly low while the airplane sinks, so the relative wind comes from below and the angle of attack is higher than the attitude suggests.</p>
<p><b>Worked example:</b> on final, you raise the nose to stretch a glide without adding power. Airspeed falls, the airplane sinks faster, the relative wind tilts further upward, and the angle of attack climbs toward critical. The nose may look only slightly high, but the wing is close to stalling. The fix is the same as for any stall: lower the angle of attack (and add power).</p>`, src: 'FAA-H-8083-25C, Chapter 5; FAA-H-8083-3C, Chapter 7' },
  { k: ['I.G.K1a', 'I.G.K1b'], h: 'Coordinating rudder with aileron',
    b: `<p>Watch the ball. If it slides to the <b>inside</b> of the turn (toward the low wing) you are <b>slipping</b>: not enough rudder for the bank. If it slides to the <b>outside</b> you are <b>skidding</b>: too much rudder. "Step on the ball": press the rudder on the side the ball has moved to.</p>
<p>Skidding turns at low altitude are especially dangerous: a skid at a high angle of attack, such as an overshooting turn to final, can drop the inside wing and lead to a spin.</p>`, src: 'FAA-H-8083-3C, Chapters 3 and 5' },
  { k: ['II.A.R4'], h: 'A personal minimums worksheet',
    b: `<p>Write down, while sitting at home: the lowest ceiling and visibility you will fly in (day and night), the strongest wind and crosswind, the shortest and narrowest runway, and how long since you last flew before you take a refresher. Keep it in your flight bag. When a real flight comes, the decision is already half made, and a passenger's hopes cannot move your numbers.</p>`, src: 'FAA-H-8083-2A, Appendix' },
],
'G2': [
  { k: ['I.G.K1h'], h: 'Working out a pitot-static blockage',
    b: `<p>Ask two questions: <b>which pressure is trapped</b>, and <b>which way is the airplane going</b>? A trapped pressure stays fixed while the other one changes.</p>
<p><b>Static blocked, climbing:</b> outside pressure falls, but the instruments still feel the higher pressure from where the port closed. The altimeter and VSI see no change, so they freeze and show zero. The airspeed indicator compares pitot pressure with that too-high static pressure, so it reads <b>low</b>; descending, it reads <b>high</b>. A low airspeed reading in a climb could lead you to lower the nose and overspeed, and a high reading in a descent could hide an approaching stall.</p>
<p><b>Pitot and drain blocked, climbing:</b> the pitot side is trapped high while the static side falls, so the difference grows and the airspeed rises like an altimeter. Pitot heat prevents the most common cause: ice.</p>`, src: 'FAA-H-8083-25C, Chapter 8' },
  { k: ['I.G.K1c'], h: 'Leaning the mixture',
    b: `<p>The mixture control trims fuel flow to match the air. In a climb the air gets thinner, so lean as the POH directs: by reference to the EGT gauge, or by slowly leaning until RPM peaks (fixed-pitch propeller) and then enriching slightly. Lean too far and the engine runs hot or roughly; never lean so far that temperatures exceed limits.</p>
<p>At high-elevation airports on a hot day, many POHs call for leaning before takeoff to get full power. Before descending, enrich the mixture gradually so it is not too lean when you add power.</p>`, src: 'FAA-H-8083-25C, Chapter 7; the airplane\'s POH' },
  { k: ['I.G.K1h'], h: 'Why the compass turns the wrong way',
    b: `<p>The earth's magnetic field dips downward toward the magnetic pole. When you bank, the compass card tilts with the airplane, and the vertical part of the field pulls on the north-seeking end. On a north heading that pull swings the card the <b>wrong way</b> at first; on a south heading it makes the card <b>run ahead</b>. The effect is greatest near north and south and almost nothing on east and west.</p>
<p><b>Rule of thumb:</b> when turning to north, roll out <b>before</b> the compass reaches north; when turning to south, roll out <b>after</b> it passes south. On east or west, speeding up swings the card toward north, slowing toward south (ANDS).</p>`, src: 'FAA-H-8083-25C, Chapter 8' },
  { k: ['II.F.K1', 'II.F.K1b'], h: 'What the run-up is really testing',
    b: `<p>Each run-up item checks something that could fail on the takeoff roll. The <b>magneto check</b> confirms each magneto and its plugs work alone, and that each can be switched off: a big drop or roughness points to fouled plugs or a bad magneto; no drop at all points to a magneto that will not ground. If plugs are fouled, the POH may allow a careful leaning run-up to burn them clean before you check again. <b>Carb heat</b> shows a small drop if the heat works. <b>Controls free and correct</b> catches a forgotten control lock or a cable rigged backward, both of which have caused accidents.</p>
<p>If any check fails and does not clear, taxi back. A takeoff is optional; an engine that quits at 200 feet is not.</p>`, src: 'FAA-H-8083-3C, Chapter 2' },
],
'G4': [
  { k: ['I.A.K3'], h: 'Working out a medical certificate\'s expiration',
    b: `<ol><li>Find your <b>age on the exam date</b>. Under 40: 60 calendar months for private privileges. 40 or older: 24.</li>
<li>Count calendar months from the month of the exam. A calendar month ends on its last day, so an exam on March 3, 2026 at age 45 runs through <b>March 31, 2028</b>.</li>
<li>Class does not matter for private privileges: a first- or second-class medical drops to third-class privileges and lasts as long as a third-class would.</li></ol>
<p><b>Trap:</b> turning 40 after the exam does not shorten it. The age on the exam date decides.</p>`, src: '14 CFR 61.23(d)' },
  { k: ['I.A.K1'], h: 'Am I current? A checklist before carrying passengers',
    b: `<ul><li>Flight review within 24 calendar months (or a checkride for a new certificate or rating)?</li><li>3 takeoffs and landings in this category and class in the last 90 days? Full stop if it is a tailwheel.</li><li>Flying after 1 hour past sunset? 3 full-stop landings at night in the last 90 days.</li><li>Medical or BasicMed current, and you feel fit (IMSAFE)?</li></ul>
<p><b>Worked example:</b> your last landings were 3 touch-and-goes at dusk 60 days ago, 30 minutes after sunset. You are current for daytime passengers but not night ones: the landings were not to a full stop and were not more than 1 hour after sunset.</p>`, src: '14 CFR 61.56, 61.57' },
],
'G8': [
  { k: ['I.B.K1b'], h: 'Reading the logbooks in five minutes',
    b: `<ol><li>Airframe log: find the last <b>annual</b> (within 12 calendar months) and, if the airplane is used for hire, the last <b>100-hour</b> with the tach time. Add 100 and compare with the tach.</li>
<li>Find the <b>transponder</b> check (24 calendar months) and the <b>ELT</b> inspection (12 calendar months) and battery date.</li>
<li>Look for the <b>AD compliance record</b>, especially recurring ADs with a next-due time.</li></ol>
<p><b>Worked example:</b> a rental's last 100-hour was at 2,341.6 tach. The tach now reads 2,438.9, so 2.7 hours remain before the next one is due.</p>`, src: '14 CFR 91.409, 91.413, 91.207, 91.417' },
  { k: ['I.B.K3a', 'I.B.K3d'], h: 'The 91.213(d) decision, step by step',
    b: `<p>Ask four questions about the broken item. Is it required by: (1) the VFR-day type certificate, (2) 91.205 or any other rule for this flight, (3) the equipment list or KOEL, (4) an AD? A yes to any means <b>no go</b> until it is fixed or a special flight permit is issued. Four noes: remove or deactivate it, <b>placard it "Inoperative,"</b> make sure it is no hazard, and go.</p>`, src: '14 CFR 91.213(d)' },
],
'G11': [
  { k: ['I.E.K1'], h: 'Building the weather minimums table from memory',
    b: `<p>Start with <b>3-152</b> for almost everything below 10,000 ft. Then the exceptions: <b>Class B</b> is clear of clouds (ATC separates you); <b>at or above 10,000 MSL</b> is <b>5 SM and 1,000/1,000/1 SM</b> (higher speeds); <b>low Class G by day</b> is <b>1 SM, clear of clouds</b>; and Class G above 1,200 AGL by day keeps 1 SM but uses 152 clearances.</p>`, src: '14 CFR 91.155' },
  { k: ['I.E.K2'], h: 'Reading airspace numbers on a sectional',
    b: `<p>Top over bottom, in hundreds of feet <b>MSL</b>: <b>70 over 30</b> is 3,000 to 7,000 ft MSL. <b>SFC</b> is the surface. A boxed Class D ceiling such as <b>[30]</b> is up to and including 3,000 MSL; <b>[-30]</b> stops just below 3,000. Class E starting at 700 AGL hides inside a magenta fade; outside a blue fade it starts at 1,200 AGL.</p>`, src: 'FAA Aeronautical Chart User\'s Guide' },
],
};
