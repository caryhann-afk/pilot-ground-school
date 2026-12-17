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
function shell(el, { steps, camera: camPos = [-8.6, 4.4, 8.6], target = [0, 0, 0] }) {
  el.classList.add('scene');
  el.innerHTML = `
    <div class="sc-view">
      <canvas class="sc-cv" aria-hidden="true"></canvas>
      <div class="sc-cap" aria-live="polite"></div>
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

  const size = () => { const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return; if (cv.width !== Math.round(w * renderer.getPixelRatio()) || cv.height !== Math.round(h * renderer.getPixelRatio())) { renderer.setSize(w, h, false); cam.aspect = w / h; cam.fov = Math.max(38, Math.min(78, 2 * Math.atan(Math.tan(23 * D) / cam.aspect) / D)); cam.updateProjectionMatrix(); } };
  const api = {
    THREE, scene, cam, el, acts, txt,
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
