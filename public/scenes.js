/* Guided 3D lesson scenes (three.js). Loaded only when a lesson screen has one.
   A scene is a short guided story: a caption at the top, a 3D view you can drag to turn,
   and a card at the bottom with step dots, an explanation, action buttons, and Next.
   All art here is original, built from simple shapes. */
import * as THREE from '/vendor/three.module.min.js';

const reduceMotion = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };
const isDark = () => document.documentElement.dataset.theme === 'dark' ||
  (!document.documentElement.dataset.theme && matchMedia('(prefers-color-scheme: dark)').matches);
const lerp = (a, b, t) => a + (b - a) * t;
const D = Math.PI / 180;

/* ---------- shared scene shell: renderer, sky, clouds, drag-to-orbit, step guide ---------- */
function shell(el, { steps, camera: camPos = [-8.6, 4.4, 8.6], target = [0, 0, 0], fov = 23 }) {
  el.classList.add('scene');
  el.innerHTML = `
    <div class="sc-view">
      <canvas class="sc-cv" aria-hidden="true"></canvas>
      <div class="sc-cap" aria-live="polite"></div>
      <div class="sc-hud" hidden></div>
      <div class="sc-over" hidden></div>
      <div class="sc-hint">Drag to turn the view</div>
    </div>
    <div class="sc-card">
      <div class="sc-dots"></div>
      <p class="sc-txt" aria-live="polite"></p>
      <div class="sc-acts"></div>
      <div class="sc-nav"><button type="button" class="btn smallbtn sc-back">Back</button><button type="button" class="btn primary sc-next">Next</button></div>
    </div>`;
  const cv = el.querySelector('canvas');
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); }
  catch { el.querySelector('.sc-view').innerHTML = '<p class="muted" style="padding:16px">This 3D view needs WebGL, which this browser has turned off. The text and table cover the same material.</p>'; return null; }
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(38, 1, 0.1, 200);
  scene.add(new THREE.HemisphereLight(0xdfefff, 0x6b7a55, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 2.2); sun.position.set(-4, 8, 5); scene.add(sun);

  // a few soft clouds drifting by
  const clouds = new THREE.Group(); scene.add(clouds);
  const cMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, transparent: true, opacity: 0.9 });
  for (let i = 0; i < 6; i++) {
    const c = new THREE.Group();
    for (let j = 0; j < 4; j++) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.7 + Math.random() * 0.6, 14, 10), cMat); s.position.set(j * 0.9, Math.random() * 0.4, Math.random() * 0.5); c.add(s); }
    c.position.set(-20 + i * 8, -3 + Math.random() * 7, -14 - Math.random() * 8); c.userData.v = 0.25 + Math.random() * 0.3; clouds.add(c);
  }

  // drag to orbit around the target
  const tgt = new THREE.Vector3(...target), off = new THREE.Vector3(...camPos).sub(tgt);
  let az = Math.atan2(off.x, off.z), el2 = Math.asin(off.y / off.length()), dist = off.length(), drag = null;
  const placeCam = () => { cam.position.set(tgt.x + dist * Math.cos(el2) * Math.sin(az), tgt.y + dist * Math.sin(el2), tgt.z + dist * Math.cos(el2) * Math.cos(az)); cam.lookAt(tgt); };
  cv.addEventListener('pointerdown', e => { goalView = null; drag = [e.clientX, e.clientY, az, el2]; cv.setPointerCapture(e.pointerId); el.querySelector('.sc-hint').style.opacity = 0; });
  cv.addEventListener('pointermove', e => { if (!drag) return; az = drag[2] - (e.clientX - drag[0]) * 0.008; el2 = Math.max(-0.4, Math.min(1.3, drag[3] + (e.clientY - drag[1]) * 0.006)); placeCam(); });
  let goalView = null;
  const up = () => { drag = null; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  placeCam();

  // the step guide
  let step = 0, onStep = () => {};
  const dots = el.querySelector('.sc-dots'), txt = el.querySelector('.sc-txt'), cap = el.querySelector('.sc-cap'), acts = el.querySelector('.sc-acts');
  const show = i => {
    step = Math.max(0, Math.min(steps.length - 1, i)); const s = steps[step];
    dots.innerHTML = steps.map((_, k) => `<i class="${k === step ? 'on' : k < step ? 'done' : ''}"></i>`).join('');
    cap.textContent = s.cap; txt.innerHTML = s.txt;
    acts.innerHTML = (s.acts || []).map(a => `<button type="button" class="sc-act" data-a="${a.id}">${a.label}</button>`).join('');
    el.querySelector('.sc-back').disabled = step === 0;
    const nx = el.querySelector('.sc-next'); nx.textContent = step === steps.length - 1 ? 'Start over' : 'Next';
    onStep(s, step);
  };
  el.querySelector('.sc-next').onclick = () => show(step === steps.length - 1 ? 0 : step + 1);
  el.querySelector('.sc-back').onclick = () => show(step - 1);

  const size = () => { const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return; if (cv.width !== Math.round(w * renderer.getPixelRatio()) || cv.height !== Math.round(h * renderer.getPixelRatio())) { renderer.setSize(w, h, false); cam.aspect = w / h; cam.fov = Math.max(38, Math.min(78, 2 * Math.atan(Math.tan(fov * D) / cam.aspect) / D)); cam.updateProjectionMatrix(); } };
  const api = {
    THREE, scene, cam, el, acts, txt, cv,
    hud(t) { const h = el.querySelector('.sc-hud'); h.hidden = !t; if (t) h.innerHTML = t; },
    over: el.querySelector('.sc-over'),
    set onStep(f) { onStep = f; }, show, get step() { return step; },
    view(azDeg, elDeg, at, dst) { goalView = [azDeg * D, elDeg * D, at ? new THREE.Vector3(...at) : null, dst || null]; },
    loop(fn) {
      let last = performance.now();
      const frame = now => {
        if (!el.isConnected) { renderer.dispose(); return; }
        requestAnimationFrame(frame);
        const dt = Math.min(0.05, (now - last) / 1000); last = now;
        if (!el.offsetParent) return;                // this lesson screen is hidden
        size();
        el.classList.toggle('dark', isDark());
        for (const c of clouds.children) { c.position.x += c.userData.v * dt; if (c.position.x > 24) c.position.x = -24; }
        if (goalView && !drag) { const k = 1 - Math.pow(0.05, dt); az = lerp(az, goalView[0], k); el2 = lerp(el2, goalView[1], k); if (goalView[2]) tgt.lerp(goalView[2], k); if (goalView[3]) dist = lerp(dist, goalView[3], k); placeCam(); if (Math.abs(az - goalView[0]) + Math.abs(el2 - goalView[1]) < 0.002 && (!goalView[2] || tgt.distanceTo(goalView[2]) < 0.01) && (!goalView[3] || Math.abs(dist - goalView[3]) < 0.01)) goalView = null; }
        fn(dt, now / 1000);
        renderer.render(scene, cam);
      };
      requestAnimationFrame(frame);
    },
  };
  return api;
}

// a flat text label that always faces the camera
function label(text, color = '#18212C') {
  const c = document.createElement('canvas'), g = c.getContext('2d'), f = 44;
  g.font = `700 ${f}px system-ui, sans-serif`; const w = Math.ceil(g.measureText(text).width) + 40;
  c.width = w; c.height = f + 30;
  g.fillStyle = 'rgba(255,255,255,0.92)'; const r = 18; g.beginPath(); g.roundRect(0, 0, w, c.height, r); g.fill();
  g.font = `700 ${f}px system-ui, sans-serif`; g.fillStyle = color; g.textBaseline = 'middle'; g.fillText(text, 20, c.height / 2 + 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }));
  s.scale.set(w / c.height * 0.55, 0.55, 1); s.renderOrder = 10; return s;
}

// an axis line with arrowheads at both ends
function axis(len, color, dir) {
  const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true });
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, len, 10), m); g.add(rod);
  for (const s of [1, -1]) { const h = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.32, 14), m); h.position.y = s * len / 2; if (s < 0) h.rotation.x = Math.PI; g.add(h); }
  if (dir === 'x') g.rotation.z = -Math.PI / 2; if (dir === 'z') g.rotation.x = Math.PI / 2;
  g.traverse(o => { o.renderOrder = 5; }); return g;
}

/* ---------- an original high-wing training airplane built from simple shapes ----------
   Axes: nose +X, up +Y, right wing +Z, left wing -Z (right-handed).  Hinged surfaces sit in pivot groups. */
function trainer() {
  const P = new THREE.Group();
  const white = new THREE.MeshStandardMaterial({ color: 0xf4f6f9, roughness: 0.45, metalness: 0.05 });
  const blue = new THREE.MeshStandardMaterial({ color: 0x1f5fae, roughness: 0.5 });
  const orange = new THREE.MeshStandardMaterial({ color: 0xe0812a, roughness: 0.5 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x2b3f57, roughness: 0.15, metalness: 0.3 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2a2f36, roughness: 0.7 });
  const add = (geo, mat, x, y, z, parent = P) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };

  // fuselage: a lathe shape from nose to tail
  const prof = [[0, 1.7], [0.33, 1.55], [0.42, 1.0], [0.44, 0.2], [0.4, -0.8], [0.25, -2.3], [0.1, -3.3], [0, -3.35]].map(([r, x]) => new THREE.Vector2(r, x));
  const fus = new THREE.Mesh(new THREE.LatheGeometry(prof, 24), white); fus.rotation.z = -Math.PI / 2; fus.scale.set(1, 1, 1.1); fus.position.y = 0; P.add(fus);
  const stripe = new THREE.Mesh(new THREE.LatheGeometry(prof.map(v => new THREE.Vector2(v.x * 1.01, v.y)).slice(3, 6), 24, 0, Math.PI * 2), blue);
  stripe.rotation.z = -Math.PI / 2; stripe.scale.set(1, 0.18, 1.1); stripe.position.y = -0.05; P.add(stripe);
  add(new THREE.BoxGeometry(1.0, 0.36, 0.9), glass, 0.45, 0.33, 0);             // windshield and side windows
  const cowl = add(new THREE.CylinderGeometry(0.34, 0.38, 0.25, 22), dark, 1.72, 0, 0); cowl.rotation.z = Math.PI / 2;
  const spin = add(new THREE.ConeGeometry(0.16, 0.38, 18), orange, 1.98, 0, 0); spin.rotation.z = -Math.PI / 2;
  const prop = new THREE.Group(); prop.position.set(1.9, 0, 0); P.add(prop);
  add(new THREE.BoxGeometry(0.05, 2.0, 0.14), dark, 0, 0, 0, prop);
  const disc = add(new THREE.CircleGeometry(1.0, 32), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.12, side: THREE.DoubleSide }), 0.01, 0, 0, prop); disc.rotation.y = Math.PI / 2;

  // high wing (each half: fixed part + aileron on the outboard trailing edge, + flap inboard)
  const span = 4.4, chord = 0.9, wy = 0.62;
  const surf = {};
  for (const side of [1, -1]) {                                   // +1 right, -1 left
    add(new THREE.BoxGeometry(chord * 0.72, 0.09, span), white, 0.35 + chord * 0.14, wy, side * span / 2);
    const tip = add(new THREE.BoxGeometry(chord, 0.1, 0.12), orange, 0.35, wy, side * (span + 0.05)); tip.scale.y = 1;
    const ail = new THREE.Group(); ail.position.set(0.35 - chord * 0.22, wy, side * span * 0.72); P.add(ail);
    add(new THREE.BoxGeometry(chord * 0.28, 0.06, span * 0.5), blue, -chord * 0.14, 0, 0, ail);
    const flap = new THREE.Group(); flap.position.set(0.35 - chord * 0.22, wy, side * span * 0.25); P.add(flap);
    add(new THREE.BoxGeometry(chord * 0.28, 0.06, span * 0.42), white, -chord * 0.14, 0, 0, flap);
    surf[side > 0 ? 'ailR' : 'ailL'] = ail; surf[side > 0 ? 'flapR' : 'flapL'] = flap;
    const strut = add(new THREE.CylinderGeometry(0.03, 0.03, 1.6, 8), dark, 0.3, 0.16, side * 1.05); strut.rotation.x = side * 0.955;
    const leg = add(new THREE.CylinderGeometry(0.035, 0.035, 0.75, 8), dark, 0.1, -0.63, side * 0.44); leg.rotation.x = -side * 0.7;
    const wh = add(new THREE.CylinderGeometry(0.2, 0.2, 0.12, 18), dark, 0.1, -0.92, side * 0.68); wh.rotation.x = Math.PI / 2;
  }
  const nw = add(new THREE.CylinderGeometry(0.15, 0.15, 0.1, 16), dark, 1.35, -0.85, 0); nw.rotation.x = Math.PI / 2;
  add(new THREE.CylinderGeometry(0.03, 0.03, 0.55, 8), dark, 1.35, -0.55, 0);

  // tail: horizontal stabilizer + elevator, vertical fin + rudder
  const stab = new THREE.Group(); stab.position.set(-2.95, 0.1, 0); P.add(stab);   // pivots only when shown as a stabilator
  add(new THREE.BoxGeometry(0.55, 0.06, 1.9), white, 0, 0, 0, stab);
  const elev = new THREE.Group(); elev.position.set(-0.27, 0, 0); stab.add(elev);
  add(new THREE.BoxGeometry(0.3, 0.05, 1.9), orange, -0.15, 0, 0, elev);
  const fin = add(new THREE.BoxGeometry(0.6, 0.85, 0.06), white, -2.95, 0.5, 0); fin.geometry.translate(0, 0, 0);
  const rud = new THREE.Group(); rud.position.set(-3.25, 0.52, 0); P.add(rud);
  add(new THREE.BoxGeometry(0.32, 0.95, 0.05), blue, -0.16, 0, 0, rud);
  const trim = new THREE.Group(); trim.position.set(-0.3, 0, 0.45); elev.add(trim);
  add(new THREE.BoxGeometry(0.16, 0.04, 0.5), dark, -0.08, 0, 0, trim);
  Object.assign(surf, { elev, rud, trim, prop, stab });

  // center of gravity marker (the black-and-white CG symbol)
  const cg = new THREE.Group(); cg.position.set(0.3, 0.12, 0); P.add(cg);
  const q = (a, col) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 12, a, Math.PI / 2, 0, Math.PI), new THREE.MeshBasicMaterial({ color: col, depthTest: false })); m.renderOrder = 6; cg.add(m); };
  q(0, 0x111111); q(Math.PI / 2, 0xffffff); q(Math.PI, 0x111111); q(Math.PI * 1.5, 0xffffff);
  surf.cg = cg;
  P.rotation.order = 'YZX';                                       // yaw, then pitch, then roll
  return { P, surf };
}

