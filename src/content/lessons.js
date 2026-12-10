// Lesson text for the Private Pilot Airplane course, keyed by ACS task (FAA-S-ACS-6C).
// The task list, objectives, references, and K/R elements come from acs.js. A lesson appears in the course once it
// has a body here, so the course grows lesson by lesson in ACS order.
// Every fact must agree with 14 CFR as of December 2026 and the FAA handbooks named in each task's references.
import { ACS_AREAS } from './acs.js';
import { EXAM } from '../config.js';

const BODY = {
'I.A': {
  body: `
<h3>Becoming a private pilot <span class="code">K1</span></h3>
<p>To earn a private pilot certificate with an airplane single-engine land rating under 14 CFR 61.103 you must be at least <b>17 years old</b>, read, speak, write, and understand English, hold a <b>student pilot certificate</b> (or a sport or recreational pilot certificate), receive the logged ground training and instructor <b>endorsement</b> to take the knowledge test, <b>pass the knowledge test</b> (you can take it at 15), receive the flight training, and pass the practical test (the checkride).</p>
<div class="fact"><b>Aeronautical experience under part 61 (61.109(a)): at least 40 hours</b>, including <b>20 hours of flight training</b> and <b>10 hours of solo</b>.
<ul><li>Training: 3 hours cross-country; 3 hours at night, with one cross-country of more than 100 NM total distance and 10 takeoffs and landings to a full stop; 3 hours on instruments; and 3 hours preparing for the checkride within the 2 calendar months before it.</li>
<li>Solo: 5 hours of solo cross-country; one solo cross-country of at least 150 NM total distance with full-stop landings at three points and one leg of more than 50 NM; and 3 takeoffs and landings to a full stop at an airport with an operating control tower.</li></ul>
Part 141 schools may graduate students with 35 hours.</div>
<p>Your passed knowledge test is good for <b>24 calendar months</b>: take the checkride before it expires or take the test again.</p>

<h3>Staying current: flight review and recent experience <span class="code">K1</span> <span class="code">R1</span></h3>
<ul>
<li><b>Flight review (61.56):</b> to act as pilot in command (PIC) you must have completed a flight review within the preceding <b>24 calendar months</b>: at least 1 hour of ground training and 1 hour of flight training with an instructor, who endorses your logbook. Passing a checkride for a new certificate or rating counts as one.</li>
<li><b>Carrying passengers (61.57(a)):</b> within the preceding <b>90 days</b>, 3 takeoffs and 3 landings as the sole manipulator of the controls in the same category and class (and type, if one is required). In a <b>tailwheel</b> airplane the landings must be to a full stop.</li>
<li><b>Passengers at night (61.57(b)):</b> within the preceding 90 days, 3 takeoffs and 3 landings <b>to a full stop</b> during the period from <b>1 hour after sunset to 1 hour before sunrise</b>.</li>
</ul>
<p><b>Currency is not proficiency.</b> Three landings in 90 days makes you legal to carry passengers; it does not make you sharp. If you have not flown in a while, have not flown at night, or the weather is near your limits, a flight with an instructor or a few solo laps first is the better choice.</p>

<h3>Logbooks and records <span class="code">K1</span></h3>
<p>Under 61.51 you must log the training and aeronautical experience used to meet the requirements for a certificate, rating, or flight review, and the experience used to show recent flight experience (the 90-day rules). Routine flying beyond that does not have to be logged, though most pilots log it all. A student pilot carries the logbook on solo cross-country flights.</p>
<p>If you move, tell the FAA your new permanent mailing address within <b>30 days</b> (61.60). After that you may not exercise the privileges of your certificate until you do.</p>

<h3>Privileges and limitations <span class="code">K2</span></h3>
<p>A private pilot <b>may not act as PIC for compensation or hire</b>, or of an aircraft carrying passengers or property for compensation or hire (61.113). You may <b>share the operating expenses</b> of a flight with your passengers, but you must pay <b>at least your pro rata share</b>, and only for fuel, oil, airport expenditures, or rental fees. Four people on board means you pay at least one quarter.</p>
<p>The exceptions are narrow: flying that is <b>only incidental to your business or employment</b> (as long as no passengers or property are carried for hire), a charitable or community event flight under 91.146, search and location operations sponsored by a government or organization in charge of the search, and an aircraft salesperson with at least <b>200 hours</b> demonstrating an airplane to a prospective buyer. A private pilot certificate does not let you fly in clouds or in instrument conditions; that needs an instrument rating.</p>

<h3>Medical certificates and how long they last <span class="code">K3</span> <span class="code">K5</span></h3>
<p>To exercise private pilot privileges you need at least a <b>third-class medical certificate</b> (61.23), or you may fly under <b>BasicMed</b> (next screen). Any class works for private privileges, and the chart shows how long each one lasts.</p>
<figure class="medtl" role="img" aria-label="How long each medical lasts. First class: under 40, first-class privileges for 12 months, then third-class privileges to month 60; 40 or older, first-class for 6 months, second-class to month 12, third-class to month 24. Second class: second-class for 12 months, then third-class to month 60 if under 40 or month 24 if 40 or older. Third class: 60 months if under 40, 24 months if 40 or older. BasicMed: physician exam every 48 months and online course every 24 calendar months, at any age."><figcaption><b>How long each medical lasts</b><span>Months after the exam. Your age on the exam date sets the length.</span></figcaption><div class="mt-group"><div class="mt-name">First class</div><div class="mt-row"><span class="mt-age">Under 40</span><div class="mt-bar"><span class="mt-seg c1" style="left:0.000%;width:20.000%"><span>1st</span></span><span class="mt-seg c3" style="left:20.000%;width:80.000%"><span>3rd class</span></span></div><span class="mt-end">60 mo</span></div><div class="mt-row"><span class="mt-age">40 or older</span><div class="mt-bar"><span class="mt-seg c1" style="left:0.000%;width:10.000%"></span><span class="mt-seg c2" style="left:10.000%;width:10.000%"></span><span class="mt-seg c3" style="left:20.000%;width:20.000%"><span>3rd</span></span></div><span class="mt-end">24 mo</span></div></div><div class="mt-group"><div class="mt-name">Second class</div><div class="mt-row"><span class="mt-age">Under 40</span><div class="mt-bar"><span class="mt-seg c2" style="left:0.000%;width:20.000%"><span>2nd</span></span><span class="mt-seg c3" style="left:20.000%;width:80.000%"><span>3rd class</span></span></div><span class="mt-end">60 mo</span></div><div class="mt-row"><span class="mt-age">40 or older</span><div class="mt-bar"><span class="mt-seg c2" style="left:0.000%;width:20.000%"><span>2nd</span></span><span class="mt-seg c3" style="left:20.000%;width:20.000%"><span>3rd</span></span></div><span class="mt-end">24 mo</span></div></div><div class="mt-group"><div class="mt-name">Third class</div><div class="mt-row"><span class="mt-age">Under 40</span><div class="mt-bar"><span class="mt-seg c3" style="left:0.000%;width:100.000%"><span>3rd class</span></span></div><span class="mt-end">60 mo</span></div><div class="mt-row"><span class="mt-age">40 or older</span><div class="mt-bar"><span class="mt-seg c3" style="left:0.000%;width:40.000%"><span>3rd</span></span></div><span class="mt-end">24 mo</span></div></div><div class="mt-group"><div class="mt-name">BasicMed (any age)</div><div class="mt-row"><span class="mt-age">Doctor exam</span><div class="mt-bar"><span class="mt-seg bm" style="left:0.000%;width:80.000%"><span>Exam</span></span></div><span class="mt-end">48 mo</span></div><div class="mt-row"><span class="mt-age">Online course</span><div class="mt-bar"><span class="mt-seg bm2" style="left:0.000%;width:40.000%"><span>Course</span></span><span class="mt-seg bm2" style="left:40.000%;width:40.000%"><span>Course</span></span></div><span class="mt-end">24 mo</span></div></div><div class="mt-axis"><span class="mt-age">Months</span><div class="mt-ticks"><span style="left:0.000%">0</span><span style="left:20.000%">12</span><span style="left:40.000%">24</span><span style="left:60.000%">36</span><span style="left:80.000%">48</span><span style="left:100.000%">60</span></div><span class="mt-end"></span></div><div class="mt-key"><span><i class="c1"></i>First-class privileges (airline transport pilot)</span><span><i class="c2"></i>Second-class privileges (commercial pilot)</span><span><i class="c3"></i>Third-class privileges (private pilot)</span><span><i class="bm"></i>BasicMed (private pilot, with limits)</span></div><p class="mt-note"><b>For a private pilot, the whole bar counts.</b> A first- or second-class medical keeps working for private flying until the orange part ends. The number at the right is how long it lasts for private flying.</p></figure>
<p>A first-class medical is valid for first-class privileges for 12 months (6 if 40 or older) and a second-class for 12 months, after which each <b>still counts as a third-class</b> for the remainder of its third-class duration. Your age <b>on the date of the exam</b> sets the duration, and calendar months run to the last day of the month.</p>
<p><b>Temporary disqualification (61.53):</b> even with a valid medical, you may not act as PIC while you know or have reason to know of a medical condition that would make you unable to meet the requirements of your medical certificate, or while taking medication or receiving treatment that would. A cold with heavy decongestants counts.</p>
<div class="fact"><b>Alcohol and drugs (91.17):</b> no flying within <b>8 hours</b> after drinking alcohol, while under its influence, with a blood alcohol concentration of <b>0.04 percent or more</b>, or while using any drug that affects your faculties in a way contrary to safety. Many pilots use 12 to 24 hours, because the 8-hour rule is a minimum.</div>

<h3>BasicMed: flying without a medical certificate <span class="code">K5</span></h3>
<p>BasicMed (14 CFR part 68 and 61.113(i)) lets you fly without an FAA medical certificate if you:</p>
<ul><li>Hold a valid <b>U.S. driver's license</b> and comply with its restrictions</li>
<li>Have held an FAA medical certificate at any time after <b>July 14, 2006</b>, and your most recent one was not suspended, revoked, or withdrawn, and your most recent application was not denied</li>
<li>Complete a <b>comprehensive medical exam</b> with any state-licensed physician, using the FAA checklist, within the preceding <b>48 months</b></li>
<li>Complete an FAA-approved <b>online medical education course</b> within the preceding <b>24 calendar months</b>, and keep the certificate of completion</li></ul>
<div class="fact"><b>BasicMed limits</b> (raised by the FAA Reauthorization Act of 2024, in effect since November 2024): an aircraft authorized to carry <b>no more than 7 occupants</b> (6 passengers), with a maximum certificated takeoff weight of <b>no more than 12,500 lb</b>; flight <b>below 18,000 ft MSL</b>, at <b>250 knots</b> indicated or less; within the United States (unless the other country allows it); and <b>not for compensation or hire</b>.</div>
<p>Older test questions may still quote the earlier limits (6,000 lb, 6 occupants, 5 passengers). The regulations now say 12,500 lb and 7 occupants.</p>

<h3>What you must carry <span class="code">K4</span></h3>
<p>When acting as PIC you must have in your <b>physical possession or readily accessible</b> in the aircraft (61.3):</p>
<ul><li>Your <b>pilot certificate</b> (or a temporary certificate)</li>
<li>Your <b>medical certificate</b>, or, under BasicMed, your <b>U.S. driver's license</b> (the BasicMed paperwork stays in your logbook)</li>
<li>A <b>government-issued photo ID</b>, such as a driver's license or passport</li></ul>
<p>An inspector of the FAA, NTSB, or TSA, or any federal, state, or local law enforcement officer, may ask to see them.</p>

<h3>Flying an unfamiliar airplane <span class="code">R2</span></h3>
<p>Being legal to fly a single-engine airplane does not mean you know this one. A different panel (a glass display instead of round dials), a new autopilot, a constant-speed propeller, or a different fuel system are all places where mistakes happen. Read the pilot's operating handbook, fly with an instructor who knows the airplane, and practice with the avionics on the ground before you need them in the air. Some airplanes need endorsements beyond your certificate: <b>complex</b> (retractable gear, flaps, and a controllable-pitch propeller), <b>high-performance</b> (more than 200 horsepower), and <b>tailwheel</b> (61.31).</p>`},

'I.B': {
  body: `
<h3>Documents on board <span class="code">K1a</span></h3>
<p>Before flight, the documents that must be in the airplane are remembered with <b>ARROW</b>:</p>
<ul><li><b>A</b>irworthiness certificate, <b>displayed</b> at the cabin or cockpit entrance where passengers or crew can see it (91.203)</li>
<li><b>R</b>egistration certificate (registration now lasts <b>7 years</b>)</li>
<li><b>R</b>adio station license, needed only for flights to other countries</li>
<li><b>O</b>perating limitations: the approved airplane flight manual (AFM) or pilot's operating handbook, placards, and markings (91.9)</li>
<li><b>W</b>eight and balance data for that airplane</li></ul>
<p>The standard airworthiness certificate has <b>no expiration date</b>. It stays effective as long as the airplane is maintained according to parts 43 and 91 and stays registered in the United States.</p>

<h3>Required inspections <span class="code">K1b</span></h3>
<p>Remember <b>AV1ATE</b>:</p>
<table><tr><th>Item</th><th>When</th><th>Rule</th></tr>
<tr><td><b>A</b>nnual inspection</td><td>Within the preceding 12 calendar months, by an A&amp;P mechanic with Inspection Authorization</td><td>91.409(a)</td></tr>
<tr><td><b>V</b>OR check</td><td>Within 30 days, only for IFR flight</td><td>91.171</td></tr>
<tr><td><b>1</b>00-hour inspection</td><td>Every 100 hours of time in service if the airplane carries anyone for hire or is provided by the instructor for flight instruction for hire</td><td>91.409(b)</td></tr>
<tr><td><b>A</b>ltimeter and static system</td><td>Within 24 calendar months, only for IFR in controlled airspace</td><td>91.411</td></tr>
<tr><td><b>T</b>ransponder</td><td>Within 24 calendar months, for any flight using the transponder</td><td>91.413</td></tr>
<tr><td><b>E</b>LT</td><td>Inspected within 12 calendar months; battery replaced after 1 cumulative hour of use or half its useful life</td><td>91.207</td></tr></table>
<p>The 100-hour limit may be exceeded by up to <b>10 hours</b> only to fly to a place where the inspection can be done, and the extra time counts toward the next 100 hours. An annual inspection also satisfies a 100-hour inspection, but not the other way around. <b>Check the logbooks</b> (airframe, engine, and propeller) to confirm each inspection, signed off by the mechanic with a return-to-service entry.</p>

<h3>Airworthiness Directives and SAIBs <span class="code">K1c</span></h3>
<p>An <b>Airworthiness Directive</b> (AD, 14 CFR part 39) is a legally enforceable rule the FAA issues when it finds an unsafe condition in a product. Compliance is <b>mandatory</b>, either once or repeatedly at set intervals (a <b>recurring AD</b>), and must be recorded in the maintenance records. Flying an airplane that is out of compliance with an applicable AD is flying an unairworthy airplane.</p>
<p>A <b>Special Airworthiness Information Bulletin</b> (SAIB) is advisory only: it alerts owners and mechanics to a safety concern that does not rise to an AD.</p>

<h3>Special flight permits <span class="code">K1d</span></h3>
<p>An airplane that does not currently meet airworthiness requirements but is still <b>capable of safe flight</b> can fly under a <b>special flight permit</b> (often called a ferry permit, 14 CFR 21.197), for example to fly to a base where repairs or an overdue inspection will be done, to deliver or export it, or to evacuate it from an area of impending danger. Apply to the local <b>Flight Standards District Office</b> (FSDO) or a designated airworthiness representative. The permit comes with its own operating limitations, usually no passengers.</p>

<h3>Who is responsible <span class="code">K1e</span></h3>
<ul><li>The <b>owner or operator</b> is primarily responsible for maintaining the airplane in an airworthy condition, including compliance with ADs (91.403), and for having maintenance recorded in the logbooks (91.405, 91.417).</li>
<li>The <b>pilot in command</b> is responsible for determining whether the airplane is in condition for safe flight, and must end the flight when unairworthy mechanical, electrical, or structural conditions occur (91.7).</li></ul>
<p>A renter is the PIC, so the airworthiness check still falls on you even though the flight school is the owner.</p>

<h3>Preventive maintenance by the pilot <span class="code">K2</span></h3>
<p>A pilot holding at least a <b>private pilot certificate</b> may do <b>preventive maintenance</b> on an airplane <b>owned or operated by that pilot</b> that is not used under parts 121, 129, or 135 (43.3(g)). Preventive maintenance is the simple, minor work listed in part 43, Appendix A, such as changing oil, replacing tires, servicing wheel bearings, replacing safety wire or cotter pins, replenishing hydraulic fluid, and replacing bulbs and some seat belts.</p>
<p>The pilot must make a <b>logbook entry</b> (43.9): a description of the work, the date it was completed, and the pilot's name, signature, certificate number, and kind of certificate.</p>

<h3>Required equipment for VFR <span class="code">K3</span></h3>
<p>14 CFR 91.205 lists the instruments and equipment for day VFR. Remember <b>A TOMATO FLAMES</b>: <b>A</b>ltimeter, <b>T</b>achometer for each engine, <b>O</b>il pressure gauge, <b>M</b>anifold pressure gauge for each altitude engine, <b>A</b>irspeed indicator, <b>T</b>emperature gauge for each liquid-cooled engine, <b>O</b>il temperature gauge for each air-cooled engine, <b>F</b>uel gauge for each tank, <b>L</b>anding gear position indicator (retractable gear), <b>A</b>nticollision lights (airplanes certificated after March 11, 1996), <b>M</b>agnetic direction indicator (compass), <b>E</b>LT, and <b>S</b>afety belts (and shoulder harnesses for front seats in airplanes built after July 18, 1978).</p>
<p>For <b>night VFR</b> add <b>FLAPS</b>: <b>F</b>uses (one spare set, or three of each kind, accessible in flight, if the airplane uses fuses), <b>L</b>anding light (if the airplane is operated for hire), <b>A</b>nticollision light system, <b>P</b>osition lights, and a <b>S</b>ource of electrical power.</p>

<h3>Flying with inoperative equipment <span class="code">K3a</span> <span class="code">K3b</span> <span class="code">K3c</span> <span class="code">K3d</span> <span class="code">R1</span></h3>
<p>If the airplane has an approved <b>Minimum Equipment List</b> (MEL), it lists what may be inoperative and the conditions for flying that way. An MEL needs a <b>letter of authorization</b> from the FSDO, and the MEL together with that letter is treated as a supplemental type certificate (91.213(a)). Most training airplanes have no MEL.</p>
<p><b>Without an MEL</b> (91.213(d)), you may fly with an item inoperative only if it is <b>not</b>:</p>
<ul><li>Part of the VFR-day type certification instruments and equipment</li>
<li>Required by 91.205 or another rule for the kind of flight</li>
<li>Listed as required in the airplane's equipment list or <b>Kinds of Operations Equipment List</b> (KOEL, in the limitations section of the AFM, showing what is needed for day VFR, night VFR, IFR, and known icing)</li>
<li>Required by an Airworthiness Directive</li></ul>
<p>And the item must be <b>removed</b> (with the logbook entry and placard that requires) or <b>deactivated and placarded "Inoperative"</b>, with the PIC or a mechanic determining that it is no hazard. Deactivation that needs maintenance must be done by a mechanic. Record the discrepancy so the next pilot knows. If the item does not pass all four tests, the airplane may not fly until it is fixed or a special flight permit is issued.</p>

<h3>Standard and special airworthiness certificates <span class="code">K4</span></h3>
<p>A <b>standard airworthiness certificate</b> (white, FAA Form 8100-2) is issued for normal, utility, acrobatic, commuter, and transport category aircraft and manned free balloons. Most training airplanes have one.</p>
<p>A <b>special airworthiness certificate</b> (pink, FAA Form 8130-7) covers primary, restricted (such as crop dusters), limited, <b>light-sport</b>, <b>experimental</b> (including amateur-built kits), provisional, and special flight permits. These come with <b>operating limitations</b> that are part of the certificate. Experimental aircraft, for example, may not carry persons or property for compensation or hire, must display the word <b>EXPERIMENTAL</b> near the cabin entrance, and usually must avoid densely populated areas unless the limitations allow it. Passengers must be told that the aircraft does not comply with the standards for standard certificates.</p>`},

'I.E': {
  figs: [{ file: 'figure-25.jpg', label: 'Figure 25', note: 'Dallas–Fort Worth. Solid blue lines are the Class B shelves (110 over SFC means surface to 11,000 ft MSL; 110 over 30 means 3,000 to 11,000 ft MSL). Dashed blue rings are Class D, with the ceiling in a box: [30] is up to and including 3,000 ft MSL. The magenta circle marked MODE C 30 NM is the Class B Mode C veil.' },
         { file: 'legend-1.png', label: 'Legend 1', note: 'Sectional chart legend: the symbols for each class of airspace, special use airspace, and airports.' }],
  body: `
<h3>The classes at a glance <span class="code">K1</span></h3>
<table><tr><th>Class</th><th>Where</th><th>VFR entry needs</th></tr>
<tr><td><b>A</b></td><td>18,000 ft MSL up to FL600</td><td>Not allowed: IFR only, instrument rating and clearance</td></tr>
<tr><td><b>B</b></td><td>Around the busiest airports, surface to usually 10,000 ft MSL, in shelves like an upside-down wedding cake</td><td>An ATC <b>clearance</b> ("cleared into the Class Bravo"), two-way radio, Mode C transponder and ADS-B Out, private pilot certificate (or a student endorsement)</td></tr>
<tr><td><b>C</b></td><td>Busy towered airports with radar: usually a 5 NM core from the surface to 4,000 ft above the airport and a 10 NM shelf from 1,200 to 4,000 ft above it</td><td><b>Two-way radio communication</b> established before entering, Mode C and ADS-B Out</td></tr>
<tr><td><b>D</b></td><td>Towered airports, surface to usually 2,500 ft above the airport</td><td><b>Two-way radio communication</b> before entering</td></tr>
<tr><td><b>E</b></td><td>Controlled airspace that is not A, B, C, or D</td><td>None for VFR</td></tr>
<tr><td><b>G</b></td><td>Uncontrolled airspace, usually near the surface</td><td>None</td></tr></table>
<p><b>Two-way communication</b> means the controller answers using <b>your call sign</b>. "Aircraft calling Podunk tower, stand by" does not establish it; "Cessna 12345, stand by" does. A Class D becomes Class E or G when its tower closes; check the Chart Supplement.</p>

<h3>VFR weather minimums <span class="code">K1</span></h3>
<p>14 CFR 91.155 sets the visibility and cloud clearance you need. The common one is <b>3-152</b>: 3 SM visibility, 1,000 ft above, 500 ft below, 2,000 ft horizontal from clouds.</p>
<table><tr><th>Airspace</th><th>Visibility</th><th>Cloud clearance</th></tr>
<tr><td>Class B</td><td>3 SM</td><td>Clear of clouds</td></tr>
<tr><td>Class C, D, and E below 10,000 ft MSL</td><td>3 SM</td><td>500 below, 1,000 above, 2,000 horizontal</td></tr>
<tr><td>Class E at or above 10,000 ft MSL</td><td>5 SM</td><td>1,000 below, 1,000 above, 1 SM horizontal</td></tr>
<tr><td>Class G, 1,200 ft AGL or less, day</td><td>1 SM</td><td>Clear of clouds</td></tr>
<tr><td>Class G, 1,200 ft AGL or less, night</td><td>3 SM</td><td>500 below, 1,000 above, 2,000 horizontal</td></tr>
<tr><td>Class G, above 1,200 ft AGL but below 10,000 MSL, day</td><td>1 SM</td><td>500 below, 1,000 above, 2,000 horizontal</td></tr>
<tr><td>Class G, above 1,200 ft AGL but below 10,000 MSL, night</td><td>3 SM</td><td>500 below, 1,000 above, 2,000 horizontal</td></tr>
<tr><td>Class G, above 1,200 ft AGL and at or above 10,000 MSL</td><td>5 SM</td><td>1,000 below, 1,000 above, 1 SM horizontal</td></tr></table>
<p>In Class G at night, an airplane may fly in the traffic pattern within half a mile of the runway with 1 SM and clear of clouds. To take off, land, or enter the traffic pattern within the <b>surface area</b> of Class B, C, D, or E airspace you also need a <b>ceiling of at least 1,000 ft</b> and <b>ground visibility of at least 3 SM</b>, unless you get a special VFR clearance.</p>

<h3>Speeds, transponders, and ADS-B <span class="code">K1</span></h3>
<ul><li><b>250 knots</b> indicated maximum below 10,000 ft MSL (91.117).</li>
<li><b>200 knots</b> maximum at or below 2,500 ft above the surface within 4 NM of the primary airport of a Class C or D, and in the airspace underlying a Class B shelf or in a VFR corridor through Class B.</li>
<li>A <b>Mode C transponder</b> and <b>ADS-B Out</b> are required in Class A, B, and C; above the ceiling and within the lateral limits of Class B or C up to 10,000 ft MSL; within <b>30 NM of a Class B primary airport</b> (the Mode C veil) from the surface to 10,000 ft MSL; and in Class E at and above 10,000 ft MSL, except at and below 2,500 ft above the surface (91.215, 91.225).</li></ul>

<h3>Reading airspace on the sectional <span class="code">K2</span></h3>
<ul><li><b>Class B:</b> solid blue lines. Numbers like <b>110 over 30</b> mean the shelf runs from 3,000 to 11,000 ft MSL (hundreds of feet MSL; SFC means surface).</li>
<li><b>Class C:</b> solid magenta lines, with the same top-over-bottom numbers.</li>
<li><b>Class D:</b> dashed blue lines, with the ceiling in a box in hundreds of feet MSL. A minus sign, such as <b>[-25]</b>, means up to but <b>not including</b> 2,500 ft MSL (the Class C or B above starts there).</li>
<li><b>Class E to the surface:</b> dashed magenta lines.</li>
<li><b>Class E starting at 700 ft AGL:</b> the inside edge of a shaded magenta band. Outside a shaded <b>blue</b> band, Class E starts at <b>1,200 ft AGL</b>. Elsewhere, unless charted otherwise, Class E begins at 14,500 ft MSL, and Federal airways (Victor airways) are Class E from 1,200 ft AGL.</li>
<li><b>Airports:</b> blue symbols have a control tower; magenta ones do not.</li></ul>
[[fig:figure-25.jpg]]
[[fig:legend-1.png]]

<h3>Special use airspace <span class="code">K3</span></h3>
<table><tr><th>Area</th><th>What it means for a VFR pilot</th></tr>
<tr><td><b>Prohibited</b> (P-56)</td><td>No flight at all, usually for national security</td></tr>
<tr><td><b>Restricted</b> (R-)</td><td>Hazards such as artillery or missiles. Do not enter while active without permission from the controlling agency</td></tr>
<tr><td><b>Warning</b> (W-)</td><td>Same kinds of hazards over international waters, beyond 3 NM from the coast</td></tr>
<tr><td><b>Military Operations Area</b> (MOA)</td><td>Military training. VFR flight is allowed but use extreme caution; contact the controlling agency or ATC for its status</td></tr>
<tr><td><b>Alert</b> (A-)</td><td>High volume of pilot training or unusual activity. Allowed, and everyone is responsible for collision avoidance</td></tr>
<tr><td><b>Controlled firing area</b></td><td>Not charted; activity stops when a spotter sees an aircraft approaching</td></tr></table>
<p>Times of use and controlling agencies are printed in the margin of the sectional chart.</p>

<h3>Other airspace areas and TFRs <span class="code">K3</span></h3>
<ul><li><b>Temporary flight restrictions</b> (TFRs) are issued by NOTAM for disasters, VIP movements, space operations, sporting events, and more (91.137 to 91.145). Check NOTAMs before every flight; a TFR can appear on a day the chart is still clean.</li>
<li><b>Special flight rules areas</b> (SFRAs) have their own rules. The <b>Washington, DC SFRA</b> (91.161) requires special awareness training to fly VFR within 60 NM of the DCA VOR, a flight plan, a discrete transponder code, and two-way communication inside it.</li>
<li><b>Military training routes:</b> IR (flown IFR) and VR (flown VFR). Four-digit numbers are flown at or below 1,500 ft AGL; three-digit numbers have segments above 1,500 ft AGL. Jets may be flying faster than 250 knots.</li>
<li><b>National security areas:</b> pilots are asked to avoid them voluntarily; they can become mandatory by NOTAM.</li>
<li><b>Parachute jump areas, aerobatic practice areas, VFR flyways and transition routes, and terminal radar service areas</b> (TRSAs) are shown on charts. In a TRSA, participation is voluntary but recommended.</li>
<li>Over <b>wildlife refuges, parks, and other noise-sensitive areas</b>, pilots are asked to stay at least 2,000 ft above the surface.</li>
<li>An <b>Air Defense Identification Zone</b> (ADIZ) requires a flight plan, an operating transponder, and two-way radio to enter.</li></ul>

<h3>Special VFR <span class="code">K4</span></h3>
<p>Special VFR (91.157) lets you operate in the <b>surface area</b> of controlled airspace below 10,000 ft MSL when the weather is below basic VFR, if:</p>
<ul><li>You <b>ask for it</b> and ATC issues a <b>clearance</b> (ATC never offers it first)</li>
<li>You stay <b>clear of clouds</b> with at least <b>1 SM flight visibility</b></li>
<li>For takeoff or landing, ground visibility is at least <b>1 SM</b> (or flight visibility, if ground visibility is not reported)</li>
<li>At <b>night</b> (sunset to sunrise), you hold an <b>instrument rating</b> and the airplane is equipped for IFR</li></ul>
<p>Special VFR is not allowed at the Class B surface areas listed in part 91, Appendix D. On the sectional, those airports are marked <b>NO SVFR</b>; Dallas/Fort Worth International in Figure 25 is one.</p>`},
};

