// "Beyond the test" Night Operations course: optional reading plus a final quiz. Students who score PASS_PCT or better
// get their own Night Operations certificate of completion (a training certificate; it grants no FAA privilege).
// Facts follow 14 CFR 107.29, 14 CFR 1.1, AC 107-2A, and FAA-G-8082-22 / FAA-H-8083-25C (vision and illusions).
// a[0] is the correct answer in every quiz question; the order shown to students is rotated (see worker.js).
export const NIGHT = {
  title: 'Night Operations for Remote Pilots',
  passPct: 100,
  minutes: 30,
  sections: [
    { h: 'What the rule requires', b: `
<p>Part 107 allows flying at night and during civil twilight without a waiver, if two things are true (14 CFR 107.29):</p>
<ol><li><b>Your knowledge is current.</b> The remote PIC must have passed the initial knowledge test, or completed the recurrent training, <b>after April 6, 2021</b>, when night operations were added. Anyone certificated before then must have taken the updated recurrent training: <a href="https://www.faasafety.gov/gslac/ALC/CourseLanding.aspx?cID=677" target="_blank" rel="noopener">Part 107 Small UAS Recurrent (ALC-677)</a>, or <a href="https://www.faasafety.gov/gslac/ALC/CourseLanding.aspx?cID=515" target="_blank" rel="noopener">Part 107 Small UAS Recurrent – Part 61 Pilots (ALC-515)</a> with a current part 61 flight review.</li>
<li><b>The aircraft has anti-collision lighting</b> visible for at least <b>3 statute miles</b>, with a flash rate sufficient to avoid a collision. You may dim it if that is safer, but you may not turn it off.</li></ol>
<p><b>Night</b> is the time between the end of evening civil twilight and the beginning of morning civil twilight (14 CFR 1.1). <b>Civil twilight</b> is the 30 minutes before official sunrise and the 30 minutes after official sunset (in Alaska, as published in the Air Almanac). The lighting rule applies in both.</p>
<p>Every other part 107 rule still applies at night: visual line of sight, 3 statute miles of visibility from the control station, cloud clearance, airspace authorization, and yielding to all manned aircraft.</p>` },
    { h: 'Plan it in daylight', b: `
<ul><li><b>Walk the site while it is light.</b> Note wires, poles, towers, trees, and anything else that will vanish in the dark. Unlit obstacles are the biggest night hazard.</li>
<li><b>Pick takeoff and landing spots</b> that are flat, clear, and easy to light, plus a backup spot.</li>
<li><b>Set the return-to-home altitude above every obstacle</b> on the route, and check what the aircraft does on lost link.</li>
<li><b>Check the weather with dew point in mind.</b> As air cools at night, temperature and dew point come together, and fog or low cloud can form quickly.</li>
<li><b>Brief the crew,</b> including any visual observer, on lights, roles, and what to do if the aircraft is lost from view.</li>
<li><b>Check NOTAMs and TFRs</b> for the hours you will fly, not just the afternoon.</li></ul>` },
    { h: 'How your eyes work at night', b: `
<p>The center of your eye (the cones) sees color and detail but works poorly in dim light. The rods, around the edges, see in dim light but not color or detail. That gives you a <b>night blind spot</b> right where you look.</p>
<ul><li><b>Look slightly to the side</b> of a light or object (about 5° to 10° off center) to see it better.</li>
<li><b>Give your eyes about 30 minutes</b> in the dark to adapt fully. One bright light can undo it in seconds.</li>
<li><b>Keep screens dim:</b> use the flight app's dark or night mode and turn down tablet brightness.</li>
<li><b>Scan</b> in short, regularly spaced eye movements rather than a steady sweep.</li></ul>` },
    { h: 'Night illusions', b: `
<ul><li><b>Autokinesis:</b> stare at a single light against a dark background for a few seconds and it seems to move. Keep your eyes moving and cross-check the flight app.</li>
<li><b>Distance and direction are hard to judge:</b> a drone's lights alone do not tell you how far away it is or which way it is pointed. Use the app's map, altitude, and distance readouts.</li>
<li><b>False horizon:</b> ground lights, stars, and sloping terrain can be mistaken for the horizon.</li>
<li><b>Manned aircraft lights:</b> red on the left wingtip, green on the right, white on the tail. If you see red on the right and green on the left, it is coming toward you. Give way early.</li></ul>` },
    { h: 'Over people, crews, and fatigue', b: `
<ul><li><b>People are harder to see</b> at night. Plan the flight path so you are not relying on spotting them.</li>
<li><b>Visual observers</b> need the same dark-adapted eyes and the same briefing. Agree on simple callouts.</li>
<li><b>Fatigue</b> is common on night jobs, especially after a full day. Use IMSAFE honestly; being tired dulls judgment the way alcohol does.</li>
<li><b>Cold batteries</b> lose capacity. Keep them warm until use and land with a bigger reserve.</li></ul>` },
    { h: 'When something goes wrong', b: `
<ul><li><b>Lost sight of the aircraft:</b> stop, hold position or climb to a safe altitude, and use the map to bring it back toward you. If you cannot regain sight, use return to home.</li>
<li><b>Lost link:</b> the aircraft follows its failsafe. That is why the return-to-home altitude must clear every obstacle.</li>
<li><b>Light failure:</b> without a working anti-collision light you may not keep flying at night. Land as soon as practical.</li>
<li><b>Any emergency:</b> you may deviate from part 107 rules to respond to an in-flight emergency (14 CFR 107.21), and must report it in writing if the FAA asks.</li></ul>` },
  ],
  quiz: [
    { q: 'What must a remote PIC have done to fly at night under part 107?', a: ['Passed the initial knowledge test or completed recurrent training after April 6, 2021', 'Obtained a night waiver from the FAA', 'Logged 10 hours of daytime flight'] },
    { q: 'How far must the anti-collision light be visible for night flight?', a: ['At least 3 statute miles', 'At least 1 statute mile', 'At least 5 nautical miles'] },
    { q: 'During civil twilight, what lighting is required?', a: ['Anti-collision lighting visible for at least 3 statute miles', 'No lighting; twilight counts as daytime', 'Only navigation lights'] },
    { q: 'For safety, may the remote PIC change the anti-collision light?', a: ['Yes, dim it, but not turn it off', 'Yes, turn it off near people', 'No, it must stay at full brightness'] },
    { q: 'When is civil twilight in the evening?', a: ['From official sunset until 30 minutes after sunset', 'The hour before sunset', 'From sunset until full darkness, about 2 hours'] },
    { q: 'How long do your eyes need to fully adapt to the dark?', a: ['About 30 minutes', 'About 5 minutes', 'About 2 hours'] },
    { q: 'What is the best way to see a dim object at night?', a: ['Look slightly to the side of it', 'Stare directly at it', 'Close one eye'] },
    { q: 'You stare at your drone\'s light against a dark sky and it seems to drift. What is happening?', a: ['Autokinesis, a night illusion; keep your eyes moving and check the app', 'The drone has lost GPS', 'The anti-collision light is failing'] },
    { q: 'Why survey a night job site in daylight?', a: ['To find wires, towers, and other obstacles that will be invisible at night', 'Because part 107 requires a daylight test flight', 'To charge batteries in the sun'] },
    { q: 'A manned aircraft shows its red light on your right and green light on your left. What does that mean?', a: ['It is coming toward you', 'It is flying away from you', 'It is landing'] },
  ],
};