/* ---------- Scene: the three axes and the primary flight controls (Lesson 1) ---------- */
export function axes(el) {
  const C = { roll: '#C0392B', pitch: '#E0812A', yaw: '#1B8A4B' };
  const steps = [
    { cap: 'Every move an airplane makes happens around one point.', txt: 'This is the <b>center of gravity (CG)</b>, the balance point where the airplane\'s weight is centered. All three axes pass through it. Drag the view to look around.', show: ['roll', 'pitch', 'yaw'] },
    { cap: 'Tap ROLL. Watch the wings and the ailerons.', txt: '<b>Roll</b> happens about the <b>longitudinal axis</b>, nose to tail. The <b>ailerons</b> move in opposite directions: the wing whose aileron goes <b>down</b> makes more lift and rises.', show: ['roll'], acts: [{ id: 'rollL', label: '◀ Roll left' }, { id: 'rollR', label: 'Roll right ▶' }] },
    { cap: 'Tap PITCH. Watch the elevator on the tail.', txt: '<b>Pitch</b> happens about the <b>lateral axis</b>, wingtip to wingtip. Pull back and the <b>elevator</b> goes up, the tail is pushed down, and the nose rises.', show: ['pitch'], acts: [{ id: 'pitchU', label: 'Pull: nose up' }, { id: 'pitchD', label: 'Push: nose down' }] },
    { cap: 'Tap YAW. Watch the rudder.', txt: '<b>Yaw</b> happens about the <b>vertical axis</b>, straight up and down through the CG. The <b>rudder pedals</b> swing the rudder, and the nose follows: right pedal, nose right.', show: ['yaw'], acts: [{ id: 'yawL', label: '◀ Left pedal' }, { id: 'yawR', label: 'Right pedal ▶' }] },
    { cap: 'Your turn. Fly all three.', txt: 'Ailerons <b>roll</b>, elevator <b>pitches</b>, rudder <b>yaws</b>. Remember it as <b>A-E-R: roll, pitch, yaw</b>.', show: ['roll', 'pitch', 'yaw'], acts: [{ id: 'rollR', label: 'Roll' }, { id: 'pitchU', label: 'Pitch' }, { id: 'yawR', label: 'Yaw' }, { id: 'level', label: 'Level' }] },
    { cap: 'Roll right with ailerons only. Watch the nose.', txt: 'The rising left wing makes more lift, and more lift means more <b>induced drag</b>. That drag pulls the left wing back, so the nose swings <b>left, away from the turn</b>. This is <b>adverse yaw</b>.', show: ['yaw'], acts: [{ id: 'adverse', label: 'Roll right, no rudder' }, { id: 'coord', label: 'Add right rudder' }] },
  ];
  const S = shell(el, { steps });
  if (!S) return;
  const { scene } = S;
  const { P, surf } = trainer(); scene.add(P);
  const ax = {
    roll: axis(8.4, C.roll, 'x'), pitch: axis(6.4, C.pitch, 'z'), yaw: axis(3.6, C.yaw),
  };
  const lab = { roll: label('LONGITUDINAL · ROLL', C.roll), pitch: label('LATERAL · PITCH', C.pitch), yaw: label('VERTICAL · YAW', C.yaw), drag: label('more drag', '#B03737') };
  lab.roll.position.set(4.6, 0.5, 0); lab.pitch.position.set(0.3, 0.75, 3.7); lab.yaw.position.set(0.3, 2.15, 0); lab.drag.position.set(-1.4, 1.2, -3.7);
  const holder = new THREE.Group(); holder.position.copy(surf.cg.position); P.add(holder);
  for (const k of ['roll', 'pitch', 'yaw']) { holder.add(ax[k]); P.add(lab[k]); }
  lab.drag.visible = false; P.add(lab.drag);
  const dragArrow = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.5, 14), new THREE.MeshBasicMaterial({ color: 0xB03737, depthTest: false })); dragArrow.rotation.z = Math.PI / 2; dragArrow.position.set(-0.6, 0.62, -3.6); dragArrow.renderOrder = 7; dragArrow.visible = false; P.add(dragArrow);

  // goals the airplane eases toward
  const goal = { roll: 0, pitch: 0, yaw: 0, ail: 0, elev: 0, rud: 0 }, cur = { ...goal };
  let demo = null, demoT = 0, showSet = [];
  const set = (o) => Object.assign(goal, { roll: 0, pitch: 0, yaw: 0, ail: 0, elev: 0, rud: 0 }, o);
  const doAct = id => {
    lab.drag.visible = dragArrow.visible = false; demo = null;
    ({
      rollL: () => set({ roll: 30, ail: -1 }), rollR: () => set({ roll: -30, ail: 1 }),
      pitchU: () => set({ pitch: 15, elev: 1 }), pitchD: () => set({ pitch: -12, elev: -1 }),
      yawL: () => set({ yaw: -20, rud: -1 }), yawR: () => set({ yaw: 20, rud: 1 }),
      level: () => set({}),
      adverse: () => { set({ roll: -30, ail: 1, yaw: -9 }); lab.drag.visible = dragArrow.visible = true; S.txt.innerHTML = 'See it? The nose swung <b>left</b> while the airplane rolled right. The airplane is <b>slipping</b>: the ball in the turn coordinator would move to the <b>right</b>, toward the low wing. Now tap <b>Add right rudder</b>.'; },
      coord: () => { set({ roll: -30, ail: 1, yaw: 4, rud: 1 }); S.txt.innerHTML = 'Right rudder <b>with</b> the right aileron cancels the adverse yaw. The nose now leads into the turn and the ball stays <b>centered</b>: a coordinated turn. "Step on the ball."'; },
    })[id]?.();
    S.acts.querySelectorAll('.sc-act').forEach(b => b.classList.toggle('on', b.dataset.a === id));
  };
  S.acts.addEventListener('click', e => { const b = e.target.closest('.sc-act'); if (b) doAct(b.dataset.a); });
  S.onStep = (s, i) => {
    showSet = s.show; set({}); lab.drag.visible = dragArrow.visible = false;
    // each step plays its first action by itself, so the motion is shown before the student taps
    demo = !reduceMotion() && s.acts ? s.acts.map(a => a.id).filter(id => id !== 'level' && id !== 'coord') : null; demoT = 0;
    if (i === 5) demo = null;
    const v = [[-45, 20], [-115, 14], [-10, 8], [-75, 58], [-45, 22], [-105, 55]][i]; S.view(v[0], v[1]);
  };
  S.show(0);

  let spinA = 0;
  S.loop((dt, t) => {
    if (demo) { demoT += dt; const k = Math.floor(demoT / 2.2) % (demo.length * 2); if (k % 2 === 0) { const g = demo[k / 2], keep = demo, kt = demoT; doAct(g); demo = keep; demoT = kt; } else set({}); }
    const k = 1 - Math.pow(0.02, dt);
    for (const n in cur) cur[n] = lerp(cur[n], goal[n], k);
    P.rotation.set(-cur.roll * D, -cur.yaw * D, cur.pitch * D);   // goals: roll < 0 is right bank, yaw > 0 is nose right
    // surfaces: trailing edge up is a negative rotation about the hinge
    surf.ailR.rotation.z = -cur.ail * 18 * D;  // right roll: right aileron up
    surf.ailL.rotation.z = cur.ail * 18 * D;   // left aileron down
    surf.elev.rotation.z = -cur.elev * 20 * D; // pull: elevator trailing edge up
    surf.rud.rotation.y = cur.rud * 22 * D;    // right pedal: rudder trailing edge to the right
    spinA += dt * 40; surf.prop.rotation.x = spinA;
    P.position.y = Math.sin(t * 1.2) * 0.06;
    for (const n of ['roll', 'pitch', 'yaw']) ax[n].visible = lab[n].visible = showSet.includes(n);
    surf.cg.scale.setScalar(S.step === 0 ? 1 + Math.sin(t * 4) * 0.15 : 1);
  });
}


/* ---------- small helpers for the flow scenes ---------- */
function arrowMesh(color, len = 1, r = 0.05) {
  const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true });
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 12), m); rod.position.y = 0.5; g.add(rod);
  const head = new THREE.Mesh(new THREE.ConeGeometry(r * 3, r * 7, 16), m); g.add(head);
  g.userData = { rod, head, r };
  g.setLen = L => { L = Math.max(0.05, L); rod.scale.y = L; rod.position.y = L / 2; head.position.y = L + r * 3.5; };
  g.setLen(len); g.traverse(o => { o.renderOrder = 8; }); return g;
}
// flowing streaks: N short line segments whose ends you set each frame
function streaks(n, opacity = 0.9) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 6), col = new Float32Array(n * 6);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const lines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity }));
  lines.frustumCulled = false;
  lines.put = (i, x1, y1, z1, x2, y2, z2, c) => { pos.set([x1, y1, z1, x2, y2, z2], i * 6); col.set([c.r, c.g, c.b, c.r, c.g, c.b], i * 6); };
  lines.done = () => { geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true; };
  return lines;
}
const COL = { fast: new THREE.Color('#1aa3ff'), slow: new THREE.Color('#d8ecff'), bad: new THREE.Color('#ff5a4f'), white: new THREE.Color('#ffffff') };

/* ---------- Scene: how a wing makes lift (Bernoulli, Newton, angle of attack, stall, airspeed) ----------
   Teaching model: CL rises 0.1 per degree from -2° to the critical angle (16°), then falls. Lift ~ CL × V².
   Calibrated so 4° at 100 kt makes lift equal to weight. Not data for any airplane. */
export function lift(el) {
  const CRIT = 16, CL = a => a <= CRIT ? 0.1 * (a + 2) : Math.max(0.55, 1.8 - (a - CRIT) * 0.2);
  const ratio = (a, v) => CL(a) * v * v / (0.6 * 100 * 100);
  const steps = [
    { cap: 'This is a wing, cut open. Its shape is called an airfoil.', txt: 'The top is curved more than the bottom (<b>camber</b>). The <b>chord line</b> runs from the leading edge to the trailing edge. The <b>relative wind</b> is the air flowing past, opposite to the way the wing moves.', aoa: 4, v: 100, show: { chord: true, wind: true } },
    { cap: 'Watch the air over the top. It moves faster.', txt: '<b>Bernoulli\'s principle:</b> faster air has lower pressure. The air speeding over the curved top leaves <b>lower pressure above</b> the wing than below it, and the higher pressure underneath pushes the wing up.', aoa: 4, v: 100, show: { press: true, lift: true } },
    { cap: 'Now look behind the wing. The air is pushed down.', txt: '<b>Newton\'s third law:</b> for every action there is an equal and opposite reaction. The wing turns air <b>down</b> (downwash), so the air pushes the wing <b>up</b>. Both laws describe the same airflow.', aoa: 4, v: 100, show: { down: true, lift: true } },
    { cap: 'Tap to change the angle of attack.', txt: 'A higher <b>angle of attack</b> turns more air down and makes more lift, so the lift arrow grows.', aoa: 4, v: 100, show: { chord: true, lift: true, press: true }, acts: [{ id: 'aoaD', label: '− Lower the nose' }, { id: 'aoaU', label: 'Raise the nose +' }] },
    { cap: 'Raise the nose past the critical angle. Watch the top of the wing.', txt: 'Past the <b>critical angle of attack</b>, about 16° here, the air can no longer follow the curved top. It breaks away and tumbles, and lift drops off sharply: a <b>stall</b>. It can happen at any airspeed or attitude.', aoa: 14, v: 62, show: { lift: true, press: true }, acts: [{ id: 'stall', label: 'Raise the nose to 19°' }, { id: 'recover', label: 'Lower the nose: recover' }] },
    { cap: 'Same angle of attack. Change the airspeed.', txt: 'Lift grows with the <b>square</b> of the airspeed. Twice as fast makes about <b>four times</b> the lift, so at higher speed you need less angle of attack to hold altitude.', aoa: 4, v: 70, show: { lift: true }, acts: [{ id: 'v60', label: '60 kt' }, { id: 'v120', label: '120 kt: twice as fast' }] },
  ];
  const S = shell(el, { steps, camera: [-1.8, 0.8, 8.6], target: [0.4, 0.1, 0], fov: 23 });
  if (!S) return;
  const { scene } = S;
  // the airfoil: chord 2 units, pivot at the quarter chord, span 3 units along Z
  const LE = -0.5, CH = 2, SPAN = 3;
  const thick = u => 0.47 * Math.sqrt(Math.max(0, u)) * (1 - u), lower = u => -0.035 * Math.sin(Math.PI * u);
  const shape = new THREE.Shape(); shape.moveTo(LE, 0);
  for (let i = 1; i <= 50; i++) { const u = i / 50; shape.lineTo(LE + u * CH, thick(u)); }
  for (let i = 49; i >= 0; i--) { const u = i / 50; shape.lineTo(LE + u * CH, lower(u)); }
  const wingGeo = new THREE.ExtrudeGeometry(shape, { depth: SPAN, bevelEnabled: false, curveSegments: 4 }); wingGeo.translate(0, 0, -SPAN / 2);
  const wing = new THREE.Group(); scene.add(wing);
  wing.add(new THREE.Mesh(wingGeo, new THREE.MeshStandardMaterial({ color: 0xf2f5f9, roughness: 0.35, metalness: 0.1 })));
  const capMat = new THREE.MeshStandardMaterial({ color: 0xe0812a, roughness: 0.5 });
  const capGeo = new THREE.ShapeGeometry(shape); const cap = new THREE.Mesh(capGeo, capMat); cap.position.z = SPAN / 2 + 0.002; wing.add(cap);
  const chord = new THREE.Mesh(new THREE.BoxGeometry(CH + 1.4, 0.025, 0.025), new THREE.MeshBasicMaterial({ color: 0x18212c, depthTest: false })); chord.position.set(LE + CH / 2, 0.02, SPAN / 2 + 0.03); chord.renderOrder = 7; wing.add(chord);
  const chordLab = label('chord line', '#C9731A'); chordLab.position.set(LE + CH + 0.6, -0.28, SPAN / 2 + 0.05); wing.add(chordLab);
  const windArr = arrowMesh(0x18212c, 1.2, 0.035); windArr.rotation.z = -Math.PI / 2; windArr.position.set(-2.9, -1.0, 1.2); scene.add(windArr);
  const windLab = label('relative wind', '#18212C'); windLab.position.set(-2.3, -1.35, 1.2); scene.add(windLab);
  const liftArr = arrowMesh(0x1373be, 1.5, 0.06); liftArr.position.set(0.1, 0.3, SPAN / 2 + 0.2); scene.add(liftArr);
  const liftLab = label('LIFT', '#1373BE'); scene.add(liftLab);
  const low = label('LOWER PRESSURE', '#1373BE'), high = label('HIGHER PRESSURE', '#56606C'); low.position.set(0.5, 1.35, 0.6); high.position.set(0.6, -1.05, 0.6); scene.add(low, high);
  const glow = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 16), new THREE.MeshBasicMaterial({ color: 0x1a8cff, transparent: true, opacity: 0.18, depthWrite: false }));
  glow.scale.set(1.3, 0.45, SPAN * 0.55); glow.position.set(0.3, 0.5, 0); scene.add(glow);
  const downs = []; for (let i = 0; i < 3; i++) { const a = arrowMesh(0xe0812a, 0.6, 0.04); a.position.set(2.0 + i * 0.55, -0.3 - i * 0.12, SPAN / 2 - 0.4 - i * 0.9); scene.add(a); downs.push(a); }
  const downLab = label('AIR PUSHED DOWN', '#C9731A'); downLab.position.set(2.8, -1.25, 0.8); scene.add(downLab);
  const stallLab = label('STALL', '#B03737'); stallLab.position.set(-1.3, 1.2, 1.4); scene.add(stallLab);

  // streamlines: offsets above (+) and below (−) the wing, in several layers across the span
  const H = [1.5, 1.15, 0.85, 0.6, 0.38, 0.2, -0.2, -0.38, -0.62, -0.9, -1.25], LAY = [-1.0, 0, 1.0], PER = 10;
  const N = H.length * LAY.length * PER, fl = streaks(N); scene.add(fl);
  const P = []; for (const h of H) for (const z of LAY) for (let k = 0; k < PER; k++) P.push({ h, z, x: -4.5 + Math.random() * 9.5, j: Math.random() });
  const rawD = (s, tn, st) => s < LE ? -LE * tn * Math.exp((s - LE) / 0.8) : s <= LE + CH ? -s * tn : -(LE + CH) * tn - tn * 0.8 * (1 - Math.exp(-(s - LE - CH) / 0.6)) * (st ? 0.3 : 1);
  const KW = [-4, -3, -2, -1, 0, 1, 2, 3, 4].map(k => [k * 0.1, Math.exp(-k * k / 6)]), KS = KW.reduce((t, k) => t + k[1], 0);
  const flowY = (h, x, a, st, t, j) => {
    const tn = Math.tan(Math.min(a, CRIT) * D), d = Math.abs(h); let Dy = 0; for (const [dx, w] of KW) Dy += rawD(x + dx, tn, st) * w; Dy /= KS;
    const u = (x - LE) / CH, f = Math.exp(-(d - 0.15) / 0.5);
    let y = h + Dy * Math.exp(-d / 1.3) + (h > 0 ? 0.27 * Math.exp(-(((u - 0.3) / 0.38) ** 2)) * f : -0.05 * Math.exp(-(((u - 0.5) / 0.4) ** 2)) * f);
    const sep = st && h > 0 && h < 0.9 && x > LE + 0.3;
    if (sep) { const k = Math.min(1, (x - LE - 0.3) / 1.2); y += k * (Math.sin(x * 7 + t * 9 + j * 20) * 0.12 + 0.12); }
    return [y, sep];
  };

  // state the scene eases toward
  const cur = { aoa: 4, v: 100 }, goal = { aoa: 4, v: 100 }; let show = steps[0].show;
  const act = id => {
    ({ aoaD: () => goal.aoa = Math.max(0, goal.aoa - 4), aoaU: () => goal.aoa = Math.min(16, goal.aoa + 4), stall: () => goal.aoa = 19, recover: () => goal.aoa = 10, v60: () => goal.v = 60, v120: () => goal.v = 120 })[id]?.();
    S.acts.querySelectorAll('.sc-act').forEach(b => b.classList.toggle('on', b.dataset.a === id));
  };
  S.acts.addEventListener('click', e => { const b = e.target.closest('.sc-act'); if (b) act(b.dataset.a); });
  let autoT = 0, auto = null;
  S.onStep = (s, i) => { show = s.show; goal.aoa = s.aoa; goal.v = s.v; autoT = 0; auto = reduceMotion() ? null : { 3: ['aoaU', 'aoaU', 'aoaU', 'aoaD', 'aoaD', 'aoaD'], 4: ['stall', 'recover'], 5: ['v120', 'v60'] }[i] || null;
    S.view([-14, -10, -30, -14, -24, -14][i], [6, 10, 6, 6, 12, 6][i]); };
  S.show(0);
  S.loop((dt, t) => {
    if (auto) { autoT += dt; if (autoT > 2.4) { autoT = 0; act(auto.shift()); if (!auto.length) auto = null; } }
    const k = 1 - Math.pow(0.03, dt); cur.aoa = lerp(cur.aoa, goal.aoa, k); cur.v = lerp(cur.v, goal.v, k);
    const a = cur.aoa, v = cur.v, st = a > CRIT, L = ratio(a, v);
    wing.rotation.z = -a * D;
    wing.position.x = st ? (Math.random() - 0.5) * 0.02 : 0;
    // streamlines
    let i = 0;
    for (const p of P) {
      const near = Math.abs(p.h) < 0.9, sp = v / 100 * (p.h > 0 ? (near ? 2.6 : 2.2) : 1.6) * (st && p.h > 0 && near && p.x > 0 ? 0.6 : 1);
      p.x += sp * dt; if (p.x > 5) p.x = -4.5;
      const len = 0.22 * sp, [y1, sep] = flowY(p.h, p.x, a, st, t, p.j), [y0] = flowY(p.h, p.x - len, a, st, t, p.j);
      const c = sep ? COL.bad : p.h > 0 && near && show.press ? COL.fast : p.h > 0 ? COL.fast.clone().lerp(COL.slow, 0.45) : COL.slow;
      fl.put(i++, p.x - len, y0, p.z, p.x, y1, p.z, c);
    }
    fl.done();
    // markers
    chord.visible = chordLab.visible = !!show.chord || true; windArr.visible = windLab.visible = true;
    glow.visible = low.visible = high.visible = !!show.press && !st;
    glow.material.opacity = 0.08 + 0.18 * Math.min(1.5, L * Math.max(a, 1) / 8);
    const showLift = !!show.lift; liftArr.visible = liftLab.visible = showLift;
    const len = Math.max(0.1, Math.min(2.6, L * 1.2)); liftArr.setLen(len);
    liftArr.children.forEach(m => m.material.color.set(st ? 0xb03737 : 0x1373be));
    liftLab.position.set(0.1, 0.55 + len + 0.25, SPAN / 2 + 0.2);
    for (const d of downs) { d.visible = !!show.down; d.rotation.z = Math.PI - Math.min(a, CRIT) * D * 1.6; d.setLen(0.4 + 0.5 * Math.sin(t * 3 + d.position.x) ** 2); }
    downLab.visible = !!show.down;
    stallLab.visible = st;
    S.hud(`<b>AOA ${a.toFixed(0)}°</b> · ${Math.round(v)} kt · lift <b>${Math.round(L * 100)}%</b> of weight${st ? ' · <span class="bad">STALL</span>' : ''}`);
  });
}