// weight: the area's share of a full practice exam (the FAA does not publish PAR weights).
export const AREAS = ACS_AREAS.map(a => ({ ...a, weight: Math.round((EXAM.full.counts[a.id] || 0) / 60 * 100) + '%', tasks: a.tasks.filter(t => BODY[t.id]).map(t => ({ ...t, ...BODY[t.id] })) })).filter(a => a.tasks.length);

// Figures. Each task's `figs` lists every figure used in that lesson. The body places each one
// where it is discussed with a [[fig:<file>]] token, which is replaced here with an inline figure.
export const FIG_SOURCES = {
  supp: 'FAA-CT-8080-2H testing supplement',
  phak: 'FAA-H-8083-25C Pilot’s Handbook of Aeronautical Knowledge',
  cc: 'Current FAA sectional chart, not for navigation',
};
const escA = v => String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function figHtml(f) {
  const file = escA(f.file), label = escA(f.label);
  return `<figure class="ifig"><button type="button" class="ifig-btn" data-fig="${file}" data-label="${label}" aria-label="Enlarge ${label}"><img src="/figures/${file}" alt="${label}" loading="lazy"></button>` +
    `<figcaption><b>${label}</b> <span class="ifig-src">${escA(FIG_SOURCES[f.src])}</span><br>${escA(f.note)} <button type="button" class="linkbtn" data-fig="${file}" data-label="${label}">Enlarge</button></figcaption></figure>`;
}
export const FIG_PROBLEMS = [];
for (const a of AREAS) for (const t of a.tasks) {
  t.figs = t.figs || [];
  for (const f of t.figs) f.src = f.file.startsWith('cc-') ? 'cc' : f.file.startsWith('phak-') ? 'phak' : 'supp';
  const placed = new Set();
  t.body = t.body.replace(/\[\[fig:([^\]]+)\]\]/g, (m, file) => {
    const f = t.figs.find(x => x.file === file);
    if (!f) { FIG_PROBLEMS.push(`${t.id}: [[fig:${file}]] is not in figs`); return ''; }
    placed.add(file); return figHtml(f);
  });
  for (const f of t.figs) if (!placed.has(f.file)) FIG_PROBLEMS.push(`${t.id}: ${f.file} is never shown in the lesson text`);
}
