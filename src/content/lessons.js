// Lesson text for the Private Pilot Airplane course, keyed by lesson id (G1, G2 …) from plan.js.
// Each lesson's title, stage, hours, objective, references, and ACS elements come from plan.js and acs.js.
// A lesson appears in the course once it has a body here. Section headings tag ACS elements as
// <span class="code">I.A.K1</span> (task-relative codes; the PA prefix is added for display).
// Every fact must agree with 14 CFR as of December 2026 and the FAA handbooks named in each task's references.
import { ACS_AREAS } from './acs.js';
import { STAGES, PLAN } from './plan.js';

const BODY = {
'G1': {
  body: `
<h3>The four forces <span class="code">I.F.K3</span></h3>
<p>Four forces act on an airplane in flight:</p>
<ul><li><b>Lift</b> is produced by the wing and acts perpendicular to the relative wind (the airflow meeting the wing).</li>
<li><b>Weight</b> is the pull of gravity, acting straight down toward the center of the earth through the center of gravity (CG).</li>
<li><b>Thrust</b> is produced by the propeller and pulls the airplane forward.</li>
<li><b>Drag</b> is the resistance of the air, acting rearward, parallel to the relative wind.</li></ul>
<figure class="ldia"><svg viewBox="0 0 420 260" role="img" aria-label="The four forces on an airplane in flight: lift acts upward, weight acts downward toward the center of the earth, thrust acts forward, and drag acts rearward.">
<g class="lf-plane"><path d="M120 132 C 150 120, 250 118, 300 124 C 318 126, 330 130, 334 134 C 330 138, 318 141, 300 143 L 150 145 C 135 145, 124 140, 120 132 Z"/><path d="M190 126 L 250 126 L 262 131 L 182 133 Z" class="lf-wing"/><path d="M124 132 L 110 104 L 128 104 L 146 128 Z"/></g>
<g class="lf-arrow lf-lift"><line x1="220" y1="118" x2="220" y2="30"/><path d="M220 20 l-8 14 h16 z"/><text x="230" y="40">Lift</text></g>
<g class="lf-arrow lf-weight"><line x1="220" y1="148" x2="220" y2="232"/><path d="M220 244 l-8 -14 h16 z"/><text x="230" y="236">Weight</text></g>
<g class="lf-arrow lf-thrust"><line x1="338" y1="134" x2="396" y2="134"/><path d="M408 134 l-14 -8 v16 z"/><text x="346" y="122">Thrust</text></g>
<g class="lf-arrow lf-drag"><line x1="112" y1="134" x2="40" y2="134"/><path d="M28 134 l14 -8 v16 z"/><text x="34" y="122">Drag</text></g>
</svg><figcaption>In straight-and-level, unaccelerated flight the four forces are in balance: lift equals weight and thrust equals drag.</figcaption></figure>
<p>In <b>steady, unaccelerated flight</b> (constant altitude and airspeed) the forces balance: lift equals weight and thrust equals drag. When they do not balance, the airplane accelerates: more thrust than drag and it speeds up; more lift than weight and it climbs. Every maneuver you fly is a change in the balance of these four forces.</p>

<h3>How a wing makes lift <span class="code">I.F.K3</span></h3>
<p>A wing is an <b>airfoil</b>. The <b>chord line</b> is an imaginary straight line from its leading edge to its trailing edge, and <b>camber</b> is the curve of its upper and lower surfaces. The <b>angle of attack</b> (AOA) is the angle between the chord line and the relative wind. It is not the same as the airplane's pitch attitude: a nose-high airplane that is sinking can have a large angle of attack.</p>
<p>Two laws of physics explain how the wing makes that lift. They are not competing theories. They are two ways of describing the same airflow, and the FAA teaches both.</p>

<h4>Bernoulli's principle: faster air, lower pressure</h4>
<p>Daniel Bernoulli, an 18th-century Swiss scientist, showed that in a moving fluid, <b>as the speed goes up, the pressure goes down</b>. Air is a fluid. Its total energy stays the same, so when more of that energy goes into motion, less is left to press on the surfaces around it.</p>
<p>The classic demonstration is a <b>venturi tube</b>: a tube that narrows in the middle. The same amount of air must get through the narrow throat as through the wide ends, so it speeds up in the throat, and the pressure there drops.</p>
<div class="anim-slot" data-anim="venturi3d"></div>
<p>A cambered wing works like half of a venturi. Air flowing over the curved upper surface speeds up, so the pressure above the wing drops below the pressure under it. That pressure difference, acting over the whole wing area, pushes the wing up. Most of a wing's lift comes from the <b>lower pressure on top</b>, not from extra pressure underneath.</p>
<div class="fact"><b>A common myth:</b> you may hear that air over the top must "catch up" with air underneath because it has farther to go. That is not true. The air over the top actually reaches the trailing edge <b>before</b> the air underneath. The speed difference is real; the "equal time" explanation for it is not.</div>

<h4>Newton's third law: push air down, the air pushes the wing up</h4>
<p>Sir Isaac Newton's third law says that <b>for every action there is an equal and opposite reaction</b>. A wing at a positive angle of attack turns a huge mass of air downward behind it. This is called <b>downwash</b>. To push that air down, the wing has to exert a force on it, and the air pushes back on the wing with an equal force in the opposite direction: up. That reaction is lift.</p>
<p>This is also why <b>angle of attack</b> matters so much. A higher angle of attack turns more air downward and makes more lift, until the critical angle of attack, where the air can no longer follow the wing.</p>

<h4>How these two laws show up in your flying</h4>
<ul>
<li><b>Lift.</b> Both laws are at work on every wing on every flight: lower pressure above, air deflected down behind.</li>
<li><b>Thrust.</b> A propeller is a rotating wing. Its blades make "lift" pointed forward, and they throw a large mass of air backward, which pushes the airplane forward (Newton's third law).</li>
<li><b>Carburetor icing.</b> A carburetor uses a venturi to draw fuel into the air. The pressure drop in the venturi, plus fuel evaporating, can cool the air by as much as 70 °F, so carburetor ice can form even on a warm, humid day. You will learn more in Lesson 2.</li>
<li><b>Instruments.</b> Some airplanes use a venturi on the outside of the fuselage to create suction for the gyroscopic instruments. The airspeed indicator also works from moving air: it measures the difference between ram air pressure in the pitot tube and still air pressure at the static port.</li>
<li><b>Wingtip vortices and wake turbulence.</b> High pressure under the wing spills around the tip toward the low pressure on top, and that air rolls up into vortices behind each wingtip. They are strongest behind an airplane that is <b>heavy, clean (gear and flaps up), and slow</b>, because it is working at a high angle of attack.</li>
<li><b>Ground effect.</b> Within about one wingspan of the ground, the ground interferes with the downwash and the wingtip vortices. Induced drag drops, so the airplane may float on landing, or lift off before it can climb on takeoff.</li>
</ul>
<div class="fact"><b>What lift depends on:</b> angle of attack, airspeed, air density, and wing area. Lift changes with the <b>square of the airspeed</b>: double the speed and, at the same angle of attack, lift is four times as great. Thinner air (high altitude, high temperature, high humidity) makes less lift at the same indicated airspeed and angle of attack.</div>
<p>As angle of attack increases, lift increases, up to the <b>critical angle of attack</b>. Beyond it, the air can no longer follow the upper surface smoothly, it separates, and lift drops sharply: the wing <b>stalls</b>. A wing can stall at any airspeed, any attitude, and any power setting, because a stall is about angle of attack. The only way to recover is to <b>reduce the angle of attack</b>.</p>
<div class="anim-slot" data-anim="lift3d"></div>

<h3>Drag <span class="code">I.F.K3</span></h3>
<p>Total drag is the sum of two kinds:</p>
<ul><li><b>Parasite drag</b> comes from the airplane moving through the air: <b>form drag</b> (its shape), <b>interference drag</b> (where airflows meet, such as the wing root), and <b>skin friction drag</b> (the surface). It increases with the square of the airspeed.</li>
<li><b>Induced drag</b> is the by-product of making lift. It is greatest at <b>low airspeed and high angle of attack</b>, and it decreases as airspeed increases. It is also what creates <b>wingtip vortices</b>.</li></ul>
<p>Because one rises with speed and the other falls, total drag is lowest at one airspeed. That speed gives the <b>best lift-to-drag ratio</b> (L/D<sub>max</sub>), which is also where the airplane glides farthest. In your airplane it is close to the published best glide speed.</p>
<div class="anim-slot" data-anim="drag3d"></div>
<p><b>Ground effect</b> is induced drag getting smaller near the ground. Within about one wingspan of the surface, the ground interferes with the downwash and the wingtip vortices, so induced drag drops: by about a quarter at one-quarter wingspan, and by nearly half at one-tenth. That is why an airplane floats when it lands fast, and why it can lift off before it is able to climb.</p>
<div class="anim-slot" data-anim="ground3d"></div>

<h3>The three axes and the primary flight controls <span class="code">I.G.K1a</span></h3>
<div class="anim-slot" data-anim="axes3d"></div>
<table><tr><th>Control</th><th>Moves the airplane</th><th>About the</th><th>Pilot input</th></tr>
<tr><td><b>Ailerons</b></td><td>Roll (bank)</td><td>Longitudinal axis</td><td>Turn the yoke or move the stick left or right</td></tr>
<tr><td><b>Elevator</b> (or stabilator)</td><td>Pitch (nose up or down)</td><td>Lateral axis</td><td>Pull back or push forward</td></tr>
<tr><td><b>Rudder</b></td><td>Yaw (nose left or right)</td><td>Vertical axis</td><td>Rudder pedals</td></tr></table>
<p>The ailerons move in opposite directions. Turning right raises the right aileron (less lift on the right wing) and lowers the left aileron (more lift on the left wing), so the airplane rolls right. The wing with the lowered aileron makes more lift and therefore more induced drag, which pulls the nose toward the <b>outside</b> of the turn. That is <b>adverse yaw</b>, and you correct it with <b>rudder in the direction of the turn</b>: coordinated flight, with the ball centered in the inclinometer.</p>
<p>Control surfaces work by changing airflow, so they are firm and quick at cruise speed and become soft and slow to respond at low airspeed. Mushy controls are one of the warning signs of slow flight and an approaching stall.</p>

<h3>Flaps and trim <span class="code">I.G.K1b</span></h3>
<p><b>Flaps</b> are hinged sections on the inboard trailing edge of each wing. Lowering them increases camber, so the wing makes more lift <b>and</b> more drag. That lets you fly slower (a lower stall speed) and descend more steeply without gaining speed, which is why flaps are used for approach and landing and sometimes for short- or soft-field takeoffs. Common types are <b>plain</b>, <b>split</b>, <b>slotted</b>, and <b>Fowler</b> flaps (which also slide back to increase wing area). Expect a pitch change when flaps move, and never exceed the maximum flap extended speed (the top of the white arc).</p>
<p><b>Trim</b> removes the control pressure you would otherwise have to hold. A <b>trim tab</b> on the trailing edge of the elevator moves <b>opposite</b> to the way you want the elevator to go: to hold the nose up, the tab moves down, which pushes the elevator up. A stabilator uses an <b>antiservo tab</b>, which moves in the same direction as the trailing edge to make the control firmer and provide trim. Fly the attitude you want with the controls first, <b>then trim</b> to hold it; trim is not a way to fly the airplane.</p>
<div class="anim-slot" data-anim="flaps3d"></div>

<h3>Managing risk with PAVE <span class="code">II.A.R1</span> <span class="code">II.A.R2</span> <span class="code">II.A.R3</span></h3>
<p>Most accidents start on the ground, with a hazard nobody noticed or a risk someone accepted. Risk management is a habit you build from the first lesson: identify the hazards, judge the risk, and reduce it before you go. The <b>PAVE</b> checklist sorts hazards into four groups:</p>
<ul><li><b>P</b>ilot: your experience, recency, and fitness today. Run the <b>IMSAFE</b> check: Illness, Medication, Stress, Alcohol, Fatigue, and Emotion (or Eating). Any problem and you are not ready, whatever the certificates say.</li>
<li><b>A</b>ircraft: is it airworthy, is it the right airplane for the trip (performance, fuel, equipment), and do you know it?</li>
<li>en<b>V</b>ironment: weather, terrain, airports and runways, airspace, and day or night.</li>
<li><b>E</b>xternal pressures: next screen.</li></ul>
<p>Set <b>personal minimums</b> before you need them: the lowest ceiling and visibility, strongest crosswind, and shortest runway you will accept, written down when there is no pressure. As you gain experience they can come down; on a day you feel off, they go up.</p>

<h3>External pressures <span class="code">II.A.R4</span></h3>
<p><b>External pressures</b> are the reasons people feel they <b>have to</b> make a flight: a meeting, passengers who need to be somewhere, a rental that must be back, the urge to get home. They are the most dangerous part of PAVE because they push you to accept hazards you would turn down on any other day.</p>
<p>Defuse them before the flight. Leave extra time, tell passengers that the flight may be delayed or canceled, have a backup plan (a hotel, a car, another day), and know your personal minimums in advance. A good question to ask yourself: <b>if this trip were not important, would I still go?</b> If not, the importance of the trip is making the decision for you.</p>
<p>Use the <b>3P model</b> during the flight too: <b>Perceive</b> the hazards, <b>Process</b> them to judge the risk, and <b>Perform</b> by acting to reduce it, then start again as things change.</p>`},
'G2': {
  body: `
<h3>The engine and its ignition <span class="code">I.G.K1c</span></h3>
<p>Most training airplanes have a <b>reciprocating engine</b>: four or six air-cooled cylinders, usually laid out flat and opposed. Each cylinder runs the same <b>four-stroke cycle</b>, two turns of the crankshaft for every one that makes power:</p>
<ol><li><b>Intake:</b> the piston moves down and pulls the fuel-air mixture in through the open intake valve.</li>
<li><b>Compression:</b> both valves close and the piston moves up, squeezing the mixture.</li>
<li><b>Power:</b> the spark plugs fire just before the top of the stroke. The burning mixture expands and drives the piston down, turning the crankshaft.</li>
<li><b>Exhaust:</b> the exhaust valve opens and the piston pushes the burned gases out.</li></ol>
<div class="anim-slot" data-anim="engine3d"></div>
<p>The sparks come from two <b>magnetos</b>, small generators turned by the engine. Each cylinder has two spark plugs, one from each magneto. Two plugs burn the mixture more completely, and if one magneto fails, the engine keeps running on the other. Magnetos do not need the airplane's battery or electrical system: <b>turning off the master switch does not stop the engine</b>, and a magneto with a broken ground wire (P-lead) stays "hot." Treat every propeller as if it could start.</p>
<p>The <b>mixture control</b> sets the ratio of fuel to air. As you climb the air gets thinner, so the same fuel flow makes the mixture too rich: the engine runs rough and loses power, and the spark plugs can foul. <b>Lean</b> the mixture as the POH directs. A mixture that is too lean makes the engine run hot and can cause <b>detonation</b>, an explosive, uncontrolled burning of the fuel after the spark that can damage the cylinders. Detonation also comes from fuel of a lower grade than specified and from running at high power with high temperatures. <b>Preignition</b> is the mixture lighting off too early from a hot spot in the cylinder, before the spark.</p>

<h3>Carburetors, fuel injection, and carburetor ice <span class="code">I.G.K1c</span></h3>
<p>A <b>carburetor</b> mixes fuel into the air in a venturi; the throttle valve controls how much mixture reaches the cylinders. The pressure drop in the venturi, plus fuel evaporating, can cool the air by as much as <b>70 °F</b>. With moisture in the air, ice can form in the venturi and on the throttle valve even on a warm day. Be alert for carburetor ice whenever the temperature is between about <b>20 °F and 70 °F</b> with visible moisture or high humidity, and especially at low power settings.</p>
<ul><li><b>First sign:</b> with a fixed-pitch propeller, a <b>drop in RPM</b>; with a constant-speed propeller, a <b>drop in manifold pressure</b>. Roughness may follow.</li>
<li><b>Fix:</b> apply full <b>carburetor heat</b>. The engine will usually run rougher and lose a little more power at first as the ice melts and the water goes through, then RPM rises as the ice clears.</li>
<li><b>Carburetor heat makes the mixture richer</b>, because warm air is less dense, and it costs a little power. Use it as the POH directs, often before reducing power for a descent.</li></ul>
<p><b>Fuel injection</b> sprays fuel directly into each cylinder's intake. It is much less likely to ice, gives better fuel distribution and economy, and has no venturi to freeze. Its drawbacks: a hot engine can be hard to restart because fuel boils in the lines (vapor lock), and starting procedures are different.</p>

<h3>The propeller and power instruments <span class="code">I.G.K1c</span></h3>
<p>A propeller is a rotating wing. Its blades are twisted, with a higher blade angle near the hub and a lower angle near the tip, because the tips travel much faster than the root.</p>
<ul><li><b>Fixed-pitch propeller:</b> the blade angle cannot change. The throttle controls power, and the <b>tachometer</b> (RPM) is your power gauge.</li>
<li><b>Constant-speed propeller:</b> a governor changes the blade angle to hold the RPM you select with the <b>propeller control</b>. The throttle sets <b>manifold pressure</b>, shown on the manifold pressure gauge. To add power, increase RPM first, then manifold pressure; to reduce power, reduce manifold pressure first, then RPM. Avoid high manifold pressure with low RPM.</li></ul>
<p>Watch the engine gauges as well: <b>oil pressure</b>, <b>oil temperature</b>, and, if installed, <b>cylinder head temperature</b> and <b>exhaust gas temperature</b> (EGT, a help for leaning). Normal ranges are green arcs.</p>

<h3>Fuel, oil, and hydraulic systems <span class="code">I.G.K1e</span></h3>
<p><b>Fuel</b> reaches the engine by gravity in most high-wing airplanes and by engine-driven and electric <b>fuel pumps</b> in low-wing airplanes. A <b>fuel selector</b> chooses the tanks; switch tanks as the POH directs and never run a tank dry on purpose. Fuel gauges are only required to read accurately when empty, so check the tanks visually before flight.</p>
<ul><li><b>Grades by color:</b> 100LL avgas is <b>blue</b>, grade 100 is green, and jet fuel (Jet A) is <b>clear or straw-colored</b> and must never go into a piston engine. Never use a lower grade than the engine requires. A higher grade is acceptable only if the specified grade is not available.</li>
<li><b>Contamination:</b> before each flight, drain a sample from every sump and the fuel strainer into a clear cup. Water is heavier than fuel, so it sinks and shows as beads or a layer at the bottom; keep draining until the fuel is clean. Fill the tanks after the last flight of the day to reduce condensation.</li></ul>
<p><b>Oil</b> lubricates the moving parts, <b>cools</b> the engine, seals the gap between the pistons and cylinder walls, and carries away dirt. Check the quantity before every flight. After start, oil pressure should rise within the time the POH gives (often about 30 seconds); if it doesn't, shut the engine down. In flight, low oil pressure with rising oil temperature warns of an engine problem: plan to land.</p>
<p><b>Hydraulic</b> systems in training airplanes are usually just the <b>brakes</b>: each toe brake pushes fluid to that wheel's brake. Check for leaks at the wheels and for a firm pedal.</p>

<h3>The electrical system and avionics <span class="code">I.G.K1f</span> <span class="code">I.G.K1g</span> <span class="code">I.G.R3</span></h3>
<p>An engine-driven <b>alternator</b> powers the electrical system and charges the <b>battery</b> while the engine runs; the battery starts the engine and is a backup if the alternator fails. The <b>master switch</b> (often split into battery and alternator halves) turns the system on. <b>Circuit breakers</b> or fuses protect each circuit. An <b>ammeter</b> shows whether the battery is charging or discharging; a <b>loadmeter</b> shows how much load the alternator is carrying.</p>
<p>Things that run on electricity in most trainers: the starter, radios and GPS, lights, the turn coordinator, electric fuel pumps, flaps (in many airplanes), the stall warning in some, and fuel gauges. Things that do <b>not</b>: the magnetos (the engine keeps running), and the pitot-static and vacuum instruments.</p>
<p><b>Avionics</b> are the radios, GPS, transponder, ADS-B, and autopilot. Many airplanes have an <b>avionics master switch</b>; keep it off during engine start to protect the radios from voltage spikes. Automation reduces workload only if you keep track of it: know what mode the autopilot and GPS are in, cross-check them against the instruments and the view outside, and be ready to fly by hand at any time.</p>

<h3>Landing gear and the other systems <span class="code">I.G.K1d</span> <span class="code">I.G.K1i</span> <span class="code">I.G.K1j</span> <span class="code">I.G.K1k</span> <span class="code">I.G.K1l</span></h3>
<ul><li><b>Landing gear:</b> most trainers have <b>fixed tricycle gear</b>, with a steerable nosewheel linked to the rudder pedals. A <b>tailwheel</b> (conventional gear) airplane needs more attention to directional control on the ground. <b>Retractable</b> gear has a gear position indicator and a warning horn; check it on every approach.</li>
<li><b>Environmental (cabin heat and fresh air):</b> cabin heat in most trainers comes from air warmed by a shroud around the exhaust. A crack in the exhaust can let <b>carbon monoxide</b> into the cabin. Symptoms are headache, drowsiness, and dizziness; turn off the heat, open the fresh-air vents, and land. A CO detector is cheap insurance.</li>
<li><b>Deicing and anti-icing:</b> <b>pitot heat</b> keeps the pitot tube clear of ice. Most training airplanes are <b>not</b> approved for flight into known icing; leave icing conditions immediately.</li>
<li><b>Water rudders</b> are for steering seaplanes on the water; they matter only on a sea rating.</li>
<li><b>Oxygen:</b> some airplanes carry built-in or portable oxygen. The required crew must use it above 12,500 ft MSL up to 14,000 ft for any time over 30 minutes, and at all times above 14,000 ft; passengers must be provided oxygen above 15,000 ft.</li></ul>

<h3>Pitot-static instruments <span class="code">I.G.K1h</span></h3>
<p>The <b>pitot tube</b> faces into the wind and senses ram (impact) air pressure. The <b>static port</b> on the side of the fuselage senses still air pressure. Three instruments use them:</p>
<ul><li><b>Airspeed indicator:</b> the only one that uses <b>both</b> pitot and static pressure; it shows the difference.</li>
<li><b>Altimeter:</b> static pressure only. Set it to the current local <b>altimeter setting</b>; each inch of mercury is about 1,000 ft. Flying from high to low pressure, or into colder air, the airplane is <b>lower than the altimeter shows</b>: "high to low, look out below."</li>
<li><b>Vertical speed indicator:</b> static only. It shows a trend at once and an accurate rate after a few seconds' lag.</li></ul>
<div class="anim-slot" data-anim="pitot3d"></div>
<p><b>Blockages:</b> if ice closes the <b>pitot tube</b> and its drain hole, the airspeed indicator acts like an altimeter: it shows <b>more</b> speed as you climb and less as you descend. If the pitot tube is blocked but the drain stays open, airspeed drops to zero. If the <b>static port</b> is blocked, the altimeter <b>freezes</b>, the VSI shows <b>zero</b>, and the airspeed reads too <b>low</b> when climbing and too <b>high</b> when descending. Using the <b>alternate static source</b> (inside the cabin, where pressure is lower) makes the altimeter and airspeed read a little <b>high</b> and the VSI show a brief climb.</p>
<p><b>Airspeed indicator markings:</b> the <b>white arc</b> is the flap operating range (bottom: stall speed in the landing configuration, V<sub>S0</sub>; top: maximum flap extended speed, V<sub>FE</sub>). The <b>green arc</b> is the normal range (bottom: V<sub>S1</sub>; top: maximum structural cruising speed, V<sub>NO</sub>). The <b>yellow arc</b> is for smooth air only, with caution. The <b>red line</b> is the never-exceed speed, V<sub>NE</sub>.</p>

<h3>Gyroscopic instruments and the compass <span class="code">I.G.K1h</span></h3>
<p>Gyroscopes have two properties: <b>rigidity in space</b> (a spinning gyro holds its position) and <b>precession</b> (a force on it shows up 90° later in the direction of rotation). In most trainers the <b>attitude indicator</b> and <b>heading indicator</b> are spun by a <b>vacuum</b> system (watch the suction gauge, usually about 4.5 to 5.5 in. Hg), and the <b>turn coordinator</b> is electric, so one failure does not take out all three.</p>
<ul><li><b>Attitude indicator:</b> shows pitch and bank against an artificial horizon. It is the center of your instrument scan.</li>
<li><b>Heading indicator:</b> easier to read than the compass, but it drifts because of precession. <b>Align it with the magnetic compass</b> about every 15 minutes, in straight and level, unaccelerated flight.</li>
<li><b>Turn coordinator:</b> the miniature airplane shows the rate of roll and rate of turn; lined up with the mark, it is a <b>standard-rate turn</b> (3° per second, a full circle in 2 minutes). The <b>ball</b> shows coordination: step on the ball.</li></ul>
<div class="anim-slot" data-anim="gyro3d"></div>
<p>The <b>magnetic compass</b> needs no power but has errors. <b>Variation</b> is the difference between true and magnetic north (shown on charts). <b>Deviation</b> comes from the airplane's own magnetic fields (shown on the compass correction card). Because the earth's field dips toward the ground, the compass also has <b>turning</b> and <b>acceleration</b> errors in the Northern Hemisphere:</p>
<ul><li><b>Turning:</b> turning from a northerly heading, the compass first swings the <b>opposite</b> way and lags; turning from a southerly heading, it <b>leads</b> the turn. Roll out early when turning to north and late when turning to south: <b>UNOS</b>, undershoot north, overshoot south.</li>
<li><b>Acceleration:</b> on an east or west heading, speeding up shows a turn toward north and slowing down shows a turn toward south: <b>ANDS</b>, accelerate north, decelerate south.</li></ul>
<div class="anim-slot" data-anim="compass3d"></div>

<h3>When a system fails <span class="code">I.G.K2</span> <span class="code">I.G.R1</span> <span class="code">I.G.R2</span></h3>
<p>Catch failures early by scanning the engine gauges, the ammeter or low-voltage light, and the suction gauge regularly, not just the flight instruments. Then fly the airplane first, run the POH checklist, and land as soon as the situation calls for.</p>
<ul><li><b>Rough engine or RPM drop:</b> suspect carburetor ice first in a carbureted engine. Apply carb heat, check the mixture, try each magneto, switch tanks if fuel could be the cause, and head for a place to land.</li>
<li><b>Alternator failure</b> (discharging ammeter or low-voltage light): turn off everything you don't need to save the battery, which may last only a short time, and land as soon as practical.</li>
<li><b>Vacuum failure</b> (low suction): the attitude and heading indicators will slowly become wrong. Cover them and fly by the outside view, or by the turn coordinator, airspeed, altimeter, and compass if you are in clouds.</li>
<li><b>Low oil pressure with high oil temperature:</b> an engine failure may be coming. Reduce power if you can and land at the nearest suitable place.</li>
<li><b>Electrical fire or smell of burning insulation:</b> master switch off, vents as the checklist directs, and land.</li></ul>

<h3>The preflight: pilot, airplane, and conditions <span class="code">II.A.K1</span> <span class="code">II.A.K2</span> <span class="code">II.A.K3</span> <span class="code">II.A.K4</span> <span class="code">II.A.R5</span></h3>
<p>Start with yourself: run <b>IMSAFE</b> and your personal minimums (Lesson 1). Then decide whether the airplane is right for the flight: enough seats, payload, fuel range, and performance for the runway, the weather, and the route, and that it is airworthy (the documents and inspections are in Lesson 8). Under 14 CFR 91.7 the <b>pilot in command decides whether the airplane is in condition for safe flight</b>, and 91.103 requires you to become familiar with all available information for the flight, including runway lengths and takeoff and landing distances.</p>
<p>Walk around with the POH checklist. For each item, know <b>what</b> you're checking, <b>why</b>, and <b>what a defect looks like</b>:</p>
<ul><li><b>Control surfaces:</b> free movement, secure hinges and bolts, no damage. Remove the control lock and any gust locks.</li>
<li><b>Fuel and oil:</b> quantity checked visually, caps secure, sumps drained, the right color and no water.</li>
<li><b>Propeller and engine:</b> no nicks or cracks in the prop, secure spinner, no leaks, no birds' nests or loose parts under the cowling.</li>
<li><b>Tires and brakes:</b> proper inflation, no cord showing, no fluid leaks.</li>
<li><b>Pitot tube and static ports:</b> cover removed, openings clear. <b>Fuel vents</b> clear. Tie-downs and chocks removed.</li>
<li><b>Skin and structure:</b> dents, wrinkles, loose rivets, or cracks can mean hidden damage.</li></ul>
<p>Consider the <b>environment</b> too: the weather, terrain and obstacles on the route, the route itself, and what's around the airplane on the ramp. For <b>security</b>, keep the airplane locked when unattended, don't let anyone you don't know near it, and report anything suspicious using the airport's procedures.</p>

<h3>Starting the engine <span class="code">II.C.K1</span> <span class="code">II.C.K2</span> <span class="code">II.C.K3</span> <span class="code">II.C.K4</span> <span class="code">II.C.R1</span></h3>
<p>Use the POH checklist every time. Before you start: brakes set, area around the propeller clear, beacon on, and a loud <b>"CLEAR!"</b> out the window, then wait for any response. The propeller is the biggest danger on the ramp: never let anyone walk near it, and assume a stopped propeller could start.</p>
<ul><li><b>Cold engine:</b> prime as the POH directs. In very cold weather the engine may need <b>preheating</b>.</li>
<li><b>Hot engine:</b> usually little or no priming. Fuel-injected engines can be hard to restart hot; use the POH hot-start procedure.</li>
<li><b>Flooded engine:</b> mixture idle cutoff, throttle open, crank; as it starts, reduce the throttle and bring the mixture rich.</li>
<li><b>External power:</b> some airplanes can start from a ground power unit or another battery through an external power receptacle. Follow the POH exactly and keep everyone clear of the propeller when disconnecting.</li></ul>
<p><b>Limitations:</b> don't run the starter for long; the POH limits cranking time and calls for a cool-down between attempts. Release the key as soon as the engine starts. <b>Abort the start</b> (shut down) if oil pressure doesn't rise within the POH limit, if there's an engine fire, or if anything else is wrong, such as a starter that stays engaged.</p>

<h3>Before takeoff <span class="code">II.F.K1</span> <span class="code">II.F.R1</span> <span class="code">II.F.R2</span> <span class="code">II.F.R3</span> <span class="code">II.F.R4</span></h3>
<p>The before-takeoff check (run-up) confirms that the airplane is ready, as the manufacturer recommends. Each item has a reason:</p>
<ul><li><b>Position:</b> stop in the run-up area, into the wind if possible, nose not pointed at other airplanes, propeller over pavement so it doesn't pick up gravel. Hold the brakes and keep looking outside.</li>
<li><b>Magneto check:</b> at the POH RPM, switch to each magneto. A small, smooth RPM drop on each is normal. For example, one common trainer allows no more than 150 RPM drop on either magneto and no more than 50 RPM difference between them. No drop at all can mean a magneto that won't turn off.</li>
<li><b>Carburetor heat:</b> a small RPM drop shows it works.</li>
<li><b>Engine instruments</b> in the green, suction and ammeter normal, flight controls <b>free and correct</b>, trim set for takeoff, flight instruments set, doors and belts secure.</li>
<li><b>Takeoff briefing:</b> what you'll do if the engine fails on the runway (close the throttle and stop), right after liftoff (land straight ahead, with only small turns), and once you have altitude.</li></ul>
<p><b>Divide your attention:</b> the airplane can creep forward during the run-up, so check your position and the area outside often. If ATC <b>changes your runway</b>, stop and rebrief: taxi route, wind, runway length, and departure. For <b>wake turbulence</b> behind a large airplane, lift off before the point where it rotated and climb above its path; wait if in doubt. A light quartering tailwind can keep vortices on the runway longest.</p>

<h3>After the flight <span class="code">XII.A.K1</span> <span class="code">XII.A.K2</span> <span class="code">XII.A.R1</span> <span class="code">XII.A.R3</span> <span class="code">XII.A.R4</span></h3>
<p>Many mishaps happen at the end of a flight, when the pilot relaxes. Keep using checklists until the airplane is tied down.</p>
<ul><li><b>Shutdown:</b> follow the POH: avionics off, mixture to idle cutoff to stop the engine, magnetos off and key out, then the master off.</li>
<li><b>Passengers:</b> keep them seated until the propeller has stopped, then lead them away from it and walk them across the ramp, watching for other airplanes and propellers.</li>
<li><b>Securing:</b> control lock in, chocks and tie-downs, pitot cover on, doors locked, as the airport's security procedures require.</li>
<li><b>Postflight inspection and squawks:</b> walk around again for damage, leaks, or anything that changed. Write down every problem from the flight (a rough magneto, a radio that didn't work) in the aircraft's discrepancy log and tell the operator, so the next pilot and the mechanic know.</li></ul>
`},

'G4': {
  body: `
<h3>Becoming a private pilot <span class="code">I.A.K1</span></h3>
<p>To earn a private pilot certificate with an airplane single-engine land rating under 14 CFR 61.103 you must be at least <b>17 years old</b>, read, speak, write, and understand English, hold a <b>student pilot certificate</b> (or a sport or recreational pilot certificate), receive the logged ground training and instructor <b>endorsement</b> to take the knowledge test, <b>pass the knowledge test</b> (you can take it at 15), receive the flight training, and pass the practical test (the checkride).</p>
<div class="fact"><b>Aeronautical experience under part 61 (61.109(a)): at least 40 hours</b>, including <b>20 hours of flight training</b> and <b>10 hours of solo</b>.
<ul><li>Training: 3 hours cross-country; 3 hours at night, with one cross-country of more than 100 NM total distance and 10 takeoffs and landings to a full stop; 3 hours on instruments; and 3 hours preparing for the checkride within the 2 calendar months before it.</li>
<li>Solo: 5 hours of solo cross-country; one solo cross-country of at least 150 NM total distance with full-stop landings at three points and one leg of more than 50 NM; and 3 takeoffs and landings to a full stop at an airport with an operating control tower.</li></ul>
Part 141 schools may graduate students with 35 hours.</div>
<p>Your passed knowledge test is good for <b>24 calendar months</b>: take the checkride before it expires or take the test again.</p>

<h3>Staying current: flight review and recent experience <span class="code">I.A.K1</span> <span class="code">I.A.R1</span></h3>
<ul>
<li><b>Flight review (61.56):</b> to act as pilot in command (PIC) you must have completed a flight review within the preceding <b>24 calendar months</b>: at least 1 hour of ground training and 1 hour of flight training with an instructor, who endorses your logbook. Passing a checkride for a new certificate or rating counts as one.</li>
<li><b>Carrying passengers (61.57(a)):</b> within the preceding <b>90 days</b>, 3 takeoffs and 3 landings as the sole manipulator of the controls in the same category and class (and type, if one is required). In a <b>tailwheel</b> airplane the landings must be to a full stop.</li>
<li><b>Passengers at night (61.57(b)):</b> within the preceding 90 days, 3 takeoffs and 3 landings <b>to a full stop</b> during the period from <b>1 hour after sunset to 1 hour before sunrise</b>.</li>
</ul>
<p><b>Currency is not proficiency.</b> Three landings in 90 days makes you legal to carry passengers; it does not make you sharp. If you have not flown in a while, have not flown at night, or the weather is near your limits, a flight with an instructor or a few solo laps first is the better choice.</p>

<h3>Logbooks and records <span class="code">I.A.K1</span></h3>
<p>Under 61.51 you must log the training and aeronautical experience used to meet the requirements for a certificate, rating, or flight review, and the experience used to show recent flight experience (the 90-day rules). Routine flying beyond that does not have to be logged, though most pilots log it all. A student pilot carries the logbook on solo cross-country flights.</p>
<p>If you move, tell the FAA your new permanent mailing address within <b>30 days</b> (61.60). After that you may not exercise the privileges of your certificate until you do.</p>

<h3>Privileges and limitations <span class="code">I.A.K2</span></h3>
<p>A private pilot <b>may not act as PIC for compensation or hire</b>, or of an aircraft carrying passengers or property for compensation or hire (61.113). You may <b>share the operating expenses</b> of a flight with your passengers, but you must pay <b>at least your pro rata share</b>, and only for fuel, oil, airport expenditures, or rental fees. Four people on board means you pay at least one quarter.</p>
<p>The exceptions are narrow: flying that is <b>only incidental to your business or employment</b> (as long as no passengers or property are carried for hire), a charitable or community event flight under 91.146, search and location operations sponsored by a government or organization in charge of the search, and an aircraft salesperson with at least <b>200 hours</b> demonstrating an airplane to a prospective buyer. A private pilot certificate does not let you fly in clouds or in instrument conditions; that needs an instrument rating.</p>

<h3>Medical certificates and how long they last <span class="code">I.A.K3</span> <span class="code">I.A.K5</span></h3>
<p>To exercise private pilot privileges you need at least a <b>third-class medical certificate</b> (61.23), or you may fly under <b>BasicMed</b> (next screen). Any class works for private privileges, and the chart shows how long each one lasts.</p>
<figure class="medtl" role="img" aria-label="How long each medical lasts. First class: under 40, first-class privileges for 12 months, then third-class privileges to month 60; 40 or older, first-class for 6 months, second-class to month 12, third-class to month 24. Second class: second-class for 12 months, then third-class to month 60 if under 40 or month 24 if 40 or older. Third class: 60 months if under 40, 24 months if 40 or older. BasicMed: physician exam every 48 months and online course every 24 calendar months, at any age."><figcaption><b>How long each medical lasts</b><span>Months after the exam. Your age on the exam date sets the length.</span></figcaption><div class="mt-group"><div class="mt-name">First class</div><div class="mt-row"><span class="mt-age">Under 40</span><div class="mt-bar"><span class="mt-seg c1" style="left:0.000%;width:20.000%"><span>1st</span></span><span class="mt-seg c3" style="left:20.000%;width:80.000%"><span>3rd class</span></span></div><span class="mt-end">60 mo</span></div><div class="mt-row"><span class="mt-age">40 or older</span><div class="mt-bar"><span class="mt-seg c1" style="left:0.000%;width:10.000%"></span><span class="mt-seg c2" style="left:10.000%;width:10.000%"></span><span class="mt-seg c3" style="left:20.000%;width:20.000%"><span>3rd</span></span></div><span class="mt-end">24 mo</span></div></div><div class="mt-group"><div class="mt-name">Second class</div><div class="mt-row"><span class="mt-age">Under 40</span><div class="mt-bar"><span class="mt-seg c2" style="left:0.000%;width:20.000%"><span>2nd</span></span><span class="mt-seg c3" style="left:20.000%;width:80.000%"><span>3rd class</span></span></div><span class="mt-end">60 mo</span></div><div class="mt-row"><span class="mt-age">40 or older</span><div class="mt-bar"><span class="mt-seg c2" style="left:0.000%;width:20.000%"><span>2nd</span></span><span class="mt-seg c3" style="left:20.000%;width:20.000%"><span>3rd</span></span></div><span class="mt-end">24 mo</span></div></div><div class="mt-group"><div class="mt-name">Third class</div><div class="mt-row"><span class="mt-age">Under 40</span><div class="mt-bar"><span class="mt-seg c3" style="left:0.000%;width:100.000%"><span>3rd class</span></span></div><span class="mt-end">60 mo</span></div><div class="mt-row"><span class="mt-age">40 or older</span><div class="mt-bar"><span class="mt-seg c3" style="left:0.000%;width:40.000%"><span>3rd</span></span></div><span class="mt-end">24 mo</span></div></div><div class="mt-group"><div class="mt-name">BasicMed (any age)</div><div class="mt-row"><span class="mt-age">Doctor exam</span><div class="mt-bar"><span class="mt-seg bm" style="left:0.000%;width:80.000%"><span>Exam</span></span></div><span class="mt-end">48 mo</span></div><div class="mt-row"><span class="mt-age">Online course</span><div class="mt-bar"><span class="mt-seg bm2" style="left:0.000%;width:40.000%"><span>Course</span></span><span class="mt-seg bm2" style="left:40.000%;width:40.000%"><span>Course</span></span></div><span class="mt-end">24 mo</span></div></div><div class="mt-axis"><span class="mt-age">Months</span><div class="mt-ticks"><span style="left:0.000%">0</span><span style="left:20.000%">12</span><span style="left:40.000%">24</span><span style="left:60.000%">36</span><span style="left:80.000%">48</span><span style="left:100.000%">60</span></div><span class="mt-end"></span></div><div class="mt-key"><span><i class="c1"></i>First-class privileges (airline transport pilot)</span><span><i class="c2"></i>Second-class privileges (commercial pilot)</span><span><i class="c3"></i>Third-class privileges (private pilot)</span><span><i class="bm"></i>BasicMed (private pilot, with limits)</span></div><p class="mt-note"><b>For a private pilot, the whole bar counts.</b> A first- or second-class medical keeps working for private flying until the orange part ends. The number at the right is how long it lasts for private flying.</p></figure>
<p>A first-class medical is valid for first-class privileges for 12 months (6 if 40 or older) and a second-class for 12 months, after which each <b>still counts as a third-class</b> for the remainder of its third-class duration. Your age <b>on the date of the exam</b> sets the duration, and calendar months run to the last day of the month.</p>
<p><b>Temporary disqualification (61.53):</b> even with a valid medical, you may not act as PIC while you know or have reason to know of a medical condition that would make you unable to meet the requirements of your medical certificate, or while taking medication or receiving treatment that would. A cold with heavy decongestants counts.</p>
<div class="fact"><b>Alcohol and drugs (91.17):</b> no flying within <b>8 hours</b> after drinking alcohol, while under its influence, with a blood alcohol concentration of <b>0.04 percent or more</b>, or while using any drug that affects your faculties in a way contrary to safety. Many pilots use 12 to 24 hours, because the 8-hour rule is a minimum.</div>

<h3>BasicMed: flying without a medical certificate <span class="code">I.A.K5</span></h3>
<p>BasicMed (14 CFR part 68 and 61.113(i)) lets you fly without an FAA medical certificate if you:</p>
<ul><li>Hold a valid <b>U.S. driver's license</b> and comply with its restrictions</li>
<li>Have held an FAA medical certificate at any time after <b>July 14, 2006</b>, and your most recent one was not suspended, revoked, or withdrawn, and your most recent application was not denied</li>
<li>Complete a <b>comprehensive medical exam</b> with any state-licensed physician, using the FAA checklist, within the preceding <b>48 months</b></li>
<li>Complete an FAA-approved <b>online medical education course</b> within the preceding <b>24 calendar months</b>, and keep the certificate of completion</li></ul>
<div class="fact"><b>BasicMed limits</b> (raised by the FAA Reauthorization Act of 2024, in effect since November 2024): an aircraft authorized to carry <b>no more than 7 occupants</b> (6 passengers), with a maximum certificated takeoff weight of <b>no more than 12,500 lb</b>; flight <b>below 18,000 ft MSL</b>, at <b>250 knots</b> indicated or less; within the United States (unless the other country allows it); and <b>not for compensation or hire</b>.</div>
<p>Older test questions may still quote the earlier limits (6,000 lb, 6 occupants, 5 passengers). The regulations now say 12,500 lb and 7 occupants.</p>

<h3>What you must carry <span class="code">I.A.K4</span></h3>
<p>When acting as PIC you must have in your <b>physical possession or readily accessible</b> in the aircraft (61.3):</p>
<ul><li>Your <b>pilot certificate</b> (or a temporary certificate)</li>
<li>Your <b>medical certificate</b>, or, under BasicMed, your <b>U.S. driver's license</b> (the BasicMed paperwork stays in your logbook)</li>
<li>A <b>government-issued photo ID</b>, such as a driver's license or passport</li></ul>
<p>An inspector of the FAA, NTSB, or TSA, or any federal, state, or local law enforcement officer, may ask to see them.</p>

<h3>Flying an unfamiliar airplane <span class="code">I.A.R2</span></h3>
<p>Being legal to fly a single-engine airplane does not mean you know this one. A different panel (a glass display instead of round dials), a new autopilot, a constant-speed propeller, or a different fuel system are all places where mistakes happen. Read the pilot's operating handbook, fly with an instructor who knows the airplane, and practice with the avionics on the ground before you need them in the air. Some airplanes need endorsements beyond your certificate: <b>complex</b> (retractable gear, flaps, and a controllable-pitch propeller), <b>high-performance</b> (more than 200 horsepower), and <b>tailwheel</b> (61.31).</p>

<h3>See and avoid <span class="code">III.B.R1</span></h3>
<p>Whenever weather allows, <b>every pilot is responsible for seeing and avoiding other aircraft</b>, even when talking to ATC or flying under IFR (14 CFR 91.113(b)). Most midair collisions happen in good weather, in daylight, near airports, below 3,000 ft.</p>
<ul><li><b>Scan in sectors.</b> The eye only sees sharp detail in a small central area and needs a moment to focus. Move your eyes in a series of short, regularly spaced steps, about <b>10 degrees</b> at a time, pausing on each spot for <b>at least 1 second</b> (AC 90-48E). Glance back inside at the instruments briefly, then out again.</li>
<li><b>Watch for no movement.</b> An aircraft on a collision course stays in the <b>same spot on your windshield</b> while it grows larger, which makes it hard to notice until late. If something is not moving across the windshield, act.</li>
<li><b>Beware empty-field myopia.</b> Looking at a featureless sky (haze, above a cloud layer) lets your eyes relax to a focus only a few feet away. Focus briefly on a distant object, such as a wingtip or a cloud edge, to reset them.</li>
<li><b>Clear your blind spots.</b> Wings, door posts, and the nose block parts of the sky. Make <b>clearing turns</b> before maneuvers, lift a high wing before turning, and pay special attention when climbing (the nose hides traffic ahead) and descending.</li>
<li><b>Use every tool.</b> Turn on lights, use the radio and position reports, ask ATC for flight following, and use ADS-B In traffic displays. They help, but none replace looking outside.</li></ul>`},

'G8': {
  body: `
<h3>Documents on board <span class="code">I.B.K1a</span></h3>
<p>Before flight, the documents that must be in the airplane are remembered with <b>ARROW</b>:</p>
<ul><li><b>A</b>irworthiness certificate, <b>displayed</b> at the cabin or cockpit entrance where passengers or crew can see it (91.203)</li>
<li><b>R</b>egistration certificate (registration now lasts <b>7 years</b>)</li>
<li><b>R</b>adio station license, needed only for flights to other countries</li>
<li><b>O</b>perating limitations: the approved airplane flight manual (AFM) or pilot's operating handbook, placards, and markings (91.9)</li>
<li><b>W</b>eight and balance data for that airplane</li></ul>
<p>The standard airworthiness certificate has <b>no expiration date</b>. It stays effective as long as the airplane is maintained according to parts 43 and 91 and stays registered in the United States.</p>

<h3>Required inspections <span class="code">I.B.K1b</span></h3>
<p>Remember <b>AV1ATE</b>:</p>
<table><tr><th>Item</th><th>When</th><th>Rule</th></tr>
<tr><td><b>A</b>nnual inspection</td><td>Within the preceding 12 calendar months, by an A&amp;P mechanic with Inspection Authorization</td><td>91.409(a)</td></tr>
<tr><td><b>V</b>OR check</td><td>Within 30 days, only for IFR flight</td><td>91.171</td></tr>
<tr><td><b>1</b>00-hour inspection</td><td>Every 100 hours of time in service if the airplane carries anyone for hire or is provided by the instructor for flight instruction for hire</td><td>91.409(b)</td></tr>
<tr><td><b>A</b>ltimeter and static system</td><td>Within 24 calendar months, only for IFR in controlled airspace</td><td>91.411</td></tr>
<tr><td><b>T</b>ransponder</td><td>Within 24 calendar months, for any flight using the transponder</td><td>91.413</td></tr>
<tr><td><b>E</b>LT</td><td>Inspected within 12 calendar months; battery replaced after 1 cumulative hour of use or half its useful life</td><td>91.207</td></tr></table>
<p>The 100-hour limit may be exceeded by up to <b>10 hours</b> only to fly to a place where the inspection can be done, and the extra time counts toward the next 100 hours. An annual inspection also satisfies a 100-hour inspection, but not the other way around. <b>Check the logbooks</b> (airframe, engine, and propeller) to confirm each inspection, signed off by the mechanic with a return-to-service entry.</p>

<h3>Airworthiness Directives and SAIBs <span class="code">I.B.K1c</span></h3>
<p>An <b>Airworthiness Directive</b> (AD, 14 CFR part 39) is a legally enforceable rule the FAA issues when it finds an unsafe condition in a product. Compliance is <b>mandatory</b>, either once or repeatedly at set intervals (a <b>recurring AD</b>), and must be recorded in the maintenance records. Flying an airplane that is out of compliance with an applicable AD is flying an unairworthy airplane.</p>
<p>A <b>Special Airworthiness Information Bulletin</b> (SAIB) is advisory only: it alerts owners and mechanics to a safety concern that does not rise to an AD.</p>

<h3>Special flight permits <span class="code">I.B.K1d</span></h3>
<p>An airplane that does not currently meet airworthiness requirements but is still <b>capable of safe flight</b> can fly under a <b>special flight permit</b> (often called a ferry permit, 14 CFR 21.197), for example to fly to a base where repairs or an overdue inspection will be done, to deliver or export it, or to evacuate it from an area of impending danger. Apply to the local <b>Flight Standards District Office</b> (FSDO) or a designated airworthiness representative. The permit comes with its own operating limitations, usually no passengers.</p>

<h3>Who is responsible <span class="code">I.B.K1e</span></h3>
<ul><li>The <b>owner or operator</b> is primarily responsible for maintaining the airplane in an airworthy condition, including compliance with ADs (91.403), and for having maintenance recorded in the logbooks (91.405, 91.417).</li>
<li>The <b>pilot in command</b> is responsible for determining whether the airplane is in condition for safe flight, and must end the flight when unairworthy mechanical, electrical, or structural conditions occur (91.7).</li></ul>
<p>A renter is the PIC, so the airworthiness check still falls on you even though the flight school is the owner.</p>

<h3>Preventive maintenance by the pilot <span class="code">I.B.K2</span></h3>
<p>A pilot holding at least a <b>private pilot certificate</b> may do <b>preventive maintenance</b> on an airplane <b>owned or operated by that pilot</b> that is not used under parts 121, 129, or 135 (43.3(g)). Preventive maintenance is the simple, minor work listed in part 43, Appendix A, such as changing oil, replacing tires, servicing wheel bearings, replacing safety wire or cotter pins, replenishing hydraulic fluid, and replacing bulbs and some seat belts.</p>
<p>The pilot must make a <b>logbook entry</b> (43.9): a description of the work, the date it was completed, and the pilot's name, signature, certificate number, and kind of certificate.</p>

<h3>Required equipment for VFR <span class="code">I.B.K3</span></h3>
<p>14 CFR 91.205 lists the instruments and equipment for day VFR. Remember <b>A TOMATO FLAMES</b>: <b>A</b>ltimeter, <b>T</b>achometer for each engine, <b>O</b>il pressure gauge, <b>M</b>anifold pressure gauge for each altitude engine, <b>A</b>irspeed indicator, <b>T</b>emperature gauge for each liquid-cooled engine, <b>O</b>il temperature gauge for each air-cooled engine, <b>F</b>uel gauge for each tank, <b>L</b>anding gear position indicator (retractable gear), <b>A</b>nticollision lights (airplanes certificated after March 11, 1996), <b>M</b>agnetic direction indicator (compass), <b>E</b>LT, and <b>S</b>afety belts (and shoulder harnesses for front seats in airplanes built after July 18, 1978).</p>
<p>For <b>night VFR</b> add <b>FLAPS</b>: <b>F</b>uses (one spare set, or three of each kind, accessible in flight, if the airplane uses fuses), <b>L</b>anding light (if the airplane is operated for hire), <b>A</b>nticollision light system, <b>P</b>osition lights, and a <b>S</b>ource of electrical power.</p>

<h3>Flying with inoperative equipment <span class="code">I.B.K3a</span> <span class="code">I.B.K3b</span> <span class="code">I.B.K3c</span> <span class="code">I.B.K3d</span> <span class="code">I.B.R1</span></h3>
<p>If the airplane has an approved <b>Minimum Equipment List</b> (MEL), it lists what may be inoperative and the conditions for flying that way. An MEL needs a <b>letter of authorization</b> from the FSDO, and the MEL together with that letter is treated as a supplemental type certificate (91.213(a)). Most training airplanes have no MEL.</p>
<p><b>Without an MEL</b> (91.213(d)), you may fly with an item inoperative only if it is <b>not</b>:</p>
<ul><li>Part of the VFR-day type certification instruments and equipment</li>
<li>Required by 91.205 or another rule for the kind of flight</li>
<li>Listed as required in the airplane's equipment list or <b>Kinds of Operations Equipment List</b> (KOEL, in the limitations section of the AFM, showing what is needed for day VFR, night VFR, IFR, and known icing)</li>
<li>Required by an Airworthiness Directive</li></ul>
<p>And the item must be <b>removed</b> (with the logbook entry and placard that requires) or <b>deactivated and placarded "Inoperative"</b>, with the PIC or a mechanic determining that it is no hazard. Deactivation that needs maintenance must be done by a mechanic. Record the discrepancy so the next pilot knows. If the item does not pass all four tests, the airplane may not fly until it is fixed or a special flight permit is issued.</p>

<h3>Standard and special airworthiness certificates <span class="code">I.B.K4</span></h3>
<p>A <b>standard airworthiness certificate</b> (white, FAA Form 8100-2) is issued for normal, utility, acrobatic, commuter, and transport category aircraft and manned free balloons. Most training airplanes have one.</p>
<p>A <b>special airworthiness certificate</b> (pink, FAA Form 8130-7) covers primary, restricted (such as crop dusters), limited, <b>light-sport</b>, <b>experimental</b> (including amateur-built kits), provisional, and special flight permits. These come with <b>operating limitations</b> that are part of the certificate. Experimental aircraft, for example, may not carry persons or property for compensation or hire, must display the word <b>EXPERIMENTAL</b> near the cabin entrance, and usually must avoid densely populated areas unless the limitations allow it. Passengers must be told that the aircraft does not comply with the standards for standard certificates.</p>`},

'G11': {
  figs: [{ file: 'figure-25.jpg', label: 'Figure 25', note: 'Dallas–Fort Worth. Solid blue lines are the Class B shelves (110 over SFC means surface to 11,000 ft MSL; 110 over 30 means 3,000 to 11,000 ft MSL). Dashed blue rings are Class D, with the ceiling in a box: [30] is up to and including 3,000 ft MSL. The magenta circle marked MODE C 30 NM is the Class B Mode C veil.' },
         { file: 'legend-1.png', label: 'Legend 1', note: 'Sectional chart legend: the symbols for each class of airspace, special use airspace, and airports.' }],
  body: `
<h3>The classes at a glance <span class="code">I.E.K1</span></h3>
<table><tr><th>Class</th><th>Where</th><th>VFR entry needs</th></tr>
<tr><td><b>A</b></td><td>18,000 ft MSL up to FL600</td><td>Not allowed: IFR only, instrument rating and clearance</td></tr>
<tr><td><b>B</b></td><td>Around the busiest airports, surface to usually 10,000 ft MSL, in shelves like an upside-down wedding cake</td><td>An ATC <b>clearance</b> ("cleared into the Class Bravo"), two-way radio, Mode C transponder and ADS-B Out, private pilot certificate (or a student endorsement)</td></tr>
<tr><td><b>C</b></td><td>Busy towered airports with radar: usually a 5 NM core from the surface to 4,000 ft above the airport and a 10 NM shelf from 1,200 to 4,000 ft above it</td><td><b>Two-way radio communication</b> established before entering, Mode C and ADS-B Out</td></tr>
<tr><td><b>D</b></td><td>Towered airports, surface to usually 2,500 ft above the airport</td><td><b>Two-way radio communication</b> before entering</td></tr>
<tr><td><b>E</b></td><td>Controlled airspace that is not A, B, C, or D</td><td>None for VFR</td></tr>
<tr><td><b>G</b></td><td>Uncontrolled airspace, usually near the surface</td><td>None</td></tr></table>
<p><b>Two-way communication</b> means the controller answers using <b>your call sign</b>. "Aircraft calling Podunk tower, stand by" does not establish it; "Cessna 12345, stand by" does. A Class D becomes Class E or G when its tower closes; check the Chart Supplement.</p>

<h3>VFR weather minimums <span class="code">I.E.K1</span></h3>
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

<h3>Speeds, transponders, and ADS-B <span class="code">I.E.K1</span></h3>
<ul><li><b>250 knots</b> indicated maximum below 10,000 ft MSL (91.117).</li>
<li><b>200 knots</b> maximum at or below 2,500 ft above the surface within 4 NM of the primary airport of a Class C or D, and in the airspace underlying a Class B shelf or in a VFR corridor through Class B.</li>
<li>A <b>Mode C transponder</b> and <b>ADS-B Out</b> are required in Class A, B, and C; above the ceiling and within the lateral limits of Class B or C up to 10,000 ft MSL; within <b>30 NM of a Class B primary airport</b> (the Mode C veil) from the surface to 10,000 ft MSL; and in Class E at and above 10,000 ft MSL, except at and below 2,500 ft above the surface (91.215, 91.225).</li></ul>

<h3>Reading airspace on the sectional <span class="code">I.E.K2</span></h3>
<ul><li><b>Class B:</b> solid blue lines. Numbers like <b>110 over 30</b> mean the shelf runs from 3,000 to 11,000 ft MSL (hundreds of feet MSL; SFC means surface).</li>
<li><b>Class C:</b> solid magenta lines, with the same top-over-bottom numbers.</li>
<li><b>Class D:</b> dashed blue lines, with the ceiling in a box in hundreds of feet MSL. A minus sign, such as <b>[-25]</b>, means up to but <b>not including</b> 2,500 ft MSL (the Class C or B above starts there).</li>
<li><b>Class E to the surface:</b> dashed magenta lines.</li>
<li><b>Class E starting at 700 ft AGL:</b> the inside edge of a shaded magenta band. Outside a shaded <b>blue</b> band, Class E starts at <b>1,200 ft AGL</b>. Elsewhere, unless charted otherwise, Class E begins at 14,500 ft MSL, and Federal airways (Victor airways) are Class E from 1,200 ft AGL.</li>
<li><b>Airports:</b> blue symbols have a control tower; magenta ones do not.</li></ul>
[[fig:figure-25.jpg]]
[[fig:legend-1.png]]

<h3>Special use airspace <span class="code">I.E.K3</span></h3>
<table><tr><th>Area</th><th>What it means for a VFR pilot</th></tr>
<tr><td><b>Prohibited</b> (P-56)</td><td>No flight at all, usually for national security</td></tr>
<tr><td><b>Restricted</b> (R-)</td><td>Hazards such as artillery or missiles. Do not enter while active without permission from the controlling agency</td></tr>
<tr><td><b>Warning</b> (W-)</td><td>Same kinds of hazards over international waters, beyond 3 NM from the coast</td></tr>
<tr><td><b>Military Operations Area</b> (MOA)</td><td>Military training. VFR flight is allowed but use extreme caution; contact the controlling agency or ATC for its status</td></tr>
<tr><td><b>Alert</b> (A-)</td><td>High volume of pilot training or unusual activity. Allowed, and everyone is responsible for collision avoidance</td></tr>
<tr><td><b>Controlled firing area</b></td><td>Not charted; activity stops when a spotter sees an aircraft approaching</td></tr></table>
<p>Times of use and controlling agencies are printed in the margin of the sectional chart.</p>

<h3>Other airspace areas and TFRs <span class="code">I.E.K3</span></h3>
<ul><li><b>Temporary flight restrictions</b> (TFRs) are issued by NOTAM for disasters, VIP movements, space operations, sporting events, and more (91.137 to 91.145). Check NOTAMs before every flight; a TFR can appear on a day the chart is still clean.</li>
<li><b>Special flight rules areas</b> (SFRAs) have their own rules. The <b>Washington, DC SFRA</b> (91.161) requires special awareness training to fly VFR within 60 NM of the DCA VOR, a flight plan, a discrete transponder code, and two-way communication inside it.</li>
<li><b>Military training routes:</b> IR (flown IFR) and VR (flown VFR). Four-digit numbers are flown at or below 1,500 ft AGL; three-digit numbers have segments above 1,500 ft AGL. Jets may be flying faster than 250 knots.</li>
<li><b>National security areas:</b> pilots are asked to avoid them voluntarily; they can become mandatory by NOTAM.</li>
<li><b>Parachute jump areas, aerobatic practice areas, VFR flyways and transition routes, and terminal radar service areas</b> (TRSAs) are shown on charts. In a TRSA, participation is voluntary but recommended.</li>
<li>Over <b>wildlife refuges, parks, and other noise-sensitive areas</b>, pilots are asked to stay at least 2,000 ft above the surface.</li>
<li>An <b>Air Defense Identification Zone</b> (ADIZ) requires a flight plan, an operating transponder, and two-way radio to enter.</li></ul>

<h3>Special VFR <span class="code">I.E.K4</span></h3>
<p>Special VFR (91.157) lets you operate in the <b>surface area</b> of controlled airspace below 10,000 ft MSL when the weather is below basic VFR, if:</p>
<ul><li>You <b>ask for it</b> and ATC issues a <b>clearance</b> (ATC never offers it first)</li>
<li>You stay <b>clear of clouds</b> with at least <b>1 SM flight visibility</b></li>
<li>For takeoff or landing, ground visibility is at least <b>1 SM</b> (or flight visibility, if ground visibility is not reported)</li>
<li>At <b>night</b> (sunset to sunrise), you hold an <b>instrument rating</b> and the airplane is equipped for IFR</li></ul>
<p>Special VFR is not allowed at the Class B surface areas listed in part 91, Appendix D. On the sectional, those airports are marked <b>NO SVFR</b>; Dallas/Fort Worth International in Figure 25 is one.</p>`},
};