/* ---------- Scene: Bernoulli's principle in a venturi tube, a wing as half a venturi, and carburetor ice ---------- */
export function venturi(el) {
  const steps = [
    { cap: 'Air flows through a tube that narrows in the middle: a venturi.', txt: 'The same amount of air has to get through the narrow throat as through the wide ends. Watch it <b>speed up</b> in the middle.', pinch: 0.45, acts: [{ id: 'flat', label: 'Straight tube' }, { id: 'pinch', label: 'Narrow the middle' }] },
    { cap: 'Watch the pressure gauges.', txt: '<b>Bernoulli\'s principle:</b> where the air moves faster, its pressure is <b>lower</b>. At the wide end it slows down and the pressure comes back up.', pinch: 0.45, gauges: true },
    { cap: 'Take away the top of the tube. What is left looks like a wing.', txt: 'A cambered wing works like <b>half a venturi</b>. Air speeds up over the curved top, the pressure there drops, and the higher pressure below pushes the wing up.', pinch: 0.45, half: true, gauges: true },
    { cap: 'A carburetor uses a venturi too. Watch the throat.', txt: 'The pressure drop in the venturi, plus fuel evaporating, can cool the air by as much as <b>70 °F</b>. With moisture in the air, <b>ice</b> forms in the throat and chokes the engine, even on a warm day. Carburetor heat melts it.', pinch: 0.45, carb: true, acts: [{ id: 'ice', label: 'Let ice build' }, { id: 'heat', label: 'Carb heat ON' }] },
  ];
  const S = shell(el, { steps, camera: [0, 1.6, 9], target: [0, 0, 0], fov: 34 });
  if (!S) return;
  const { scene } = S;
  const R0 = 1, LEN = 8;
  let pinch = 0.45, pinchGoal = 0.45, half = 0, halfGoal = 0, ice = 0, iceGoal = 0;
  const r = x => R0 * (1 - pinch * Math.exp(-((x / 1.6) ** 2)));
  const tubeMat = new THREE.MeshStandardMaterial({ color: 0xbfd6ee, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false, roughness: 0.2 });
  const solidMat = new THREE.MeshStandardMaterial({ color: 0xf2f5f9, roughness: 0.4, side: THREE.DoubleSide });
  let tube = null, floor = null;
  const build = () => {
    if (tube) { scene.remove(tube); tube.geometry.dispose(); } if (floor) { scene.remove(floor); floor.geometry.dispose(); }
    const pts = []; for (let i = 0; i <= 60; i++) { const x = -LEN / 2 + i / 60 * LEN; pts.push(new THREE.Vector2(r(x), x)); }
    // full tube minus the part that fades away (top half) when 'half' is shown
    tube = new THREE.Mesh(new THREE.LatheGeometry(pts, 40, Math.PI, Math.PI), tubeMat); tube.rotation.z = -Math.PI / 2; scene.add(tube);
    floor = new THREE.Mesh(new THREE.LatheGeometry(pts, 40, 0, Math.PI), half > 0.5 ? solidMat : tubeMat); floor.rotation.z = -Math.PI / 2; scene.add(floor);
    tube.visible = half < 0.5;
  };
  // particles flowing through
  const N = 260, fl = streaks(N); scene.add(fl);
  const P = []; for (let i = 0; i < N; i++) P.push({ x: -LEN / 2 + Math.random() * LEN, a: Math.random() * Math.PI * 2, f: Math.sqrt(Math.random()) * 0.9 });
  // gauges: canvas dials on posts
  const gauges = [-3, 0, 3].map(x => {
    const c = document.createElement('canvas'); c.width = c.height = 160; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false })); s.scale.set(1.15, 1.15, 1); s.position.set(x, 2.1, 0); s.renderOrder = 9; scene.add(s);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 10), new THREE.MeshStandardMaterial({ color: 0x56606c })); post.position.set(x, 1.3, 0); scene.add(post);
    return { c, t, s, post, x, last: -1 };
  });
  const drawGauge = (gg, frac, lab) => {
    if (Math.abs(gg.last - frac) < 0.004) return; gg.last = frac; const g = gg.c.getContext('2d');
    g.clearRect(0, 0, 160, 160); g.fillStyle = '#fff'; g.strokeStyle = '#18212c'; g.lineWidth = 8; g.beginPath(); g.arc(80, 74, 58, 0, 7); g.fill(); g.stroke();
    for (let k = 0; k <= 8; k++) { const an = Math.PI * (0.75 + k / 8 * 1.5); g.lineWidth = 3; g.beginPath(); g.moveTo(80 + 44 * Math.cos(an), 74 + 44 * Math.sin(an)); g.lineTo(80 + 52 * Math.cos(an), 74 + 52 * Math.sin(an)); g.stroke(); }
    const an = Math.PI * (0.75 + frac * 1.5); g.strokeStyle = frac < 0.55 ? '#d0392b' : '#1373be'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(80, 74); g.lineTo(80 + 42 * Math.cos(an), 74 + 42 * Math.sin(an)); g.stroke();
    g.fillStyle = '#18212c'; g.font = '700 22px system-ui'; g.textAlign = 'center'; g.fillText(lab, 80, 154); gg.t.needsUpdate = true;
  };
  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.9, 10), new THREE.MeshStandardMaterial({ color: 0x8a6d2b })); nozzle.position.set(0, -0.35, 0); scene.add(nozzle);
  const fuelLab = label('fuel', '#8A6D2B'); fuelLab.position.set(0.45, -0.65, 0.4); scene.add(fuelLab);
  const iceMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, transparent: true, opacity: 0.95 });
  const icebits = []; for (let i = 0; i < 70; i++) { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.07 + Math.random() * 0.06, 0), iceMat); m.userData = { x: (Math.random() - 0.5) * 2.2, a: Math.random() * Math.PI * 2, k: Math.random() }; scene.add(m); icebits.push(m); }
  const iceLab = label('ICE', '#1373BE'); iceLab.position.set(-1.2, 1.25, 0.6); scene.add(iceLab);
  let stepNow = steps[0];
  const act = id => { ({ flat: () => pinchGoal = 0, pinch: () => pinchGoal = 0.45, ice: () => iceGoal = 1, heat: () => iceGoal = 0 })[id]?.(); S.acts.querySelectorAll('.sc-act').forEach(b => b.classList.toggle('on', b.dataset.a === id)); };
  S.acts.addEventListener('click', e => { const b = e.target.closest('.sc-act'); if (b) act(b.dataset.a); });
  let auto = null, autoT = 0;
  S.onStep = (s, i) => { stepNow = s; pinchGoal = s.pinch; halfGoal = s.half ? 1 : 0; iceGoal = 0; autoT = 0; auto = reduceMotion() ? null : ({ 0: ['flat', 'pinch'], 3: ['ice', 'heat'] }[i] || null); S.view([0, 0, -10, -25][i], [10, 12, 18, 20][i]); };
  S.show(0); build();
  S.loop((dt, t) => {
    if (auto) { autoT += dt; if (autoT > 2.6) { autoT = 0; act(auto.shift()); if (!auto.length) auto = null; } }
    const k = 1 - Math.pow(0.04, dt), pOld = pinch, hOld = half;
    pinch = lerp(pinch, pinchGoal, k); half = lerp(half, halfGoal, k); ice = lerp(ice, iceGoal, 1 - Math.pow(0.25, dt));
    if (Math.abs(pinch - pOld) > 0.0005 || (hOld < 0.5) !== (half < 0.5)) build();
    const ratio = R0 / r(0), choke = 1 - ice * 0.45;
    let i = 0;
    for (const p of P) {
      const rx = r(p.x), sp = 1.6 * (R0 / rx) ** 2 * choke; p.x += sp * dt; if (p.x > LEN / 2) { p.x = -LEN / 2; p.a = Math.random() * Math.PI * 2; }
      const len = 0.12 * sp, top = Math.sin(p.a) > 0;
      const y1 = Math.sin(p.a) * p.f * rx, z1 = Math.cos(p.a) * p.f * rx, rx0 = r(p.x - len);
      const vis = !(half > 0.5 && false);
      const c = (R0 / rx) > 1.35 ? COL.fast : COL.slow;
      fl.put(i++, p.x - len, Math.sin(p.a) * p.f * rx0, Math.cos(p.a) * p.f * rx0, p.x, y1, z1, c);
    }
    fl.done();
    const showG = !!stepNow.gauges;
    gauges.forEach((g, n) => { g.s.visible = g.post.visible = showG; g.post.position.y = r(g.x) + 0.5; g.s.position.y = r(g.x) + 1.45; if (showG) drawGauge(g, n === 1 ? Math.max(0.12, 0.82 - (ratio - 1) * 0.55) : 0.82, n === 1 ? 'LOW' : 'HIGH'); });
    const carb = !!stepNow.carb; nozzle.visible = fuelLab.visible = carb; iceLab.visible = carb && ice > 0.3;
    for (const m of icebits) { const u = m.userData, on = carb && u.k < ice; m.visible = on; if (on) { const rr = r(u.x) - 0.05; m.position.set(u.x, Math.sin(u.a) * rr, Math.cos(u.a) * rr); } }
    S.hud(carb ? `Throat air ${Math.round(70 - 35 * (ratio - 1) * 1.5)} °F from 70 °F outside${ice > 0.4 ? ' · <span class="bad">RPM dropping</span>' : ''}` : pinch < 0.05 ? 'Same speed and pressure all the way through' : `Throat: about <b>${ratio.toFixed(1)}×</b> as fast, pressure <b>lower</b>`);
  });
}

/* ---------- Scene: parasite drag, induced drag (wingtip vortices), and the speed for least drag ----------
   Teaching model: parasite ~ V², induced ~ 1/V², L/Dmax at 70 kt. Not data for any airplane. */
