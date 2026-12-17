# Motion graphics plan

Animated, interactive graphics go inside a lesson's reading with
`<div class="anim-slot" data-anim="name"></div>`. Each one is an entry in `ANIMS` in `public/app.js`.
Every graphic is labeled as a simplified teaching model, and it animates only while it is on screen.

## Style (from December 17)
New graphics are **guided 3D scenes** (public/scenes.js, three.js in public/vendor): a caption at the top, a 3D view the student can drag to turn,
and a dark card at the bottom with step dots, a short explanation, big tap buttons, and Back/Next. Each step plays its motion by itself first.
All art is original (built from simple shapes); no third-party characters, screens, or text.
Add one with an `ANIMS` entry in app.js that imports `/scenes.js`, then `<div class="anim-slot" data-anim="name"></div>` in the lesson.

## Built (Lesson 1)
- `lift3d` (guided 3D scene): airfoil, Bernoulli, Newton's third law, angle of attack, stall, lift vs airspeed squared.
- `venturi3d` (guided 3D scene): venturi speed-up and pressure gauges, a wing as half a venturi, carburetor ice and carb heat.
- `drag3d` (guided 3D scene): parasite drag streaks and types, wingtip vortices, speed for least drag with a live chart.
- `flaps3d` (guided 3D scene): flap location, flap settings with lift/drag/stall speed, plain/split/slotted/Fowler sections, trim tab, stabilator antiservo tab.
- `ground3d` (guided 3D scene): vortices and downwash shrinking near the runway, induced drag reduction by height (PHAK values), floating on landing, settling back on takeoff.
- `axes3d` (guided 3D scene): CG, roll/pitch/yaw with control surfaces, free play, and adverse yaw with and without rudder.
- `venturi`: Bernoulli's principle in a venturi tube, with pressure gauges and a throat-width slider.
- `lift`: airflow over an airfoil, showing the angle of attack, airspeed, lift compared with weight, and the stall.
- `drag`: parasite, induced, and total drag curves with a moving airspeed marker (L/Dmax).

## Planned (not started)
Priority: H = high, M = medium, L = low.

| Lesson | Graphic | What it teaches | ACS | Priority |
|---|---|---|---|---|
| G2 | Four-stroke engine cycle: intake, compression, power, exhaust, with spark timing and dual magnetos | Powerplant | I.G.K1c | H |
| G2 | Carburetor icing: air speeds up in the venturi, the temperature falls, ice builds, the RPM drops, and carb heat clears it | Powerplant | I.G.K1c | H |
| G2 | Pitot-static system: ram and static pressure feed the airspeed indicator, altimeter, and VSI; blocked pitot or static port shows the wrong indications | Flight instruments | I.G.K1h | H |
| G2 | Gyroscopic instruments: rigidity in space and precession in the attitude indicator, heading indicator, and turn coordinator | Flight instruments | I.G.K1h | M |
| G2 | Magnetic compass errors: turning (north lags, south leads) and acceleration (ANDS) | Flight instruments | I.G.K1h | H |
| G3 | Airport lighting and VASI/PAPI: the glide path indications change as the airplane moves high or low | Airport operations | II.D, III.A | H |
| G3 | Traffic pattern: an airplane flies the pattern with the legs and radio calls labeled; wind direction picks the runway | Traffic pattern | III.B | M |
| G5 | Load factor in turns: the bank angle slider shows the G load and the rise in stall speed (about 1.41 times at 60°) | Load factor, stalls | VII.B, VII.C | H |
| G5 | Spin: one wing stalled more than the other, autorotation, and PARE recovery | Spin awareness | VII.D | M |
| G5 | Left-turning tendencies: torque, P-factor, spiraling slipstream, and gyroscopic precession, one at a time | Aerodynamics | V.A, V.B | H |
| G6 | Instrument scan: a radial scan around the attitude indicator, with an unusual-attitude recovery | Basic instrument flying | VIII | L |
| G7 | Density altitude: a temperature and elevation slider shows a longer takeoff roll and a lower climb rate | Performance | I.F.K2a | H |
| G7 | Weight and balance: a seesaw with the CG moving as weight is added; forward and aft CG limits | Weight and balance | I.F.K2f | H |
| G8 | Airworthiness inspections timeline (annual, 100-hour, ELT, transponder, pitot-static): calendar animation | Airworthiness | I.B | L |
| G9 | Engine failure glide: best glide speed versus slower or faster, showing the glide distance | Emergencies | IX | M |
| G10 | Crosswind landing: the crab and wing-low methods, with the wind component triangle | Takeoffs and landings | IV | H |
| G11 | 3D airspace: Class B, C, and D cylinders and the Class E and G layers build up around an airport | Airspace | I.E | H |
| G12 | Fronts: cold and warm fronts move across a map with their cloud types and weather | Weather | I.C | H |
| G12 | Thunderstorm life cycle: cumulus, mature, and dissipating stages | Weather | I.C | H |
| G12 | Fog types: radiation fog at night, advection fog moving in from the coast | Weather | I.C | M |
| G13 | VOR: the CDI and TO/FROM flag respond to the airplane's position around the station | Navigation | VI.B | H |
| G13 | Wind triangle: the heading, wind, and ground track vectors, with the wind correction angle | Navigation | VI.A | H |
| G14 | Cross-country flight: the route on a sectional with checkpoints and time and fuel used | Planning | I.D, VI.C | M |
| G15 | Spatial disorientation: the inner ear's semicircular canals during a coordinated turn (the leans) | Aeromedical | I.H | H |
| G15 | Night vision: the rods and cones, the blind spot, and off-center viewing | Aeromedical, night | I.H, XI | M |
| G15 | Hypoxia: time of useful consciousness by altitude | Aeromedical | I.H | L |
