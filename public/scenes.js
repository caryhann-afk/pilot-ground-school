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
    view(azDeg, elDeg) { goalView = [azDeg * D, elDeg * D]; },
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
        if (goalView && !drag) { const k = 1 - Math.pow(0.05, dt); az = lerp(az, goalView[0], k); el2 = lerp(el2, goalView[1], k); placeCam(); if (Math.abs(az - goalView[0]) + Math.abs(el2 - goalView[1]) < 0.002) goalView = null; }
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
  add(new THREE.BoxGeometry(0.55, 0.06, 1.9), white, -2.95, 0.1, 0);
  const elev = new THREE.Group(); elev.position.set(-3.22, 0.1, 0); P.add(elev);
  add(new THREE.BoxGeometry(0.3, 0.05, 1.9), orange, -0.15, 0, 0, elev);
  const fin = add(new THREE.BoxGeometry(0.6, 0.85, 0.06), white, -2.95, 0.5, 0); fin.geometry.translate(0, 0, 0);
  const rud = new THREE.Group(); rud.position.set(-3.25, 0.52, 0); P.add(rud);
  add(new THREE.BoxGeometry(0.32, 0.95, 0.05), blue, -0.16, 0, 0, rud);
  const trim = new THREE.Group(); trim.position.set(-0.3, 0, 0.45); elev.add(trim);
  add(new THREE.BoxGeometry(0.1, 0.035, 0.42), dark, -0.05, 0, 0, trim);
  Object.assign(surf, { elev, rud, trim, prop });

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