export function drag(el) {
  const VB = 70, par = v => (v / VB) ** 2, ind = v => (VB / v) ** 2;
  const steps = [
    { cap: 'Two kinds of drag hold every airplane back.', txt: 'Total drag is <b>parasite drag</b> plus <b>induced drag</b>. One grows with speed, the other shrinks with speed. Tap Next to see each one.', v: 90 },
    { cap: 'Parasite drag: the air rubbing and pushing on everything.', txt: '<b>Form drag</b> from the shape (gear, struts, antennas), <b>interference drag</b> where airflows meet (the wing root), and <b>skin friction</b> along every surface. It grows with the <b>square</b> of the airspeed.', v: 120, par: true, acts: [{ id: 'v60', label: 'Slow' }, { id: 'v120', label: 'Fast' }] },
    { cap: 'Induced drag: the price of making lift. Watch the wingtips.', txt: 'High pressure under the wing spills around each tip and rolls up into <b>wingtip vortices</b>. They are strongest when the airplane is <b>slow, at a high angle of attack</b>, and heavy. Induced drag shrinks as you speed up.', v: 55, vort: true, acts: [{ id: 'v55', label: 'Slow' }, { id: 'v120', label: 'Fast' }] },
    { cap: 'Find the airspeed with the least total drag.', txt: 'Where the two kinds are equal, total drag is lowest. That is <b>L/Dmax</b>, close to your airplane\'s <b>best glide speed</b>.', v: 70, par: true, vort: true, chart: true, acts: [{ id: 'v50', label: 'Slow' }, { id: 'v70', label: 'L/Dmax' }, { id: 'v125', label: 'Fast' }] },
  ];
  const S = shell(el, { steps, camera: [-9, 3.5, 7], fov: 24 });
  if (!S) return;
  const { scene } = S;
  const { P, surf } = trainer(); scene.add(P); surf.cg.visible = false;
  // parasite streaks flowing back along the airplane
  const NS = 140, fs = streaks(NS, 0.75); scene.add(fs);
  const SP = []; for (let i = 0; i < NS; i++) { const a = Math.random() * Math.PI * 2, rr = 0.55 + Math.random() * 0.9; SP.push({ x: -4 + Math.random() * 7, y: Math.sin(a) * rr * 0.8, z: Math.cos(a) * rr * 1.6 }); }
  const labs = { form: label('FORM: gear, struts', '#C9731A'), int: label('INTERFERENCE: wing root', '#C9731A'), skin: label('SKIN FRICTION', '#C9731A') };
  labs.form.position.set(0.3, -1.4, 0.9); labs.int.position.set(0.2, 1.25, 0.8); labs.skin.position.set(-2.2, 0.7, 0); for (const l of Object.values(labs)) P.add(l);
  // wingtip vortices: points on a widening helix behind each tip
  const NV = 360, vGeo = new THREE.BufferGeometry(), vPos = new Float32Array(NV * 3); vGeo.setAttribute('position', new THREE.BufferAttribute(vPos, 3));
  const vort = new THREE.Points(vGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.09, transparent: true, opacity: 0.85, depthWrite: false })); vort.frustumCulled = false; P.add(vort);
  const VA = []; for (let i = 0; i < NV; i++) VA.push({ side: i % 2 ? 1 : -1, age: Math.random() });
  const vLab = label('WINGTIP VORTEX', '#1373BE'); vLab.position.set(-2.4, 1.2, 2.9); P.add(vLab);
  // small drag chart in the corner
  S.over.innerHTML = '<canvas width="300" height="190"></canvas>'; const ch = S.over.querySelector('canvas'), g = ch.getContext('2d');
  const drawChart = v => {
    const W = 300, Hh = 190, L = 16, R = W - 10, T = 10, B = Hh - 26, X = s => L + (s - 45) / 85 * (R - L), Y = d => B - Math.min(d, 4) / 4 * (B - T);
    g.clearRect(0, 0, W, Hh); g.strokeStyle = '#8796a8'; g.lineWidth = 2; g.beginPath(); g.moveTo(L, T); g.lineTo(L, B); g.lineTo(R, B); g.stroke();
    const cv = (f, c, w) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (let s = 45; s <= 130; s++) s === 45 ? g.moveTo(X(s), Y(f(s))) : g.lineTo(X(s), Y(f(s))); g.stroke(); };
    cv(par, '#e0812a', 3); cv(ind, '#a37be0', 3); cv(s => par(s) + ind(s), '#4fb0ff', 5);
    g.setLineDash([4, 4]); g.strokeStyle = '#8796a8'; g.beginPath(); g.moveTo(X(VB), T); g.lineTo(X(VB), B); g.stroke(); g.setLineDash([]);
    g.fillStyle = '#fff'; g.beginPath(); g.arc(X(v), Y(par(v) + ind(v)), 8, 0, 7); g.fill();
    g.font = '700 15px system-ui'; g.fillStyle = '#4fb0ff'; g.fillText('total', X(108), Y(par(108) + ind(108)) - 8); g.fillStyle = '#e0812a'; g.fillText('parasite', X(98), Y(par(98)) + 18); g.fillStyle = '#a37be0'; g.fillText('induced', X(48), Y(ind(48)) + 22 > B ? B - 4 : Y(ind(48)) + 34);
    g.fillStyle = '#cfd8e3'; g.font = '600 13px system-ui'; g.fillText('airspeed →', R - 74, Hh - 6); g.fillText('L/Dmax', X(VB) - 22, Hh - 6);
  };
  let v = 90, vGoal = 90, st = steps[0];
  const act = id => { const m = id.match(/^v(\d+)$/); if (m) vGoal = +m[1]; S.acts.querySelectorAll('.sc-act').forEach(b => b.classList.toggle('on', b.dataset.a === id)); };
  S.acts.addEventListener('click', e => { const b = e.target.closest('.sc-act'); if (b) act(b.dataset.a); });
  let auto = null, autoT = 0;
  S.onStep = (s, i) => { st = s; vGoal = s.v; autoT = 0; auto = reduceMotion() || !s.acts ? null : s.acts.map(a => a.id); S.over.hidden = !s.chart; S.view([-40, -35, -125, -50][i], [16, 12, 22, 18][i]); };
  S.show(0);
  let spin = 0;
  S.loop((dt, t) => {
    if (auto) { autoT += dt; if (autoT > 2.5) { autoT = 0; act(auto.shift()); if (!auto.length) auto = null; } }
    v = lerp(v, vGoal, 1 - Math.pow(0.05, dt));
    const aoa = Math.max(0, 0.6 * (100 / v) ** 2 / 0.1 - 2);           // angle of attack for level flight in the lift model
    P.rotation.set(0, 0, aoa * 0.6 * D); P.position.y = Math.sin(t * 1.3) * 0.05;
    spin += dt * 40; surf.prop.rotation.x = spin;
    // parasite streaks: faster and brighter at high speed
    const showP = !!st.par, pv = Math.min(1, par(v) / 2.6);
    fs.visible = showP; for (const l of Object.values(labs)) l.visible = showP && !st.chart;
    if (showP) { let i = 0; for (const p of SP) { const sp = v / 12; p.x -= sp * dt; if (p.x < -5) p.x = 3; const len = 0.06 * sp * (0.4 + pv); fs.put(i++, p.x, p.y, p.z, p.x + len, p.y, p.z, COL.white); } fs.done(); fs.material.opacity = 0.25 + 0.6 * pv; }
    // vortices: tighter, brighter and longer when slow
    const showV = !!st.vort, iv = Math.min(1, ind(v) / 1.7); vort.visible = vLab.visible = showV; if (showV) vLab.visible = !st.chart;
    if (showV) { VA.forEach((p, n) => { p.age += dt * v / 140; if (p.age > 1) p.age -= 1; const a = p.age, x = 0.1 - a * 7, rad = 0.12 + a * 0.35, ang = a * 30 * p.side + t * 6 * p.side;   // air rises around the tip, then rolls inboard over the top
      vPos.set([x, 0.62 + Math.sin(ang) * rad, p.side * 4.45 + Math.cos(ang) * rad], n * 3); }); vGeo.attributes.position.needsUpdate = true; vort.material.opacity = 0.15 + 0.8 * iv; vort.material.size = 0.05 + 0.08 * iv; }
    if (st.chart) drawChart(v);
    const tot = par(v) + ind(v);
    S.hud(`<b>${Math.round(v)} kt</b> · parasite ${par(v).toFixed(1)} · induced ${ind(v).toFixed(1)} · total <b>${tot.toFixed(1)}</b>${Math.abs(v - VB) < 4 ? ' · <span class="good">least drag</span>' : ''}`);
  });
}


/* ---------- airfoil cross-sections with the four flap types (for the flaps scene) ---------- */
function flapSection(type) {
  const CH = 2.4, X0 = -1.2, HU = 0.72;                      // chord, leading edge x, hinge at 72% chord
  const up = u => 0.5 * Math.sqrt(Math.max(0, u)) * (1 - u), lo = u => -0.04 * Math.sin(Math.PI * u);
  const pt = (u, f) => new THREE.Vector2(X0 + u * CH, f(u));
  const g = new THREE.Group(), white = new THREE.MeshStandardMaterial({ color: 0xf2f5f9, roughness: 0.4 }), flapM = new THREE.MeshStandardMaterial({ color: 0x1f5fae, roughness: 0.5 });
  const ext = (shape, m) => { const geo = new THREE.ExtrudeGeometry(shape, { depth: 1.4, bevelEnabled: false }); geo.translate(0, 0, -0.7); return new THREE.Mesh(geo, m); };
  const poly = pts => { const sh = new THREE.Shape(); sh.moveTo(pts[0].x, pts[0].y); for (const q of pts.slice(1)) sh.lineTo(q.x, q.y); return sh; };
  const span = (a, b, f, n = 24) => Array.from({ length: n + 1 }, (_, i) => pt(a + (b - a) * i / n, f));
  const hx = X0 + HU * CH, hy = (up(HU) + lo(HU)) / 2;
  if (type === 'split') {
    g.add(ext(poly([...span(0, 1, up), ...span(1, 0, lo, 30)]), white));                     // whole airfoil stays
    const plate = poly([new THREE.Vector2(0, 0), new THREE.Vector2(0.62, 0), new THREE.Vector2(0.62, 0.03), new THREE.Vector2(0, 0.03)]);
    const m = ext(plate, flapM); const pv = new THREE.Group(); pv.position.set(hx - 0.02, lo(HU), 0); pv.add(m); pv.rotation.z = -45 * D; g.add(pv); return g;
  }
  // main part: leading edge to the hinge (slotted and Fowler get a rounded cove)
  g.add(ext(poly([...span(0, HU, up), ...span(HU, 0, lo)]), white));
  const flap = poly([pt(HU, up), ...span(HU, 1, up).slice(1), ...span(1, HU, lo).slice(1)].map(v => new THREE.Vector2(v.x - hx, v.y - hy)));
  const m = ext(flap, flapM); const pv = new THREE.Group(); pv.add(m); g.add(pv);
  const set = { plain: [0, 0, 30], slotted: [0.06, -0.08, 32], fowler: [0.55, -0.12, 25] }[type];
  pv.position.set(hx + set[0], hy + set[1], 0); pv.rotation.z = -set[2] * D;
  return g;
}

/* ---------- Scene: flaps and trim (Lesson 1) ---------- */
export function flaps(el) {
  const steps = [
    { cap: 'Flaps are on the inboard trailing edge of each wing.', txt: 'The <b>ailerons</b> are outboard, near the wingtips. The <b>flaps</b> are inboard, next to the fuselage, and both sides always move together.', view: [-105, 42, [-0.3, 0.4, 0], 10] },
    { cap: 'Tap to lower the flaps.', txt: 'Lowering flaps adds <b>camber</b>, so the wing makes <b>more lift and more drag</b>. You can fly slower (a lower stall speed) and descend more steeply without speeding up. Expect the nose to pitch as they move, and stay below the top of the <b>white arc</b>.', view: [-118, 14, [-0.3, 0.4, 1.2], 8.5], acts: [{ id: 'f0', label: 'UP' }, { id: 'f10', label: '10°' }, { id: 'f20', label: '20°' }, { id: 'f30', label: 'FULL' }] },
    { cap: 'Four kinds of flaps. Tap each one.', txt: '', view: [0, 6, [0, 0, 0], 6.5], sec: true, acts: [{ id: 'plain', label: 'Plain' }, { id: 'split', label: 'Split' }, { id: 'slotted', label: 'Slotted' }, { id: 'fowler', label: 'Fowler' }] },
    { cap: 'Trim holds the controls for you. Watch the small tab on the elevator.', txt: 'A <b>trim tab</b> moves <b>opposite</b> to the elevator. To hold the nose up, the tab goes <b>down</b>; air pushes on it and holds the elevator <b>up</b>. Fly the attitude first, <b>then</b> trim away the pressure.', view: [-30, 16, [-3.2, 0.3, 0.2], 4.2], tail: true, acts: [{ id: 'tUp', label: 'Trim nose up' }, { id: 'tDn', label: 'Trim nose down' }] },
    { cap: 'Some airplanes have a stabilator: the whole tail moves.', txt: 'A <b>stabilator</b> is one piece that pivots. Its <b>antiservo tab</b> moves in the <b>same</b> direction as the trailing edge. That makes the control firmer, so you do not over-control, and it also works as the trim tab.', view: [-30, 16, [-3.2, 0.3, 0.2], 4.2], tail: true, stabi: true, acts: [{ id: 'sUp', label: 'Pull: nose up' }, { id: 'sDn', label: 'Push: nose down' }] },
  ];
  const TYPES = {
    plain: '<b>Plain flap:</b> the simplest. The rear of the wing hinges down, adding camber and lift, with a big increase in drag.',
    split: '<b>Split flap:</b> only a plate on the <b>bottom</b> of the wing hinges down. It adds a little more lift than a plain flap, but much more drag from the turbulent air behind it.',
    slotted: '<b>Slotted flap:</b> a gap opens between the wing and the flap. High-pressure air from below flows through the slot and keeps the air on top of the flap smooth, so it makes more lift.',
    fowler: '<b>Fowler flap:</b> slides <b>back</b> on tracks before it tips down, so it adds wing <b>area</b> as well as camber. It makes the most lift with the least drag.',
  };
  const S = shell(el, { steps, camera: [-7, 5, -6], fov: 24 });
  if (!S) return;
  const { scene } = S;
  const { P, surf } = trainer(); scene.add(P); surf.cg.visible = false;
  const hi = new THREE.MeshStandardMaterial({ color: 0xf2c230, roughness: 0.5 }); for (const fl of [surf.flapL, surf.flapR]) fl.children[0].material = hi;
  const fLab = label('FLAPS', '#9A7400'), aLab = label('AILERONS', '#1F5FAE'); fLab.position.set(-0.9, 1.0, 1.1); aLab.position.set(-0.8, 1.0, 3.2); P.add(fLab, aLab);
  const tabLab = label('trim tab', '#C9731A'); tabLab.position.set(-3.55, 1.05, 0.75); tabLab.scale.multiplyScalar(0.55); P.add(tabLab);
  const secs = {}; for (const t of Object.keys(TYPES)) { const g = flapSection(t); g.visible = false; g.position.set(0, 0, 0); g.scale.setScalar(1.5); scene.add(g); secs[t] = g; }
  const wind = streaks(60); scene.add(wind); const WP = []; for (let i = 0; i < 60; i++) WP.push({ x: -4 + Math.random() * 8, y: -1 + Math.random() * 2, z: -0.6 + Math.random() * 1.2 });
  const goal = { flap: 0, elev: 0, tab: 0, stab: 0, pitch: 0 }, cur = { ...goal }; let st = steps[0], sec = 'plain';
  const act = id => {
    ({ f0: () => Object.assign(goal, { flap: 0, pitch: 0 }), f10: () => Object.assign(goal, { flap: 10, pitch: 1.5 }), f20: () => Object.assign(goal, { flap: 20, pitch: 3 }), f30: () => Object.assign(goal, { flap: 30, pitch: 4 }),
      tUp: () => Object.assign(goal, { elev: -12, tab: 18 }), tDn: () => Object.assign(goal, { elev: 10, tab: -16 }),
      sUp: () => Object.assign(goal, { stab: -10, tab: -14 }), sDn: () => Object.assign(goal, { stab: 8, tab: 12 }) })[id]?.();
    if (TYPES[id]) { sec = id; S.txt.innerHTML = TYPES[id]; }
    S.acts.querySelectorAll('.sc-act').forEach(b => b.classList.toggle('on', b.dataset.a === id));
  };
  S.acts.addEventListener('click', e => { const b = e.target.closest('.sc-act'); if (b) act(b.dataset.a); });
  let auto = null, autoT = 0;
  S.onStep = (s, i) => { st = s; Object.assign(goal, { flap: 0, elev: 0, tab: 0, stab: 0, pitch: 0 }); autoT = 0; auto = reduceMotion() || !s.acts ? null : s.acts.map(a => a.id); S.view(...s.view); if (s.sec) act('plain'); };
  S.show(0);
  S.loop((dt, t) => {
    if (auto) { autoT += dt; if (autoT > 2.3) { autoT = 0; act(auto.shift()); if (!auto.length) auto = null; } }
    const k = 1 - Math.pow(0.03, dt); for (const n in cur) cur[n] = lerp(cur[n], goal[n], k);
    P.visible = !st.sec; for (const [n, g] of Object.entries(secs)) g.visible = !!st.sec && n === sec;
    // flaps: trailing edge down is a positive rotation about the hinge (the trailing edge points to -X)
    surf.flapL.rotation.z = surf.flapR.rotation.z = cur.flap * D;
    P.rotation.set(0, 0, cur.pitch * D); P.position.y = Math.sin(t * 1.2) * 0.04; surf.prop.rotation.x += dt * 40;
    if (st.stabi) { surf.stab.rotation.z = cur.stab * D; surf.elev.rotation.z = 0; } else { surf.stab.rotation.z = 0; surf.elev.rotation.z = cur.elev * D; }
    surf.trim.rotation.z = cur.tab * D;
    fLab.visible = aLab.visible = S.step <= 1; tabLab.visible = !!st.tail;
    wind.visible = !!st.sec; if (st.sec) { let i = 0; for (const p of WP) { p.x += 3 * dt; if (p.x > 4) p.x = -4; wind.put(i++, p.x - 0.3, p.y, p.z, p.x, p.y, p.z, COL.slow); } wind.done(); }
    if (S.step === 1) { const f = cur.flap / 30, vs = Math.round(48 - 8 * f); S.hud(`Flaps <b>${Math.round(cur.flap)}°</b> · lift <b>+${Math.round(f * 45)}%</b> · drag <b>+${Math.round(f * 120)}%</b> · stall speed about <b>${vs} kt</b>`); }
    else if (st.tail) S.hud(st.stabi ? `Stabilator ${cur.stab < -1 ? 'trailing edge <b>up</b>' : cur.stab > 1 ? 'trailing edge <b>down</b>' : 'neutral'} · antiservo tab moves the <b>same</b> way` : `Elevator ${cur.elev < -1 ? '<b>up</b>' : cur.elev > 1 ? '<b>down</b>' : 'neutral'} · trim tab ${cur.tab > 1 ? '<b>down</b>' : cur.tab < -1 ? '<b>up</b>' : 'neutral'}: <b>opposite</b>`);
    else S.hud('');
  });
}