/* ---------- ACS elements to lessons ---------- */
// Every element in acs.js, as 'I.A.K1' → { text, task }.
export const ACS_ELEMENTS = {};
for (const a of ACS_AREAS) for (const t of a.tasks) for (const [k, text] of t.k) ACS_ELEMENTS[`${t.id}.${k}`] = { text, task: t.id, area: a.id };
// An entry covers an element when it is the element, its task, its area, or its parent element (K2 covers K2a).
const coversEl = (entry, el) => el === entry || el.startsWith(entry + '.') || (/[KR]\d+$/.test(entry) && el.startsWith(entry) && /^[a-z]$/.test(el.slice(entry.length)));
export const LESSON_OF = {};   // 'I.A.K1' → 'G4'
const spec = {};
for (const l of PLAN) for (const e of l.covers) {
  if (!Object.keys(ACS_ELEMENTS).some(el => coversEl(e, el))) throw new Error(`plan.js ${l.id}: ${e} matches no ACS element`);
  for (const el of Object.keys(ACS_ELEMENTS)) if (coversEl(e, el) && (spec[el] == null || e.length > spec[el])) { spec[el] = e.length; LESSON_OF[el] = l.id; }
}
const missing = Object.keys(ACS_ELEMENTS).filter(el => !LESSON_OF[el]);
if (missing.length) throw new Error('plan.js leaves ACS elements without a lesson: ' + missing.join(', '));
// Lesson for any ACS code: an element, a task (its first lesson), or with the PA prefix.
export function lessonOfCode(code) {
  const c = String(code).replace(/^PA\./, '');
  if (LESSON_OF[c]) return LESSON_OF[c];
  // A task or area code: the lesson that holds most of its elements.
  const n = {}; for (const el of Object.keys(LESSON_OF)) if (el.startsWith(c + '.')) n[LESSON_OF[el]] = (n[LESSON_OF[el]] || 0) + 1;
  const best = Object.entries(n).sort((x, y) => y[1] - x[1])[0];
  return best ? best[0] : null;
}

// The engine groups lessons by stage. weight is left empty (practice exams are weighted by ACS area, not stage).
export const AREAS = STAGES.map(st => ({ id: st.id, name: st.name, about: st.about, weight: '',
  tasks: PLAN.filter(l => l.stage === st.id && BODY[l.id]).map((l, i) => ({ id: l.id, num: PLAN.indexOf(l) + 1, title: l.title, hours: l.hours, obj: l.obj, refs: l.refs,
    k: Object.keys(LESSON_OF).filter(el => LESSON_OF[el] === l.id).map(el => [el, ACS_ELEMENTS[el].text]), ...BODY[l.id] })) })).filter(a => a.tasks.length);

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