/* ---------- Scene: ground effect (Lesson 1) ----------
   Induced drag reduction by height in wingspans, from the FAA PHAK: about 1.4% at one span, 23.5% at 1/4 span, 47.6% at 1/10 span. */
export function ground(el) {
  const tbl = [[0, 70], [0.1, 47.6], [0.25, 23.5], [0.5, 8], [1, 1.4], [1.5, 0]];
  const cut = hb => { for (let i = 1; i < tbl.length; i++) if (hb <= tbl[i][0]) { const [a, b] = [tbl[i - 1], tbl[i]]; return a[1] + (b[1] - a[1]) * (hb - a[0]) / (b[0] - a[0]); } return 0; };
  const SPAN = 9;                                        // trainer wingspan in scene units
  const steps = [
    { cap: 'High above the ground, the wingtip vortices are full size.', txt: 'Every wing pushes air down (downwash) and rolls up <b>wingtip vortices</b>. They are the source of <b>induced drag</b>.', h: 2.5 },
    { cap: 'Now bring the airplane down close to the runway.', txt: 'Within about <b>one wingspan</b> of the ground, the ground gets in the way of the downwash and the vortices. Induced drag drops, so the wing makes the same lift with less power: this is <b>ground effect</b>. Watch the induced drag fall.', h: 2.5, acts: [{ id: 'h25', label: '2½ spans' }, { id: 'h1', label: '1 span' }, { id: 'h025', label: '¼ span' }, { id: 'h01', label: '1/10 span' }] },
    { cap: 'Landing: come in too fast and the airplane floats.', txt: 'With less drag, extra speed is hard to lose in ground effect. The airplane <b>floats</b> down the runway and uses it up. Fly the right approach speed.', h: 0.6, float: true },
    { cap: 'Takeoff: the airplane can lift off before it is ready to climb.', txt: 'Ground effect can let the airplane fly at a speed that is <b>too slow to climb</b> out of it. Climb above one wingspan too early and induced drag comes back: the airplane can <b>settle back</b> onto the runway. Accelerate in ground effect to the right climb speed first.', h: 0.1, take: true },
  ];
  const S = shell(el, { steps, camera: [-10, 2, 9], target: [0, -0.5, 0], fov: 26 });
  if (!S) return;
  const { scene } = S;
  const world = new THREE.Group(); scene.add(world);
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ color: 0x6f9a52, roughness: 1 })); grass.rotation.x = -Math.PI / 2; world.add(grass);
  const rw = new THREE.Mesh(new THREE.PlaneGeometry(400, 7), new THREE.MeshStandardMaterial({ color: 0x4a4f56, roughness: 0.9 })); rw.rotation.x = -Math.PI / 2; rw.position.y = 0.01; world.add(rw);
  const dashes = []; for (let i = 0; i < 40; i++) { const d = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.18), new THREE.MeshBasicMaterial({ color: 0xffffff })); d.rotation.x = -Math.PI / 2; d.position.set(-60 + i * 5, 0.02, 0); world.add(d); dashes.push(d); }
  const { P, surf } = trainer(); scene.add(P); surf.cg.visible = false;
  const NV = 400, vGeo = new THREE.BufferGeometry(), vPos = new Float32Array(NV * 3); vGeo.setAttribute('position', new THREE.BufferAttribute(vPos, 3));
  const vort = new THREE.Points(vGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.1, transparent: true, opacity: 0.85, depthWrite: false })); vort.frustumCulled = false; scene.add(vort);
  const VA = []; for (let i = 0; i < NV; i++) VA.push({ side: i % 2 ? 1 : -1, age: Math.random() });
  const downs = []; for (let i = 0; i < 4; i++) { const a = arrowMesh(0xe0812a, 1, 0.04); a.rotation.z = Math.PI; scene.add(a); downs.push(a); }
  const hLine = new THREE.Mesh(new THREE.BoxGeometry(60, 0.02, 0.02), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.8 })); hLine.position.y = SPAN; world.add(hLine);
  const hLab = label('one wingspan above the ground', '#8A6D00'); hLab.position.set(4, SPAN + 0.5, 0); world.add(hLab);
  let st = steps[0], hGoal = 2.5, hb = 2.5, tt = 0;
  const act = id => { const m = { h25: 2.5, h1: 1, h025: 0.25, h01: 0.1 }[id]; if (m != null) hGoal = m; S.acts.querySelectorAll('.sc-act').forEach(b => b.classList.toggle('on', b.dataset.a === id)); };
  S.acts.addEventListener('click', e => { const b = e.target.closest('.sc-act'); if (b) act(b.dataset.a); });
  let auto = null, autoT = 0;
  S.onStep = (s, i) => { st = s; hGoal = s.h; tt = 0; autoT = 0; auto = reduceMotion() || !s.acts ? null : ['h1', 'h025', 'h01']; S.view([-50, -55, -20, -20][i], [12, 10, 6, 6][i]); };
  S.show(0);
  let x = 0;
  S.loop((dt, t) => {
    if (auto) { autoT += dt; if (autoT > 2.6) { autoT = 0; act(auto.shift()); if (!auto.length) auto = null; } }
    tt += dt;
    if (st.float) { const c = (tt % 8) / 8; hGoal = c < 0.15 ? 0.6 - c / 0.15 * 0.45 : c < 0.85 ? 0.15 - (c - 0.15) / 0.7 * 0.08 : 0.07; }      // flare, then a long float
    if (st.take) { const c = (tt % 9) / 9; hGoal = c < 0.25 ? 0.02 + c / 0.25 * 0.1 : c < 0.5 ? 0.12 + (c - 0.25) / 0.25 * 0.9 : c < 0.75 ? 1.02 - (c - 0.5) / 0.25 * 0.95 : 0.07; }  // lift off, climb too early, settle back
    hb = lerp(hb, hGoal, 1 - Math.pow(0.12, dt));
    const wingY = Math.max(1.74, hb * SPAN), Yg = wingY - 0.62; world.position.y = -Yg;   // the ground moves; the airplane stays centered
    const red = cut(hb), iv = 1 - red / 100;
    P.rotation.set(0, 0, (st.take && hb > 0.3 ? 7 : st.float ? 4 : 2) * D); surf.prop.rotation.x += dt * 40;
    x += dt * 9; for (const d of dashes) { d.position.x -= dt * 9; if (d.position.x < -60) d.position.x += 200; }
    // vortices squash and weaken near the ground
    const sq = Math.min(1, hb * 1.6 + 0.12);
    VA.forEach((p, n) => { p.age += dt * 0.6; if (p.age > 1) p.age -= 1; const a = p.age, ang = a * 30 * p.side + t * 6 * p.side, rad = (0.12 + a * 0.32) * (0.4 + 0.6 * iv);
      vPos.set([-a * 9, Math.max(-Yg + 0.05, 0.62 - a * 0.8 * sq + Math.sin(ang) * rad * sq), p.side * (4.45 + a * (1 - sq) * 1.5) + Math.cos(ang) * rad], n * 3); });
    vGeo.attributes.position.needsUpdate = true; vort.material.opacity = 0.2 + 0.7 * iv;
    downs.forEach((d, i) => { const z = -3 + i * 2, room = Yg + 0.4; d.position.set(-1.2, 0.2, z); d.setLen(Math.max(0.15, Math.min(1.6, room - 0.4) * iv)); d.visible = !st.take; });
    S.hud(`Height <b>${hb >= 1 ? hb.toFixed(1) : hb < 0.12 ? '1/10' : hb < 0.4 ? '¼' : hb.toFixed(1)}</b> wingspan${hb > 1.05 ? 's' : ''} · induced drag <b>−${Math.round(red)}%</b>${red > 20 ? ' · <span class="good">in ground effect</span>' : ''}`);
  });
}

/* ---------- shared: a canvas drawn each frame and shown on a flat panel in 3D ---------- */
function canvasPanel(w, h, worldW) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(worldW, worldW * h / w), new THREE.MeshBasicMaterial({ map: t, transparent: true }));
  m.draw = fn => { const g = c.getContext('2d'); g.clearRect(0, 0, w, h); fn(g, w, h); t.needsUpdate = true; };
  return m;
}
// a round instrument face; draws the bezel and returns center and radius
function bezel(g, cx, cy, r, title) {
  g.fillStyle = '#20252c'; g.beginPath(); g.arc(cx, cy, r + 10, 0, 7); g.fill();
  g.fillStyle = '#0d0f12'; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill();
  if (title) { g.fillStyle = '#cfd6df'; g.font = `700 ${Math.round(r * 0.16)}px system-ui`; g.textAlign = 'center'; g.fillText(title, cx, cy + r * 0.45); }
}
const needle = (g, cx, cy, len, ang, col = '#fff', w = 6) => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + len * Math.sin(ang), cy - len * Math.cos(ang)); g.stroke(); };

/* ---------- Scene: inside the engine (Lesson 2) ---------- */
export function engine(el) {
  const STROKES = [
    ['INTAKE', 'The piston moves <b>down</b> with the intake valve open, pulling in fuel and air.'],
    ['COMPRESSION', 'Both valves close and the piston moves <b>up</b>, squeezing the mixture.'],
    ['POWER', 'The spark plugs fire just before the top. The burning mixture pushes the piston <b>down</b>: this is the only stroke that makes power.'],
    ['EXHAUST', 'The exhaust valve opens and the piston moves <b>up</b>, pushing the burned gases out.'],
  ];
  const steps = [
    { cap: 'One cylinder of the engine, cut open.', txt: 'The <b>piston</b> slides up and down in the cylinder. The <b>connecting rod</b> turns that into the <b>crankshaft</b>\'s rotation, which turns the propeller. Two <b>valves</b> let mixture in and exhaust out, and two <b>spark plugs</b> light it.', run: true, labels: true },
    { cap: 'Step through the four strokes.', txt: STROKES[0][1], stepper: true, acts: [{ id: 'next', label: 'Next stroke ▶' }] },
    { cap: 'Two magnetos, two spark plugs. Run the magneto check.', txt: 'Each magneto fires one plug in every cylinder. On one magneto the mixture burns a little slower, so the RPM drops slightly: a <b>small, smooth drop</b> on each side is normal.', run: true, mags: true, acts: [{ id: 'both', label: 'BOTH' }, { id: 'L', label: 'LEFT' }, { id: 'R', label: 'RIGHT' }, { id: 'off', label: 'OFF' }, { id: 'hot', label: 'OFF, broken P-lead' }] },
    { cap: 'Set the mixture. Watch the exhaust and the flame.', txt: 'Too <b>rich</b> wastes fuel, fouls the plugs, and runs rough at altitude. Too <b>lean</b> runs hot and can cause <b>detonation</b>. Lean as the POH directs.', run: true, mix: true, acts: [{ id: 'rich', label: 'Too rich' }, { id: 'best', label: 'Leaned right' }, { id: 'lean', label: 'Too lean' }] },
  ];
  const S = shell(el, { steps, camera: [0, 1.6, 11.5], target: [0, 1.5, 0], fov: 26 });
  if (!S) return;
  const { scene } = S;
  const metal = new THREE.MeshStandardMaterial({ color: 0x9aa3ad, metalness: 0.6, roughness: 0.35 });
  const darkM = new THREE.MeshStandardMaterial({ color: 0x3a4049, metalness: 0.4, roughness: 0.5 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xc9a227, metalness: 0.7, roughness: 0.3 });
  const R = 0.9, CR = 0.75, ROD = 2.3, BORE = 1.0;          // crank radius, rod length, cylinder radius
  // cylinder: a back half-wall so the inside is visible, plus cooling fins
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(BORE + 0.08, BORE + 0.08, 3.2, 40, 1, true, Math.PI / 2, Math.PI), new THREE.MeshStandardMaterial({ color: 0x8b939c, metalness: 0.5, roughness: 0.5, side: THREE.DoubleSide }));
  wall.position.y = 2.2; scene.add(wall);
  for (let i = 0; i < 9; i++) { const f = new THREE.Mesh(new THREE.CylinderGeometry(BORE + 0.45, BORE + 0.45, 0.06, 40, 1, true, Math.PI / 2, Math.PI), new THREE.MeshStandardMaterial({ color: 0x7c848d, metalness: 0.5, roughness: 0.5, side: THREE.DoubleSide })); f.position.y = 1.0 + i * 0.32; scene.add(f); }
  const head = new THREE.Mesh(new THREE.CylinderGeometry(BORE + 0.2, BORE + 0.2, 0.5, 40, 1, false, Math.PI / 2, Math.PI), darkM); head.position.y = 4.05; scene.add(head);
  // gas in the combustion chamber (between piston top and head)
  const gasMat = new THREE.MeshBasicMaterial({ color: 0x4fb0ff, transparent: true, opacity: 0.5, depthWrite: false });
  const gas = new THREE.Mesh(new THREE.CylinderGeometry(BORE - 0.02, BORE - 0.02, 1, 32), gasMat); scene.add(gas);
  const piston = new THREE.Mesh(new THREE.CylinderGeometry(BORE - 0.03, BORE - 0.03, 0.75, 32), metal); scene.add(piston);
  for (let i = 0; i < 2; i++) { const ring = new THREE.Mesh(new THREE.TorusGeometry(BORE - 0.02, 0.025, 8, 40), darkM); ring.rotation.x = Math.PI / 2; ring.userData.dy = 0.25 - i * 0.12; scene.add(ring); piston.userData['ring' + i] = ring; }
  const rod = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1, 0.16), metal); scene.add(rod);
  const crank = new THREE.Group(); crank.position.set(0, -1.2, 0); scene.add(crank);
  const web = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.3, 40), darkM); web.rotation.x = Math.PI / 2; web.position.z = -0.35; crank.add(web);
  const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.6, 16), brass); pin.rotation.x = Math.PI / 2; pin.position.set(0, R, 0); crank.add(pin);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 2.2, 20), darkM); shaft.rotation.x = Math.PI / 2; crank.add(shaft);
  // valves (left: intake, right: exhaust) and ports
  const valve = (x, col) => { const g = new THREE.Group(); const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.0, 10), metal); stem.position.y = 0.5; g.add(stem); const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.2, 0.08, 24), metal); g.add(disc); g.position.set(x, 3.72, 0.2); scene.add(g);
    const port = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 1.8, 20), new THREE.MeshStandardMaterial({ color: col, transparent: true, opacity: 0.55 })); port.rotation.z = Math.PI / 2 + Math.sign(x) * 0.5; port.position.set(x * 2.3, 4.35, 0.2); scene.add(port); return g; };
  const vIn = valve(-0.48, 0x4fb0ff), vEx = valve(0.48, 0x8a8f96);
  // two spark plugs, with a spark flash at each tip
  const plugs = [-0.12, 0.12].map((z, i) => { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.7, 12), new THREE.MeshStandardMaterial({ color: 0xe8e8e8 })); p.position.set(0, 4.35, z + 0.25); p.rotation.x = (i ? 1 : -1) * 0.25; scene.add(p);
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), new THREE.MeshBasicMaterial({ color: 0xfff3a0, transparent: true, opacity: 0 })); s.position.set(0, 3.95, z + 0.25); scene.add(s); return s; });
  // flowing gases in the ports
  const N = 70, fl = streaks(N); scene.add(fl); const GP = []; for (let i = 0; i < N; i++) GP.push({ t: Math.random(), side: i % 2 ? 1 : -1, j: Math.random() - 0.5 });
  const labs = { piston: label('PISTON', '#18212C'), rod: label('CONNECTING ROD', '#18212C'), crank: label('CRANKSHAFT', '#18212C'), vi: label('INTAKE VALVE', '#1373BE'), ve: label('EXHAUST VALVE', '#56606C'), plug: label('SPARK PLUGS', '#C9731A') };
  labs.piston.position.set(1.9, 2.2, 0.5); labs.rod.position.set(-2.1, 0.4, 0.5); labs.crank.position.set(1.9, -1.9, 0.5); labs.vi.position.set(-2.1, 5.0, 0.4); labs.ve.position.set(2.1, 5.0, 0.4); labs.plug.position.set(0, 5.25, 0.4);
  for (const l of Object.values(labs)) { l.scale.multiplyScalar(0.8); scene.add(l); }
  const strokeLab = label('INTAKE', '#1373BE'); strokeLab.position.set(-2.4, 2.4, 0.5); scene.add(strokeLab);

  let st = steps[0], theta = 0, target = 0, mag = 'both', mix = 'best', rpmShow = 2400;
  const act = id => {
    if (id === 'next') { target = (Math.floor(theta / Math.PI + 1e-6) + 1) * Math.PI; }
    if (['both', 'L', 'R', 'off', 'hot'].includes(id)) mag = id;
    if (['rich', 'best', 'lean'].includes(id)) mix = id;
    S.acts.querySelectorAll('.sc-act').forEach(b => b.classList.toggle('on', b.dataset.a === id));
  };
  S.acts.addEventListener('click', e => { const b = e.target.closest('.sc-act'); if (b) act(b.dataset.a); });
  let auto = null, autoT = 0;
  S.onStep = (s, i) => { st = s; mag = 'both'; mix = 'best'; autoT = 0; target = theta = Math.ceil(theta / (4 * Math.PI)) * 4 * Math.PI;
    auto = reduceMotion() || !s.acts ? null : i === 1 ? ['next', 'next', 'next', 'next'] : s.acts.map(a => a.id).concat(i === 2 ? ['both'] : ['best']);
    S.view(...[[0, 6], [0, 6], [-28, 12], [24, 8]][i]); };
  S.show(0);
  S.loop((dt, t) => {
    if (auto) { autoT += dt; if (autoT > (st.stepper ? 2.6 : 2.4)) { autoT = 0; act(auto.shift()); if (!auto.length) auto = null; } }
    const running = !!st.run && !(st.mags && mag === 'off');
    if (st.stepper) theta = lerp(theta, target, 1 - Math.pow(0.12, dt));
    else if (running || (st.mags && mag === 'hot')) theta += dt * 2.2 * (st.mags && (mag === 'L' || mag === 'R') ? 0.93 : 1);
    else theta += dt * 2.2 * Math.max(0, 1 - (t % 1));       // coasts to a stop with the ignition off
    if (!isFinite(theta)) theta = target = 0;
    const th = ((theta % (4 * Math.PI)) + 4 * Math.PI) % (4 * Math.PI), phase = Math.min(3, Math.floor(th / Math.PI + 1e-9));
    // crank and rod (crank angle 0 = piston at the top)
    crank.rotation.z = -theta; const px = R * Math.sin(theta), py = R * Math.cos(theta) - 1.2;
    const pinW = new THREE.Vector3(px, py, 0);
    const pistonPinY = R * Math.cos(theta) + Math.sqrt(ROD * ROD - (R * Math.sin(theta)) ** 2) - 1.2;
    piston.position.set(0, pistonPinY + 0.3, 0); piston.userData.ring0.position.set(0, piston.position.y + 0.25, 0); piston.userData.ring1.position.set(0, piston.position.y + 0.13, 0);
    const mid = pinW.clone().add(new THREE.Vector3(0, pistonPinY, 0)).multiplyScalar(0.5); rod.position.copy(mid); rod.position.z = 0.05;
    rod.scale.y = ROD; rod.rotation.z = Math.atan2(px, pistonPinY - py);
    // valves
    const openIn = phase === 0 ? Math.sin(th - 0) : 0, openEx = phase === 3 ? Math.sin(th - 3 * Math.PI) : 0;
    vIn.position.y = 3.72 - 0.28 * Math.max(0, openIn); vEx.position.y = 3.72 - 0.28 * Math.max(0, openEx);
    // gas in the chamber
    const pt = piston.position.y + 0.375, hgt = Math.max(0.05, 3.8 - pt); gas.scale.y = hgt; gas.position.y = pt + hgt / 2;
    const pFrac = (th - phase * Math.PI) / Math.PI;
    let col = 0x4fb0ff, op = 0.45;
    if (phase === 1) { col = 0x2f8ae0; op = 0.45 + 0.35 * pFrac; }
    if (phase === 2) { col = new THREE.Color(0xffb02e).lerp(new THREE.Color(0xd04a1a), pFrac).getHex(); op = 0.85 - 0.3 * pFrac; }
    if (phase === 3) { col = 0x7b8088; op = 0.5 - 0.3 * pFrac; }
    let fire = true;
    if (st.mags && mag === 'off') fire = false;
    if (st.mix) { if (phase === 2) col = mix === 'rich' ? 0xb8501c : mix === 'lean' ? 0xff4040 : col; if (phase === 3 && mix === 'rich') col = 0x2b2b2b; }
    if (!fire && phase >= 2) { col = 0x4fb0ff; op = 0.3; }
    gas.material.color.set(col); gas.material.opacity = op;
    // sparks just before top of compression
    const nearSpark = (th > 2 * Math.PI - 0.35 && th < 2 * Math.PI + 0.25);
    plugs.forEach((s, i) => { const on = fire && nearSpark && (!st.mags || mag === 'both' || mag === 'hot' || (mag === 'L' && i === 0) || (mag === 'R' && i === 1)); s.material.opacity = on ? 0.95 : 0; s.scale.setScalar(on ? 1 + Math.random() * 0.6 : 1); });
    if (st.mix && mix === 'lean' && phase === 2 && pFrac < 0.4) { gas.material.opacity = 0.6 + Math.random() * 0.4; wall.position.x = (Math.random() - 0.5) * 0.03; } else wall.position.x = 0;
    // port flow
    let i = 0; for (const p of GP) { const inPort = p.side < 0, active = inPort ? phase === 0 : phase === 3; if (active) p.t += dt * 1.4; if (p.t > 1) p.t -= 1;
      const s = inPort ? 1 - p.t : p.t, x = p.side * (0.4 + s * 1.9), y = 4.0 + s * 1.0 + p.j * 0.25 * 0.0 + p.j * 0.3; const c = inPort ? COL.fast : (st.mix && mix === 'rich' ? new THREE.Color(0x222222) : COL.slow);
      fl.put(i++, x, y, 0.2 + p.j * 0.3, x + p.side * 0.15, y + 0.08, 0.2 + p.j * 0.3, active ? c : new THREE.Color(0x000000)); }
    fl.done(); fl.material.opacity = 0.9;
    // labels and text
    for (const l of Object.values(labs)) l.visible = !!st.labels;
    strokeLab.visible = !!st.stepper || !!st.mags || !!st.mix;
    if (strokeLab.userData.p !== phase) { strokeLab.userData.p = phase; const nl = label(STROKES[phase][0], ['#1373BE', '#1F5FAE', '#C9731A', '#56606C'][phase]); strokeLab.material = nl.material; strokeLab.scale.copy(nl.scale); }
    if (st.stepper) { S.txt.innerHTML = `<b>${phase + 1}. ${STROKES[phase][0]}.</b> ${STROKES[phase][1]}`; S.hud(`Stroke <b>${phase + 1}</b> of 4 · crankshaft has turned <b>${Math.round(th / Math.PI * 180)}°</b>`); }
    else if (st.mags) { const r = { both: 2300, L: 2225, R: 2215, off: 0, hot: 2300 }[mag]; rpmShow = lerp(rpmShow, r, 1 - Math.pow(0.2, dt));
      S.hud(mag === 'hot' ? '<span class="bad">Key OFF, but the engine still runs: a broken P-lead leaves the magneto "hot." Treat every propeller as live.</span>' : mag === 'off' ? 'Ignition OFF: no spark, the engine stops' : `Run-up <b>${Math.round(rpmShow)}</b> RPM${mag !== 'both' ? ` · drop of <b>${2300 - r}</b> RPM: normal` : ''}`); }
    else if (st.mix) S.hud(mix === 'rich' ? 'Too rich: sooty exhaust, fouled plugs, lost power' : mix === 'lean' ? '<span class="bad">Too lean: high temperatures, detonation risk</span>' : 'Leaned as the POH directs: smooth, efficient');
    else S.hud('');
  });
}

/* ---------- Scene: the pitot-static system and its blockages (Lesson 2) ----------
   Pressures use the standard atmosphere; airspeed comes from (pitot − static) as the instrument senses them. */
export function pitot(el) {
  const Ps = h => 29.92 * Math.pow(1 - 6.8756e-6 * h, 5.2559);            // static pressure, in. Hg, at altitude h ft
  const altOf = p => (1 - Math.pow(p / 29.92, 1 / 5.2559)) / 6.8756e-6;
  const Q = 0.478;                                                       // dynamic pressure at 100 kt, sea level density, in. Hg
  const steps = [
    { cap: 'The pitot tube faces the wind. The static port feels still air.', txt: 'The <b>pitot tube</b> catches <b>ram air</b> pressure as the airplane moves. The <b>static port</b>, flush on the side of the fuselage, senses the still <b>outside air pressure</b>.', show: 'parts' },
    { cap: 'Follow the lines to the instruments.', txt: 'Pitot pressure (orange) goes <b>only</b> to the <b>airspeed indicator</b>. Static pressure (blue) goes to <b>all three</b>: airspeed, altimeter, and vertical speed indicator.', show: 'lines' },
    { cap: 'Climb and descend. Everything reads correctly.', txt: 'Climbing, outside pressure drops: the altimeter winds up and the VSI shows the climb. Airspeed stays the same because it compares pitot with static.', mode: 'ok', acts: [{ id: 'climb', label: 'Climb' }, { id: 'level', label: 'Level' }, { id: 'desc', label: 'Descend' }] },
    { cap: 'Ice blocks the static port. Now climb.', txt: 'With static pressure trapped, the <b>altimeter freezes</b> and the <b>VSI shows zero</b>. Airspeed reads <b>too low in a climb</b> and <b>too high in a descent</b>.', mode: 'static', acts: [{ id: 'climb', label: 'Climb' }, { id: 'level', label: 'Level' }, { id: 'desc', label: 'Descend' }] },
    { cap: 'Ice blocks the pitot tube and its drain hole. Now climb.', txt: 'Pitot pressure is trapped while static pressure keeps changing, so the airspeed indicator acts like an <b>altimeter</b>: more speed as you climb, less as you descend. Pitot heat prevents this.', mode: 'pitot', acts: [{ id: 'climb', label: 'Climb' }, { id: 'level', label: 'Level' }, { id: 'desc', label: 'Descend' }] },
    { cap: 'Open the alternate static source inside the cabin.', txt: 'Cabin pressure is a little <b>lower</b> than outside, so the altimeter and airspeed read slightly <b>high</b> and the VSI shows a brief climb before settling.', mode: 'alt', acts: [{ id: 'altOn', label: 'Alternate static ON' }, { id: 'altOff', label: 'OFF' }] },
  ];
  const S = shell(el, { steps, camera: [-1.5, 1.6, 9.5], target: [0.4, -0.3, 0], fov: 30 });
  if (!S) return;
  const { scene } = S;
  // a nose-and-wing section of an airplane, the pitot tube under the wing, a static port on the fuselage
  const white = new THREE.MeshStandardMaterial({ color: 0xf2f5f9, roughness: 0.45, transparent: true, opacity: 0.55 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 5.5, 32, 1, true), new THREE.MeshStandardMaterial({ color: 0xf2f5f9, roughness: 0.45, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false })); body.rotation.z = Math.PI / 2; body.position.set(0.3, -0.4, -0.6); scene.add(body);
  const wing = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.12, 3.6), white); wing.position.set(-1.5, 1.1, 1.4); scene.add(wing);
  const pt = new THREE.Group(); pt.position.set(-1.9, 0.75, 2.3); scene.add(pt);
  const ptMat = new THREE.MeshStandardMaterial({ color: 0x9aa3ad, metalness: 0.6, roughness: 0.3 });
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.4, 10), ptMat); mast.position.y = 0.2; pt.add(mast);
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.8, 16), ptMat); tube.rotation.z = Math.PI / 2; tube.position.x = -0.3; pt.add(tube);
  const sport = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.05, 20), new THREE.MeshStandardMaterial({ color: 0x1373be })); sport.rotation.x = Math.PI / 2; sport.position.set(-1.0, -0.4, 0.31); scene.add(sport);
  const iceP = new THREE.Mesh(new THREE.IcosahedronGeometry(0.17, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 })); iceP.position.set(-2.62, 0.75, 2.3); scene.add(iceP);
  const iceS = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 })); iceS.position.set(-1.0, -0.4, 0.38); scene.add(iceS);
  // plumbing
  const pipe = (pts, col) => { const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))); const m = new THREE.Mesh(new THREE.TubeGeometry(c, 60, 0.045, 8), new THREE.MeshBasicMaterial({ color: col })); scene.add(m); return m; };
  const panelX = 2.2, ix = [0.9, 2.2, 3.5];
  const pitLine = pipe([[-1.9, 0.95, 2.3], [-1.5, 1.05, 1.5], [0, 0.8, 0.6], [ix[0], 0.4, -0.2], [ix[0], 0.0, -0.35]], 0xe0812a);
  const statLines = ix.map((x, i) => pipe([[-1.0, -0.4, 0.3], [-0.2, -0.75, 0.0], [x - 0.3, -0.85, -0.2], [x, -0.6, -0.35]], 0x1373be));
  const gl = ['ASI', 'ALT', 'VSI'].map((t, i) => { const l = label(t, '#18212C'); l.scale.multiplyScalar(0.6); l.position.set(ix[i], 0.45, -0.3); scene.add(l); return l; });
  // instrument panel: three dials on one canvas
  const ov = S.over; ov.innerHTML = '<canvas width="1024" height="360"></canvas>'; Object.assign(ov.style, { left: '10px', right: '10px', width: 'auto', maxWidth: 'none', top: '74px' });
  const ovc = ov.querySelector('canvas'), panel = { draw: fn => { const g = ovc.getContext('2d'); g.clearRect(0, 0, 1024, 360); fn(g, 1024, 360); } };
  const gauges3d = ix.map(x => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.12, 32), new THREE.MeshStandardMaterial({ color: 0x20252c })); m.rotation.x = Math.PI / 2; m.position.set(x, -0.25, -0.4); scene.add(m); return m; });
  const lab = { pitot: label('PITOT TUBE', '#C9731A'), stat: label('STATIC PORT', '#1373BE'), wind: label('ram air', '#C9731A') };
  lab.pitot.position.set(-2.3, 1.45, 2.3); lab.stat.position.set(-1.0, -1.05, 0.5); lab.wind.position.set(-3.6, 0.45, 2.3); for (const l of Object.values(lab)) { l.scale.multiplyScalar(0.8); scene.add(l); }
  const air = streaks(40); scene.add(air); const AP = []; for (let i = 0; i < 40; i++) AP.push({ x: -5 + Math.random() * 2.5, y: 0.75 + (Math.random() - 0.5) * 0.5, z: 2.3 + (Math.random() - 0.5) * 0.5 });

  // flight state
  let st = steps[0], h = 3000, vs = 0, vsGoal = 0, blockH = null, pitTrap = null, altSrc = 0, altGoal = 0, vsiInd = 0, lastAlt = null;
  const act = id => { if (id === 'climb') vsGoal = 700; if (id === 'desc') vsGoal = -700; if (id === 'level') vsGoal = 0; if (id === 'altOn') altGoal = 1; if (id === 'altOff') altGoal = 0; S.acts.querySelectorAll('.sc-act').forEach(b => b.classList.toggle('on', b.dataset.a === id)); };
  S.acts.addEventListener('click', e => { const b = e.target.closest('.sc-act'); if (b) act(b.dataset.a); });
  let auto = null, autoT = 0;
  S.onStep = (s, i) => { S.over.hidden = !(s.mode || s.show === 'lines'); st = s; h = 3000; vs = vsGoal = 0; altGoal = altSrc = 0; lastAlt = null; blockH = s.mode === 'static' ? 3000 : null; pitTrap = s.mode === 'pitot' ? Ps(3000) + Q : null; autoT = 0;
    auto = reduceMotion() || !s.acts ? null : s.mode === 'alt' ? ['altOn', 'altOff', 'altOn'] : ['climb', 'level', 'desc', 'level'];
    S.view(...[[-20, 14], [-6, 22], [8, 8], [-12, 10], [-28, 10], [8, 8]][i]); };
  S.show(0);
  const dial = (g, cx, cy, r, title) => { bezel(g, cx, cy, r, title); g.strokeStyle = '#fff'; g.fillStyle = '#fff'; };
  S.loop((dt, t) => {
    if (auto) { autoT += dt; if (autoT > 3.0) { autoT = 0; act(auto.shift()); if (!auto.length) auto = null; } }
    vs = lerp(vs, vsGoal, 1 - Math.pow(0.2, dt)); h += vs / 60 * dt * 6;   // time runs 6x so the change is easy to see
    altSrc = lerp(altSrc, altGoal, 1 - Math.pow(0.1, dt));
    const psTrue = Ps(h), psSensed = (blockH != null ? Ps(blockH) : psTrue) - 0.06 * altSrc, ptSensed = pitTrap != null ? pitTrap : psTrue + Q;
    const ias = 100 * Math.sqrt(Math.max(0, (ptSensed - psSensed) / Q)), altInd = altOf(psSensed);
    if (lastAlt == null) lastAlt = altInd; const rate = (altInd - lastAlt) / (dt * 6) * 60; lastAlt = altInd; vsiInd = lerp(vsiInd, rate, 1 - Math.pow(0.1, dt));
    // ice and highlights
    iceS.visible = st.mode === 'static'; iceP.visible = st.mode === 'pitot';
    const showLines = st.show !== 'parts'; pitLine.visible = showLines; statLines.forEach(l => l.visible = showLines);
    lab.pitot.visible = lab.stat.visible = lab.wind.visible = st.show === 'parts' || st.show === 'lines';
    let i = 0; for (const p of AP) { p.x += 3 * dt; if (p.x > -2.7) p.x = -5; air.put(i++, p.x - 0.25, p.y, p.z, p.x, p.y, p.z, COL.slow); } air.done(); air.visible = st.mode !== 'pitot';
    panel.draw((g, W, H) => {
      const r = 122, cy = 150, xs = [175, 512, 849];
      // airspeed (0-200 kt) with arcs
      dial(g, xs[0], cy, r, 'AIRSPEED'); const ang = v => (-150 + Math.min(200, v) / 200 * 300) * D;
      const arc = (a, b, col, rr) => { g.strokeStyle = col; g.lineWidth = 12; g.beginPath(); g.arc(xs[0], cy, rr, ang(a) - Math.PI / 2, ang(b) - Math.PI / 2); g.stroke(); };
      arc(40, 85, '#fff', r - 14); arc(48, 129, '#2ea043', r - 26); arc(129, 163, '#e3b341', r - 26);
      g.strokeStyle = '#e5484d'; g.lineWidth = 5; const a1 = ang(163); g.beginPath(); g.moveTo(xs[0] + (r - 32) * Math.sin(a1), cy - (r - 32) * Math.cos(a1)); g.lineTo(xs[0] + (r - 6) * Math.sin(a1), cy - (r - 6) * Math.cos(a1)); g.stroke();
      g.fillStyle = '#fff'; g.font = '700 26px system-ui'; g.textAlign = 'center'; for (const v of [0, 40, 80, 120, 160, 200]) { const a = ang(v); g.fillText(v, xs[0] + (r - 55) * Math.sin(a), cy - (r - 55) * Math.cos(a) + 9); }
      needle(g, xs[0], cy, r - 20, ang(ias)); g.font = '800 34px system-ui'; g.fillText(Math.round(ias) + ' kt', xs[0], 345);
      // altimeter
      dial(g, xs[1], cy, r, 'ALTITUDE'); g.fillStyle = '#fff'; g.font = '700 30px system-ui'; for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; g.fillText(k, xs[1] + (r - 30) * Math.sin(a), cy - (r - 30) * Math.cos(a) + 10); }
      needle(g, xs[1], cy, r * 0.5, altInd / 10000 * Math.PI * 2, '#fff', 12); needle(g, xs[1], cy, r - 18, (altInd % 1000) / 1000 * Math.PI * 2, '#fff', 6);
      g.font = '800 34px system-ui'; g.fillText(Math.round(altInd / 10) * 10 + ' ft', xs[1], 345);
      // VSI (±2000)
      dial(g, xs[2], cy, r, 'VERT SPEED'); g.font = '700 26px system-ui'; for (const v of [-2, -1, 0, 1, 2]) { const a = (-90 + v * 70) * D; g.fillText(Math.abs(v), xs[2] + (r - 30) * Math.sin(a), cy - (r - 30) * Math.cos(a) + 9); }
      needle(g, xs[2], cy, r - 20, (-90 + Math.max(-2000, Math.min(2000, vsiInd)) / 1000 * 70) * D, '#fff', 6);
      g.font = '800 34px system-ui'; g.fillText((vsiInd > 0 ? '+' : '') + Math.round(vsiInd / 10) * 10 + ' fpm', xs[2], 345);
      // which pressure feeds each dial
      g.font = '700 22px system-ui'; g.fillStyle = '#e0812a'; g.fillText('pitot +', xs[0] - 40, 20); g.fillStyle = '#4fb0ff'; g.fillText('static', xs[0] + 40, 20); g.fillText('static', xs[1], 20); g.fillText('static', xs[2], 20);
    });
    if (st.mode) S.hud(`Actually flying <b>${Math.round(h / 10) * 10} ft</b>, <b>100 kt</b>, ${Math.abs(vs) < 50 ? 'level' : vs > 0 ? 'climbing' : 'descending'}${st.mode === 'static' ? ' · <span class="bad">static port blocked</span>' : st.mode === 'pitot' ? ' · <span class="bad">pitot and drain blocked</span>' : ''}`); else S.hud('');
  });
}

/* ---------- Scene: gyroscopic instruments (Lesson 2) ---------- */
export function gyro(el) {
  const steps = [
    { cap: 'Roll the airplane. What does the gyro do?', txt: 'A spinning gyro has <b>rigidity in space</b>: it keeps pointing the same way. The <b>case</b> rolls with the airplane, but the gyro stays level, so the attitude indicator can show the real horizon.', mode: 'rigid', acts: [{ id: 'bankL', label: '◀ Bank left' }, { id: 'lvl', label: 'Level' }, { id: 'bankR', label: 'Bank right ▶' }] },
    { cap: 'Push on the spinning wheel. Watch where it moves.', txt: '<b>Precession:</b> a force on a spinning gyro takes effect <b>90° later</b> in the direction of rotation. Friction in the heading indicator causes small precession, so it slowly <b>drifts</b>.', mode: 'prec', acts: [{ id: 'push', label: 'Push the top' }, { id: 'reset', label: 'Reset' }] },
    { cap: 'The heading indicator drifts. Align it with the compass.', txt: 'Check the heading indicator against the magnetic compass about every <b>15 minutes</b>, in straight, level, unaccelerated flight, and reset it.', mode: 'hi', acts: [{ id: 'wait', label: 'Fly 15 minutes' }, { id: 'align', label: 'Align with compass' }] },
    { cap: 'The turn coordinator: rate of turn and the ball.', txt: 'Wings on the mark: a <b>standard-rate turn</b>, 3° per second. The ball shows coordination. Ball to the inside of the turn: <b>slip</b>, add rudder that way. Ball to the outside: <b>skid</b>, less rudder. Step on the ball.', mode: 'tc', acts: [{ id: 'coord', label: 'Coordinated' }, { id: 'slip', label: 'Slip' }, { id: 'skid', label: 'Skid' }] },
  ];
  const S = shell(el, { steps, camera: [3.2, 2.0, 7.8], target: [0, 0.2, 0], fov: 26 });
  if (!S) return;
  const { scene } = S;
  // instrument case (a cutaway can), gimbal rings and rotor
  const caseG = new THREE.Group(); scene.add(caseG);
  const can = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.35, 3.0, 40, 1, true, 0, Math.PI * 1.25), new THREE.MeshStandardMaterial({ color: 0x3a4049, metalness: 0.5, roughness: 0.45, side: THREE.DoubleSide })); can.rotation.x = Math.PI / 2; caseG.add(can);
  const face = canvasPanel(512, 512, 2.6); face.position.z = 1.52; caseG.add(face);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.1, 12, 48), new THREE.MeshStandardMaterial({ color: 0x20252c, metalness: 0.5 })); rim.position.z = 1.52; caseG.add(rim);
  const outer = new THREE.Group(); caseG.add(outer);            // outer gimbal (pitch/roll freedom)
  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.05, 10, 48), new THREE.MeshStandardMaterial({ color: 0xc9a227, metalness: 0.7, roughness: 0.3 })); ring1.rotation.x = Math.PI / 2; outer.add(ring1);
  const inner = new THREE.Group(); outer.add(inner);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.045, 10, 48), new THREE.MeshStandardMaterial({ color: 0xc9a227, metalness: 0.7, roughness: 0.3 })); inner.add(ring2);
  const rotor = new THREE.Group(); inner.add(rotor);
  const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.22, 40), new THREE.MeshStandardMaterial({ color: 0xb8c2cc, metalness: 0.3, roughness: 0.35 })); rotor.add(wheel);
  const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.7, 10), new THREE.MeshStandardMaterial({ color: 0x5b636d })); rotor.add(axle);
  const mark = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.24, 0.12), new THREE.MeshStandardMaterial({ color: 0xe0812a })); mark.position.set(0.56, 0, 0); wheel.add(mark);
  const pushA = arrowMesh(0xe0812a, 0.8, 0.05), resA = arrowMesh(0x1373be, 0.8, 0.05); scene.add(pushA, resA);
  const labCase = label('CASE: turns with the airplane', '#18212C'), labGyro = label('GYRO: stays level', '#C9731A'), labPush = label('push here', '#C9731A'), labRes = label('moves here, 90° later', '#1373BE');
  labCase.position.set(0, -2.0, 0.8); labGyro.position.set(0, 1.85, 0.4); for (const l of [labCase, labGyro, labPush, labRes]) { l.scale.multiplyScalar([labPush, labRes].includes(l) ? 0.45 : 0.8); scene.add(l); }
  let st = steps[0], bank = 0, bankGoal = 0, tilt = 0, tiltGoal = 0, drift = 0, driftGoal = 0, hdg = 90, slip = 0, slipGoal = 0, spin = 0;
  const act = id => {
    ({ bankL: () => bankGoal = 30, bankR: () => bankGoal = -30, lvl: () => bankGoal = 0, push: () => tiltGoal = 1, reset: () => tiltGoal = 0, wait: () => driftGoal += 9, align: () => driftGoal = 0, coord: () => slipGoal = 0, slip: () => slipGoal = 1, skid: () => slipGoal = -1 })[id]?.();
    S.acts.querySelectorAll('.sc-act').forEach(b => b.classList.toggle('on', b.dataset.a === id));
  };
  S.acts.addEventListener('click', e => { const b = e.target.closest('.sc-act'); if (b) act(b.dataset.a); });
  let auto = null, autoT = 0;
  S.onStep = (s, i) => { st = s; bankGoal = tiltGoal = slipGoal = 0; if (s.mode === 'hi') driftGoal = drift = 0; autoT = 0; auto = reduceMotion() ? null : s.acts.map(a => a.id).concat(s.mode === 'rigid' ? ['lvl'] : []);
    S.view(...[[22, 14, [0, 0.2, 0], 8.6], [-28, 10, [0, 0, 0], 5.2], [0, 4, [0, 0.2, 0], 8.6], [0, 4, [0, 0.2, 0], 8.6]][i]); };
  S.show(0);
  S.loop((dt, t) => {
    if (auto) { autoT += dt; if (autoT > 2.6) { autoT = 0; act(auto.shift()); if (!auto.length) auto = null; } }
    const k = 1 - Math.pow(0.05, dt); bank = lerp(bank, st.mode === 'tc' ? -20 : bankGoal, k); tilt = lerp(tilt, tiltGoal, 1 - Math.pow(0.3, dt)); drift = lerp(drift, driftGoal, 1 - Math.pow(0.2, dt)); slip = lerp(slip, slipGoal, k);
    spin += dt * 25;
    const rig = st.mode === 'rigid', prec = st.mode === 'prec';
    // the case rolls with the airplane; the gyro (outer gimbal) counter-rotates so it stays level in space
    caseG.rotation.z = rig ? bank * D : 0; outer.rotation.z = rig ? -bank * D : 0;
    // rigidity: spin axis vertical (an attitude gyro). Precession: spin axis toward you, the wheel spinning counterclockwise.
    rotor.rotation.set(0, spin, 0);
    if (prec) { inner.rotation.set(Math.PI / 2, 0, 0); outer.rotation.set(0, -tilt * 25 * D, 0); } else { inner.rotation.set(0, 0, 0); if (!rig) outer.rotation.set(0, 0, 0); }
    labCase.visible = labGyro.visible = rig; labPush.visible = pushA.visible = prec;
    pushA.position.set(0, 0.62, 1.7); pushA.setLen(1.1); pushA.rotation.set(-Math.PI / 2, 0, 0); labPush.position.set(0.3, 1.15, 1.6); ring1.visible = ring2.visible = !prec;
    resA.position.set(-0.62, 0, 1.7); resA.setLen(1.1); resA.rotation.set(-Math.PI / 2, 0, 0); resA.visible = labRes.visible = prec && tilt > 0.3; labRes.position.set(-1.2, -0.75, 1.4);
    // instrument faces
    face.visible = st.mode !== 'prec'; can.visible = rig; rim.visible = st.mode !== 'prec'; outer.visible = rig || prec;
    if (st.mode === 'hi' || st.mode === 'tc') { caseG.rotation.z = 0; face.position.z = 1.52; }
    face.draw((g, W, H) => {
      const cx = W / 2, cy = H / 2, r = 236;
      g.save(); g.beginPath(); g.arc(cx, cy, r, 0, 7); g.clip();
      if (st.mode === 'rigid') {             // attitude indicator: horizon rotates opposite to the bank
        g.translate(cx, cy); g.rotate(bank * D); g.fillStyle = '#3a7bd5'; g.fillRect(-400, -400, 800, 400); g.fillStyle = '#8a5a2b'; g.fillRect(-400, 0, 800, 400);
        g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.moveTo(-400, 0); g.lineTo(400, 0); g.stroke(); for (const p of [-40, 40]) { g.beginPath(); g.moveTo(-50, p); g.lineTo(50, p); g.stroke(); }
        g.setTransform(1, 0, 0, 1, 0, 0); g.strokeStyle = '#ffb02e'; g.lineWidth = 10; g.beginPath(); g.moveTo(cx - 110, cy); g.lineTo(cx - 35, cy); g.lineTo(cx, cy + 25); g.lineTo(cx + 35, cy); g.lineTo(cx + 110, cy); g.stroke();
      } else if (st.mode === 'hi') {        // heading indicator card
        g.fillStyle = '#0d0f12'; g.fillRect(0, 0, W, H); g.translate(cx, cy); g.rotate(-(hdg + drift) * D); g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.textAlign = 'center';
        for (let d = 0; d < 360; d += 5) { g.lineWidth = d % 30 ? 2 : 4; g.beginPath(); g.moveTo(0, -r + 4); g.lineTo(0, -r + (d % 10 ? 18 : 30)); g.stroke(); if (d % 30 === 0) { g.font = '700 40px system-ui'; g.fillText({ 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[d] ?? d / 10, 0, -r + 74); } g.rotate(5 * D); }
        g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#ffb02e'; g.beginPath(); g.moveTo(cx, cy - r + 40); g.lineTo(cx - 14, cy - r + 70); g.lineTo(cx + 14, cy - r + 70); g.fill();
      } else {                              // turn coordinator
        g.fillStyle = '#0d0f12'; g.fillRect(0, 0, W, H); g.strokeStyle = '#fff'; g.lineWidth = 6; g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '700 30px system-ui';
        for (const a of [0, -20, 20]) { g.save(); g.translate(cx, cy); g.rotate(a * D); g.beginPath(); g.moveTo(-r + 10, 0); g.lineTo(-r + 50, 0); g.moveTo(r - 50, 0); g.lineTo(r - 10, 0); g.stroke(); g.restore(); }
        g.fillText('L', cx - 150, cy + 95); g.fillText('R', cx + 150, cy + 95); g.font = '600 22px system-ui'; g.fillText('2 MIN', cx, cy + 210);
        g.save(); g.translate(cx, cy); g.rotate(-bank * D * 1.0 * (20 / 20)); g.strokeStyle = '#fff'; g.lineWidth = 12; g.beginPath(); g.moveTo(-180, 0); g.lineTo(180, 0); g.stroke(); g.beginPath(); g.arc(0, 0, 22, 0, 7); g.fill(); g.lineWidth = 8; g.beginPath(); g.moveTo(0, -18); g.lineTo(0, -55); g.stroke(); g.restore();
        // inclinometer
        g.fillStyle = '#e9edf2'; g.beginPath(); g.ellipse(cx, cy + 140, 130, 30, 0, 0, Math.PI); g.lineTo(cx - 130, cy + 140); g.fill();
        g.strokeStyle = '#222'; g.lineWidth = 3; for (const x of [-24, 24]) { g.beginPath(); g.moveTo(cx + x, cy + 135); g.lineTo(cx + x, cy + 172); g.stroke(); }
        const bx = cx + slip * -85; g.fillStyle = '#111'; g.beginPath(); g.arc(bx, cy + 150 + Math.abs(slip) * -8, 20, 0, 7); g.fill();
      }
      g.restore(); bezel(g, cx, cy, 0, '');
    });
    if (st.mode === 'hi') S.hud(`Compass <b>090°</b> · heading indicator <b>${String(Math.round(90 + drift)).padStart(3, '0')}°</b>${Math.abs(drift) > 2 ? ' · <span class="bad">drifted</span>' : ' · <span class="good">aligned</span>'}`);
    else if (st.mode === 'tc') S.hud(`Right standard-rate turn · ${Math.abs(slip) < 0.2 ? '<span class="good">coordinated</span>' : slip > 0 ? 'slip: ball to the <b>inside</b>, add right rudder' : 'skid: ball to the <b>outside</b>, less right rudder'}`);
    else if (st.mode === 'rigid') S.hud(`Airplane bank <b>${Math.round(Math.abs(bank))}°</b> ${bank > 1 ? 'left' : bank < -1 ? 'right' : ''} · gyro still level`);
    else S.hud(tilt > 0.3 ? 'The push went in at the top; the wheel tipped at the side, 90° around' : 'The wheel spins fast; now push down on the top of it');
  });
}

/* ---------- Scene: magnetic compass errors (Lesson 2) ----------
   Teaching model of the Northern Hemisphere errors: turning error = 30° × cos(heading), acceleration error = 15° × sin(heading). */
export function compass(el) {
  const steps = [
    { cap: 'Turn right from north. Watch the compass.', txt: 'Turning from a <b>northerly</b> heading, the compass first swings the <b>wrong way</b> and lags behind. When turning <b>to</b> north, roll out <b>before</b> the compass reaches north: <b>U</b>ndershoot <b>N</b>orth.', start: 0, turn: 1, acts: [{ id: 'go', label: 'Turn right from north' }] },
    { cap: 'Now turn right from south.', txt: 'Turning from a <b>southerly</b> heading, the compass <b>leads</b> the turn. When turning <b>to</b> south, roll out <b>after</b> the compass passes south: <b>O</b>vershoot <b>S</b>outh.', start: 180, turn: 1, acts: [{ id: 'go', label: 'Turn right from south' }] },
    { cap: 'Fly east and change speed.', txt: 'On an east or west heading, <b>accelerating</b> makes the compass show a turn toward <b>north</b>, and <b>decelerating</b> shows a turn toward <b>south</b>: <b>ANDS</b>. The airplane is not actually turning.', start: 90, turn: 0, acts: [{ id: 'acc', label: 'Accelerate' }, { id: 'dec', label: 'Decelerate' }, { id: 'steady', label: 'Steady' }] },
  ];
  const S = shell(el, { steps, camera: [-6.5, 7.5, 6.5], target: [0, 0, 0], fov: 25 });
  if (!S) return;
  const { scene } = S;
  const grass = new THREE.Mesh(new THREE.CircleGeometry(9, 64), new THREE.MeshStandardMaterial({ color: 0x6f9a52, roughness: 1 })); grass.rotation.x = -Math.PI / 2; grass.position.y = -1.6; scene.add(grass);
  for (const [txt, x, z] of [['N', 0, -8], ['E', 8, 0], ['S', 0, 8], ['W', -8, 0]]) { const l = label(txt, '#18212C'); l.position.set(x, -1.0, z); scene.add(l); }
  const { P, surf } = trainer(); surf.cg.visible = false; P.scale.setScalar(0.55); scene.add(P);
  const over = S.over; over.hidden = false; over.innerHTML = '<canvas width="360" height="170"></canvas>'; const cg = over.querySelector('canvas').getContext('2d');
  over.style.top = '78px'; over.style.width = '58%'; over.style.maxWidth = '280px';
  let st = steps[0], hdg = 0, turning = false, turned = 0, accel = 0, accelGoal = 0, ind = 0, shown = 0;
  const act = id => { if (id === 'go') { hdg = st.start; turned = 0; turning = true; } if (id === 'acc') accelGoal = 1; if (id === 'dec') accelGoal = -1; if (id === 'steady') accelGoal = 0; S.acts.querySelectorAll('.sc-act').forEach(b => b.classList.toggle('on', b.dataset.a === id)); };
  S.acts.addEventListener('click', e => { const b = e.target.closest('.sc-act'); if (b) act(b.dataset.a); });
  let auto = null, autoT = 0;
  S.onStep = (s, i) => { st = s; hdg = s.start; turning = false; turned = 0; accel = accelGoal = 0; shown = s.start; autoT = 0; auto = reduceMotion() ? null : s.turn ? ['go'] : ['acc', 'steady', 'dec', 'steady']; };
  S.show(0);
  const wrap = a => ((a % 360) + 360) % 360, sdiff = (a, b) => ((a - b + 540) % 360) - 180;
  S.loop((dt, t) => {
    if (auto) { autoT += dt; if (autoT > (st.turn ? 0.8 : 2.4)) { autoT = 0; act(auto.shift()); if (!auto.length) auto = null; } }
    let bank = 0;
    if (turning) { const r = 9 * dt; hdg = wrap(hdg + r); turned += r; bank = 20; if (turned >= 90) turning = false; }
    accel = lerp(accel, accelGoal, 1 - Math.pow(0.1, dt));
    const turnErr = bank > 1 ? -30 * Math.cos(hdg * D) : 0, accErr = -15 * accel * Math.sin(hdg * D);
    ind = wrap(hdg + turnErr + accErr); shown = wrap(shown + sdiff(ind, shown) * (1 - Math.pow(0.05, dt)));
    P.rotation.set(0, (90 - hdg) * D, 0); P.rotateX(bank * D);   // heading 0 = north (−Z); nose is local +X
    P.position.y = 0.4 + Math.sin(t * 1.2) * 0.04;
    // compass strip window, like the real wet compass
    const W = 360, H = 170; cg.clearRect(0, 0, W, H); cg.fillStyle = '#111'; cg.beginPath(); cg.roundRect(0, 0, W, 120, 16); cg.fill();
    cg.save(); cg.beginPath(); cg.roundRect(8, 8, W - 16, 104, 12); cg.clip(); cg.fillStyle = '#f2f2f2'; cg.textAlign = 'center';
    for (let d = -60; d <= 60; d += 5) { const v = wrap(Math.round(shown / 5) * 5 + d), x = W / 2 - sdiff(v, shown) * 4.2;   // a wet compass card reads backward cg.strokeStyle = '#f2f2f2'; cg.lineWidth = v % 30 ? 2 : 4; cg.beginPath(); cg.moveTo(x, 12); cg.lineTo(x, v % 10 ? 30 : 40); cg.stroke();
      if (v % 30 === 0) { cg.font = '800 34px system-ui'; cg.fillText({ 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[v] ?? v / 10, x, 82); } }
    cg.restore(); cg.strokeStyle = '#ff5a4f'; cg.lineWidth = 4; cg.beginPath(); cg.moveTo(W / 2, 6); cg.lineTo(W / 2, 114); cg.stroke();
    cg.fillStyle = '#fff'; cg.font = '700 20px system-ui'; cg.textAlign = 'left'; cg.fillText('Compass ' + String(Math.round(shown)).padStart(3, '0') + '°', 8, 150); cg.textAlign = 'right'; cg.fillText('Actual ' + String(Math.round(hdg)).padStart(3, '0') + '°', W - 8, 150);
    const err = sdiff(shown, hdg);
    S.hud(st.turn ? (turning ? `Turning right · compass ${err < -3 ? '<b>lags</b> (shows the wrong way)' : err > 3 ? '<b>leads</b> the turn' : 'close'}` : 'Tap to start a standard-rate turn') : `${accel > 0.2 ? 'Accelerating' : accel < -0.2 ? 'Decelerating' : 'Steady'} on <b>east</b> · compass shows ${Math.abs(err) < 2 ? 'east' : err < 0 ? 'a turn toward <b>north</b>' : 'a turn toward <b>south</b>'}`);
  });
}
